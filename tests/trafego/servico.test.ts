import { beforeEach, describe, expect, it } from 'vitest';
import { BancoMemoria } from '@/lib/dados/banco';
import { repoTrafego } from '@/lib/trafego/repo';
import { lerNumero, apagarCliente, associarConta, centralDaEmpresa, conectarMeta, desconectar, limparCache, salvarCliente, validarCliente, type DepsTrafego } from '@/lib/trafego/servico';
import { diasCompletos, janelaDaCentral } from '@/lib/trafego/leitura';
import { lerEstrutura, situacaoDoStatus } from '@/lib/integracoes/meta-ads';
import { METRICAS_ZERO } from '@/lib/trafego/metricas';

const HOJE = '2026-12-10';
const agora = () => new Date('2026-12-10T15:00:00Z');

/** Meta de mentira, com os formatos confirmados ao vivo em 10/12/2026. */
function metaFalsa(chamadas: string[] = []) {
  return (async (entrada: URL | RequestInfo) => {
    const u = new URL(String(entrada));
    const caminho = u.pathname.replace(/^\/v\d+\.\d+\//, '');
    chamadas.push(`${caminho}?${u.searchParams.get('level') ?? ''}`);
    const json = (d: unknown) => new Response(JSON.stringify(d), { status: 200, headers: { 'content-type': 'application/json' } });
    if (caminho === 'oauth/access_token') return u.searchParams.get('code') === 'CODIGO-BOM' ? json({ access_token: 'EAA-TESTE' }) : new Response(JSON.stringify({ error: { message: 'code has expired' } }), { status: 400 });
    if (caminho === 'me') return json({ id: '777', name: 'Usuário do sistema' });
    if (caminho === 'me/adaccounts') return json({ data: [{ id: 'act_1', account_id: '1', name: 'CA Luz', account_status: 1, currency: 'BRL', timezone_name: 'America/Sao_Paulo' }, { id: 'act_2', account_id: '2', name: 'CA Topetes', account_status: 3, currency: 'BRL' }] });
    if (caminho.endsWith('/ads')) return json({ data: [{ id: 'ad1', effective_status: 'ACTIVE' }, { id: 'ad2', effective_status: 'CAMPAIGN_PAUSED' }] });
    if (caminho.endsWith('/adsets')) return json({ data: [{ id: 'cj1', effective_status: 'ACTIVE', daily_budget: '1000' }, { id: 'cj2', effective_status: 'ACTIVE', daily_budget: '0' }] });
    if (caminho.endsWith('/insights')) {
      const nivel = u.searchParams.get('level');
      if (nivel === 'account') return json({ data: [{ date_start: '2026-12-08', spend: '100.50', impressions: '5000', reach: '4000', clicks: '90', inline_link_clicks: '60', actions: [{ action_type: 'lead', value: '4' }] }, { date_start: '2026-12-10', spend: '20', impressions: '900', reach: '800', clicks: '10', actions: [] }] });
      if (nivel === 'ad') return json({ data: [{ ad_id: 'ad1', ad_name: 'Vídeo 1', adset_id: 'cj1', campaign_id: 'c1', spend: '90', impressions: '4000', reach: '3500', clicks: '50', actions: [] }, { ad_id: 'ad2', ad_name: 'Pausado', adset_id: 'cj1', campaign_id: 'c1', spend: '90', impressions: '4000', clicks: '50', actions: [] }] });
      if (nivel === 'adset') return json({ data: [{ adset_id: 'cj1', adset_name: 'Público', campaign_id: 'c1', spend: '150', impressions: '6000', reach: '5000', clicks: '70', actions: [{ action_type: 'lead', value: '4' }] }] });
    }
    return new Response(JSON.stringify({ error: { message: `rota inesperada ${caminho}`, code: 100 } }), { status: 400 });
  }) as typeof fetch;
}

function deps(over: Partial<DepsTrafego> = {}): DepsTrafego {
  return { f: metaFalsa(), cifrar: (t) => `cif:${t}`, decifrar: (t) => t.replace(/^cif:/, ''), agora, simulado: false, ...over };
}

let b: BancoMemoria;
let repo: ReturnType<typeof repoTrafego>;
let n = 0;
const novoId = () => `cli_${++n}`;

beforeEach(() => {
  b = new BancoMemoria();
  repo = repoTrafego(b, 'agencia1');
  limparCache('agencia1');
  process.env.META_APP_ID = 'app';
  process.env.META_APP_SECRET = 'segredo';
});

describe('meta-ads: estrutura e status (confirmado ao vivo)', () => {
  it('effective_status vira situação', () => {
    expect(situacaoDoStatus('ACTIVE')).toBe('ativo');
    expect(situacaoDoStatus('ADSET_PAUSED')).toBe('pausado');
    expect(situacaoDoStatus('CAMPAIGN_PAUSED')).toBe('pausado');
    expect(situacaoDoStatus('DISAPPROVED')).toBe('outro');
  });
  it('daily_budget vem em centavos; "0" = sem orçamento no conjunto', async () => {
    const e = await lerEstrutura('t', 'act_1', metaFalsa());
    expect(e.conjuntos.get('cj1')).toEqual({ situacao: 'ativo', orcamentoDiario: 10 });
    expect(e.conjuntos.get('cj2')).toEqual({ situacao: 'ativo' });
    expect(e.anuncios.get('ad2')?.situacao).toBe('pausado');
  });
});

describe('leitura', () => {
  it('preenche com zero os dias que a Meta não manda', () => {
    const d = diasCompletos([{ dia: '2026-12-02', metricas: { ...METRICAS_ZERO, gasto: 5 } }, { dia: '2026-12-02', metricas: { ...METRICAS_ZERO, gasto: 3 } }], '2026-12-01', '2026-12-03');
    expect(d.map((x) => [x.dia, x.metricas.gasto])).toEqual([['2026-12-01', 0], ['2026-12-02', 8], ['2026-12-03', 0]]);
  });
  it('janela = 1º do mês − 21 dias até hoje', () => {
    expect(janelaDaCentral(HOJE)).toEqual({ desde: '2026-11-10', ate: HOJE });
  });
});

describe('clientes', () => {
  it('valida nome, objetivo e números em formato brasileiro', () => {
    expect(() => validarCliente({ nome: '  ' }, null, agora(), novoId)).toThrow(/nome/);
    const c = validarCliente({ nome: 'Clínica Luz', objetivo: 'leads', metaCpa: '25,50' as unknown as number, verbaMensal: '3.000' as unknown as number, whatsappRelatorio: '(11) 99999-0000' }, null, agora(), novoId);
    expect(c).toMatchObject({ nome: 'Clínica Luz', objetivo: 'leads', metaCpa: 25.5, verbaMensal: 3000, whatsappRelatorio: '11999990000', ativo: true });
    expect(validarCliente({ nome: 'X', objetivo: 'hack' as never }, null, agora(), novoId).objetivo).toBe('mensagens');
    expect(['25.5', '25,50', '3.000', '1.234,56', 'R$ 40', 12].map(lerNumero)).toEqual([25.5, 25.5, 3000, 1234.56, 40, 12]);
  });
  it('apagar cliente solta as contas dele', async () => {
    const c = await salvarCliente(repo, { nome: 'Luz' }, deps(), novoId);
    await conectarMeta(repo, { code: 'CODIGO-BOM', uid: 'u1' }, deps());
    await associarConta(repo, 'meta_1', c.id);
    await apagarCliente(repo, c.id);
    expect((await repo.conta('meta_1'))?.clienteId).toBe('');
  });
});

describe('conexão com a Meta', () => {
  it('troca o código, guarda o token CIFRADO fora da conexão e traz as contas', async () => {
    const r = await conectarMeta(repo, { code: 'CODIGO-BOM', uid: 'u1' }, deps());
    expect(r.contas).toBe(2);
    const conexao = await repo.conexao('meta_777');
    expect(conexao).toMatchObject({ nome: 'Usuário do sistema', contas: 2, conectadoPor: 'u1' });
    expect(JSON.stringify(conexao)).not.toContain('EAA-TESTE');
    expect(await repo.tokenCifrado('meta_777')).toBe('cif:EAA-TESTE');
    expect((await repo.conta('meta_2'))?.situacao).toBe('pagamento');
  });
  it('reconectar mantém o cliente que já estava na conta', async () => {
    const c = await salvarCliente(repo, { nome: 'Luz' }, deps(), novoId);
    await conectarMeta(repo, { code: 'CODIGO-BOM', uid: 'u1' }, deps());
    await associarConta(repo, 'meta_1', c.id);
    await conectarMeta(repo, { code: 'CODIGO-BOM', uid: 'u1' }, deps());
    expect((await repo.conta('meta_1'))?.clienteId).toBe(c.id);
  });
  it('código vencido vira mensagem clara', async () => {
    await expect(conectarMeta(repo, { code: 'CODIGO-VELHO', uid: 'u1' }, deps())).rejects.toThrow(/venceu/);
  });
  it('desconectar apaga o token e solta a conexão das contas', async () => {
    await conectarMeta(repo, { code: 'CODIGO-BOM', uid: 'u1' }, deps());
    await desconectar(repo, 'meta_777');
    expect(await repo.tokenCifrado('meta_777')).toBeNull();
    expect((await repo.conta('meta_1'))?.conexaoId).toBe('');
  });
  it('modo simulado não chama a Meta', async () => {
    const chamadas: string[] = [];
    await conectarMeta(repo, { code: 'x', uid: 'u1' }, deps({ simulado: true, f: metaFalsa(chamadas) }));
    expect(chamadas).toEqual([]);
    expect((await repo.contas()).length).toBe(3);
  });
});

describe('Central', () => {
  it('sem conta ligada a cliente → demonstração', async () => {
    const r = await centralDaEmpresa(repo, { papel: 'dono', uid: 'u1' }, HOJE, deps());
    expect(r.demo).toBe(true);
  });

  it('com conta ligada → lê a Meta (só GET), soma e pula anúncio pausado nas regras', async () => {
    const c = await salvarCliente(repo, { nome: 'Luz', objetivo: 'leads', metaCpa: 10, verbaMensal: 3000 }, deps(), novoId);
    await conectarMeta(repo, { code: 'CODIGO-BOM', uid: 'u1' }, deps());
    await associarConta(repo, 'meta_1', c.id);
    const chamadas: string[] = [];
    const r = await centralDaEmpresa(repo, { papel: 'dono', uid: 'u1' }, HOJE, deps({ f: metaFalsa(chamadas) }));
    expect(r.demo).toBe(false);
    expect(r.falhas).toEqual([]);
    expect(r.central.kpis.gastoMes).toBeCloseTo(120.5);
    const serie = r.central.clientes[0].serie;
    expect(serie.length).toBe(30); // últimos 30 dias, dias sem gasto com zero
    expect(serie.find((s) => s.dia === '2026-12-09')?.gasto).toBe(0);
    const alvos = r.central.clientes[0].sugestoes.map((s) => s.alvoId);
    expect(alvos).toContain('ad1');
    expect(alvos).not.toContain('ad2'); // pausado
    expect(chamadas.length).toBe(5);
    // 2ª vez vem do cache (sem chamar a Meta)
    await centralDaEmpresa(repo, { papel: 'dono', uid: 'u1' }, HOJE, deps({ f: metaFalsa(chamadas) }));
    expect(chamadas.length).toBe(5);
  });

  it('conta sem token não derruba a Central: vira falha listada', async () => {
    const c = await salvarCliente(repo, { nome: 'Luz' }, deps(), novoId);
    await conectarMeta(repo, { code: 'CODIGO-BOM', uid: 'u1' }, deps());
    await associarConta(repo, 'meta_1', c.id);
    await repo.apagarConexao('meta_777');
    const r = await centralDaEmpresa(repo, { papel: 'dono', uid: 'u1' }, HOJE, deps(), true);
    expect(r.falhas[0]).toMatchObject({ conta: 'CA Luz' });
  });

  it('gestor vê só os clientes dele, inclusive nos totais', async () => {
    const a = await salvarCliente(repo, { nome: 'Luz', responsaveis: ['g1'] }, deps(), novoId);
    const z = await salvarCliente(repo, { nome: 'Topetes', responsaveis: ['g2'] }, deps(), novoId);
    await conectarMeta(repo, { code: 'CODIGO-BOM', uid: 'u1' }, deps());
    await associarConta(repo, 'meta_1', a.id);
    await associarConta(repo, 'meta_2', z.id);
    const dono = await centralDaEmpresa(repo, { papel: 'dono', uid: 'u1' }, HOJE, deps());
    const gestor = await centralDaEmpresa(repo, { papel: 'gestor', uid: 'g1' }, HOJE, deps());
    expect(dono.central.clientes.map((c) => c.nome).sort()).toEqual(['Luz', 'Topetes']);
    expect(gestor.central.clientes.map((c) => c.nome)).toEqual(['Luz']);
    expect(gestor.central.kpis.gastoMes).toBeCloseTo(dono.central.kpis.gastoMes / 2);
  });
});
