// Regras automáticas (funções puras). Sempre geram SUGESTÕES; executar na plataforma
// é outro passo, com dry-run por padrão e confirmação (ou "piloto automático" ligado pelo dono).

import { derivar } from './metricas';
import type { ClienteTrafego, LinhaDesempenho, MetricasDerivadas, Nivel } from './tipos';

export type MetricaRegra = 'cpa' | 'roas' | 'frequencia' | 'ctr' | 'cpm' | 'gasto' | 'resultados';
export type Operador = '>' | '<' | '>=' | '<=';
export type AcaoRegra = 'alertar' | 'pausar' | 'reduzir_orcamento' | 'aumentar_orcamento';

export interface Regra {
  id: string;
  nome: string;
  ativa: boolean;
  nivel: Exclude<Nivel, 'conta'>;
  /** Métrica comparada. 'cpa'/'roas' podem usar a meta do cliente com `relativoAMeta`. */
  metrica: MetricaRegra;
  operador: Operador;
  valor: number;
  /** Quando true, `valor` é um multiplicador da meta do cliente (ex.: 1.5 × metaCpa). */
  relativoAMeta?: boolean;
  /** Só avalia quem já gastou pelo menos isso no período (evita decidir com pouco dado). */
  gastoMinimo?: number;
  /** Janela em dias (o motor recebe as linhas já somadas nessa janela). */
  janelaDias: number;
  acao: AcaoRegra;
  /** Para reduzir/aumentar orçamento. */
  percentual?: number;
}

export interface Sugestao {
  regraId: string;
  regraNome: string;
  acao: AcaoRegra;
  nivel: Regra['nivel'];
  alvoId: string;
  alvoNome: string;
  motivo: string;
  /** Valor atual e alvo do orçamento diário, quando a ação mexe em orçamento. */
  orcamentoAtual?: number;
  orcamentoNovo?: number;
  /** Quanto se estima economizar por dia (pausar/reduzir), em R$. */
  economiaDia?: number;
  gravidade: 'alta' | 'media' | 'baixa';
}

const NOME_METRICA: Record<MetricaRegra, string> = {
  cpa: 'custo por resultado',
  roas: 'ROAS',
  frequencia: 'frequência',
  ctr: 'CTR',
  cpm: 'CPM',
  gasto: 'gasto',
  resultados: 'resultados',
};

/** Regras que já vêm prontas (a agência liga/desliga e ajusta). */
export const REGRAS_PADRAO: Regra[] = [
  { id: 'cpa-alto', nome: 'CPA 50% acima da meta', ativa: true, nivel: 'anuncio', metrica: 'cpa', operador: '>', valor: 1.5, relativoAMeta: true, gastoMinimo: 30, janelaDias: 3, acao: 'pausar' },
  { id: 'gasto-sem-resultado', nome: 'Gastou 2× a meta e nenhum resultado', ativa: true, nivel: 'anuncio', metrica: 'resultados', operador: '<', valor: 1, gastoMinimo: 0, janelaDias: 3, acao: 'pausar' },
  { id: 'fadiga', nome: 'Fadiga: frequência acima de 3,5', ativa: true, nivel: 'conjunto', metrica: 'frequencia', operador: '>', valor: 3.5, gastoMinimo: 20, janelaDias: 7, acao: 'alertar' },
  { id: 'ctr-baixo', nome: 'Criativo fraco: CTR abaixo de 0,6%', ativa: true, nivel: 'anuncio', metrica: 'ctr', operador: '<', valor: 0.6, gastoMinimo: 20, janelaDias: 3, acao: 'alertar' },
  { id: 'escalar', nome: 'Escalar: ROAS 30% acima da meta', ativa: false, nivel: 'conjunto', metrica: 'roas', operador: '>', valor: 1.3, relativoAMeta: true, gastoMinimo: 50, janelaDias: 3, acao: 'aumentar_orcamento', percentual: 20 },
];

function compara(a: number, op: Operador, b: number) {
  switch (op) {
    case '>':
      return a > b;
    case '<':
      return a < b;
    case '>=':
      return a >= b;
    case '<=':
      return a <= b;
  }
}

/** Limite real da regra para esse cliente (null = não dá pra avaliar, ex.: sem meta). */
export function limiteDaRegra(regra: Regra, cliente: Pick<ClienteTrafego, 'metaCpa' | 'metaRoas'>): number | null {
  if (!regra.relativoAMeta) return regra.valor;
  const meta = regra.metrica === 'cpa' ? cliente.metaCpa : regra.metrica === 'roas' ? cliente.metaRoas : undefined;
  return meta && meta > 0 ? regra.valor * meta : null;
}

