// Liga os modelos automáticos da Meta (lib/integracoes/meta-modelos.ts) à conexão salva da empresa.

import { criarModelos, lerSituacao, temModeloPendente } from '@/lib/integracoes/meta-modelos'
import type { RepoAtendimento as Repositorio } from './repositorio'
import type { ConexaoWhatsApp } from './tipos'

type Fetch = typeof fetch

/** Cria (criar=true) ou só confere na Meta os 4 modelos da empresa e grava a situação. Devolve a conexão atualizada. */
export async function sincronizarModelos(
  repo: Repositorio,
  decifrar: (c: string) => string,
  empresaId: string,
  criar: boolean,
  f: Fetch = fetch,
): Promise<ConexaoWhatsApp | null> {
  const c = await repo.conexao(empresaId)
  if (!c?.wabaId || !c.tokenCifrado) return null
  const token = decifrar(c.tokenCifrado)
  const situacao = criar ? await criarModelos(c.wabaId, token, c.modelosMeta, f) : await lerSituacao(c.wabaId, token, f)
  const nova: ConexaoWhatsApp = { ...c, modelosMeta: { ...c.modelosMeta, ...situacao } }
  await repo.salvarConexao(nova)
  return repo.conexao(empresaId)
}

/** Pro cron: confere de novo só quem tem modelo esperando a Meta. Nunca derruba o cron. */
export async function conferirModelosPendentes(repo: Repositorio, decifrar: (c: string) => string, empresaId: string, f: Fetch = fetch) {
  try {
    const c = await repo.conexao(empresaId)
    if (!c || !temModeloPendente(c.modelosMeta)) return 'sem pendência'
    await sincronizarModelos(repo, decifrar, empresaId, false, f)
    return 'conferido'
  } catch (e) {
    return `erro: ${(e as Error).message}`
  }
}
