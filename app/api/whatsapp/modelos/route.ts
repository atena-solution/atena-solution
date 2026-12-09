// Modelos automáticos da Atena na WABA da empresa. POST { criar?: boolean } → cria os que faltam (ou só confere) e devolve a situação.

import { rota, corpo } from '@/lib/api/rota'
import { ErroHttp } from '@/lib/auth/erros'
import { decifrarToken, depsAtendimento } from '@/lib/atendimento/servidor'
import { sincronizarModelos } from '@/lib/atendimento/modelos'

export const dynamic = 'force-dynamic'

export const POST = rota(['dono', 'gestor'], async (req, { sessao }) => {
  const p = await corpo<{ criar?: boolean }>(req).catch(() => ({}) as { criar?: boolean })
  const { repo } = await depsAtendimento()
  let c
  try {
    c = await sincronizarModelos(repo, decifrarToken, sessao.empresaId, p.criar !== false)
  } catch (e) {
    throw new ErroHttp(400, `A Meta não respondeu: ${(e as Error).message}`)
  }
  if (!c) throw new ErroHttp(400, 'Conecte o WhatsApp primeiro.')
  return Response.json({ ok: true, modelosMeta: c.modelosMeta ?? {}, modelos: c.modelos })
})
