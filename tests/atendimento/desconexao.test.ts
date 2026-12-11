import { describe, expect, it } from 'vitest'
import { explicarDesconexao, lerEventosConta } from '@/lib/integracoes/whatsapp'
import { receberWebhook } from '@/lib/atendimento/processar'
import { ambiente } from './ambiente'

// Formato da doc da Meta (account_update), conferido em 11/12/2026.
const corpo = (value: Record<string, unknown>, entryId = '2949482758682047') => ({
  object: 'whatsapp_business_account',
  entry: [{ id: entryId, time: 1748477359, changes: [{ value, field: 'account_update' }] }],
})
const iaNunca = { async criar() { throw new Error('não deveria chamar a IA') } } as never

describe('desconexão avisada pela Meta (account_update)', () => {
  it('lê PARTNER_REMOVED pela waba_info (e não pelo entry.id)', () => {
    expect(lerEventosConta(corpo({ event: 'PARTNER_REMOVED', waba_info: { waba_id: '980198427658004', owner_business_id: '2329417887457253' } }))).toEqual([
      { tipo: 'conta', evento: 'PARTNER_REMOVED', wabaId: '980198427658004' },
    ])
  })
  it('lê o motivo da coexistência, ACCOUNT_DELETED pelo entry.id e ignora o resto', () => {
    const [ev] = lerEventosConta(corpo({ event: 'PARTNER_REMOVED', waba_info: { waba_id: 'W1' }, disconnection_info: { reason: 'PRIMARY_INACTIVITY', initiated_by: 'SYSTEM' } }))
    expect(ev).toMatchObject({ motivo: 'PRIMARY_INACTIVITY', iniciadoPor: 'SYSTEM' })
    expect(explicarDesconexao(ev)).toMatch(/14 dias/)
    expect(lerEventosConta(corpo({ event: 'ACCOUNT_DELETED' }, '102290129340398'))[0].wabaId).toBe('102290129340398')
    expect(lerEventosConta(corpo({ event: 'PARTNER_ADDED', waba_info: { waba_id: 'W1' } }))).toEqual([])
    expect(lerEventosConta(corpo({ event: 'PARTNER_REMOVED' }))).toEqual([])
  })
  it('marca só a empresa daquela WABA, avisa o dono uma vez e some ao reconectar', async () => {
    const amb = await ambiente(iaNunca)
    const pushes: { empresaId: string; uids: string[]; titulo: string }[] = []
    amb.deps.enviarPush = async (p) => { pushes.push(p) }
    const ev = corpo({ event: 'PARTNER_REMOVED', waba_info: { waba_id: 'We1' }, disconnection_info: { reason: 'BUSINESS_DOWNGRADE', initiated_by: 'USER' } })
    await receberWebhook(ev, amb.deps)
    await receberWebhook(ev, amb.deps) // a Meta pode repetir
    const c1 = await amb.repo.conexao('e1')
    expect(c1?.desconectadaEm).toBeTruthy()
    expect(c1?.motivoDesconexao).toMatch(/WhatsApp comum/)
    expect(c1?.tokenCifrado).toBe('tok-e1') // segredo intacto
    expect((await amb.repo.conexao('e2'))?.desconectadaEm).toBeUndefined()
    expect(pushes).toEqual([expect.objectContaining({ empresaId: 'e1', uids: ['dono-e1'], titulo: 'WhatsApp desconectado da Atena' })])
    const { desconectadaEm: _d, motivoDesconexao: _m, ...resto } = c1!
    await amb.repo.salvarConexao({ ...resto, conectadoEm: 'agora' })
    expect((await amb.repo.conexao('e1'))?.desconectadaEm).toBeUndefined()
  })
})
