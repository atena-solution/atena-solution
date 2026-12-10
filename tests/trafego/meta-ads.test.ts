import { describe, expect, it } from 'vitest';
import { ehErroDeLimite, lerInsights, listarContas, situacaoDaConta, usoDosCabecalhos, ErroMeta } from '@/lib/integracoes/meta-ads';

function falso(respostas: unknown[], cabecalhos: Record<string, string> = {}) {
  const pedidos: URL[] = [];
  const f = (async (url: URL, init?: RequestInit) => {
    pedidos.push(url);
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer tk');
    const corpo = respostas.shift();
    const erro = corpo && typeof corpo === 'object' && 'error' in corpo;
    return new Response(JSON.stringify(corpo), { status: erro ? 400 : 200, headers: cabecalhos });
  }) as unknown as typeof fetch;
  return { f, pedidos };
}

describe('Meta Ads (leitura, fetch falso)', () => {
  it('lista contas seguindo a paginação e sem token na URL', async () => {
    const { f, pedidos } = falso([
      { data: [{ id: 'act_1', name: 'A', account_status: 1 }], paging: { cursors: { after: 'x' }, next: 'https://…' } },
      { data: [{ id: 'act_2', name: 'B', account_status: 3 }], paging: { cursors: { after: 'y' } } },
    ]);
    const contas = await listarContas('tk', f);
    expect(contas.map((c) => c.id)).toEqual(['act_1', 'act_2']);
    expect(pedidos[0].pathname).toBe('/v27.0/me/adaccounts');
    expect(pedidos[1].searchParams.get('after')).toBe('x');
    expect(pedidos[0].toString()).not.toContain('tk');
  });
  it('lê insights por anúncio e por dia, já normalizado', async () => {
    const { f, pedidos } = falso([
      { data: [{ ad_id: '9', ad_name: 'Vídeo 1', campaign_id: '5', adset_id: '7', date_start: '2026-12-08', spend: '50.00', impressions: '5000', reach: '3000', inline_link_clicks: '80', actions: [{ action_type: 'lead', value: '4' }] }] },
    ]);
    const linhas = await lerInsights('tk', { contaId: 'act_1', nivel: 'anuncio', periodo: { preset: 'last_7d' }, porDia: true }, 'leads', f);
    expect(linhas[0]).toMatchObject({ nivel: 'anuncio', id: '9', nome: 'Vídeo 1', campanhaId: '5', conjuntoId: '7', dia: '2026-12-08' });
    expect(linhas[0].metricas).toMatchObject({ gasto: 50, resultados: 4, cliques: 80 });
    const q = pedidos[0].searchParams;
    expect(pedidos[0].pathname).toBe('/v27.0/act_1/insights');
    expect(q.get('level')).toBe('ad');
    expect(q.get('time_increment')).toBe('1');
    expect(q.get('date_preset')).toBe('last_7d');
    expect(q.get('fields')).toContain('ad_name');
  });
  it('erro de limite vira ErroMeta marcado', async () => {
    const { f } = falso([{ error: { message: 'User request limit reached', code: 17, error_subcode: 2446079 } }]);
    await expect(listarContas('tk', f)).rejects.toMatchObject({ limite: true, codigo: 17 } satisfies Partial<ErroMeta>);
    expect(ehErroDeLimite(190)).toBe(false);
  });
  it('uso pelos cabeçalhos e situação da conta', () => {
    const h = new Headers({ 'x-business-use-case': JSON.stringify({ '123': [{ type: 'ads_insights', call_count: 40, total_cputime: 12, total_time: 80 }] }), 'x-ad-account-usage': '{"acc_id_util_pct":9.6}' });
    expect(usoDosCabecalhos(h)).toBe(80);
    expect(usoDosCabecalhos(new Headers())).toBe(0);
    expect(situacaoDaConta(1)).toBe('ativa');
    expect(situacaoDaConta(3)).toBe('pagamento');
    expect(situacaoDaConta(undefined)).toBe('desconhecida');
  });
});

