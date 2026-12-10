// Central da agência. Sem cliente com conta ligada → DEMONSTRAÇÃO (demo: true). Com contas → leitura real na Meta
// (só GET), guardada 15 min por empresa; ?atualizar=1 força ler de novo.
import { rota } from '@/lib/api/rota';
import { centralDaEmpresa } from '@/lib/trafego/servico';
import { depsTrafego, hojeSP, semErroTrafego } from '@/lib/trafego/servidor';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export const GET = rota(['dono', 'gestor'], async (req, { sessao }) => {
  const { repo, deps } = await depsTrafego(sessao.empresaId);
  const atualizar = new URL(req.url).searchParams.get('atualizar') === '1';
  return Response.json(await semErroTrafego(centralDaEmpresa(repo, sessao, hojeSP(), deps, atualizar)));
});
