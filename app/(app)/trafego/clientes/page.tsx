'use client';
// Clientes da agência: objetivo, metas (CPA/ROAS), verba do mês e as contas ligadas. É daqui que a Central tira as metas.
import { useState } from 'react';
import Link from 'next/link';
import { Pencil, Plug, Plus, Trash2, Users } from 'lucide-react';
import { Botao, Campo, Cartao, Esqueleto, Folha, Modal, Select, Selo, Vazio, useToast } from '@/app/ui';
import { useDados, useSessao } from '@/lib/sessao';
import type { ClienteTrafego, ContaAnuncio } from '@/lib/trafego/tipos';

interface Tela {
  clientes: ClienteTrafego[];
  contas: ContaAnuncio[];
}

const OBJETIVOS: { valor: ClienteTrafego['objetivo']; rotulo: string; resultado: string }[] = [
  { valor: 'mensagens', rotulo: 'Conversas no WhatsApp/Direct', resultado: 'conversa' },
  { valor: 'leads', rotulo: 'Leads (cadastros)', resultado: 'lead' },
  { valor: 'vendas', rotulo: 'Vendas no site', resultado: 'venda' },
  { valor: 'trafego', rotulo: 'Cliques no site', resultado: 'clique' },
  { valor: 'alcance', rotulo: 'Alcance', resultado: 'pessoa alcançada' },
];

const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 });
const VAZIO: Partial<ClienteTrafego> = { nome: '', objetivo: 'mensagens' };
/** Mês atual em São Paulo ("AAAA-MM"), o mesmo da Central. */
const mesAtual = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 7);
const NOME_MES = () => new Date().toLocaleDateString('pt-BR', { month: 'long', timeZone: 'America/Sao_Paulo' });

