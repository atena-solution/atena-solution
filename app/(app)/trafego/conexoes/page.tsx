'use client';
// Conexões do Tráfego: botão "Conectar com a Meta" (Login do Facebook para Empresas) e as contas de anúncio que vieram,
// cada uma ligada a um cliente. Só LEITURA na Meta. Ver lib/integracoes/meta-ads.ts.
import { useState } from 'react';
import Link from 'next/link';
import { Check, Link2, Plug, RefreshCw, Unplug, Users } from 'lucide-react';
import { Botao, Cartao, Esqueleto, Modal, Select, Selo, Vazio, useToast } from '@/app/ui';
import { useDados, useSessao } from '@/lib/sessao';
import type { ClienteTrafego, ConexaoTrafego, ContaAnuncio } from '@/lib/trafego/tipos';

interface Tela {
  config: { disponivel: boolean; simulado: boolean; appId: string | null; configId: string | null; versao: string; modo?: 'code' | 'token' };
  conexoes: ConexaoTrafego[];
  contas: ContaAnuncio[];
  clientes: ClienteTrafego[];
}

declare global {
  interface Window {
    FB?: any;
    fbAsyncInit?: () => void;
  }
}

function carregarSdk(appId: string, versao: string): Promise<void> {
  return new Promise((ok, falhou) => {
    if (window.FB) return ok();
    window.fbAsyncInit = () => {
      window.FB.init({ appId, autoLogAppEvents: true, xfbml: false, version: versao });
      ok();
    };
    const s = document.createElement('script');
    s.src = 'https://connect.facebook.net/pt_BR/sdk.js';
    s.async = true;
    s.defer = true;
    s.crossOrigin = 'anonymous';
    s.onerror = () => falhou(new Error('Não deu pra abrir o login da Meta. Desligue o bloqueador de anúncios e tente de novo.'));
    document.body.appendChild(s);
  });
}

const SITUACAO: Record<ContaAnuncio['situacao'], { texto: string; tom: 'sucesso' | 'atencao' | 'erro' | 'neutro' }> = {
  ativa: { texto: 'Ativa', tom: 'sucesso' },
  pagamento: { texto: 'Pagamento pendente', tom: 'erro' },
  desativada: { texto: 'Desativada', tom: 'neutro' },
  'em-analise': { texto: 'Em análise', tom: 'atencao' },
  desconhecida: { texto: 'Situação desconhecida', tom: 'neutro' },
};

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });

