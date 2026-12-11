'use client';
import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Check, CircleDollarSign, Eye, PauseCircle, Plug, RefreshCw, Sparkles, Target, TrendingUp, Wallet } from 'lucide-react';
import Link from 'next/link';
import { Botao, Cartao, cx, Esqueleto, Selo, useToast } from '@/app/ui';
import { useDados } from '@/lib/sessao';
import type { Central, CartaoCliente, ItemAcao } from '@/lib/trafego/central';
import { AnelNota, GraficoAgencia, Linha, RitmoVerba } from './_componentes/graficos';

const reais = (n: number, casas = 0) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: casas, maximumFractionDigits: casas });
const inteiro = (n: number) => n.toLocaleString('pt-BR');
const COR_FAROL = { verde: 'var(--sucesso)', amarelo: 'var(--atencao)', vermelho: 'var(--erro)', cinza: 'var(--texto-3)' } as const;
const NOME_RESULTADO: Record<CartaoCliente['objetivo'], string> = { mensagens: 'conversas', leads: 'leads', vendas: 'vendas', trafego: 'cliques', alcance: 'pessoas' };
const PLATAFORMA: Record<string, string> = { meta: 'Meta', google: 'Google', tiktok: 'TikTok' };

export default function CentralTrafego() {
  const [atualizar, setAtualizar] = useState(0);
  const { dados, erro } = useDados<{ demo: boolean; central: Central; lidoEm?: string; falhas: { conta: string; motivo: string }[] }>(
    atualizar ? `/api/trafego/central?atualizar=1&v=${atualizar}` : '/api/trafego/central',
  );
  const [filtro, setFiltro] = useState<'todos' | 'atencao'>('todos');

  if (erro) return <Cartao className="p-6 text-sm text-erro">{erro}</Cartao>;
  if (!dados) return <EsqueletoCentral />;
  const { central, demo, lidoEm, falhas } = dados;
  const clientes = filtro === 'atencao' ? central.clientes.filter((c) => c.saude.farol === 'vermelho' || c.saude.farol === 'amarelo') : central.clientes;

  return (
    <div className="space-y-6">
      {demo && (
        <div className="flex flex-col gap-3 rounded-cartao border border-trafego/25 bg-trafego/[0.06] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-texto-2">
            <strong className="font-semibold text-texto">Demonstração.</strong> Agência e clientes de exemplo, números inventados. Conecte o Meta para ver as suas contas.
          </p>
          <Link href="/trafego/conexoes" className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-borda bg-superficie px-3 text-[13px] font-medium hover:border-borda-forte">
            <Plug className="size-3.5" aria-hidden /> Conectar Meta
          </Link>
        </div>
      )}

      {!demo && falhas.length > 0 && (
        <div className="rounded-cartao border border-erro/25 bg-erro/[0.06] px-4 py-3 text-[13px] text-texto-2">
          <strong className="font-semibold text-texto">Não deu pra ler {falhas.length === 1 ? '1 conta' : `${falhas.length} contas`}.</strong>{' '}
          {falhas.map((f) => `${f.conta}: ${f.motivo}`).join(' · ')}{' '}
          <Link href="/trafego/conexoes" className="font-medium text-trafego underline-offset-2 hover:underline">Ver conexões</Link>
        </div>
      )}

      <header className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] font-medium text-trafego">Central da agência</p>
          {!demo && (
            <button type="button" onClick={() => setAtualizar(Date.now())} className="inline-flex items-center gap-1.5 text-[12px] text-texto-3 hover:text-texto">
              <RefreshCw className="size-3.5" aria-hidden />
              {lidoEm ? `Lido às ${new Date(lidoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · atualizar` : 'Atualizar'}
            </button>
          )}
        </div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">
          {central.kpis.clientes} {central.kpis.clientes === 1 ? 'cliente' : 'clientes'}, <span className="titulo-serif italic font-normal">{reais(central.kpis.gastoMes)}</span> investidos no mês
        </h1>
        <p className="text-sm text-texto-2">
          {central.kpis.alertas > 0 ? central.kpis.alertas === 1 ? "1 ponto pede a sua atenção agora." : `${central.kpis.alertas} pontos pedem a sua atenção agora.` : 'Tudo no ritmo. Nenhum alerta importante.'}
          {central.kpis.economiaDiaSugerida > 0 && <> Dá pra economizar cerca de <strong className="font-semibold text-texto">{reais(central.kpis.economiaDiaSugerida)} por dia</strong>.</>}
        </p>
      </header>

      <Kpis central={central} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <Cartao className="p-5">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">Últimos 30 dias, todos os clientes</h2>
              <p className="text-[13px] text-texto-2">Linha = gasto por dia · barras = resultados</p>
            </div>
            <div className="flex items-center gap-4 text-[12px] text-texto-3">
              <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-trafego" />Gasto</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-acento-2/30" />Resultados</span>
            </div>
          </div>
          <GraficoAgencia serie={central.serie} formatarGasto={(n) => reais(n)} />
          <ResumoSemana serie={central.serie} />
        </Cartao>
        <PrecisaDeVoce acoes={central.acoes} />
      </div>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold tracking-tight">Clientes <span className="font-normal text-texto-3">· pior primeiro</span></h2>
          <div role="group" aria-label="Filtrar clientes" className="inline-flex rounded-[10px] border border-borda bg-superficie p-0.5 text-[13px]">
            {(['todos', 'atencao'] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFiltro(f)} aria-pressed={filtro === f} className={cx('h-7 rounded-lg px-3 font-medium transition-colors', filtro === f ? 'bg-superficie-2 text-texto' : 'text-texto-3 hover:text-texto-2')}>
                {f === 'todos' ? 'Todos' : 'Precisam de atenção'}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {clientes.map((c) => (
            <CartaoDoCliente key={c.id} c={c} hoje={central.hoje} />
          ))}
        </div>
      </section>
    </div>
  );
}

