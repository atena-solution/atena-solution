// Liga (ou solta, com clienteId vazio) uma conta de anúncio a um cliente.
import { rota, corpo } from '@/lib/api/rota';
import { associarConta } from '@/lib/trafego/servico';
import { depsTrafego, semErroTrafego } from '@/lib/trafego/servidor';

export const dynamic = 'force-dynamic';

export const POST = rota(['dono', 'gestor'], async (req, { sessao }) => {
  const { contaId, clienteId } = await corpo<{ contaId?: string; clienteId?: string }>(req);
  const { repo } = await depsTrafego(sessao.empresaId);
  await semErroTrafego(associarConta(repo, String(contaId ?? ''), String(clienteId ?? '')));
  return Response.json({ ok: true });
});
