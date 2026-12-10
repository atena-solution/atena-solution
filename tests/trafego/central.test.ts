import { describe, expect, it } from 'vitest';
import { montarCentral } from '@/lib/trafego/central';
import { REGRAS_PADRAO } from '@/lib/trafego/regras';
import { dadosDemo } from '@/lib/trafego/simulado';

describe('Central da agência (dados demo)', () => {
  const c = montarCentral(dadosDemo('2026-12-09'), REGRAS_PADRAO, '2026-12-09');
  it('monta um cartão por cliente, pior primeiro', () => {
    expect(c.clientes).toHaveLength(6);
    const ordem = { vermelho: 0, amarelo: 1, verde: 2, cinza: 3 };
    const farois = c.clientes.map((x) => ordem[x.saude.farol]);
    expect([...farois].sort((a, b) => a - b)).toEqual(farois);
  });
  it('soma o mês só com dias de dezembro', () => {
    const soma = c.clientes.reduce((t, x) => t + x.mes.gasto, 0);
    expect(c.kpis.gastoMes).toBeCloseTo(soma, 1);
    expect(c.clientes[0].serie.length).toBe(30);
  });
  it('acha os eventos plantados: conta parada com pagamento, gasto disparado, anúncio sem resultado', () => {
    const textos = c.acoes.map((a) => `${a.clienteNome}|${a.tipo}|${a.titulo}`);
    expect(textos.some((t) => t.startsWith('Casa Morada Imóveis|conta'))).toBe(true);
    expect(textos.some((t) => t.startsWith('Casa Morada Imóveis|anomalia|Conta parou'))).toBe(true);
    expect(textos.some((t) => t.startsWith('Vértice Calçados|anomalia|Gasto disparou'))).toBe(true);
    expect(textos.some((t) => t.includes('Pausar Implante formulário'))).toBe(true);
    expect(c.kpis.economiaDiaSugerida).toBeGreaterThan(0);
    expect(c.acoes[0].gravidade).toBe('alta');
  });
  it('cliente desativado não gera sugestão', () => {
    const dados = dadosDemo('2026-12-09').map((d) => ({ ...d, cliente: { ...d.cliente, ativo: false } }));
    expect(montarCentral(dados, REGRAS_PADRAO, '2026-12-09').acoes.filter((a) => a.tipo !== 'conta')).toEqual([]);
  });
});
