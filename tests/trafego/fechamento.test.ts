import { describe, expect, it } from 'vitest';
import { alertaFechamento, cpaDeFechamento, montarCentral } from '@/lib/trafego/central';
import { REGRAS_PADRAO } from '@/lib/trafego/regras';
import { dadosDemo } from '@/lib/trafego/simulado';
import { lerFechamentos, validarCliente } from '@/lib/trafego/servico';

const agora = () => new Date('2026-12-11T12:00:00Z');
const novoId = () => 'cli_x';

describe('CPA por cliente fechado', () => {
  it('guarda meta e fechados do mês, mantém outros meses e apaga o mês vazio', () => {
    const atual = validarCliente({ nome: 'LB', metaCustoFechamento: '300' as unknown as number, fechamentos: { '2026-11': 4 } }, null, agora(), novoId);
    expect(atual).toMatchObject({ metaCustoFechamento: 300, fechamentos: { '2026-11': 4 } });
    const ed = validarCliente({ id: 'cli_x', nome: 'LB', fechamentos: { '2026-12': '3' as unknown as number, '2026-13': 9, lixo: 1 } as Record<string, number> }, atual, agora(), novoId);
    expect(ed.fechamentos).toEqual({ '2026-11': 4, '2026-12': 3 });
    expect(lerFechamentos({ '2026-11': '' }, { '2026-11': 4 })).toEqual({});
    expect(lerFechamentos({ '2026-12': -1 })).toEqual({});
  });
  it('calcula e alerta', () => {
    expect(cpaDeFechamento(1200, 300, 3)).toEqual({ meta: 300, fechados: 3, custo: 400 });
    expect(alertaFechamento(cpaDeFechamento(1200, 300, 3), 1200)).toMatchObject({ gravidade: 'media', texto: expect.stringContaining('R$ 400,00') });
    expect(alertaFechamento(cpaDeFechamento(1200, 300, 2), 1200)?.gravidade).toBe('alta');
    expect(alertaFechamento(cpaDeFechamento(1200, 300, 5), 1200)).toBeNull();
    expect(alertaFechamento(cpaDeFechamento(1200, 300, 0), 1200)).toMatchObject({ titulo: 'Nenhum cliente fechado no mês', gravidade: 'alta' });
    expect(alertaFechamento(cpaDeFechamento(1200, 300, undefined), 1200)).toMatchObject({ titulo: 'Informe os clientes fechados', gravidade: 'baixa' });
    expect(alertaFechamento(cpaDeFechamento(200, 300, undefined), 200)).toBeNull();
  });
  it('entra no cartão e na lista da Central', () => {
    const dados = dadosDemo('2026-12-09');
    dados[0] = { ...dados[0], cliente: { ...dados[0].cliente, metaCustoFechamento: 1, fechamentos: { '2026-12': 1 } } };
    const c = montarCentral(dados, REGRAS_PADRAO, '2026-12-09');
    const cartao = c.clientes.find((x) => x.id === dados[0].cliente.id)!;
    expect(cartao.fechamento?.fechados).toBe(1);
    expect(cartao.fechamento?.custo).toBeCloseTo(cartao.mes.gasto, 1);
    expect(c.acoes.some((a) => a.tipo === 'fechamento' && a.clienteId === cartao.id)).toBe(true);
    expect(c.clientes.filter((x) => x.fechamento).length).toBe(1);
  });
});
