// Conexões com a Meta (Login do Facebook para Empresas). GET = tela; POST { code } = conclui; DELETE { id } = desconecta.
import { rota, corpo } from '@/lib/api/rota';
import { configLoginAds } from '@/lib/integracoes/meta-ads';
import { conectarMeta, desconectar, visivel } from '@/lib/trafego/servico';
import { depsTrafego, semErroTrafego } from '@/lib/trafego/servidor';

export const dynamic = 'force-dynamic';

export const GET = rota(['dono', 'gestor'], async (_req, { sessao }) => {
  const { repo, deps } = await depsTrafego(sessao.empresaId);
  const c = configLoginAds();
  const clientes = (await repo.clientes()).filter((k) => visivel(k, sessao.papel, sessao.uid));
  return Response.json({
    config: { disponivel: c.disponivel || deps.simulado, simulado: deps.simulado, appId: c.appId ?? null, configId: c.configId ?? null, versao: c.versao, modo: c.modo },
    conexoes: await repo.conexoes(),
    contas: await repo.contas(),
    clientes,
  });
});

export const POST = rota(['dono'], async (req, { sessao }) => {
  const { code, token } = await corpo<{ code?: string; token?: string }>(req);
  const { repo, deps } = await depsTrafego(sessao.empresaId);
  return Response.json(await semErroTrafego(conectarMeta(repo, { code: String(code ?? ''), ...(token ? { token: String(token) } : {}), uid: sessao.uid }, deps)));
});

export const DELETE = rota(['dono'], async (req, { sessao }) => {
  const { id } = await corpo<{ id?: string }>(req);
  const { repo } = await depsTrafego(sessao.empresaId);
  await semErroTrafego(desconectar(repo, String(id ?? '')));
  return Response.json({ ok: true });
});