describe('campos da conta (confirmado ao vivo 10/12/2026)', () => {
  it('leitura básica não pede `business`, que exige business_management', async () => {
    const { CAMPOS_CONTA } = await import('../../lib/integracoes/meta-ads');
    expect(CAMPOS_CONTA.split(',')).not.toContain('business');
  });

  it('pede o portfólio e, sem business_management (#100), lê de novo sem ele', async () => {
    const { listarContas } = await import('../../lib/integracoes/meta-ads');
    const pedidos: string[] = [];
    const f = (async (u: URL) => {
      const campos = new URL(String(u)).searchParams.get('fields') ?? '';
      pedidos.push(campos);
      if (campos.includes('business')) return new Response(JSON.stringify({ error: { message: 'sem permissão', code: 100 } }), { status: 400 });
      return new Response(JSON.stringify({ data: [{ id: 'act_1', name: 'CA 1' }] }), { status: 200 });
    }) as unknown as typeof fetch;
    const contas = await listarContas('t', f);
    expect(contas).toHaveLength(1);
    expect(pedidos[0]).toContain('business{id,name}');
    expect(pedidos[1]).not.toContain('business');
  });

  it('token de usuário do sistema: me/adaccounts recusa (#200) e as contas vêm de me/assigned_ad_accounts', async () => {
    const { listarContas } = await import('../../lib/integracoes/meta-ads');
    const caminhos: string[] = [];
    const f = (async (u: URL) => {
      const url = new URL(String(u));
      caminhos.push(url.pathname);
      if (url.pathname.endsWith('/me/adaccounts')) return new Response(JSON.stringify({ error: { message: 'Missing Permissions', code: 200 } }), { status: 403 });
      return new Response(JSON.stringify({ data: [{ id: 'act_9', name: 'Atena Solution', business: { id: '1', name: 'Atena' } }] }), { status: 200 });
    }) as unknown as typeof fetch;
    const contas = await listarContas('t', f);
    expect(contas[0].id).toBe('act_9');
    expect(caminhos.at(-1)).toMatch(/assigned_ad_accounts$/);
  });

  it('com business_management traz o portfólio de cada conta', async () => {
    const { listarContas } = await import('../../lib/integracoes/meta-ads');
    const f = (async () => new Response(JSON.stringify({ data: [{ id: 'act_1', name: 'CA 1', business: { id: '55', name: 'Clínica Luz' } }] }), { status: 200 })) as unknown as typeof fetch;
    const [c] = await listarContas('t', f);
    expect(c.business).toEqual({ id: '55', name: 'Clínica Luz' });
  });
});

describe('trocarCodigo (token de usuário pede redirect_uri)', () => {
  it('repete com redirect_uri vazio quando a Meta reclama do redirect_uri', async () => {
    process.env.META_APP_ID = '1'; process.env.META_ADS_CONFIG_ID = '2'; process.env.META_APP_SECRET = 's';
    const { trocarCodigo } = await import('@/lib/integracoes/meta-ads');
    const urls: string[] = [];
    const f = (async (u: URL) => {
      urls.push(String(u));
      if (!u.searchParams.has('redirect_uri')) return new Response(JSON.stringify({ error: { message: 'Error validating verification code. Please make sure your redirect_uri is identical' } }), { status: 400 });
      return new Response(JSON.stringify({ access_token: 'USR' }), { status: 200 });
    }) as unknown as typeof fetch;
    expect(await trocarCodigo('codigo_de_teste_123', f)).toBe('USR');
    expect(urls).toHaveLength(2);
    expect(new URL(urls[1]).searchParams.get('redirect_uri')).toBe('');
  });
});

describe('tokenLongo (config de token de usuário)', () => {
  it('troca o token curto por um longo com fb_exchange_token', async () => {
    process.env.META_APP_ID = '1'; process.env.META_ADS_CONFIG_ID = '1508779874681076'; process.env.META_APP_SECRET = 's';
    const { tokenLongo, configLoginAds } = await import('@/lib/integracoes/meta-ads');
    expect(configLoginAds().modo).toBe('token');
    let pedido: URL | undefined;
    const f = (async (u: URL) => { pedido = u; return new Response(JSON.stringify({ access_token: 'LONGO' }), { status: 200 }); }) as unknown as typeof fetch;
    expect(await tokenLongo('EAAcurto_token_de_teste_123', f)).toBe('LONGO');
    expect(pedido!.searchParams.get('grant_type')).toBe('fb_exchange_token');
    expect(pedido!.searchParams.get('fb_exchange_token')).toBe('EAAcurto_token_de_teste_123');
    process.env.META_ADS_CONFIG_ID = '4832790080285238';
    expect(configLoginAds().modo).toBe('code');
  });
});
