// Os 4 modelos de mensagem (templates) que a Atena cria sozinha na conta do WhatsApp (WABA) de cada cliente,
// logo depois de conectar. Fora da janela de 24h a Meta só deixa mandar modelo aprovado.
//
// Doc oficial (developers.facebook.com → whatsapp/business-management-api/message-templates), lida em 08/12/2026:
// - Criar: POST /{WABA_ID}/message_templates { name, language, category, parameter_format: 'positional',
//   components: [{ type: 'BODY', text, example: { body_text: [[...]] } }] } → { id, status, category }.
// - Listar: GET /{WABA_ID}/message_templates?fields=name,status,category,language,rejected_reason&limit=100 → { data: [...] }.
// - Nome: só minúsculas, números e "_". Variável não pode abrir nem fechar o texto; precisa de texto fixo suficiente
//   em volta (senão a Meta recusa por "proporção de variáveis").
// - Mesmo nome + idioma já existente → erro (subcódigo 2388024 "já existe") → tratamos como criado e lemos a situação.
// CONFIRMAR AO VIVO no 1º cliente (categoria final que a Meta der e tempo de aprovação).

import type { ChaveModelo, ConexaoWhatsApp, ModelosAprovados, SituacaoModelo } from '@/lib/atendimento/tipos'
import { GRAPH_VERSAO, simulando } from './whatsapp'

const GRAPH = 'https://graph.facebook.com'
type Fetch = typeof fetch

export interface ModeloPadrao {
  chave: ChaveModelo
  nome: string
  categoria: 'UTILITY' | 'MARKETING'
  texto: string
  exemplo: string[]
}

/** Nomes que a Atena já usou e trocou (não contam como digitados à mão). */
const NOMES_ANTIGOS: Partial<Record<ChaveModelo, string>> = { avaliacao: 'atena_pedido_avaliacao' }

/** Parâmetros na mesma ordem que lib/atendimento/automacoes.ts e processar.ts mandam. */
export const MODELOS_PADRAO: ModeloPadrao[] = [
  {
    chave: 'lembrete',
    nome: 'atena_lembrete_horario',
    categoria: 'UTILITY',
    texto: 'Olá, {{1}}! Passando para lembrar do seu horário de {{2}}: {{3}}. Se precisar remarcar, é só responder esta mensagem.',
    exemplo: ['Mariana', 'corte de cabelo', 'quinta, 12/12 às 18:00'],
  },
  {
    chave: 'recuperacao',
    nome: 'atena_horario_perdido',
    categoria: 'UTILITY',
    texto: 'Olá, {{1}}! Sentimos sua falta hoje no horário de {{2}}. Aconteceu alguma coisa? Responda esta mensagem que a gente encontra um novo horário para você.',
    exemplo: ['Mariana', 'corte de cabelo'],
  },
  {
    chave: 'avaliacao',
    // 11/12/2026: o antigo atena_pedido_avaliacao ("Obrigado pela visita… ajuda muito a gente") virou MARKETING na Meta.
    // Regra da Meta pra pesquisa de opinião ser UTILITY: ligada a um atendimento específico e sem tom promocional.
    // Nome novo porque nome de modelo aprovado apagado fica bloqueado 30 dias.
    nome: 'atena_avaliacao_atendimento',
    categoria: 'UTILITY',
    texto: 'Olá, {{1}}. Seu atendimento de {{2}} foi concluído. Para registrar como foi esse atendimento, responda a avaliação neste link: {{3}}\n\nEste link é referente apenas a esse atendimento.',
    exemplo: ['Mariana', 'corte de cabelo', 'https://g.page/r/exemplo/review'],
  },
  {
    chave: 'retomada',
    nome: 'atena_retomar_conversa',
    categoria: 'UTILITY',
    texto: 'Olá! Temos uma resposta sobre o seu atendimento: {{1}}\n\nResponda esta mensagem para continuar a conversa.',
    exemplo: ['o seu pedido já está pronto para retirada'],
  },
]

