// Dados de demonstração da Central (SIMULAR=1). Agência fictícia, clientes fictícios, números inventados
// só para desenhar a tela — nunca mostrar como case real.

import { METRICAS_ZERO } from './metricas';
import type { DadosCliente } from './central';
import type { ClienteTrafego, LinhaDesempenho, Metricas } from './tipos';

function semente(n: number) {
  let s = n;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

interface Perfil {
  cliente: Omit<ClienteTrafego, 'responsaveis' | 'ativo' | 'criadoEm'>;
  gastoDia: number;
  cpa: number;
  ticket?: number;
  freq: number;
  ctr: number;
  contas: DadosCliente['contas'];
  /** Mexe nos últimos dias pra gerar alerta. */
  evento?: 'parou' | 'disparou' | 'piorou';
  anuncios: { nome: string; fator: number; ctr?: number; sem?: boolean }[];
}

const PERFIS: Perfil[] = [
  { cliente: { id: 'cl-aurora', nome: 'Clínica Aurora', segmento: 'Estética', objetivo: 'mensagens', metaCpa: 18, verbaMensal: 4500 }, gastoDia: 150, cpa: 14, freq: 1.9, ctr: 1.4,
    contas: [{ plataforma: 'meta', situacao: 'ativa', nome: 'Aurora · Meta' }], anuncios: [{ nome: 'Vídeo depoimento', fator: 0.8 }, { nome: 'Carrossel antes/depois', fator: 1.1 }, { nome: 'Foto da recepção', fator: 2.4 }] },
  { cliente: { id: 'cl-navalha', nome: 'Barbearia Navalha', segmento: 'Barbearia', objetivo: 'mensagens', metaCpa: 9, verbaMensal: 1500 }, gastoDia: 48, cpa: 8, freq: 3.9, ctr: 1.1,
    contas: [{ plataforma: 'meta', situacao: 'ativa', nome: 'Navalha · Meta' }], anuncios: [{ nome: 'Reels corte degradê', fator: 0.9 }, { nome: 'Promo terça', fator: 1.2 }] },
  { cliente: { id: 'cl-vertice', nome: 'Vértice Calçados', segmento: 'Loja', objetivo: 'vendas', metaRoas: 4, verbaMensal: 12000 }, gastoDia: 420, cpa: 60, ticket: 210, freq: 2.2, ctr: 1.6,
    contas: [{ plataforma: 'meta', situacao: 'ativa', nome: 'Vértice · Meta' }, { plataforma: 'google', situacao: 'ativa', nome: 'Vértice · Google' }], evento: 'disparou', anuncios: [{ nome: 'Catálogo tênis', fator: 0.7 }, { nome: 'Coleção verão', fator: 1.3 }, { nome: 'UGC influencer', fator: 0.9 }] },
  { cliente: { id: 'cl-lumen', nome: 'Odonto Lúmen', segmento: 'Clínica', objetivo: 'leads', metaCpa: 25, verbaMensal: 3000 }, gastoDia: 100, cpa: 41, freq: 2.8, ctr: 0.5,
    contas: [{ plataforma: 'meta', situacao: 'ativa', nome: 'Lúmen · Meta' }], evento: 'piorou', anuncios: [{ nome: 'Clareamento 30%', fator: 1.6 }, { nome: 'Implante formulário', fator: 1.0, sem: true }, { nome: 'Vídeo dentista', fator: 0.8, ctr: 0.4 }] },
  { cliente: { id: 'cl-casa', nome: 'Casa Morada Imóveis', segmento: 'Imobiliária', objetivo: 'leads', metaCpa: 35, verbaMensal: 6000 }, gastoDia: 190, cpa: 30, freq: 1.6, ctr: 0.9,
    contas: [{ plataforma: 'meta', situacao: 'pagamento', nome: 'Casa Morada · Meta' }], evento: 'parou', anuncios: [{ nome: 'Lançamento Jardins', fator: 0.9 }, { nome: 'Tour em vídeo', fator: 1.1 }] },
  { cliente: { id: 'cl-escola', nome: 'Escola Pequeno Saber', segmento: 'Escola', objetivo: 'mensagens', metaCpa: 22, verbaMensal: 2500 }, gastoDia: 70, cpa: 17, freq: 2.0, ctr: 1.2,
    contas: [{ plataforma: 'meta', situacao: 'ativa', nome: 'Pequeno Saber · Meta' }, { plataforma: 'tiktok', situacao: 'ativa', nome: 'Pequeno Saber · TikTok' }], anuncios: [{ nome: 'Matrícula 2027', fator: 0.9 }, { nome: 'Dia na escola', fator: 1.1 }] },
];

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function metricasDoDia(p: Perfil, r: () => number, gasto: number, cpa: number): Metricas {
  if (gasto <= 0) return { ...METRICAS_ZERO };
  const cpm = 18 + r() * 10;
  const impressoes = Math.round((gasto / cpm) * 1000);
  const alcance = Math.round(impressoes / p.freq);
  const cliques = Math.round(impressoes * (p.ctr / 100) * (0.85 + r() * 0.3));
  const resultados = Math.max(0, Math.round(gasto / cpa));
  const receita = p.ticket ? Math.round(resultados * p.ticket * (0.85 + r() * 0.3) * 100) / 100 : 0;
  const m = { ...METRICAS_ZERO, gasto: Math.round(gasto * 100) / 100, impressoes, alcance, cliques, resultados, receita };
  if (p.cliente.objetivo === 'mensagens') m.mensagens = resultados;
  if (p.cliente.objetivo === 'leads') m.leads = resultados;
  if (p.cliente.objetivo === 'vendas') m.compras = resultados;
  return m;
}

export function dadosDemo(hoje: string): DadosCliente[] {
  const fim = new Date(`${hoje}T12:00:00Z`);
  const inicio = new Date(Date.UTC(fim.getUTCFullYear(), fim.getUTCMonth(), 1));
  inicio.setUTCDate(inicio.getUTCDate() - 21);
  const total = Math.floor((fim.getTime() - inicio.getTime()) / 864e5) + 1;

  return PERFIS.map((p, i) => {
    const r = semente(i + 7);
    const dias = Array.from({ length: total }, (_, k) => {
      const d = new Date(inicio);
      d.setUTCDate(d.getUTCDate() + k);
      const ultimo = k === total - 1;
      const fimSemana = [0, 6].includes(d.getUTCDay());
      let gasto = p.gastoDia * (0.85 + r() * 0.3) * (fimSemana ? 0.9 : 1);
      let cpa = p.cpa * (0.8 + r() * 0.4);
      if (ultimo && p.evento === 'parou') gasto = 0;
      if (ultimo && p.evento === 'disparou') gasto *= 2.6;
      if (k >= total - 7 && p.evento === 'piorou') cpa *= 1.35;
      return { dia: iso(d), metricas: metricasDoDia(p, r, gasto, cpa) };
    });

    const linhas: LinhaDesempenho[] = p.anuncios.map((a, j) => {
      const gasto = p.gastoDia * 3 * (1 / p.anuncios.length) * (0.9 + r() * 0.2);
      const m = metricasDoDia({ ...p, ctr: a.ctr ?? p.ctr }, r, gasto, p.cpa * a.fator);
      if (a.sem) {
        m.resultados = 0;
        m.leads = 0;
        m.mensagens = 0;
        m.compras = 0;
        m.receita = 0;
      }
      return { nivel: 'anuncio', id: `${p.cliente.id}-ad${j}`, nome: a.nome, contaId: `act_demo${i}`, situacao: 'ativo', metricas: m };
    });
    linhas.push({
      nivel: 'conjunto', id: `${p.cliente.id}-cj`, nome: 'Público principal', contaId: `act_demo${i}`, situacao: 'ativo', orcamentoDiario: Math.round(p.gastoDia),
      metricas: metricasDoDia(p, r, p.gastoDia * 7, p.cpa),
    });

    return {
      cliente: { ...p.cliente, responsaveis: [], ativo: true, criadoEm: '2026-11-01T00:00:00.000Z' },
      contas: p.contas,
      dias,
      linhas,
    };
  });
}
