// Monta a CENTRAL da agência (visão de todos os clientes) a partir do que está guardado. Pura.

import { derivar, somar, variacao } from './metricas';
import { avaliarRegras, type Regra, type Sugestao } from './regras';
import { anomaliasDoDia, ritmoDaVerba, saudeDoCliente, type Anomalia, type Saude } from './saude';
import type { ClienteTrafego, ContaAnuncio, LinhaDesempenho, Metricas, MetricasDerivadas, Plataforma } from './tipos';

export interface DadosCliente {
  cliente: ClienteTrafego;
  contas: Pick<ContaAnuncio, 'plataforma' | 'situacao' | 'nome'>[];
  /** Métricas por dia (AAAA-MM-DD), em ordem, cobrindo pelo menos o mês atual + 14 dias. */
  dias: { dia: string; metricas: Metricas }[];
  /** Linhas de conjunto/anúncio somadas na janela das regras. */
  linhas: LinhaDesempenho[];
}

export interface CartaoCliente {
  id: string;
  nome: string;
  segmento?: string;
  objetivo: ClienteTrafego['objetivo'];
  plataformas: Plataforma[];
  contaComProblema?: string;
  saude: Saude;
  mes: MetricasDerivadas;
  verbaMensal?: number;
  ritmo: number | null;
  metaCpa?: number;
  metaRoas?: number;
  /** CPA de fechamento do mês: gasto ÷ clientes fechados informados. */
  fechamento?: { meta?: number; fechados: number | null; custo: number | null };
  /** Variação do custo por resultado: últimos 7 dias × 7 anteriores (%). */
  variacaoCpa: number | null;
  variacaoResultados: number | null;
  serie: { dia: string; gasto: number; resultados: number }[];
  sugestoes: Sugestao[];
  anomalias: Anomalia[];
}

export interface ItemAcao {
  clienteId: string;
  clienteNome: string;
  tipo: 'sugestao' | 'anomalia' | 'conta' | 'fechamento';
  titulo: string;
  texto: string;
  gravidade: 'alta' | 'media' | 'baixa';
  economiaDia?: number;
  acao?: Sugestao['acao'];
}

export interface Central {
  hoje: string;
  kpis: {
    gastoMes: number;
    verbaMes: number;
    resultadosMes: number;
    receitaMes: number;
    cpaMedio: number;
    economiaDiaSugerida: number;
    alertas: number;
    clientes: number;
    variacaoGasto: number | null;
  };
  serie: { dia: string; gasto: number; resultados: number }[];
  acoes: ItemAcao[];
  clientes: CartaoCliente[];
}

const ORDEM_FAROL = { vermelho: 0, amarelo: 1, verde: 2, cinza: 3 };

