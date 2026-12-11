// Regras de negócio do Tráfego: conectar a Meta, cadastrar clientes, associar contas e montar a Central real.
// Dependências injetadas (fetch, cifra, relógio) pra testar sem rede. Só LEITURA na Meta.

import { listarContas, permissoesDoToken, quemConectou, situacaoDaConta, trocarCodigo, tokenLongo } from '../integracoes/meta-ads';
import { montarCentral, type Central, type DadosCliente } from './central';
import { dadosDoCliente, lerContaMeta, type LeituraConta } from './leitura';
import { REGRAS_PADRAO } from './regras';
import { dadosDemo } from './simulado';
import type { RepoTrafego } from './repo';
import type { ClienteTrafego, ConexaoTrafego, ContaAnuncio } from './tipos';

type Fetch = typeof fetch;

export interface DepsTrafego {
  f: Fetch;
  cifrar: (t: string) => string;
  decifrar: (t: string) => string;
  agora: () => Date;
  simulado: boolean;
}

export class ErroTrafego extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}

// ---------------------------------------------------------------- conexão

const CONTAS_SIMULADAS = [
  { id: 'act_100000000000001', account_id: '100000000000001', name: 'CA - Clínica Luz', account_status: 1, currency: 'BRL', timezone_name: 'America/Sao_Paulo' },
  { id: 'act_100000000000002', account_id: '100000000000002', name: 'CA - Topetes Barbearia', account_status: 1, currency: 'BRL', timezone_name: 'America/Sao_Paulo' },
  { id: 'act_100000000000003', account_id: '100000000000003', name: 'CA - Loja antiga', account_status: 3, currency: 'BRL', timezone_name: 'America/Sao_Paulo' },
];

export async function conectarMeta(repo: RepoTrafego, p: { code: string; token?: string; uid: string }, d: DepsTrafego) {
  let token: string;
  let dono: { id: string; name?: string };
  let brutas: Awaited<ReturnType<typeof listarContas>>;
  if (d.simulado) {
    token = 'TOKEN-SIMULADO';
    dono = { id: '900000000000001', name: 'Agência (modo de teste)' };
    brutas = CONTAS_SIMULADAS;
  } else {
    try {
      let passo = p.token ? 'token longo' : 'troca do código';
      try {
        token = p.token ? await tokenLongo(p.token, d.f) : await trocarCodigo(p.code, d.f);
        passo = 'quem conectou (/me)';
        dono = await quemConectou(token, d.f);
        passo = 'contas de anúncio (/me/adaccounts)';
        brutas = await listarContas(token, d.f);
      } catch (e) {
        const escopos = token! ? await permissoesDoToken(token, d.f).catch(() => []) : [];
        throw new ErroTrafego(400, `Meta recusou em "${passo}": ${(e as Error).message}${escopos.length ? ` (token com: ${escopos.join(', ')})` : ''}`);
      }
    } catch (e) {
      throw e instanceof ErroTrafego ? e : new ErroTrafego(400, (e as Error).message);
    }
  }
  const conexaoId = `meta_${dono.id}`;
  const conexao: ConexaoTrafego = {
    id: conexaoId, plataforma: 'meta', idExterno: dono.id, nome: dono.name ?? 'Meta', conectadoPor: p.uid,
    conectadoEm: d.agora().toISOString(), contas: brutas.length, ...(d.simulado ? { simulada: true } : {}),
  };
  await repo.salvarToken(conexaoId, d.cifrar(token));
  await repo.salvarConexao(conexao);
  const existentes = new Map((await repo.contas()).map((c) => [c.id, c]));
  for (const b of brutas) {
    const id = `meta_${b.account_id ?? b.id.replace(/^act_/, '')}`;
    const antes = existentes.get(id);
    await repo.salvarConta({
      id, plataforma: 'meta', idExterno: b.id, nome: b.name, moeda: b.currency ?? 'BRL', fuso: b.timezone_name,
      situacao: situacaoDaConta(b.account_status), conexaoId, clienteId: antes?.clienteId ?? '',
      ...(b.business?.id ? { portfolioId: b.business.id, portfolioNome: b.business.name ?? '' } : {}),
      ...(antes?.ultimaLeitura ? { ultimaLeitura: antes.ultimaLeitura } : {}),
    });
  }
  limparCache(repo.empresaId);
  return { conexao, contas: brutas.length };
}

