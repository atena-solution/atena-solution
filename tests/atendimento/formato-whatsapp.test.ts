import { describe, expect, it } from 'vitest'
import { pedacosWhatsapp, semFormatacao } from '@/lib/atendimento/formatoWhatsapp'

describe('formatação do WhatsApp', () => {
  it('negrito no horário', () => {
    expect(pedacosWhatsapp('Seu horário é *13:00* amanhã')).toEqual([
      { texto: 'Seu horário é ', estilos: [] },
      { texto: '13:00', estilos: ['negrito'] },
      { texto: ' amanhã', estilos: [] },
    ])
  })
  it('itálico, riscado, mono e aninhado', () => {
    expect(pedacosWhatsapp('_oi_ ~x~ ```cod```')).toEqual([
      { texto: 'oi', estilos: ['italico'] }, { texto: ' ', estilos: [] },
      { texto: 'x', estilos: ['riscado'] }, { texto: ' ', estilos: [] },
      { texto: 'cod', estilos: ['mono'] },
    ])
    expect(pedacosWhatsapp('*_ambos_*')).toEqual([{ texto: 'ambos', estilos: ['negrito', 'italico'] }])
  })
  it('não formata o que não é marcador', () => {
    for (const t of ['2*3*4', 'nome_do_arquivo_x', '* solto *', 'a * b', '*abre\nfecha*']) expect(semFormatacao(t)).toBe(t)
  })
  it('prévia sem marcadores', () => {
    expect(semFormatacao('Confirmado: *seg 13:00* com _Ana_')).toBe('Confirmado: seg 13:00 com Ana')
  })
})
