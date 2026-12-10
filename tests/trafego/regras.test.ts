import { describe, expect, it } from 'vitest';
import { derivar, metricasDaMeta, somar, variacao, METRICAS_ZERO } from '@/lib/trafego/metricas';
import { avaliarRegras, limiteDaRegra, REGRAS_PADRAO, type Regra } from '@/lib/trafego/regras';
import { anomaliasDoDia, ritmoDaVerba, saudeDoCliente } from '@/lib/trafego/saude';
import type { LinhaDesempenho, Metricas } from '@/lib/trafego/tipos';

const m = (p: Partial<Metricas>): Metricas => ({ ...METRICAS_ZERO, ...p });
const anuncio = (id: string, p: Partial<Metricas>, extra: Partial<LinhaDesempenho> = {}): LinhaDesempenho => ({
  nivel: 'anuncio', id, nome: `Anúncio ${id}`, contaId: 'act_1', situacao: 'ativo', metricas: m(p), ...extra,
});

describe('métricas da Meta', () => {
  it('lê números em texto e escolhe o resultado pelo objetivo', () => {
    const linha = {
      spend: '120.50', impressions: '10000', reach: '4000', clicks: '300', inline_link_clicks: '200',
      actions: [
        { action_type: 'onsite_conversion.messaging_conversation_started_7d', value: '12' },
        { action_type: 'lead', value: '3' },
        { action_type: 'purchase', value: '2' },
        { action_type: 'omni_purchase', value: '2' },
      ],
      action_values: [{ action_type: 'purchase', value: '480.00' }],
    };
    const msg = metricasDaMeta(linha, 'mensagens');
    expect(msg).toMatchObject({ gasto: 120.5, impressoes: 10000, alcance: 4000, cliques: 200, mensagens: 12, leads: 3, compras: 2, receita: 480, resultados: 12 });
    expect(metricasDaMeta(linha, 'vendas').resultados).toBe(2); // não soma purchase + omni_purchase
    expect(metricasDaMeta(linha, 'leads').resultados).toBe(3);
  });
  it('linha vazia vira zero sem quebrar', () => {
    expect(metricasDaMeta({}, 'leads')).toEqual(METRICAS_ZERO);
  });
  it('deriva CTR, CPA, ROAS, frequência sem dividir por zero', () => {
    const d = derivar(m({ gasto: 100, impressoes: 20000, alcance: 8000, cliques: 200, resultados: 10, receita: 400 }));
    expect(d).toMatchObject({ ctr: 1, cpc: 0.5, cpm: 5, cpa: 10, roas: 4, frequencia: 2.5 });
    expect(derivar(METRICAS_ZERO)).toMatchObject({ ctr: 0, cpa: 0, roas: 0, frequencia: 0 });
  });
  it('soma e variação', () => {
    expect(somar([m({ gasto: 10 }), m({ gasto: 5.5 })]).gasto).toBe(15.5);
    expect(variacao(120, 100)).toBe(20);
    expect(variacao(0, 0)).toBe(0);
    expect(variacao(5, 0)).toBeNull();
  });
});

