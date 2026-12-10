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

export async function listarContas(token: string, f: Fetch = fetch): Promise<ContaMetaBruta[]> {
  return todasAsPaginas<ContaMetaBruta>('me/adaccounts', { fields: CAMPOS_CONTA, limit: '100' }, token, f);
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
