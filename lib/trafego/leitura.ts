// Leitura real das contas → DadosCliente (o mesmo formato da demonstração), pra Central.
// Só GET. Por conta: 1 insights por dia + 2 estrutura (anúncios, conjuntos) + 2 insights (anúncio 3 dias, conjunto 7 dias).
// Formatos confirmados ao vivo em 10/12/2026 (docs/trafego/apis.md): a Meta NÃO manda dia sem gasto → preenchemos com zero.

import { METRICAS_ZERO, somar } from './metricas';
import { lerEstrutura, lerInsights } from '../integracoes/meta-ads';
import type { DadosCliente } from './central';
import type { ClienteTrafego, ContaAnuncio, LinhaDesempenho, Metricas } from './tipos';

type Fetch = typeof fetch;

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** Janela da Central: do 1º dia do mês menos 21 dias até hoje (inclusive). */
export function janelaDaCentral(hoje: string) {
  const fim = new Date(`${hoje}T12:00:00Z`);
  const inicio = new Date(Date.UTC(fim.getUTCFullYear(), fim.getUTCMonth(), 1));
  inicio.setUTCDate(inicio.getUTCDate() - 21);
  return { desde: iso(inicio), ate: hoje };
}

/** Soma as linhas diárias (de uma ou várias contas) e preenche os dias sem gasto com zero. */
export function diasCompletos(linhas: Pick<LinhaDesempenho, 'dia' | 'metricas'>[], desde: string, ate: string): DadosCliente['dias'] {
  const porDia = new Map<string, Metricas[]>();
  for (const l of linhas) if (l.dia) porDia.set(l.dia, [...(porDia.get(l.dia) ?? []), l.metricas]);
  const out: DadosCliente['dias'] = [];
  for (let d = new Date(`${desde}T12:00:00Z`); iso(d) <= ate; d.setUTCDate(d.getUTCDate() + 1)) {
    const lista = porDia.get(iso(d));
    out.push({ dia: iso(d), metricas: lista ? somar(lista) : { ...METRICAS_ZERO } });
  }
  return out;
}

export interface LeituraConta {
  diarias: LinhaDesempenho[];
  linhas: LinhaDesempenho[];
}

/** Lê UMA conta da Meta (sequencial, sem rajada). */
export async function lerContaMeta(token: string, conta: Pick<ContaAnuncio, 'idExterno'>, objetivo: ClienteTrafego['objetivo'], hoje: string, f: Fetch = fetch): Promise<LeituraConta> {
  const contaId = conta.idExterno;
  const { desde, ate } = janelaDaCentral(hoje);
  const diarias = await lerInsights(token, { contaId, nivel: 'conta', periodo: { desde, ate }, porDia: true }, objetivo, f);
  const estrutura = await lerEstrutura(token, contaId, f);
  const anuncios = await lerInsights(token, { contaId, nivel: 'anuncio', periodo: { preset: 'last_3d' } }, objetivo, f);
  const conjuntos = await lerInsights(token, { contaId, nivel: 'conjunto', periodo: { preset: 'last_7d' } }, objetivo, f);
  const linhas = [
    ...anuncios.map((l) => ({ ...l, situacao: estrutura.anuncios.get(l.id)?.situacao ?? 'outro' as const })),
    ...conjuntos.map((l) => {
      const c = estrutura.conjuntos.get(l.id);
      return { ...l, situacao: c?.situacao ?? ('outro' as const), ...(c?.orcamentoDiario ? { orcamentoDiario: c.orcamentoDiario } : {}) };
    }),
  ];
  return { diarias, linhas };
}

/** Junta as leituras das contas de um cliente no formato da Central. */
export function dadosDoCliente(cliente: ClienteTrafego, contas: ContaAnuncio[], leituras: LeituraConta[], hoje: string): DadosCliente {
  const { desde, ate } = janelaDaCentral(hoje);
  return {
    cliente,
    contas: contas.map((c) => ({ plataforma: c.plataforma, situacao: c.situacao, nome: c.nome })),
    dias: diasCompletos(leituras.flatMap((l) => l.diarias), desde, ate),
    linhas: leituras.flatMap((l) => l.linhas),
  };
}