describe('regras automáticas', () => {
  const cliente = { metaCpa: 20, metaRoas: 3 };
  it('limite relativo à meta e regra sem meta é ignorada', () => {
    expect(limiteDaRegra(REGRAS_PADRAO[0], cliente)).toBe(30);
    expect(limiteDaRegra(REGRAS_PADRAO[0], {})).toBeNull();
    expect(avaliarRegras([anuncio('a', { gasto: 200, resultados: 2 })], REGRAS_PADRAO, {})).toEqual([]);
  });
  it('pausa CPA alto com gasto mínimo e calcula a economia por dia', () => {
    const s = avaliarRegras([anuncio('a', { gasto: 90, resultados: 2, impressoes: 9000, cliques: 100, alcance: 5000 })], REGRAS_PADRAO, cliente);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ acao: 'pausar', regraId: 'cpa-alto', alvoId: 'a', economiaDia: 30, gravidade: 'alta' });
    expect(s[0].motivo).toContain('R$ 45,00');
  });
  it('não decide com pouco gasto nem mexe em quem já está pausado', () => {
    expect(avaliarRegras([anuncio('a', { gasto: 20, resultados: 0 })], REGRAS_PADRAO, cliente)).toEqual([]);
    expect(avaliarRegras([anuncio('a', { gasto: 200, resultados: 1 }, { situacao: 'pausado' })], REGRAS_PADRAO, cliente)).toEqual([]);
  });
  it('gasto sem resultado só depois de 2× a meta de CPA', () => {
    const imp = { impressoes: 10000, cliques: 150, alcance: 6000 };
    expect(avaliarRegras([anuncio('a', { gasto: 39, ...imp })], REGRAS_PADRAO, cliente)).toEqual([]);
    const s = avaliarRegras([anuncio('a', { gasto: 41, ...imp })], REGRAS_PADRAO, cliente);
    expect(s[0]).toMatchObject({ regraId: 'gasto-sem-resultado', acao: 'pausar' });
  });
  it('pausar vence alerta no mesmo anúncio (uma sugestão por alvo)', () => {
    // CPA alto e CTR baixo ao mesmo tempo
    const s = avaliarRegras([anuncio('a', { gasto: 100, resultados: 2, impressoes: 50000, cliques: 100, alcance: 30000 })], REGRAS_PADRAO, cliente);
    expect(s).toHaveLength(1);
    expect(s[0].acao).toBe('pausar');
  });
  it('escalar orçamento quando ligada', () => {
    const regras: Regra[] = REGRAS_PADRAO.map((r) => (r.id === 'escalar' ? { ...r, ativa: true } : r));
    const conj: LinhaDesempenho = { nivel: 'conjunto', id: 'c1', nome: 'Conjunto 1', contaId: 'act_1', situacao: 'ativo', orcamentoDiario: 50,
      metricas: m({ gasto: 150, receita: 900, resultados: 6, compras: 6, impressoes: 20000, alcance: 12000, cliques: 400 }) };
    const s = avaliarRegras([conj], regras, cliente);
    expect(s[0]).toMatchObject({ acao: 'aumentar_orcamento', orcamentoAtual: 50, orcamentoNovo: 60 });
  });
  it('fadiga por frequência no conjunto', () => {
    const conj: LinhaDesempenho = { nivel: 'conjunto', id: 'c1', nome: 'C', contaId: 'act_1', situacao: 'ativo',
      metricas: m({ gasto: 80, resultados: 8, impressoes: 40000, alcance: 10000, cliques: 500 }) };
    expect(avaliarRegras([conj], REGRAS_PADRAO, cliente)[0]).toMatchObject({ regraId: 'fadiga', acao: 'alertar' });
  });
});

describe('saúde e anomalias', () => {
  it('ritmo da verba', () => {
    expect(ritmoDaVerba(1500, 3000, 15, 30)).toBe(1);
    expect(ritmoDaVerba(100, undefined, 15, 30)).toBeNull();
  });
  it('farol verde, vermelho e cinza', () => {
    const bom = m({ gasto: 1000, resultados: 80, impressoes: 100000, alcance: 50000, cliques: 1500 });
    expect(saudeDoCliente({ objetivo: 'mensagens', metaCpa: 15 }, bom, 1).farol).toBe('verde');
    const ruim = m({ gasto: 1000, resultados: 10, impressoes: 100000, alcance: 20000, cliques: 300 });
    const s = saudeDoCliente({ objetivo: 'mensagens', metaCpa: 15 }, ruim, 1.4);
    expect(s.farol).toBe('vermelho');
    expect(s.motivos.join(' ')).toMatch(/Frequência 5,0|Frequência 5.0/);
    expect(saudeDoCliente({ objetivo: 'leads' }, METRICAS_ZERO, null).farol).toBe('cinza');
  });
  it('detecta gasto disparado e conta que parou', () => {
    const hist = Array.from({ length: 14 }, () => m({ gasto: 100, resultados: 10 }));
    expect(anomaliasDoDia([...hist, m({ gasto: 260, resultados: 12 })]).map((a) => a.tipo)).toContain('gasto-disparou');
    expect(anomaliasDoDia([...hist, m({ gasto: 0 })]).map((a) => a.tipo)).toEqual(['parou-de-gastar']);
    expect(anomaliasDoDia([...hist, m({ gasto: 100, resultados: 4 })]).map((a) => a.tipo)).toEqual(['cpa-disparou']);
    expect(anomaliasDoDia([...hist, m({ gasto: 105, resultados: 10 })])).toEqual([]);
    expect(anomaliasDoDia(hist.slice(0, 5))).toEqual([]);
  });
});
