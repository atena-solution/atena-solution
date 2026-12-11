// Formatação do WhatsApp (*negrito*, _itálico_, ~riscado~, ```mono```) → pedaços pra tela.
// Regra do WhatsApp: o marcador abre colado no texto e fecha colado no texto, na mesma linha.

export type Estilo = 'negrito' | 'italico' | 'riscado' | 'mono'
export interface Pedaco { texto: string; estilos: Estilo[] }

const MARCAS: Record<string, Estilo> = { '*': 'negrito', _: 'italico', '~': 'riscado' }
const RE = /```([^`]+?)```|([*_~])(?=\S)([^\n]*?\S)\2(?![A-Za-z0-9À-ÿ])/g

export function pedacosWhatsapp(texto: string, herdados: Estilo[] = []): Pedaco[] {
  const out: Pedaco[] = []
  let ult = 0
  for (const m of texto.matchAll(RE)) {
    const i = m.index ?? 0
    // o marcador de abertura não pode vir colado numa letra/número (ex.: 2*3*4, nome_do_arquivo)
    if (i > 0 && /[A-Za-z0-9À-ÿ]/.test(texto[i - 1])) continue
    if (i > ult) out.push({ texto: texto.slice(ult, i), estilos: herdados })
    if (m[1] !== undefined) out.push({ texto: m[1], estilos: [...herdados, 'mono'] })
    else out.push(...pedacosWhatsapp(m[3], [...herdados, MARCAS[m[2]]]))
    ult = i + m[0].length
  }
  if (ult < texto.length) out.push({ texto: texto.slice(ult), estilos: herdados })
  return out
}

/** Texto sem os marcadores (pra prévia da lista de conversas). */
export function semFormatacao(texto: string): string {
  return pedacosWhatsapp(texto).map((p) => p.texto).join('')
}