const reais = (n: number) => `R$ ${n.toFixed(2).replace('.', ',')}`;
function formatar(m: MetricaRegra, v: number) {
  if (m === 'cpa' || m === 'cpm' || m === 'gasto') return reais(v);
  if (m === 'ctr') return `${v.toFixed(2).replace('.', ',')}%`;
  if (m === 'roas') return `${v.toFixed(2).replace('.', ',')}x`;
  return v.toFixed(m === 'frequencia' ? 1 : 0).replace('.', ',');
}

function valorDaMetrica(d: MetricasDerivadas, m: MetricaRegra) {
  return d[m];
}

/**
 * Avalia as regras ativas nas linhas (já somadas na janela de cada regra) de UM cliente.
 * Nunca sugere duas ações para o mesmo alvo: pausar vence orçamento, que vence alerta.
 */
export function avaliarRegras(linhas: LinhaDesempenho[], regras: Regra[], cliente: Pick<ClienteTrafego, 'metaCpa' | 'metaRoas'>): Sugestao[] {
  const porAlvo = new Map<string, Sugestao>();
  const peso: Record<AcaoRegra, number> = { pausar: 3, reduzir_orcamento: 2, aumentar_orcamento: 2, alertar: 1 };

  for (const regra of regras) {
    if (!regra.ativa) continue;
    const limite = limiteDaRegra(regra, cliente);
    if (limite === null) continue;
    for (const l of linhas) {
      if (l.nivel !== regra.nivel || l.situacao === 'pausado') continue;
      const d = derivar(l.metricas);
      if (d.gasto < (regra.gastoMinimo ?? 0)) continue;
      // "Sem resultado" só vale depois de gastar 2× a meta de CPA (ou R$ 50 quando não há meta).
      if (regra.id === 'gasto-sem-resultado' && d.gasto < (cliente.metaCpa ? cliente.metaCpa * 2 : 50)) continue;
      // CPA/ROAS sem nenhum resultado/receita não é "CPA alto": quem cuida disso é a regra de gasto sem resultado.
      if ((regra.metrica === 'cpa' && d.resultados === 0) || (regra.metrica === 'roas' && d.receita === 0)) continue;
      // CTR, CPM e frequência com menos de 1.000 impressões não dizem nada.
      if ((regra.metrica === 'ctr' || regra.metrica === 'cpm' || regra.metrica === 'frequencia') && d.impressoes < 1000) continue;
      const v = valorDaMetrica(d, regra.metrica);
      if (!compara(v, regra.operador, limite)) continue;

      const gastoDia = regra.janelaDias > 0 ? d.gasto / regra.janelaDias : d.gasto;
      const s: Sugestao = {
        regraId: regra.id,
        regraNome: regra.nome,
        acao: regra.acao,
        nivel: regra.nivel,
        alvoId: l.id,
        alvoNome: l.nome,
        motivo: `${NOME_METRICA[regra.metrica]} ${formatar(regra.metrica, v)} (limite ${formatar(regra.metrica, limite)}) nos últimos ${regra.janelaDias} dias`,
        gravidade: regra.acao === 'pausar' ? 'alta' : regra.acao === 'alertar' ? 'baixa' : 'media',
      };
      if (regra.acao === 'pausar') s.economiaDia = Math.round(gastoDia * 100) / 100;
      if ((regra.acao === 'reduzir_orcamento' || regra.acao === 'aumentar_orcamento') && l.orcamentoDiario) {
        const pct = (regra.percentual ?? 20) / 100;
        s.orcamentoAtual = l.orcamentoDiario;
        s.orcamentoNovo = Math.round(l.orcamentoDiario * (regra.acao === 'reduzir_orcamento' ? 1 - pct : 1 + pct) * 100) / 100;
        if (regra.acao === 'reduzir_orcamento') s.economiaDia = Math.round((s.orcamentoAtual - s.orcamentoNovo) * 100) / 100;
      }
      const atual = porAlvo.get(l.id);
      if (!atual || peso[s.acao] > peso[atual.acao]) porAlvo.set(l.id, s);
    }
  }
  const ordem = { alta: 0, media: 1, baixa: 2 };
  return [...porAlvo.values()].sort((a, b) => ordem[a.gravidade] - ordem[b.gravidade] || (b.economiaDia ?? 0) - (a.economiaDia ?? 0));
}
