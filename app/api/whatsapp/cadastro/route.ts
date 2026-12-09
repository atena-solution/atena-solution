// Conexão pelo botão da Meta (Cadastro Incorporado). GET = dados públicos pro botão; POST = conclui no servidor.

import { rota, corpo } from '@/lib/api/rota'
import { ErroHttp } from '@/lib/auth/erros'
import { concluirCadastro, configCadastro, type PedidoCadastro } from '@/lib/integracoes/meta-cadastro'
import { cifrarToken, decifrarToken, depsAtendimento } from '@/lib/atendimento/servidor'
import { sincronizarModelos } from '@/lib/atendimento/modelos'

export const dynamic = 'force-dynamic'

export const GET = rota(undefined, async () => {
  const c = configCadastro()
  return Response.json({ disponivel: c.disponivel, appId: c.appId ?? null, configId: c.configId ?? null, versao: c.versao })
})

export const POST = rota(['dono', 'gestor'], async (req, { sessao }) => {
  const p = await corpo<PedidoCadastro>(req)
  if (p.modo !== 'app' && p.modo !== 'novo') throw new ErroHttp(400, 'Escolha como conectar.')
  let r
  try {
    r = await concluirCadastro({ code: String(p.code ?? ''), modo: p.modo, wabaId: p.wabaId, phoneNumberId: p.phoneNumberId })
  } catch (e) {
    throw new ErroHttp(400, (e as Error).message)
  }
  const { repo } = await depsAtendimento()
  const atual = await repo.conexao(sessao.empresaId)
  try {
    await repo.salvarConexao({
      empresaId: sessao.empresaId,
      phoneNumberId: r.phoneNumberId,
      wabaId: r.wabaId,
      tokenCifrado: cifrarToken(r.token),
      ...(r.pin ? { pinCifrado: cifrarToken(r.pin) } : {}),
      numeroExibicao: r.numero,
      nomeVerificado: r.nome,
      conectadoEm: new Date().toISOString(),
      modelos: atual?.modelos ?? {},
      origem: 'meta',
      coexistencia: r.coexistencia,
    })
  } catch (e) {
    throw new ErroHttp(400, (e as Error).message)
  }
  // 4 modelos (lembrete, falta, avaliação, retomada) na WABA do cliente. Se falhar, a conexão continua valendo:
  // a tela mostra e o botão "Criar modelos de novo" tenta outra vez.
  const passos = [...r.passos]
  let modelosMeta = undefined
  try {
    modelosMeta = (await sincronizarModelos(repo, decifrarToken, sessao.empresaId, true))?.modelosMeta
    const erros = Object.values(modelosMeta ?? {}).filter((m) => m?.status === 'ERRO')
    passos.push({ etapa: 'modelos', ok: erros.length === 0, msg: erros.length ? `${erros.length} modelo(s) não criado(s): ${erros[0]?.motivo ?? ''}` : 'modelos de mensagem enviados pra aprovação da Meta' })
  } catch (e) {
    passos.push({ etapa: 'modelos', ok: false, msg: (e as Error).message })
  }
  return Response.json({ ok: true, numero: r.numero, nome: r.nome, coexistencia: r.coexistencia, passos, modelosMeta })
})