async function graph(f: Fetch, metodo: 'GET' | 'POST', caminho: string, token: string, corpo?: unknown) {
  const r = await f(`${GRAPH}/${GRAPH_VERSAO}/${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    ...(corpo ? { body: JSON.stringify(corpo) } : {}),
  })
  const j = (await r.json().catch(() => ({}))) as any
  if (!r.ok || j?.error) {
    const e = new Error(j?.error?.error_user_msg || j?.error?.message || `HTTP ${r.status}`) as Error & { subcodigo?: number }
    e.subcodigo = j?.error?.error_subcode
    throw e
  }
  return j
}

export function corpoModelo(m: ModeloPadrao, idioma = 'pt_BR') {
  return {
    name: m.nome,
    language: idioma,
    category: m.categoria,
    parameter_format: 'positional',
    components: [{ type: 'BODY', text: m.texto, example: { body_text: [m.exemplo] } }],
  }
}

function jaExiste(e: Error & { subcodigo?: number }) {
  return e.subcodigo === 2388024 || /already exists|já existe/i.test(e.message)
}

/** Lê na Meta a situação dos modelos da Atena nessa WABA. */
export async function lerSituacao(wabaId: string, token: string, f: Fetch = fetch, agora = new Date()): Promise<Partial<Record<ChaveModelo, SituacaoModelo>>> {
  const em = agora.toISOString()
  if (simulando()) return Object.fromEntries(MODELOS_PADRAO.map((m) => [m.chave, { nome: m.nome, status: 'APPROVED', em }]))
  const j = await graph(f, 'GET', `${wabaId}/message_templates?fields=name,status,category,language,rejected_reason&limit=100`, token)
  const lista: any[] = Array.isArray(j?.data) ? j.data : []
  const out: Partial<Record<ChaveModelo, SituacaoModelo>> = {}
  for (const m of MODELOS_PADRAO) {
    const achado = lista.find((t) => t?.name === m.nome && (!t.language || t.language === 'pt_BR'))
    if (achado) out[m.chave] = { nome: m.nome, status: String(achado.status ?? 'PENDING'), ...(achado.rejected_reason && achado.rejected_reason !== 'NONE' ? { motivo: String(achado.rejected_reason) } : {}), em }
  }
  return out
}

/** Cria na WABA os modelos que faltam (os que já existem ficam como estão) e devolve a situação de cada um. */
export async function criarModelos(
  wabaId: string,
  token: string,
  atual: Partial<Record<ChaveModelo, SituacaoModelo>> = {},
  f: Fetch = fetch,
  agora = new Date(),
): Promise<Partial<Record<ChaveModelo, SituacaoModelo>>> {
  const em = agora.toISOString()
  if (simulando()) return lerSituacao(wabaId, token, f, agora)
  const existentes = await lerSituacao(wabaId, token, f, agora).catch(() => ({}) as Partial<Record<ChaveModelo, SituacaoModelo>>)
  const out: Partial<Record<ChaveModelo, SituacaoModelo>> = { ...atual, ...existentes }
  for (const m of MODELOS_PADRAO) {
    const s = existentes[m.chave]
    // já existe (aprovado, em análise ou recusado) → não recria; recusado aparece na tela com o motivo
    if (s) continue
    try {
      const r = await graph(f, 'POST', `${wabaId}/message_templates`, token, corpoModelo(m))
      out[m.chave] = { nome: m.nome, status: String(r?.status ?? 'PENDING'), em }
    } catch (e) {
      if (jaExiste(e as Error)) out[m.chave] = { nome: m.nome, status: 'PENDING', em }
      else out[m.chave] = { nome: m.nome, status: 'ERRO', motivo: (e as Error).message, em }
    }
  }
  return out
}

/**
 * Junta os nomes digitados à mão com os modelos da Atena: modelo da Atena APROVADO entra no lugar vazio;
 * se deixou de estar aprovado, sai (pra não tentar mandar um modelo que a Meta recusa). Nome digitado à mão fica.
 */
export function modelosParaEnvio(manuais: ModelosAprovados, meta: ConexaoWhatsApp['modelosMeta']): ModelosAprovados {
  const out: ModelosAprovados = { ...manuais }
  for (const m of MODELOS_PADRAO) {
    const s = meta?.[m.chave]
    // situação guardada de um modelo antigo (nome trocado) não vale: os parâmetros podem ser outros
    if (!s || s.nome !== m.nome) continue
    if (s.status === 'APPROVED') {
      // o nome antigo da Atena pode ter ficado gravado como "manual" (a sincronização regrava os nomes): o novo aprovado substitui
      if (!out[m.chave] || out[m.chave] === NOMES_ANTIGOS[m.chave]) out[m.chave] = s.nome
    } else if (out[m.chave] === s.nome) {
      delete out[m.chave]
    }
  }
  if (!out.idioma) out.idioma = 'pt_BR'
  return out
}

/** Algum modelo ainda esperando a Meta (o cron confere de novo). */
export function temModeloPendente(meta: ConexaoWhatsApp['modelosMeta']): boolean {
  return Object.values(meta ?? {}).some((s) => s && (s.status === 'PENDING' || s.status === 'IN_APPEAL'))
}
