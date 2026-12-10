// Normaliza a resposta do Insights da Meta para Metricas e calcula as derivadas.
// Doc oficial (conferida em 09/12/2026): https://developers.facebook.com/docs/marketing-api/insights
// A Meta devolve números como TEXTO ("12.34") e as conversões em `actions` / `action_values`
// (lista de { action_type, value }). CONFIRMAR AO VIVO os action_type de cada conta.

import type { ClienteTrafego, Metricas, MetricasDerivadas } from './tipos';

export const METRICAS_ZERO: Metricas = { gasto: 0, impressoes: 0, alcance: 0, cliques: 0, resultados: 0, receita: 0, mensagens: 0, leads: 0, compras: 0 };

/** Tipos de ação que contam como cada resultado. O primeiro que existir na linha vence (evita contar em dobro). */
export const TIPOS_ACAO = {
  mensagens: ['onsite_conversion.messaging_conversation_started_7d', 'onsite_conversion.total_messaging_connection'],
  leads: ['lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead'],
  compras: ['purchase', 'omni_purchase', 'offsite_conversion.fb_pixel_purchase', 'onsite_web_purchase'],
} as const;

export interface AcaoMeta {
  action_type: string;
  value: string | number;
}

export interface LinhaInsightsMeta {
  spend?: string;
  impressions?: string;
  reach?: string;
  clicks?: string;
  inline_link_clicks?: string;
  actions?: AcaoMeta[];
  action_values?: AcaoMeta[];
  [k: string]: unknown;
}

export function numero(v: unknown): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : 0;
}

/** Valor do primeiro action_type da lista que aparecer. */
export function valorAcao(acoes: AcaoMeta[] | undefined, tipos: readonly string[]): number {
  if (!acoes?.length) return 0;
  for (const t of tipos) {
    const a = acoes.find((x) => x.action_type === t);
    if (a) return numero(a.value);
  }
  return 0;
}

export function resultadoDoObjetivo(m: Pick<Metricas, 'mensagens' | 'leads' | 'compras' | 'cliques' | 'alcance'>, objetivo: ClienteTrafego['objetivo']): number {
  switch (objetivo) {
    case 'mensagens':
      return m.mensagens;
    case 'leads':
      return m.leads;
    case 'vendas':
      return m.compras;
    case 'trafego':
      return m.cliques;
    case 'alcance':
      return m.alcance;
  }
}

export function metricasDaMeta(linha: LinhaInsightsMeta, objetivo: ClienteTrafego['objetivo']): Metricas {
  const mensagens = valorAcao(linha.actions, TIPOS_ACAO.mensagens);
  const leads = valorAcao(linha.actions, TIPOS_ACAO.leads);
  const compras = valorAcao(linha.actions, TIPOS_ACAO.compras);
  const cliques = numero(linha.inline_link_clicks ?? linha.clicks);
  const alcance = numero(linha.reach);
  const base = { mensagens, leads, compras, cliques, alcance };
  return {
    gasto: numero(linha.spend),
    impressoes: numero(linha.impressions),
    alcance,
    cliques,
    mensagens,
    leads,
    compras,
    receita: valorAcao(linha.action_values, TIPOS_ACAO.compras),
    resultados: resultadoDoObjetivo(base, objetivo),
  };
}

export function somar(lista: Metricas[]): Metricas {
  return lista.reduce<Metricas>(
    (t, m) => ({
      gasto: t.gasto + m.gasto,
      impressoes: t.impressoes + m.impressoes,
      // Alcance não soma de verdade (pessoas repetem); a soma é um teto, usada só como aproximação.
      alcance: t.alcance + m.alcance,
      cliques: t.cliques + m.cliques,
      resultados: t.resultados + m.resultados,
      receita: t.receita + m.receita,
      mensagens: t.mensagens + m.mensagens,
      leads: t.leads + m.leads,
      compras: t.compras + m.compras,
    }),
    { ...METRICAS_ZERO },
  );
}

const div = (a: number, b: number) => (b > 0 ? a / b : 0);
const r2 = (n: number) => Math.round(n * 100) / 100;

export function derivar(m: Metricas): MetricasDerivadas {
  return {
    ...m,
    frequencia: r2(div(m.impressoes, m.alcance)),
    ctr: r2(div(m.cliques, m.impressoes) * 100),
    cpc: r2(div(m.gasto, m.cliques)),
    cpm: r2(div(m.gasto, m.impressoes) * 1000),
    cpa: r2(div(m.gasto, m.resultados)),
    roas: r2(div(m.receita, m.gasto)),
  };
}

/** Variação % entre dois períodos (null quando não dá pra comparar). */
export function variacao(atual: number, anterior: number): number | null {
  if (anterior === 0) return atual === 0 ? 0 : null;
  return Math.round(((atual - anterior) / anterior) * 1000) / 10;
}