export default function ConexoesTrafego() {
  const { api, sessao } = useSessao();
  const { avisar } = useToast();
  const { dados, erro, recarregar } = useDados<Tela>('/api/trafego/conexoes');
  const [conectando, setConectando] = useState(false);
  const [sair, setSair] = useState<ConexaoTrafego | null>(null);
  const [saindo, setSaindo] = useState(false);
  const dono = sessao?.papel === 'dono';

  if (erro) return <Cartao className="p-6 text-sm text-erro">{erro}</Cartao>;
  if (!dados) return <div className="space-y-4"><Esqueleto className="h-40" /><Esqueleto className="h-64" /></div>;
  const { config, conexoes, contas, clientes } = dados;
  const semCliente = contas.filter((c) => !c.clienteId).length;

  async function conectar() {
    setConectando(true);
    try {
      let code = 'simulado';
      let token = '';
      if (!config.simulado) {
        if (!config.disponivel || !config.appId || !config.configId) throw new Error('A conexão com a Meta ainda está sendo liberada. Fale com a Atena.');
        await carregarSdk(config.appId, config.versao);
        const porToken = config.modo === 'token';
        const obtido = await new Promise<string>((ok, falhou) => {
          window.FB.login(
            (resp: { authResponse?: { code?: string; accessToken?: string } }) => {
              const v = porToken ? resp?.authResponse?.accessToken : resp?.authResponse?.code;
              return v ? ok(v) : falhou(new Error('Conexão cancelada.'));
            },
            porToken ? { config_id: config.configId } : { config_id: config.configId, response_type: 'code', override_default_response_type: true },
          );
        });
        if (porToken) { token = obtido; code = ''; } else code = obtido;
      }
      const r = await api<{ conexao: ConexaoTrafego; contas: number }>('/api/trafego/conexoes', { corpo: token ? { token } : { code } });
      avisar(`Meta conectada: ${r.contas} conta${r.contas === 1 ? '' : 's'} de anúncio encontrada${r.contas === 1 ? '' : 's'}.`, 'sucesso');
      recarregar();
    } catch (e) {
      avisar((e as Error).message, 'erro');
    } finally {
      setConectando(false);
    }
  }

  async function ligar(conta: ContaAnuncio, clienteId: string) {
    try {
      await api('/api/trafego/contas', { corpo: { contaId: conta.id, clienteId } });
      avisar(clienteId ? `${conta.nome} ligada a ${clientes.find((c) => c.id === clienteId)?.nome}.` : `${conta.nome} solta.`, 'sucesso');
      recarregar();
    } catch (e) {
      avisar((e as Error).message, 'erro');
    }
  }

  async function desconectar() {
    if (!sair) return;
    setSaindo(true);
    try {
      await api('/api/trafego/conexoes', { metodo: 'DELETE', corpo: { id: sair.id } });
      avisar('Conexão removida. O acesso foi apagado da Atena.', 'sucesso');
      setSair(null);
      recarregar();
    } catch (e) {
      avisar((e as Error).message, 'erro');
    } finally {
      setSaindo(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-1">
        <p className="text-[13px] font-medium text-trafego">Conexões</p>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">Ligue a Meta uma vez, escolha as contas de cada cliente</h1>
        <p className="text-sm text-texto-2">A Atena só lê os números. Nada muda nas campanhas sem você confirmar.</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <Cartao className="p-5 lg:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex gap-3">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-trafego/10 text-trafego"><Plug className="size-5" aria-hidden /></div>
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">Meta (Facebook e Instagram)</h2>
                <p className="mt-0.5 text-[13px] text-texto-2">Entre com o Facebook do portfólio da agência e marque as contas de anúncio dos clientes.{config.modo === 'token' ? ' O acesso vale 60 dias; depois é só conectar de novo.' : ' O acesso não expira.'}</p>
              </div>
            </div>
            {dono && (
              <Botao onClick={conectar} carregando={conectando} icone={conexoes.length ? <RefreshCw className="size-4" /> : <Link2 className="size-4" />}>
                {conexoes.length ? 'Conectar de novo' : 'Conectar com a Meta'}
              </Botao>
            )}
          </div>
          {config.simulado && <p className="mt-3 text-[12px] text-texto-3">Modo de teste: a conexão traz contas de exemplo, sem falar com a Meta.</p>}
          {!dono && <p className="mt-3 text-[12px] text-texto-3">Só o dono da conta conecta ou desconecta a Meta.</p>}
          {conexoes.length > 0 && (
            <ul className="mt-4 divide-y divide-borda rounded-xl border border-borda">
              {conexoes.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-[14px] font-medium"><Check className="size-4 text-sucesso" aria-hidden />{c.nome}</p>
                    <p className="text-[12px] text-texto-3">{c.contas} conta{c.contas === 1 ? '' : 's'} · conectada em {data(c.conectadoEm)}{c.simulada ? ' · teste' : ''}</p>
                    {c.erro && <p className="mt-1 text-[12px] text-erro">{c.erro}</p>}
                  </div>
                  {dono && <Botao variante="fantasma" tamanho="p" icone={<Unplug className="size-4" />} onClick={() => setSair(c)}>Desconectar</Botao>}
                </li>
              ))}
            </ul>
          )}
        </Cartao>

        <div className="grid gap-4">
          {(['Google Ads', 'TikTok Ads'] as const).map((n) => (
            <Cartao key={n} className="flex items-center justify-between p-5">
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">{n}</h2>
                <p className="text-[13px] text-texto-2">Depois da Meta.</p>
              </div>
              <Selo>Em breve</Selo>
            </Cartao>
          ))}
        </div>
      </div>

      <Cartao className="p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">Contas de anúncio</h2>
            <p className="text-[13px] text-texto-2">
              {contas.length === 0 ? 'Conecte a Meta pra ver as contas.' : semCliente > 0 ? `${semCliente} sem cliente. Ligue cada uma ao cliente dono dela.` : 'Todas ligadas a um cliente.'}
            </p>
          </div>
          <Link href="/trafego/clientes" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-borda bg-superficie px-3 text-[13px] font-medium hover:border-borda-forte">
            <Users className="size-3.5" aria-hidden /> Clientes
          </Link>
        </div>
        {contas.length === 0 ? (
          <Vazio icone={<Plug className="size-6" />} titulo="Nenhuma conta ainda" descricao="Depois de conectar, as contas que o portfólio enxerga aparecem aqui." />
        ) : (
          <ul className="divide-y divide-borda">
            {[...contas].sort((a, b) => Number(!!a.clienteId) - Number(!!b.clienteId) || a.nome.localeCompare(b.nome)).map((c) => (
              <li key={c.id} className="grid gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto_260px] sm:items-center">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-medium">{c.nome}</p>
                  <p className="text-[12px] text-texto-3">{c.portfolioNome ? `${c.portfolioNome} · ` : ''}{c.idExterno} · {c.moeda}{c.ultimaLeitura ? ` · lida em ${data(c.ultimaLeitura)}` : ''}{!c.conexaoId ? ' · sem conexão' : ''}</p>
                </div>
                <Selo tom={SITUACAO[c.situacao].tom} ponto>{SITUACAO[c.situacao].texto}</Selo>
                <Select
                  aria-label={`Cliente da conta ${c.nome}`}
                  value={c.clienteId}
                  vazio="Sem cliente"
                  opcoes={clientes.map((k) => ({ valor: k.id, rotulo: k.nome }))}
                  onChange={(e) => ligar(c, e.target.value)}
                />
              </li>
            ))}
          </ul>
        )}
        {contas.length > 0 && clientes.length === 0 && (
          <p className="mt-3 text-[13px] text-texto-2">
            Cadastre os clientes primeiro em <Link href="/trafego/clientes" className="font-medium text-trafego underline-offset-2 hover:underline">Clientes</Link>.
          </p>
        )}
      </Cartao>

      <Modal
        aberto={!!sair}
        aoFechar={() => setSair(null)}
        titulo="Desconectar a Meta?"
        descricao={sair ? `O acesso de "${sair.nome}" é apagado da Atena. As contas continuam aqui, mas param de ser lidas até você conectar de novo. Nada muda na Meta.` : ''}
        rodape={
          <>
            <Botao variante="secundario" onClick={() => setSair(null)}>Cancelar</Botao>
            <Botao variante="perigo" carregando={saindo} onClick={desconectar}>Desconectar</Botao>
          </>
        }
      >
        <span />
      </Modal>
    </div>
  );
}
