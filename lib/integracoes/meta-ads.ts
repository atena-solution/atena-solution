// Meta Marketing API — só LEITURA por enquanto (contas, estrutura e insights).
// Doc oficial conferida em 09/12/2026 (ver docs/trafego/apis.md):
// - Insights: GET /{act_id|campaign|adset|ad}/insights?fields=…&level=…&time_increment=1&date_preset=…
//   https://developers.facebook.com/docs/marketing-api/insights
// - Contas: GET /me/adaccounts?fields=id,account_id,name,account_status,currency,timezone_name — CONFIRMADO AO VIVO 10/12/2026 (sem `business`)
// - Limites: ler o cabeçalho X-Business-Use-Case / X-Ad-Account-Usage e frear perto de 75%.
//   https://developers.facebook.com/docs/marketing-api/overview/rate-limiting
// Escrita (pausar/orçamento) NÃO existe aqui: entra só depois do Acesso Avançado e do OK do Lincoln.

import type { ClienteTrafego, ContaAnuncio } from '../trafego/tipos';
import { metricasDaMeta, type LinhaInsightsMeta } from '../trafego/metricas';
import type { LinhaDesempenho, Nivel } from '../trafego/tipos';

export const META_ADS_VERSAO = process.env.META_ADS_GRAPH_VERSAO || 'v27.0';
const GRAPH = 'https://graph.facebook.com';

export const CAMPOS_INSIGHTS = ['spend', 'impressions', 'reach', 'clicks', 'inline_link_clicks', 'actions', 'action_values'];

export class ErroMeta extends Error {
  constructor(
    message: string,
    public codigo?: number,
    public subcodigo?: number,
    public limite?: boolean,
  ) {
    super(message);
  }
}

/** Códigos de erro de limite de chamadas (doc de rate limiting). */
export function ehErroDeLimite(codigo?: number, subcodigo?: number) {
  return codigo === 4 || codigo === 17 || codigo === 613 || codigo === 80000 || codigo === 80003 || codigo === 80004 || codigo === 80014 || subcodigo === 2446079;
}

/** Maior % de uso informado nos cabeçalhos (0–100). Serve pra o cron frear antes de levar bloqueio. */
export function usoDosCabecalhos(h: Pick<Headers, 'get'>): number {
  let maior = 0;
  const ler = (nome: string) => {
    const v = h.get(nome);
    if (!v) return;
    try {
      const j = JSON.parse(v);
      const visitar = (o: unknown) => {
        if (Array.isArray(o)) return o.forEach(visitar);
        if (o && typeof o === 'object') {
          for (const [k, x] of Object.entries(o)) {
            if (typeof x === 'number' && /call_count|total_cputime|total_time|util_pct/.test(k)) maior = Math.max(maior, x);
            else visitar(x);
          }
        }
      };
      visitar(j);
    } catch {
      /* cabeçalho em formato inesperado: ignora */
    }
  };
  ['x-business-use-case', 'x-business-use-case-usage', 'x-ad-account-usage', 'x-fb-ads-insights-throttle', 'x-app-usage'].forEach(ler);
  return maior;
}

type Fetch = typeof fetch;