function ResumoSemana({ serie }: { serie: Central['serie'] }) {
  const soma = (xs: Central['serie']) => xs.reduce((t, d) => ({ gasto: t.gasto + d.gasto, resultados: t.resultados + d.resultados }), { gasto: 0, resultados: 0 });
  const a = soma(serie.slice(-7));
  const b = soma(serie.slice(-14, -7));
  const cpa = (x: { gasto: number; resultados: number }) => (x.resultados ? x.gasto / x.resultados : 0);
  const pct = (x: number, y: number) => (y ? Math.round(((x - y) / y) * 1000) / 10 : null);
  const itens = [
    { rotulo: 'Gasto por dia (7 dias)', valor: reais(a.gasto / 7), v: pct(a.gasto, b.gasto), inverter: false, neutro: true },
    { rotulo: 'Resultados por dia', valor: (a.resultados / 7).toLocaleString('pt-BR', { maximumFractionDigits: 1 }), v: pct(a.resultados, b.resultados), inverter: false },
    { rotulo: 'Custo por resultado (7 dias)', valor: reais(cpa(a), 2), v: pct(cpa(a), cpa(b)), inverter: true },
  ];
  return (
    <div className="mt-4 grid grid-cols-3 gap-3 border-t border-borda pt-4">
      {itens.map((i) => (
        <div key={i.rotulo}>
          <p className="text-[12px] text-texto-3">{i.rotulo}</p>
          <p className="mt-0.5 font-mono text-[17px] font-medium">{i.valor} {i.neutro ? <span className="text-[12px] text-texto-3">{i.v !== null ? `${i.v > 0 ? '+' : ''}${i.v.toLocaleString('pt-BR')}%` : ''}</span> : <Variacao v={i.v} inverter={i.inverter} />}</p>
        </div>
      ))}
    </div>
  );
}

function Variacao({ v, inverter }: { v: number | null; inverter?: boolean }) {
  if (v === null || v === 0) return <span className="text-[12px] text-texto-3">—</span>;
  const bom = inverter ? v < 0 : v > 0;
  const Icone = v > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cx('inline-flex items-center gap-0.5 font-mono text-[12px]', bom ? 'text-sucesso' : 'text-erro')}>
      <Icone className="size-3.5" aria-hidden />
      {Math.abs(v).toLocaleString('pt-BR')}%
    </span>
  );
}