export default function ClientesTrafego() {
  const { api, sessao } = useSessao();
  const { avisar } = useToast();
  const { dados, erro, recarregar } = useDados<Tela>('/api/trafego/conexoes');
  const [edicao, setEdicao] = useState<Partial<ClienteTrafego> | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [apagar, setApagar] = useState<ClienteTrafego | null>(null);
  const [apagando, setApagando] = useState(false);

  if (erro) return <Cartao className="p-6 text-sm text-erro">{erro}</Cartao>;
  if (!dados) return <div className="grid gap-4 md:grid-cols-2"><Esqueleto className="h-40" /><Esqueleto className="h-40" /></div>;
  const { clientes, contas } = dados;
  const ordenados = [...clientes].sort((a, b) => a.nome.localeCompare(b.nome));

  async function salvar() {
    if (!edicao) return;
    setSalvando(true);
    try {
      await api('/api/trafego/clientes', { corpo: edicao });
      avisar(edicao.id ? 'Cliente atualizado.' : 'Cliente cadastrado. Agora ligue a conta de anúncio dele em Conexões.', 'sucesso');
      setEdicao(null);
      recarregar();
    } catch (e) {
      avisar((e as Error).message, 'erro');
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarApagar() {
    if (!apagar) return;
    setApagando(true);
    try {
      await api('/api/trafego/clientes', { metodo: 'DELETE', corpo: { id: apagar.id } });
      avisar('Cliente apagado da Atena. Nada mudou na Meta.', 'sucesso');
      setApagar(null);
      recarregar();
    } catch (e) {
      avisar((e as Error).message, 'erro');
    } finally {
      setApagando(false);
    }
  }

  const campo = (k: keyof ClienteTrafego) => ({
    value: edicao?.[k] === undefined ? '' : String(edicao[k]),
    onChange: (e: { target: { value: string } }) => setEdicao((x) => ({ ...x, [k]: e.target.value })),
  });
  const objetivo = OBJETIVOS.find((o) => o.valor === edicao?.objetivo) ?? OBJETIVOS[0];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[13px] font-medium text-trafego">Clientes</p>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Quem a agência atende</h1>
          <p className="text-sm text-texto-2">A meta de cada cliente é o que a Atena usa pra dizer se está indo bem e onde dá pra economizar.</p>
        </div>
        <Botao icone={<Plus className="size-4" />} onClick={() => setEdicao({ ...VAZIO })}>Novo cliente</Botao>
      </header>

      {ordenados.length === 0 ? (
        <Cartao className="p-6">
          <Vazio icone={<Users className="size-6" />} titulo="Nenhum cliente ainda" descricao="Cadastre o primeiro cliente e depois ligue a conta de anúncio dele." acao={<Botao icone={<Plus className="size-4" />} onClick={() => setEdicao({ ...VAZIO })}>Novo cliente</Botao>} />
        </Cartao>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ordenados.map((c) => {
            const minhas = contas.filter((k) => k.clienteId === c.id);
            const obj = OBJETIVOS.find((o) => o.valor === c.objetivo);
            return (
              <Cartao key={c.id} className="flex flex-col gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-[15px] font-semibold tracking-tight">{c.nome}</h2>
                    <p className="text-[13px] text-texto-2">{c.segmento ? `${c.segmento} · ` : ''}{obj?.rotulo}</p>
                  </div>
                  {!c.ativo && <Selo>Pausado</Selo>}
                </div>
                <dl className="grid grid-cols-2 gap-3 text-[13px]">
                  <div>
                    <dt className="text-texto-3">Meta por {obj?.resultado ?? 'resultado'}</dt>
                    <dd className="font-medium">{c.metaCpa ? reais(c.metaCpa) : <span className="text-texto-3">sem meta</span>}</dd>
                  </div>
                  <div>
                    <dt className="text-texto-3">Verba do mês</dt>
                    <dd className="font-medium">{c.verbaMensal ? reais(c.verbaMensal) : <span className="text-texto-3">não definida</span>}</dd>
                  </div>
                  {(c.metaCustoFechamento || c.fechamentos?.[mesAtual()] !== undefined) && (
                    <>
                      <div>
                        <dt className="text-texto-3">CPA por cliente fechado</dt>
                        <dd className="font-medium">{c.metaCustoFechamento ? reais(c.metaCustoFechamento) : <span className="text-texto-3">sem meta</span>}</dd>
                      </div>
                      <div>
                        <dt className="text-texto-3">Fechados em {NOME_MES()}</dt>
                        <dd className="font-medium">{c.fechamentos?.[mesAtual()] ?? <span className="text-texto-3">não informado</span>}</dd>
                      </div>
                    </>
                  )}
                </dl>
                <div className="flex flex-wrap gap-1.5">
                  {minhas.length === 0 ? (
                    <Link href="/trafego/conexoes" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-trafego underline-offset-2 hover:underline">
                      <Plug className="size-3.5" aria-hidden /> Ligar conta de anúncio
                    </Link>
                  ) : (
                    minhas.map((k) => <Selo key={k.id} tom={k.situacao === 'ativa' ? 'sucesso' : 'atencao'} ponto>{k.nome}</Selo>)
                  )}
                </div>
                <div className="mt-auto flex gap-2 border-t border-borda pt-3">
                  <Botao variante="secundario" tamanho="p" icone={<Pencil className="size-3.5" />} onClick={() => setEdicao({ ...c })}>Editar</Botao>
                  {sessao?.papel === 'dono' && <Botao variante="fantasma" tamanho="p" icone={<Trash2 className="size-3.5" />} onClick={() => setApagar(c)}>Apagar</Botao>}
                </div>
              </Cartao>
            );
          })}
        </div>
      )}

      <Folha
        aberto={!!edicao}
        aoFechar={() => setEdicao(null)}
        titulo={edicao?.id ? `Editar ${edicao.nome}` : 'Novo cliente'}
        descricao="As metas valem pra Central, pros alertas e pras sugestões de economia."
        rodape={
          <>
            <Botao variante="secundario" onClick={() => setEdicao(null)}>Cancelar</Botao>
            <Botao carregando={salvando} onClick={salvar}>Salvar</Botao>
          </>
        }
      >
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); salvar(); }}>
          <Campo rotulo="Nome do cliente" placeholder="Clínica Luz" maxLength={80} required {...campo('nome')} />
          <Campo rotulo="Segmento (opcional)" placeholder="Estética, barbearia, loja…" maxLength={60} {...campo('segmento')} />
          <Select rotulo="O que conta como resultado" opcoes={OBJETIVOS.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))} {...campo('objetivo')} />
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo={`Meta por ${objetivo.resultado} (R$)`} inputMode="decimal" placeholder="25,00" {...campo('metaCpa')} />
            <Campo rotulo="Verba do mês (R$)" inputMode="decimal" placeholder="3.000" {...campo('verbaMensal')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="CPA por cliente fechado (R$)" inputMode="decimal" placeholder="300" ajuda="Quanto pode custar cada cliente que fecha negócio." {...campo('metaCustoFechamento')} />
            <Campo
              rotulo={`Fechados em ${NOME_MES()}`}
              inputMode="numeric"
              placeholder="0"
              ajuda="Só quem veio do anúncio (indicação não conta). Conta no mês em que fechou."
              value={edicao?.fechamentos?.[mesAtual()] === undefined ? '' : String(edicao.fechamentos[mesAtual()])}
              onChange={(e: { target: { value: string } }) =>
                setEdicao((x) => ({ ...x, fechamentos: { ...(x?.fechamentos ?? {}), [mesAtual()]: e.target.value.replace(/\D/g, '') as unknown as number } }))
              }
            />
          </div>
          {edicao?.objetivo === 'vendas' && <Campo rotulo="Meta de ROAS (opcional)" inputMode="decimal" placeholder="4" ajuda="Quanto volta em vendas pra cada R$ 1 investido." {...campo('metaRoas')} />}
          <Campo rotulo="WhatsApp do relatório (opcional)" inputMode="tel" placeholder="(11) 99999-0000" ajuda="Quem recebe o resumo semanal. O envio automático vem na próxima etapa." {...campo('whatsappRelatorio')} />
          <label className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={edicao?.ativo ?? true} onChange={(e) => setEdicao((x) => ({ ...x, ativo: e.target.checked }))} className="size-4 accent-[var(--color-trafego)]" />
            Acompanhar na Central
          </label>
        </form>
      </Folha>

      <Modal
        aberto={!!apagar}
        aoFechar={() => setApagar(null)}
        titulo={`Apagar ${apagar?.nome ?? ''}?`}
        descricao="O cliente e as metas dele saem da Atena. As contas de anúncio ficam sem cliente. Nada muda na Meta. Não dá pra desfazer."
        rodape={
          <>
            <Botao variante="secundario" onClick={() => setApagar(null)}>Cancelar</Botao>
            <Botao variante="perigo" carregando={apagando} onClick={confirmarApagar}>Apagar</Botao>
          </>
        }
      >
        <span />
      </Modal>
    </div>
  );
}