export async function graphGet<T>(caminho: string, params: Record<string, string>, token: string, f: Fetch = fetch): Promise<{ dados: T; uso: number }> {
  const url = new URL(`${GRAPH}/${META_ADS_VERSAO}/${caminho.replace(/^\//, '')}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  // Token no cabeçalho (não na URL, pra não cair em log).
  const r = await f(url, { headers: { Authorization: `Bearer ${token}` } });
  const uso = usoDosCabecalhos(r.headers);
  const j = (await r.json().catch(() => ({}))) as { error?: { message?: string; code?: number; error_subcode?: number } } & T;
  if (!r.ok || j.error) {
    const e = j.error ?? {};
    throw new ErroMeta(e.message ?? `Meta respondeu ${r.status}`, e.code, e.error_subcode, ehErroDeLimite(e.code, e.error_subcode));
  }
  return { dados: j as T, uso };
}

/** Segue a paginação (`paging.next`) até `max` páginas. */
export async function todasAsPaginas<T>(caminho: string, params: Record<string, string>, token: string, f: Fetch = fetch, max = 20): Promise<T[]> {
  const out: T[] = [];
  let after: string | undefined;
  for (let i = 0; i < max; i++) {
    const { dados } = await graphGet<{ data: T[]; paging?: { cursors?: { after?: string }; next?: string } }>(caminho, after ? { ...params, after } : params, token, f);
    out.push(...(dados.data ?? []));
    if (!dados.paging?.next || !dados.paging.cursors?.after) break;
    after = dados.paging.cursors.after;
  }
  return out;
}

export interface ContaMetaBruta {
  id: string; // "act_123"
  account_id?: string;
  name: string;
  account_status?: number;
  currency?: string;
  timezone_name?: string;
  business?: { id: string; name?: string };
}

/** account_status da Meta → situação da Atena. 1 ativa, 2 desativada, 3 pendência (pagamento), 7/9 em análise/carência. CONFIRMAR AO VIVO */
export function situacaoDaConta(status?: number): ContaAnuncio['situacao'] {
  if (status === 1) return 'ativa';
  if (status === 2 || status === 101) return 'desativada';
  if (status === 3 || status === 9) return 'pagamento';
  if (status === 7 || status === 8) return 'em-analise';
  return 'desconhecida';
}

// Confirmado ao vivo (10/12/2026): o campo `business` exige business_management (#100). Só com ads_read, fica de fora.
export const CAMPOS_CONTA = 'id,account_id,name,account_status,currency,timezone_name';

/** Com business_management, a Meta diz de qual portfólio é cada conta (agrupa por cliente da agência). */
export const CAMPOS_CONTA_COM_PORTFOLIO = `${CAMPOS_CONTA},business{id,name}`;

const ehPermissao = (e: unknown) => e instanceof ErroMeta && (e.codigo === 100 || e.codigo === 200);

/**
 * Contas que o token enxerga. Token de usuário comum: `me/adaccounts`. Token de usuário do sistema
 * (Login para Empresas): as contas vêm em `me/assigned_ad_accounts`. Tenta com o portfólio
 * (business_management) e, se a Meta recusar (#100/#200), sem ele. CONFIRMAR AO VIVO qual caminho responde.
 */
export async function listarContas(token: string, f: Fetch = fetch): Promise<ContaMetaBruta[]> {
  let ultimo: unknown;
  for (const caminho of ['me/adaccounts', 'me/assigned_ad_accounts']) {
    for (const fields of [CAMPOS_CONTA_COM_PORTFOLIO, CAMPOS_CONTA]) {
      try {
        return await todasAsPaginas<ContaMetaBruta>(caminho, { fields, limit: '100' }, token, f);
      } catch (e) {
        if (!ehPermissao(e)) throw e;
        ultimo = e;
      }
    }
  }
  throw ultimo;
}

/** Permissões que o token recebeu (pra mensagem de erro). GET /debug_token com o token do app. */
export async function permissoesDoToken(token: string, f: Fetch = fetch): Promise<string[]> {
  const c = configLoginAds();
  if (!c.appId || !c.segredo) return [];
  const url = new URL(`${GRAPH}/${META_ADS_VERSAO}/debug_token`);
  url.searchParams.set('input_token', token);
  const r = await f(url, { headers: { Authorization: `Bearer ${c.appId}|${c.segredo}` } });
  const j = (await r.json().catch(() => ({}))) as { data?: { scopes?: string[]; type?: string } };
  return [...(j.data?.scopes ?? []), ...(j.data?.type ? [`tipo:${j.data.type}`] : [])];
}

export interface PedidoInsights {
  contaId: string; // act_…
  nivel: Nivel;
  /** date_preset da Meta (today, yesterday, last_7d, last_30d, this_month…) ou intervalo. */
  periodo: { preset: string } | { desde: string; ate: string };
  porDia?: boolean;
}

interface LinhaInsightsComIds extends LinhaInsightsMeta {
  account_id?: string;
  campaign_id?: string;
  campaign_name?: string;
  adset_id?: string;
  adset_name?: string;
  ad_id?: string;
  ad_name?: string;
  date_start?: string;
}

const NIVEL_META: Record<Nivel, string> = { conta: 'account', campanha: 'campaign', conjunto: 'adset', anuncio: 'ad' };

export function linhaDaMeta(l: LinhaInsightsComIds, pedido: PedidoInsights, objetivo: ClienteTrafego['objetivo']): LinhaDesempenho {
  const ids: Record<Nivel, [string | undefined, string | undefined]> = {
    conta: [pedido.contaId, undefined],
    campanha: [l.campaign_id, l.campaign_name],
    conjunto: [l.adset_id, l.adset_name],
    anuncio: [l.ad_id, l.ad_name],
  };
  const [id, nome] = ids[pedido.nivel];
  return {
    nivel: pedido.nivel,
    id: id ?? pedido.contaId,
    nome: nome ?? pedido.contaId,
    contaId: pedido.contaId,
    campanhaId: l.campaign_id,
    conjuntoId: l.adset_id,
    dia: pedido.porDia ? l.date_start : undefined,
    metricas: metricasDaMeta(l, objetivo),
  };
}

export async function lerInsights(token: string, pedido: PedidoInsights, objetivo: ClienteTrafego['objetivo'], f: Fetch = fetch): Promise<LinhaDesempenho[]> {
  const extras: Record<Nivel, string[]> = {
    conta: [],
    campanha: ['campaign_id', 'campaign_name'],
    conjunto: ['campaign_id', 'adset_id', 'adset_name'],
    anuncio: ['campaign_id', 'adset_id', 'ad_id', 'ad_name'],
  };
  const params: Record<string, string> = {
    fields: [...CAMPOS_INSIGHTS, ...extras[pedido.nivel]].join(','),
    level: NIVEL_META[pedido.nivel],
    limit: '500',
  };
  if ('preset' in pedido.periodo) params.date_preset = pedido.periodo.preset;
  else params.time_range = JSON.stringify({ since: pedido.periodo.desde, until: pedido.periodo.ate });
  if (pedido.porDia) params.time_increment = '1';
  const linhas = await todasAsPaginas<LinhaInsightsComIds>(`${pedido.contaId}/insights`, params, token, f);
  return linhas.map((l) => linhaDaMeta(l, pedido, objetivo));
}

// ---------------------------------------------------------------- estrutura (confirmado ao vivo 10/12/2026)
// GET /{act}/ads?fields=id,effective_status,adset_id,campaign_id → effective_status ACTIVE | PAUSED | ADSET_PAUSED | CAMPAIGN_PAUSED | …
// GET /{act}/adsets?fields=id,effective_status,daily_budget → daily_budget em CENTAVOS, como texto ("1000" = R$ 10); "0"/ausente = orçamento na campanha.

export function situacaoDoStatus(s?: string): NonNullable<LinhaDesempenho['situacao']> {
  if (s === 'ACTIVE') return 'ativo';
  if (s === 'PAUSED' || s === 'ADSET_PAUSED' || s === 'CAMPAIGN_PAUSED') return 'pausado';
  return 'outro';
}

export interface EstruturaConta {
  anuncios: Map<string, { situacao: NonNullable<LinhaDesempenho['situacao']> }>;
  conjuntos: Map<string, { situacao: NonNullable<LinhaDesempenho['situacao']>; orcamentoDiario?: number }>;
}

export async function lerEstrutura(token: string, contaId: string, f: Fetch = fetch): Promise<EstruturaConta> {
  const ads = await todasAsPaginas<{ id: string; effective_status?: string }>(`${contaId}/ads`, { fields: 'id,effective_status', limit: '500' }, token, f);
  const sets = await todasAsPaginas<{ id: string; effective_status?: string; daily_budget?: string }>(`${contaId}/adsets`, { fields: 'id,effective_status,daily_budget', limit: '500' }, token, f);
  return {
    anuncios: new Map(ads.map((a) => [a.id, { situacao: situacaoDoStatus(a.effective_status) }])),
    conjuntos: new Map(sets.map((s) => {
      const centavos = Number(s.daily_budget ?? 0);
      return [s.id, { situacao: situacaoDoStatus(s.effective_status), ...(centavos > 0 ? { orcamentoDiario: centavos / 100 } : {}) }];
    })),
  };
}

// ---------------------------------------------------------------- Login do Facebook para Empresas
// Mesmo fluxo do WhatsApp (lib/integracoes/meta-cadastro.ts): FB.login({ config_id, response_type: 'code',
// override_default_response_type: true }) no navegador → code (5 min) → servidor troca em
// GET /oauth/access_token?client_id&client_secret&code. Com configuração de "token de usuário do sistema" o token não expira (as de token de usuário usam tokenLongo, 60 dias).
// https://developers.facebook.com/docs/facebook-login/facebook-login-for-business — CONFIRMAR AO VIVO na 1ª conexão.

export function configLoginAds() {
  const appId = process.env.META_APP_ID;
  const configId = process.env.META_ADS_CONFIG_ID;
  const segredo = process.env.META_APP_SECRET || process.env.WHATSAPP_APP_SECRET;
  const modo: 'code' | 'token' = configId && CONFIGS_TOKEN_USUARIO.has(configId) ? 'token' : 'code';
  return { disponivel: !!(appId && configId && segredo), appId, configId, segredo, versao: META_ADS_VERSAO, modo };
}

// Configurações de "token de usuário": o FB.login do SDK JS devolve o código com um redirect_uri interno da Meta
// que não dá pra repetir na troca (erro "redirect_uri is identical"). Nelas o front pega o accessToken direto
// e o servidor troca por um token longo (60 dias) com grant_type=fb_exchange_token.
export const CONFIGS_TOKEN_USUARIO = new Set(['1508779874681076']);

export async function tokenLongo(curto: string, f: Fetch = fetch): Promise<string> {
  const c = configLoginAds();
  if (!c.appId || !c.segredo) throw new Error('Conexão com a Meta ainda não configurada na Atena.');
  if (!/^[A-Za-z0-9_\-]{20,2000}$/.test(curto)) throw new Error('Acesso da Meta inválido. Clique em conectar de novo.');
  const url = new URL(`${GRAPH}/${META_ADS_VERSAO}/oauth/access_token`);
  url.searchParams.set('grant_type', 'fb_exchange_token');
  url.searchParams.set('client_id', c.appId);
  url.searchParams.set('client_secret', c.segredo);
  url.searchParams.set('fb_exchange_token', curto);
  const r = await f(url);
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; error?: { message?: string } };
  if (!r.ok || !j.access_token) throw new Error(j.error?.message ?? 'A Meta não liberou o acesso.');
  return j.access_token;
}

export async function trocarCodigo(code: string, f: Fetch = fetch): Promise<string> {
  const c = configLoginAds();
  if (!c.appId || !c.segredo) throw new Error('Conexão com a Meta ainda não configurada na Atena.');
  if (!/^[A-Za-z0-9_\-#.]{10,2000}$/.test(code)) throw new Error('Código da Meta inválido. Clique em conectar de novo.');
  const url = new URL(`${GRAPH}/${META_ADS_VERSAO}/oauth/access_token`);
  url.searchParams.set('client_id', c.appId);
  url.searchParams.set('client_secret', c.segredo);
  url.searchParams.set('code', code);
  // Token de USUÁRIO vindo do FB.login (SDK JS) exige redirect_uri na troca: a Meta aceita vazio ou a URL da página.
  let r = await f(url);
  let j = (await r.json().catch(() => ({}))) as { access_token?: string; error?: { message?: string } };
  for (const ru of ['', 'https://atenasolution.com.br/trafego/conexoes', 'https://atenasolution.com.br/', 'https://www.atenasolution.com.br/']) {
    if (j.access_token || !/redirect_uri|domain|load URL/i.test(j.error?.message ?? '')) break;
    url.searchParams.set('redirect_uri', ru);
    r = await f(url);
    j = (await r.json().catch(() => ({}))) as typeof j;
  }
  if (!r.ok || !j.access_token) throw new Error(j.error?.message?.includes('expired') ? 'O código da Meta venceu (5 minutos). Clique em conectar de novo.' : j.error?.message ?? 'A Meta não liberou o acesso.');
  return j.access_token;
}

/** Quem é o dono do token (pra mostrar na tela). GET /me?fields=id,name */
export async function quemConectou(token: string, f: Fetch = fetch) {
  const { dados } = await graphGet<{ id: string; name?: string }>('me', { fields: 'id,name' }, token, f);
  return dados;
}
