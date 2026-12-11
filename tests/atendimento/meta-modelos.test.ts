import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MODELOS_PADRAO, corpoModelo, criarModelos, lerSituacao, modelosParaEnvio, temModeloPendente } from '@/lib/integracoes/meta-modelos'
import { _corpoEnvio, parametroModelo } from '@/lib/integracoes/whatsapp'

function fetchFalso(responder: (url: string, metodo: string, corpo?: any) => { status?: number; json: unknown }) {
  const chamadas: { url: string; metodo: string; corpo?: any }[] = []
  const f = (async (url: string, init?: RequestInit) => {
    const metodo = init?.method ?? 'GET'
    const corpo = init?.body ? JSON.parse(String(init.body)) : undefined
    chamadas.push({ url, metodo, corpo })
    const r = responder(url, metodo, corpo)
    return new Response(JSON.stringify(r.json), { status: r.status ?? 200 })
  }) as unknown as typeof fetch
  return { f, chamadas }
}

describe('modelos automáticos da Meta', () => {
  const env = { ...process.env }
  beforeEach(() => Object.assign(process.env, { SIMULAR: '' }))
  afterEach(() => (process.env = { ...env }))

  it('os 4 textos seguem as regras da Meta: nome válido, variável não abre nem fecha, variáveis em sequência, exemplo pra cada uma', () => {
    expect(MODELOS_PADRAO.map((m) => m.chave).sort()).toEqual(['avaliacao', 'lembrete', 'recuperacao', 'retomada'])
    for (const m of MODELOS_PADRAO) {
      expect(m.nome).toMatch(/^[a-z0-9_]{1,512}$/)
      expect(m.texto.trim()).not.toMatch(/^\{\{/)
      expect(m.texto.trim()).not.toMatch(/\}\}$/)
      const vars = [...m.texto.matchAll(/\{\{(\d+)\}\}/g)].map((x) => Number(x[1]))
      expect(vars).toEqual(vars.map((_, i) => i + 1))
      expect(m.exemplo).toHaveLength(vars.length)
      const fixo = m.texto.replace(/\{\{\d+\}\}/g, '').trim()
      expect(fixo.split(/\s+/).length).toBeGreaterThan(vars.length * 4) // texto fixo de sobra em volta das variáveis
    }
    // parâmetros na mesma quantidade que as automações mandam
    const qtd = Object.fromEntries(MODELOS_PADRAO.map((m) => [m.chave, m.exemplo.length]))
    expect(qtd).toEqual({ lembrete: 3, recuperacao: 2, avaliacao: 3, retomada: 1 })
  })

  it('corpo do POST no formato da doc', () => {
    const c = corpoModelo(MODELOS_PADRAO[0])
    expect(c).toMatchObject({ name: 'atena_lembrete_horario', language: 'pt_BR', category: 'UTILITY', parameter_format: 'positional' })
    expect(c.components[0]).toMatchObject({ type: 'BODY', example: { body_text: [MODELOS_PADRAO[0].exemplo] } })
  })

  it('cria só os que faltam, trata "já existe" como em análise e guarda o erro dos outros', async () => {
    const { f, chamadas } = fetchFalso((url, metodo, corpo) => {
      if (metodo === 'GET') return { json: { data: [{ name: 'atena_lembrete_horario', status: 'APPROVED', language: 'pt_BR' }] } }
      if (corpo.name === 'atena_horario_perdido') return { status: 400, json: { error: { message: 'Content in this language already exists', error_subcode: 2388024 } } }
      if (corpo.name === 'atena_avaliacao_atendimento') return { status: 400, json: { error: { message: 'Invalid parameter', error_user_msg: 'Texto recusado' } } }
      return { json: { id: '1', status: 'PENDING', category: 'UTILITY' } }
    })
    const r = await criarModelos('W1', 'TK', {}, f)
    expect(chamadas.filter((c) => c.metodo === 'POST').map((c) => c.corpo.name)).toEqual(['atena_horario_perdido', 'atena_avaliacao_atendimento', 'atena_retomar_conversa'])
    expect(chamadas.every((c) => c.url.includes('/W1/message_templates'))).toBe(true)
    expect(r.lembrete?.status).toBe('APPROVED')
    expect(r.recuperacao?.status).toBe('PENDING')
    expect(r.avaliacao).toMatchObject({ status: 'ERRO', motivo: 'Texto recusado' })
    expect(r.retomada?.status).toBe('PENDING')
    expect(temModeloPendente(r)).toBe(true)
  })

  it('lê a situação com o motivo da recusa', async () => {
    const { f } = fetchFalso(() => ({ json: { data: [{ name: 'atena_retomar_conversa', status: 'REJECTED', rejected_reason: 'INCORRECT_CATEGORY' }, { name: 'outro', status: 'APPROVED' }] } }))
    const r = await lerSituacao('W1', 'TK', f)
    expect(Object.keys(r)).toEqual(['retomada'])
    expect(r.retomada).toMatchObject({ status: 'REJECTED', motivo: 'INCORRECT_CATEGORY' })
  })

  it('modelo aprovado entra pro envio; nome digitado à mão manda; deixou de estar aprovado sai', () => {
    const em = '2026-12-08T00:00:00Z'
    const meta = {
      lembrete: { nome: 'atena_lembrete_horario', status: 'APPROVED', em },
      recuperacao: { nome: 'atena_horario_perdido', status: 'PENDING', em },
      retomada: { nome: 'atena_retomar_conversa', status: 'PAUSED', em },
    }
    const r = modelosParaEnvio({ avaliacao: 'meu_modelo', retomada: 'atena_retomar_conversa' }, meta)
    expect(r).toEqual({ lembrete: 'atena_lembrete_horario', avaliacao: 'meu_modelo', idioma: 'pt_BR' })
    expect(modelosParaEnvio({ lembrete: 'manual' }, meta).lembrete).toBe('manual')
  })

  it('situação guardada do modelo antigo de avaliação (nome trocado) não entra no envio', () => {
    const r = modelosParaEnvio({}, { avaliacao: { nome: 'atena_pedido_avaliacao', status: 'APPROVED', em: '2026-12-09T00:00:00Z' } })
    expect(r.avaliacao).toBeUndefined()
    const novo = { avaliacao: { nome: 'atena_avaliacao_atendimento', status: 'APPROVED', em: '2026-12-12T00:00:00Z' } }
    expect(modelosParaEnvio({ avaliacao: 'atena_pedido_avaliacao' }, novo).avaliacao).toBe('atena_avaliacao_atendimento')
    expect(modelosParaEnvio({ avaliacao: 'atena_pedido_avaliacao' }, {}).avaliacao).toBe('atena_pedido_avaliacao')
  })
})

describe('parâmetro de modelo', () => {
  it('tira quebra de linha, tab e espaço demais (a Meta recusa)', () => {
    expect(parametroModelo('Oi\n\nTudo bem?\tSim     ok')).toBe('Oi · Tudo bem? Sim   ok')
    expect(parametroModelo('')).toBe('-')
    const c = _corpoEnvio('5511', { tipo: 'modelo', nome: 'x', idioma: 'pt_BR', parametros: ['a\nb'] }) as any
    expect(c.template.components[0].parameters[0].text).toBe('a · b')
  })
})