function Kpis({ central }: { central: Central }) {
  const k = central.kpis;
  const [a, m, d] = central.hoje.split('-').map(Number);
  const fracao = d / new Date(Date.UTC(a, m, 0)).getUTCDate();
  const itens = [
    { rotulo: 'Investido no mês', valor: reais(k.gastoMes), icone: Wallet, extra: k.verbaMes > 0 && <div className="mt-3"><RitmoVerba gasto={k.gastoMes} verba={k.verbaMes} fracaoDoMes={fracao} /><p className="mt-1.5 text-[12px] text-texto-3">de {reais(k.verbaMes)} de verba · <Variacao v={k.variacaoGasto} /> na semana</p></div> },
    { rotulo: 'Resultados', valor: inteiro(k.resultadosMes), icone: Target, extra: <p className="mt-3 text-[12px] text-texto-3">conversas, leads e vendas</p> },
    { rotulo: 'Custo por resultado', valor: reais(k.cpaMedio, 2), icone: CircleDollarSign, extra: <p className="mt-3 text-[12px] text-texto-3">média de todos os clientes</p> },
    { rotulo: 'Economia possível', valor: `${reais(k.economiaDiaSugerida)}/dia`, icone: TrendingUp, destaque: true, extra: <p className="mt-3 text-[12px] text-texto-3">≈ {reais(k.economiaDiaSugerida * 30)} por mês se aplicar</p> },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {itens.map(({ rotulo, valor, icone: Icone, extra, destaque }) => (
        <Cartao key={rotulo} className={cx('relative overflow-hidden p-4', destaque && 'border-trafego/30')}>
          {destaque && <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-trafego/10 blur-2xl" />}
          <div className="flex items-center gap-2 text-[13px] text-texto-2">
            <Icone className={cx('size-4', destaque ? 'text-trafego' : 'text-texto-3')} aria-hidden />
            {rotulo}
          </div>
          <p className="mt-2 font-mono text-[22px] font-medium tracking-tight text-texto sm:text-[26px]">{valor}</p>
          {extra}
        </Cartao>
      ))}
    </div>
  );
}

const ICONE_ACAO = { sugestao: PauseCircle, anomalia: AlertTriangle, conta: AlertTriangle, fechamento: Target };

function PrecisaDeVoce({ acoes }: { acoes: ItemAcao[] }) {
  const { avisar } = useToast();
  const [feitas, setFeitas] = useState<Set<number>>(new Set());
  const lista = acoes.slice(0, 4);
  return (
    <Cartao className="flex flex-col">
      <div className="flex items-center justify-between px-5 pt-5">
        <h2 className="text-[15px] font-semibold tracking-tight">Precisa de você agora</h2>
        <Selo tom={acoes.some((a) => a.gravidade === 'alta') ? 'erro' : 'neutro'} ponto aoVivo={acoes.some((a) => a.gravidade === 'alta')}>{acoes.length}</Selo>
      </div>
      {lista.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-texto-2">Nada pendente. A Atena avisa quando algo sair do ritmo.</p>
      ) : (
        <ul className="mt-3 flex-1 divide-y divide-borda">
          {lista.map((a, i) => {
            const Icone = a.acao === 'alertar' ? Eye : ICONE_ACAO[a.tipo];
            const feito = feitas.has(i);
            return (
              <li key={i} className={cx('flex gap-3 px-5 py-3 transition-opacity', feito && 'opacity-45')}>
                <span className={cx('mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg', a.gravidade === 'alta' ? 'bg-erro/10 text-erro' : a.gravidade === 'media' ? 'bg-atencao/10 text-atencao' : 'bg-superficie-2 text-texto-2')}>
                  <Icone className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-texto-3">{a.clienteNome}</p>
                  <p className="truncate text-[14px] font-medium">{a.titulo}</p>
                  <p className="text-[12.5px] leading-snug text-texto-2">{a.texto}</p>
                  {a.economiaDia ? <p className="mt-1 font-mono text-[12px] text-sucesso">economiza ~{reais(a.economiaDia)}/dia</p> : null}
                </div>
                {a.tipo === 'sugestao' && a.acao !== 'alertar' && (
                  <Botao
                    tamanho="p"
                    variante="secundario"
                    disabled={feito}
                    icone={feito ? <Check className="size-3.5" /> : undefined}
                    onClick={() => {
                      setFeitas((s) => new Set(s).add(i));
                      avisar('Simulação: nada foi alterado na Meta. Aplicar de verdade entra na fase 2, com a sua confirmação.');
                    }}
                    className="self-center"
                  >
                    {feito ? 'Feito' : 'Aplicar'}
                  </Botao>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {acoes.length > lista.length && (
        <Link href="/trafego/alertas" className="border-t border-borda px-5 py-2.5 text-[13px] font-medium text-trafego hover:underline">
          Ver mais {acoes.length - lista.length}
        </Link>
      )}
      <div className="border-t border-borda px-5 py-3 text-[12px] text-texto-3">
        <Sparkles className="mr-1 inline size-3.5 text-trafego" aria-hidden />
        Sugestões das regras de economia. Nada muda nas contas sem você confirmar.
      </div>
    </Cartao>
  );
}

function CartaoDoCliente({ c, hoje }: { c: CartaoCliente; hoje: string }) {
  const [a, m, d] = hoje.split('-').map(Number);
  const fracao = d / new Date(Date.UTC(a, m, 0)).getUTCDate();
  const cor = COR_FAROL[c.saude.farol];
  const serie = useMemo(() => c.serie.slice(-14).map((s) => s.resultados), [c.serie]);
  const usaRoas = c.objetivo === 'vendas' && c.metaRoas;
  const valorMeta = usaRoas ? `${c.mes.roas.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}x` : reais(c.mes.cpa, 2);
  const textoMeta = usaRoas ? `meta ${c.metaRoas}x` : c.metaCpa ? `meta ${reais(c.metaCpa, 2)}` : 'sem meta';
  return (
    <Cartao className="group relative overflow-hidden p-4 transition duration-200 hover:-translate-y-0.5 hover:border-borda-forte">
      <span aria-hidden className="absolute inset-y-0 left-0 w-[3px]" style={{ background: cor }} />
      <div className="flex items-start gap-3">
        <AnelNota nota={c.saude.nota} cor={cor} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15px] font-semibold tracking-tight">{c.nome}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {c.segmento && <span className="text-[12px] text-texto-3">{c.segmento}</span>}
            {c.plataformas.map((p) => (
              <span key={p} className="rounded-md border border-borda px-1.5 py-px text-[11px] text-texto-2">{PLATAFORMA[p]}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <p className="text-[12px] text-texto-3">{c.mes.resultados > 0 ? NOME_RESULTADO[c.objetivo] : 'resultados'} no mês</p>
          <p className="font-mono text-[18px] font-medium">{inteiro(c.mes.resultados)} <Variacao v={c.variacaoResultados} /></p>
        </div>
        <div>
          <p className="text-[12px] text-texto-3">{usaRoas ? 'ROAS' : 'custo por resultado'}</p>
          <p className="font-mono text-[18px] font-medium">{valorMeta} {!usaRoas && <Variacao v={c.variacaoCpa} inverter />}</p>
          <p className="text-[11.5px] text-texto-3">{textoMeta}</p>
        </div>
      </div>

      {c.fechamento && (
        <div className="mt-3 flex items-baseline justify-between gap-2 rounded-lg bg-superficie-2 px-3 py-2">
          <div>
            <p className="text-[12px] text-texto-3">CPA por cliente fechado</p>
            <p className={cx('font-mono text-[15px] font-medium', c.fechamento.meta && c.fechamento.custo !== null && c.fechamento.custo > c.fechamento.meta && 'text-erro')}>
              {c.fechamento.custo !== null ? reais(c.fechamento.custo, 2) : '—'}
            </p>
          </div>
          <p className="text-right text-[11.5px] text-texto-3">
            {c.fechamento.fechados === null ? 'fechados no mês: não informado' : `${inteiro(c.fechamento.fechados)} fechado${c.fechamento.fechados === 1 ? '' : 's'} no mês`}
            {c.fechamento.meta ? <><br />meta {reais(c.fechamento.meta, 2)}</> : null}
          </p>
        </div>
      )}

      <div className="mt-3 h-10">
        <Linha valores={serie} cor={cor} />
      </div>

      {c.verbaMensal ? (
        <div className="mt-3">
          <div className="mb-1.5 flex justify-between text-[12px] text-texto-3">
            <span>{reais(c.mes.gasto)} de {reais(c.verbaMensal)}</span>
            <span className="font-mono">{c.ritmo !== null ? `ritmo ${Math.round(c.ritmo * 100)}%` : ''}</span>
          </div>
          <RitmoVerba gasto={c.mes.gasto} verba={c.verbaMensal} fracaoDoMes={fracao} />
        </div>
      ) : null}

      {(c.saude.motivos.length > 0 || c.contaComProblema) && (
        <ul className="mt-3 space-y-1 border-t border-borda pt-3">
          {c.contaComProblema && <li className="text-[12.5px] text-erro">{c.contaComProblema}</li>}
          {c.saude.motivos.slice(0, 2).map((t) => (
            <li key={t} className="text-[12.5px] text-texto-2">{t}</li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}

function EsqueletoCentral() {
  return (
    <div className="space-y-6">
      <Esqueleto className="h-16 w-2/3" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Esqueleto key={i} className="h-28" />)}</div>
      <Esqueleto className="h-64" />
    </div>
  );
}
