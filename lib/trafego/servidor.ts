// Dependências do Tráfego no servidor (banco, cifra do token, relógio). Simulado com SIMULAR=1 / sem Firebase.
import 'server-only';
import { banco, simulando } from '@/lib/dados';
import { cifrarToken, decifrarToken } from '@/lib/atendimento/servidor';
import { ErroHttp } from '@/lib/auth/erros';
import { repoTrafego } from './repo';
import { ErroTrafego, type DepsTrafego } from './servico';

export async function depsTrafego(empresaId: string) {
  const repo = repoTrafego(await banco(), empresaId);
  const deps: DepsTrafego = { f: fetch, cifrar: cifrarToken, decifrar: decifrarToken, agora: () => new Date(), simulado: simulando() };
  return { repo, deps };
}

/** ErroTrafego → ErroHttp (o `rota()` transforma em JSON). */
export async function semErroTrafego<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof ErroTrafego) throw new ErroHttp(e.status, e.message);
    throw e;
  }
}

export function hojeSP() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}