/** Desconecta: apaga o token e a conexão; as contas ficam, sem leitura, até outra conexão enxergá-las. */
export async function desconectar(repo: RepoTrafego, conexaoId: string) {
  if (!(await repo.conexao(conexaoId))) throw new ErroTrafego(404, 'Conexão não encontrada.');
  await repo.apagarConexao(conexaoId);
  for (const c of await repo.contas()) if (c.conexaoId === conexaoId) await repo.mesclarConta(c.id, { conexaoId: '' });
  limparCache(repo.empresaId);
}

// ---------------------------------------------------------------- clientes e contas

const OBJETIVOS: ClienteTrafego['objetivo'][] = ['mensagens', 'leads', 'vendas', 'trafego', 'alcance'];

/** "3.000" e "25,50" (jeito brasileiro) e "25.5" (número que já veio do banco). */
export function lerNumero(v: unknown): number {
  if (typeof v !== 'string') return Number(v);
  const t = v.replace(/[R$\s]/g, '');
  if (t.includes(',')) return Number(t.replace(/\./g, '').replace(',', '.'));
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''));
  return Number(t);
}

function positivo(v: unknown): number | undefined {
  const n = lerNumero(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : undefined;
}

export function validarCliente(e: Partial<ClienteTrafego>, atual: ClienteTrafego | null, agora: Date, novoId: () => string): ClienteTrafego {
  const nome = String(e.nome ?? '').trim().slice(0, 80);
  if (!nome) throw new ErroTrafego(400, 'Dê um nome pro cliente.');
  const objetivo = OBJETIVOS.includes(e.objetivo as ClienteTrafego['objetivo']) ? (e.objetivo as ClienteTrafego['objetivo']) : 'mensagens';
  const whats = String(e.whatsappRelatorio ?? '').replace(/\D/g, '');
  const c: ClienteTrafego = {
    id: atual?.id ?? novoId(),
    nome,
    objetivo,
    responsaveis: Array.isArray(e.responsaveis) ? e.responsaveis.filter((x) => typeof x === 'string').slice(0, 20) : atual?.responsaveis ?? [],
    ativo: e.ativo === undefined ? atual?.ativo ?? true : !!e.ativo,
    criadoEm: atual?.criadoEm ?? agora.toISOString(),
  };
  const segmento = String(e.segmento ?? '').trim().slice(0, 60);
  if (segmento) c.segmento = segmento;
  const metaCpa = positivo(e.metaCpa);
  if (metaCpa) c.metaCpa = metaCpa;
  const metaRoas = positivo(e.metaRoas);
  if (metaRoas) c.metaRoas = metaRoas;
  const verba = positivo(e.verbaMensal);
  if (verba) c.verbaMensal = verba;
  if (whats.length >= 10 && whats.length <= 13) c.whatsappRelatorio = whats;
  const metaFech = positivo(e.metaCustoFechamento);
  if (metaFech) c.metaCustoFechamento = metaFech;
  const fech = lerFechamentos(e.fechamentos, atual?.fechamentos);
  if (Object.keys(fech).length) c.fechamentos = fech;
  return c;
}

/** Junta os fechamentos guardados com os que chegaram (mês "AAAA-MM", inteiro de 0 a 100 mil; vazio apaga o mês). */
export function lerFechamentos(novos: unknown, atuais: Record<string, number> = {}): Record<string, number> {
  const out: Record<string, number> = { ...atuais };
  if (novos && typeof novos === 'object') {
    for (const [mes, v] of Object.entries(novos as Record<string, unknown>)) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) continue;
      if (v === '' || v === null || v === undefined) { delete out[mes]; continue; }
      const n = Math.floor(lerNumero(v));
      if (Number.isFinite(n) && n >= 0 && n <= 100_000) out[mes] = n;
    }
  }
  return out;
}

export async function salvarCliente(repo: RepoTrafego, e: Partial<ClienteTrafego>, d: Pick<DepsTrafego, 'agora'>, novoId: () => string) {
  const atual = e.id ? await repo.cliente(String(e.id)) : null;
  if (e.id && !atual) throw new ErroTrafego(404, 'Cliente não encontrado.');
  const c = validarCliente(e, atual, d.agora(), novoId);
  await repo.salvarCliente(c);
  limparCache(repo.empresaId);
  return c;
}

export async function apagarCliente(repo: RepoTrafego, id: string) {
  if (!(await repo.cliente(id))) throw new ErroTrafego(404, 'Cliente não encontrado.');
  for (const c of await repo.contas()) if (c.clienteId === id) await repo.mesclarConta(c.id, { clienteId: '' });
  await repo.apagarCliente(id);
  limparCache(repo.empresaId);
}