export function montarCentral(lista: DadosCliente[], regras: Regra[], hoje: string): Central {
  const [ano, mes, diaHoje] = hoje.split('-').map(Number);
  const diasNoMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const prefixoMes = hoje.slice(0, 7);

  const cartoes: CartaoCliente[] = lista.map(({ cliente, contas, dias, linhas }) => {
    const ate = dias.filter((d) => d.dia <= hoje);
    const doMes = ate.filter((d) => d.dia.startsWith(prefixoMes)).map((d) => d.metricas);
    const mesSoma = somar(doMes);
    const ritmo = ritmoDaVerba(mesSoma.gasto, cliente.verbaMensal, diaHoje, diasNoMes);
    const ult7 = derivar(somar(ate.slice(-7).map((d) => d.metricas)));
    const ant7 = derivar(somar(ate.slice(-14, -7).map((d) => d.metricas)));
    const problema = contas.find((c) => c.situacao !== 'ativa');
    const saude = saudeDoCliente(cliente, mesSoma, ritmo);
    if (problema && saude.farol === 'verde') {
      saude.farol = 'amarelo';
      saude.nota = Math.min(saude.nota, 69);
    }
    return {
      id: cliente.id,
      nome: cliente.nome,
      segmento: cliente.segmento,
      objetivo: cliente.objetivo,
      plataformas: [...new Set(contas.map((c) => c.plataforma))],
      contaComProblema: problema ? `${problema.nome}: ${problema.situacao === 'pagamento' ? 'pagamento pendente' : problema.situacao}` : undefined,
      saude,
      mes: derivar(mesSoma),
      verbaMensal: cliente.verbaMensal,
      ritmo,
      metaCpa: cliente.metaCpa,
      metaRoas: cliente.metaRoas,
      ...(cliente.metaCustoFechamento || cliente.fechamentos?.[prefixoMes] !== undefined ? { fechamento: cpaDeFechamento(mesSoma.gasto, cliente.metaCustoFechamento, cliente.fechamentos?.[prefixoMes]) } : {}),
      variacaoCpa: ult7.cpa && ant7.cpa ? variacao(ult7.cpa, ant7.cpa) : null,
      variacaoResultados: variacao(ult7.resultados, ant7.resultados),
      serie: ate.slice(-30).map((d) => ({ dia: d.dia, gasto: d.metricas.gasto, resultados: d.metricas.resultados })),
      sugestoes: cliente.ativo ? avaliarRegras(linhas, regras, cliente) : [],
      anomalias: cliente.ativo ? anomaliasDoDia(ate.map((d) => d.metricas)) : [],
    };
  });

  cartoes.sort((a, b) => ORDEM_FAROL[a.saude.farol] - ORDEM_FAROL[b.saude.farol] || a.saude.nota - b.saude.nota);

  const acoes: ItemAcao[] = [];
  for (const c of cartoes) {
    if (c.contaComProblema) acoes.push({ clienteId: c.id, clienteNome: c.nome, tipo: 'conta', titulo: 'Conta com problema', texto: c.contaComProblema, gravidade: 'alta' });
    const f = alertaFechamento(c.fechamento, c.mes.gasto);
    if (f) acoes.push({ clienteId: c.id, clienteNome: c.nome, tipo: 'fechamento', ...f });
    for (const a of c.anomalias) acoes.push({ clienteId: c.id, clienteNome: c.nome, tipo: 'anomalia', titulo: TITULO_ANOMALIA[a.tipo], texto: a.texto, gravidade: a.gravidade });
    for (const s of c.sugestoes)
      acoes.push({ clienteId: c.id, clienteNome: c.nome, tipo: 'sugestao', titulo: `${VERBO[s.acao]} ${s.alvoNome}`, texto: s.motivo, gravidade: s.gravidade, economiaDia: s.economiaDia, acao: s.acao });
  }
  const pesoG = { alta: 0, media: 1, baixa: 2 };
  acoes.sort((a, b) => pesoG[a.gravidade] - pesoG[b.gravidade] || (b.economiaDia ?? 0) - (a.economiaDia ?? 0));

  // Série da agência (soma por dia dos últimos 30).
  const porDia = new Map<string, { gasto: number; resultados: number }>();
  for (const c of cartoes) for (const p of c.serie) {
    const t = porDia.get(p.dia) ?? { gasto: 0, resultados: 0 };
    t.gasto += p.gasto;
    t.resultados += p.resultados;
    porDia.set(p.dia, t);
  }
  const serie = [...porDia.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([dia, v]) => ({ dia, gasto: Math.round(v.gasto * 100) / 100, resultados: v.resultados }));
  const g7 = serie.slice(-7).reduce((t, d) => t + d.gasto, 0);
  const g7a = serie.slice(-14, -7).reduce((t, d) => t + d.gasto, 0);

  const totalMes = somar(cartoes.map((c) => c.mes));
  return {
    hoje,
    kpis: {
      gastoMes: Math.round(totalMes.gasto * 100) / 100,
      verbaMes: cartoes.reduce((t, c) => t + (c.verbaMensal ?? 0), 0),
      resultadosMes: totalMes.resultados,
      receitaMes: Math.round(totalMes.receita * 100) / 100,
      cpaMedio: derivar(totalMes).cpa,
      economiaDiaSugerida: Math.round(acoes.reduce((t, a) => t + (a.economiaDia ?? 0), 0) * 100) / 100,
      alertas: acoes.filter((a) => a.gravidade === 'alta').length,
      clientes: cartoes.length,
      variacaoGasto: variacao(g7, g7a),
    },
    serie,
    acoes,
    clientes: cartoes,
  };
}

const TITULO_ANOMALIA: Record<Anomalia['tipo'], string> = {
  'gasto-disparou': 'Gasto disparou hoje',
  'parou-de-gastar': 'Conta parou de gastar',
  'cpa-disparou': 'Custo por resultado dobrou',
};
const VERBO: Record<Sugestao['acao'], string> = {
  pausar: 'Pausar',
  alertar: 'Olhar',
  reduzir_orcamento: 'Reduzir verba de',
  aumentar_orcamento: 'Escalar',
};

const brl = (n: number) => `R$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function cpaDeFechamento(gastoMes: number, meta: number | undefined, fechados: number | undefined): NonNullable<CartaoCliente['fechamento']> {
  const n = fechados ?? null;
  return { ...(meta ? { meta } : {}), fechados: n, custo: n && n > 0 ? Math.round((gastoMes / n) * 100) / 100 : null };
}

/** Alerta do CPA de fechamento: acima da meta, ou já gastou a meta inteira sem fechar ninguém. */
export function alertaFechamento(f: CartaoCliente['fechamento'], gastoMes: number): Pick<ItemAcao, 'titulo' | 'texto' | 'gravidade'> | null {
  if (!f?.meta) return null;
  if (f.custo !== null && f.custo > f.meta)
    return { titulo: 'CPA de fechamento acima da meta', texto: `${brl(f.custo)} por cliente fechado (${f.fechados} no mês), meta ${brl(f.meta)}`, gravidade: f.custo > f.meta * 1.5 ? 'alta' : 'media' };
  if (!f.fechados && gastoMes > f.meta)
    return { titulo: f.fechados === 0 ? 'Nenhum cliente fechado no mês' : 'Informe os clientes fechados', texto: `Já gastou ${brl(gastoMes)} no mês${f.fechados === 0 ? ' sem fechar ninguém' : ''}; a meta é ${brl(f.meta)} por cliente fechado`, gravidade: f.fechados === 0 ? 'alta' : 'baixa' };
  return null;
}
