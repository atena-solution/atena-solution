// Fluxo do botão "Conectar com a Meta" no modo simulado: conecta, cria os 4 modelos e eles passam a valer pro envio.
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('next/server', () => ({ after: () => undefined }))

process.env.SIMULAR = '1'

const DONO = 'simulado:demo-outro:outro@demo.atena'
const ANA = 'simulado:demo-ana:ana@demo.atena'

function req(url: string, token: string, corpo?: unknown) {
  return new Request(`http://localhost${url}`, {
    method: corpo ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  })
}

let cadastro: typeof import('@/app/api/whatsapp/cadastro/route')
let modelos: typeof import('@/app/api/whatsapp/modelos/route')
let conexao: typeof import('@/app/api/whatsapp/conexao/route')

beforeAll(async () => {
  cadastro = await import('@/app/api/whatsapp/cadastro/route')
  modelos = await import('@/app/api/whatsapp/modelos/route')
  conexao = await import('@/app/api/whatsapp/conexao/route')
})

describe('conectar com a Meta (simulado)', () => {
  it('atendente não conecta nem mexe nos modelos', async () => {
    expect((await cadastro.POST(req('/api/whatsapp/cadastro', ANA, { modo: 'app', code: 'x' }))).status).toBe(403)
    expect((await modelos.POST(req('/api/whatsapp/modelos', ANA, { criar: true }))).status).toBe(403)
  })

  it('conecta, cria os 4 modelos, mostra a situação e nunca devolve o token', async () => {
    const r = await cadastro.POST(req('/api/whatsapp/cadastro', DONO, { modo: 'app', code: 'simulado', wabaId: 'WABA-OUTRA', phoneNumberId: 'PN-NOVO-OUTRA' }))
    expect(r.status).toBe(200)
    const j = await r.json()
    expect(j.coexistencia).toBe(true)
    expect(j.passos.find((p: any) => p.etapa === 'modelos')).toMatchObject({ ok: true })
    expect(Object.keys(j.modelosMeta).sort()).toEqual(['avaliacao', 'lembrete', 'recuperacao', 'retomada'])

    const c = await (await conexao.GET(req('/api/whatsapp/conexao', DONO))).json()
    expect(c.conexao.modelosMeta.lembrete.status).toBe('APPROVED')
    expect(c.conexao.modelos.lembrete).toBe('atena_lembrete_horario') // aprovado → já vale pro envio fora das 24h
    expect(c.conexao.modelos.retomada).toBe('atena_retomar_conversa')
    expect(JSON.stringify(c)).not.toContain('TOKEN-SIMULADO')

    const m = await (await modelos.POST(req('/api/whatsapp/modelos', DONO, { criar: false }))).json()
    expect(m.ok).toBe(true)
  })

  it('modo inválido: 400 com mensagem', async () => {
    const r = await cadastro.POST(req('/api/whatsapp/cadastro', DONO, { modo: 'x' }))
    expect(r.status).toBe(400)
  })
})