export async function associarConta(repo: RepoTrafego, contaId: string, clienteId: string) {
  if (!(await repo.conta(contaId))) throw new ErroTrafego(404, 'Conta não encontrada.');
  if (clienteId && !(await repo.cliente(clienteId))) throw new ErroTrafego(404, 'Cliente não encontrado.');
  await repo.mesclarConta(contaId, { clienteId });
  limparCache(repo.empresaId);
}

// ---------------------------------------------------------------- Central

interface Leitura {
  em: number;
  lista: DadosCliente[];
  falhas: { conta: string; motivo: string }[];
}
const g = globalThis as unknown as { __atenaCentral?: Map<string, Leitura> };
const cache: Map<string, Leitura> = (g.__atenaCentral ??= new Map<string, Leitura>());
const VALIDADE_MS = 15 * 60 * 1000;

export function limparCache(empresaId: string) {
  cache.delete(empresaId);
}

export interface ResultadoCentral {
  demo: boolean;
  central: Central;
  lidoEm?: string;
  /** Contas que não deu pra ler (nome + motivo). */
  falhas: { conta: string; motivo: string }[];
}

/** Gestor vê só os clientes em que é responsável (lista vazia = todos). */
export function visivel(c: Pick<ClienteTrafego, 'responsaveis'>, papel: string, uid: string) {
  return papel !== 'gestor' || c.responsaveis.length === 0 || c.responsaveis.includes(uid);
}

async function lerTudo(repo: RepoTrafego, clientes: ClienteTrafego[], contas: ContaAnuncio[], hoje: string, d: DepsTrafego): Promise<Leitura> {
  const falhas: Leitura['falhas'] = [];
  const lista: DadosCliente[] = [];
  const demo = d.simulado ? dadosDemo(hoje) : [];
  const tokens = new Map<string, string | null>();
  for (const [i, cliente] of clientes.entries()) {
    const minhas = contas.filter((k) => k.clienteId === cliente.id);
    if (d.simulado) {
      lista.push({ ...demo[i % demo.length], cliente, contas: minhas.map((k) => ({ plataforma: k.plataforma, situacao: k.situacao, nome: k.nome })) });
      continue;
    }
    const leituras: LeituraConta[] = [];
    for (const k of minhas) {
      try {
        if (!k.conexaoId) throw new Error('sem conexão: conecte a Meta de novo');
        if (!tokens.has(k.conexaoId)) {
          const cif = await repo.tokenCifrado(k.conexaoId);
          tokens.set(k.conexaoId, cif ? d.decifrar(cif) : null);
        }
        const token = tokens.get(k.conexaoId);
        if (!token) throw new Error('acesso não encontrado: conecte a Meta de novo');
        leituras.push(await lerContaMeta(token, k, cliente.objetivo, hoje, d.f));
        await repo.mesclarConta(k.id, { ultimaLeitura: d.agora().toISOString() });
      } catch (e) {
        falhas.push({ conta: k.nome, motivo: (e as Error).message });
      }
    }
    lista.push(dadosDoCliente(cliente, minhas, leituras, hoje));
  }
  return { em: d.agora().getTime(), lista, falhas };
}

export async function centralDaEmpresa(repo: RepoTrafego, quem: { papel: string; uid: string }, hoje: string, d: DepsTrafego, atualizar = false): Promise<ResultadoCentral> {
  const clientes = (await repo.clientes()).filter((c) => c.ativo);
  const contas = (await repo.contas()).filter((c) => c.clienteId);
  const comConta = clientes.filter((c) => contas.some((k) => k.clienteId === c.id));
  if (comConta.length === 0) return { demo: true, central: montarCentral(dadosDemo(hoje), REGRAS_PADRAO, hoje), falhas: [] };

  let l = cache.get(repo.empresaId);
  if (atualizar || !l || d.agora().getTime() - l.em >= VALIDADE_MS) {
    l = await lerTudo(repo, comConta, contas, hoje, d);
    cache.set(repo.empresaId, l);
  }
  // Gestor: só os clientes dele, inclusive nos totais.
  const minha = l.lista.filter((x) => visivel(x.cliente, quem.papel, quem.uid));
  const nomes = new Set(minha.flatMap((x) => x.contas.map((k) => k.nome)));
  return {
    demo: false,
    central: montarCentral(minha, REGRAS_PADRAO, hoje),
    lidoEm: new Date(l.em).toISOString(),
    falhas: l.falhas.filter((f) => nomes.has(f.conta)),
  };
}

export type { ContaAnuncio };
