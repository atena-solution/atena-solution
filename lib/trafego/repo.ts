// Acesso às coleções do Tráfego, preso a UMA empresa. Só o servidor usa (o navegador não lê nem grava — ver regras-dados.ts).
import { juntar, segmentoSeguro, type Banco } from '../dados/banco';
import type { ClienteTrafego, ConexaoTrafego, ContaAnuncio } from './tipos';

type Col = 'trafegoClientes' | 'trafegoConexoes' | 'trafegoContas';

export function repoTrafego(b: Banco, empresaId: string) {
  const base = juntar('empresas', segmentoSeguro(empresaId));
  const col = (c: Col) => `${base}/${c}`;
  const doc = (c: Col, id: string) => `${base}/${juntar(c, id)}`;
  const segredo = (conexaoId: string) => juntar('segredos', `trafego_${empresaId}_${conexaoId}`);
  return {
    empresaId,
    clientes: () => b.listar<ClienteTrafego>(col('trafegoClientes')),
    cliente: (id: string) => b.obter<ClienteTrafego>(doc('trafegoClientes', id)),
    salvarCliente: (c: ClienteTrafego) => b.gravar(doc('trafegoClientes', c.id), c),
    apagarCliente: (id: string) => b.apagar(doc('trafegoClientes', id)),
    conexoes: () => b.listar<ConexaoTrafego>(col('trafegoConexoes')),
    conexao: (id: string) => b.obter<ConexaoTrafego>(doc('trafegoConexoes', id)),
    salvarConexao: (c: ConexaoTrafego) => b.gravar(doc('trafegoConexoes', c.id), c),
    mesclarConexao: (id: string, d: Partial<ConexaoTrafego>) => b.mesclar(doc('trafegoConexoes', id), d),
    apagarConexao: async (id: string) => {
      await b.apagar(segredo(id));
      await b.apagar(doc('trafegoConexoes', id));
    },
    contas: () => b.listar<ContaAnuncio>(col('trafegoContas')),
    conta: (id: string) => b.obter<ContaAnuncio>(doc('trafegoContas', id)),
    salvarConta: (c: ContaAnuncio) => b.gravar(doc('trafegoContas', c.id), c),
    mesclarConta: (id: string, d: Partial<ContaAnuncio>) => b.mesclar(doc('trafegoContas', id), d),
    apagarConta: (id: string) => b.apagar(doc('trafegoContas', id)),
    tokenCifrado: async (conexaoId: string) => (await b.obter<{ tokenCifrado: string }>(segredo(conexaoId)))?.tokenCifrado ?? null,
    salvarToken: (conexaoId: string, tokenCifrado: string) => b.gravar(segredo(conexaoId), { tokenCifrado, empresaId, em: new Date().toISOString() }),
  };
}

export type RepoTrafego = ReturnType<typeof repoTrafego>;
