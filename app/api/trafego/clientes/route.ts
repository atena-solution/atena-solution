// Clientes da agência. GET = lista; POST = cria/edita; DELETE { id } = apaga (só da Atena, nada muda na Meta).
import { rota, corpo } from '@/lib/api/rota';
import { novoId } from '@/lib/dados/empresa';
import { apagarCliente, salvarCliente, visivel } from '@/lib/trafego/servico';
import { depsTrafego, semErroTrafego } from '@/lib/trafego/servidor';
import type { ClienteTrafego } from '@/lib/trafego/tipos';

export const dynamic = 'force-dynamic';

export const GET = rota(['dono', 'gestor'], async (_req, { sessao }) => {
  const { repo } = await depsTrafego(sessao.empresaId);
  return Response.json({ clientes: (await repo.clientes()).filter((k) => visivel(k, sessao.papel, sessao.uid)) });
});

export const POST = rota(['dono', 'gestor'], async (req, { sessao }) => {
  const e = await corpo<Partial<ClienteTrafego>>(req);
  const { repo, deps } = await depsTrafego(sessao.empresaId);
  return Response.json({ cliente: await semErroTrafego(salvarCliente(repo, e, deps, () => novoId('cli_'))) });
});

export const DELETE = rota(['dono'], async (req, { sessao }) => {
  const { id } = await corpo<{ id?: string }>(req);
  const { repo } = await depsTrafego(sessao.empresaId);
  await semErroTrafego(apagarCliente(repo, String(id ?? '')));
  return Response.json({ ok: true });
});
