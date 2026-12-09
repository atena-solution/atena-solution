// Cron (a cada 5 min pelo cron-job.org; a Vercel Hobby só roda 1x/dia como reserva): fila que sobrou, lembretes da agenda,
// avisos pra equipe e situação dos modelos de mensagem que ainda esperam a Meta.
// vercel.json: { "crons": [{ "path": "/api/whatsapp/cron", "schedule": "*/5 * * * *" }] }
// A Vercel manda Authorization: Bearer $CRON_SECRET (doc consultada em 01/11/2026, vercel.com/docs/cron-jobs). CONFIRMAR AO VIVO

import { depsAtendimento, cronAutorizado } from '@/lib/atendimento/servidor'
import { processarFila, rodarAutomacoes, rodarAvisos } from '@/lib/atendimento/processar'
import { conferirModelosPendentes } from '@/lib/atendimento/modelos'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

export async function GET(req: Request) {
  if (!cronAutorizado(req)) return new Response('Proibido', { status: 401 })
  const deps = await depsAtendimento()
  const fila = await processarFila(deps)
  const resumo: Record<string, unknown> = {}
  for (const empresaId of await deps.repo.empresasConectadas()) {
    try {
      const auto = await rodarAutomacoes(empresaId, deps)
      const avisos = await rodarAvisos(empresaId, deps)
      const modelos = await conferirModelosPendentes(deps.repo, deps.decifrar, empresaId)
      resumo[empresaId] = { lembretes: auto.enviadas, pulados: auto.puladas.length, avisos, modelos }
    } catch (e) {
      console.error('cron atendimento', empresaId, e)
      resumo[empresaId] = { erro: (e as Error).message }
    }
  }
  return Response.json({ ok: true, fila, empresas: resumo })
}
