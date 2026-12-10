// Farol de cada cliente e alertas de anomalia (funções puras).

import { derivar, somar } from './metricas';
import type { ClienteTrafego, Metricas } from './tipos';

export type Farol = 'verde' | 'amarelo' | 'vermelho' | 'cinza';

export interface Saude {
  farol: Farol;
  /** 0–100 */
  nota: number;
  motivos: string[];
}

/** Ritmo de gasto: quanto do mês já foi gasto contra quanto do mês já passou. */
export function ritmoDaVerba(gastoMes: number, verbaMensal: number | undefined, diaDoMes: number, diasNoMes: number): number | null {
  if (!verbaMensal || verbaMensal <= 0 || diaDoMes <= 0) return null;
  const esperado = verbaMensal * (diaDoMes / diasNoMes);
  return Math.round((gastoMes / esperado) * 100) / 100;
}

/**
 * Nota do cliente: CPA contra a meta (50 pts), ROAS contra a meta (quando vendas), ritmo da verba (25 pts),
 * frequência (15 pts) e CTR (10 pts). Sem gasto no período = cinza.
 */
export function saudeDoCliente(cliente: Pick<ClienteTrafego, 'metaCpa' | 'metaRoas' | 'objetivo' | 'verbaMensal'>, periodo: Metricas, ritmo: number | null): Saude {
  const d = derivar(periodo);
  if (d.gasto <= 0) return { farol: 'cinza', nota: 0, motivos: ['Sem gasto no período'] };
  const motivos: string[] = [];
  let nota = 0;
  /** Resultado muito longe da meta (< 60%) ou zero resultado = vermelho, mesmo com o resto bom. */
  let critico = false;

  // Resultado (50)
  if (cliente.objetivo === 'vendas' && cliente.metaRoas) {
    const r = d.roas / cliente.metaRoas;
    nota += Math.max(0, Math.min(50, r * 50));
    if (r < 0.6) critico = true;
    if (r < 0.7) motivos.push(`ROAS ${d.roas.toFixed(2).replace('.', ',')}x, abaixo da meta de ${cliente.metaRoas}x`);
  } else if (cliente.metaCpa) {
    if (d.resultados === 0) {
      motivos.push('Gastou e não teve resultado');
      critico = true;
    } else {
      const r = cliente.metaCpa / d.cpa;
      nota += Math.max(0, Math.min(50, r * 50));
      if (r < 0.6) critico = true;
      if (r < 0.7) motivos.push(`Custo por resultado R$ ${d.cpa.toFixed(2).replace('.', ',')}, meta R$ ${cliente.metaCpa.toFixed(2).replace('.', ',')}`);
    }
  } else {
    nota += d.resultados > 0 ? 35 : 0;
  }

  // Ritmo da verba (25): ideal entre 0,9 e 1,1
  if (ritmo === null) nota += 15;
  else {
    const desvio = Math.abs(1 - ritmo);
    nota += Math.max(0, 25 - desvio * 60);
    if (ritmo > 1.15) motivos.push(`Gastando ${Math.round((ritmo - 1) * 100)}% acima do ritmo da verba`);
    if (ritmo < 0.8) motivos.push(`Verba sobrando: ${Math.round((1 - ritmo) * 100)}% abaixo do ritmo`);
  }

  // Frequência (15)
  nota += d.frequencia <= 2.5 ? 15 : d.frequencia <= 3.5 ? 8 : 0;
  if (d.frequencia > 3.5) motivos.push(`Frequência ${d.frequencia.toFixed(1).replace('.', ',')}: público cansado`);

  // CTR (10)
  nota += d.ctr >= 1 ? 10 : d.ctr >= 0.6 ? 5 : 0;
  if (d.ctr < 0.6) motivos.push(`CTR ${d.ctr.toFixed(2).replace('.', ',')}%: criativo não chama atenção`);

  nota = Math.round(nota);
  if (critico) nota = Math.min(nota, 44);
  const farol: Farol = nota >= 70 ? 'verde' : nota >= 45 ? 'amarelo' : 'vermelho';
  return { farol, nota, motivos };
}

export interface Anomalia {
  tipo: 'gasto-disparou' | 'parou-de-gastar' | 'cpa-disparou';
  texto: string;
  gravidade: 'alta' | 'media';
}

function media(xs: number[]) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}
function desvio(xs: number[]) {
  const m = media(xs);
  return Math.sqrt(media(xs.map((x) => (x - m) ** 2)));
}

/**
 * Compara o dia de hoje (último item) com os 14 dias anteriores.
 * `dias` em ordem cronológica. Precisa de pelo menos 7 dias de histórico.
 */
export function anomaliasDoDia(dias: Metricas[]): Anomalia[] {
  if (dias.length < 8) return [];
  const hoje = dias[dias.length - 1];
  const hist = dias.slice(-15, -1);
  const gastos = hist.map((d) => d.gasto);
  const mG = media(gastos);
  const dG = desvio(gastos);
  const out: Anomalia[] = [];
  if (mG > 0 && hoje.gasto > mG + Math.max(3 * dG, 0.5 * mG)) {
    out.push({ tipo: 'gasto-disparou', texto: `Gasto de hoje R$ ${hoje.gasto.toFixed(2).replace('.', ',')}, média R$ ${mG.toFixed(2).replace('.', ',')}`, gravidade: 'alta' });
  }
  const ultimos3 = hist.slice(-3).every((d) => d.gasto > 0);
  if (mG > 0 && ultimos3 && hoje.gasto === 0) {
    out.push({ tipo: 'parou-de-gastar', texto: 'A conta parou de gastar hoje (pagamento, reprovação ou orçamento?)', gravidade: 'alta' });
  }
  const total = derivar(somar(hist));
  const dHoje = derivar(hoje);
  if (total.cpa > 0 && dHoje.resultados > 0 && dHoje.cpa > total.cpa * 2 && hoje.gasto >= mG * 0.5) {
    out.push({ tipo: 'cpa-disparou', texto: `Custo por resultado hoje R$ ${dHoje.cpa.toFixed(2).replace('.', ',')}, o dobro da média (R$ ${total.cpa.toFixed(2).replace('.', ',')})`, gravidade: 'media' });
  }
  return out;
}
