'use client'

// Botão "Conectar com a Meta" (Cadastro Incorporado v4). Doc oficial lida em 10/11/2026 — ver lib/integracoes/meta-cadastro.ts.
import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, CreditCard, Loader2, Smartphone, Sparkles, X } from 'lucide-react'
import { Botao, Cartao, CabecalhoCartao, CorpoCartao, useToast } from '@/app/ui'
import { useDados, useSessao } from '@/lib/sessao'

interface Passo {
  etapa: string
  ok: boolean
  msg: string
}

type Andamento =
  | { fase: 'meta'; modo: 'app' | 'novo' }
  | { fase: 'servidor'; modo: 'app' | 'novo' }
  | { fase: 'ok'; numero: string; nome: string; coexistencia: boolean; passos: Passo[] }
  | { fase: 'erro'; msg: string; dica: string }

const NOME_ETAPA: Record<string, string> = {
  simulado: 'Modo de teste',
  token: 'Acesso liberado pela Meta',
  webhook: 'Mensagens chegando na Atena',
  registro: 'Número registrado na API',
  smb_app_state_sync: 'Contatos do celular',
  history: 'Histórico de conversas',
  modelos: 'Modelos de mensagem',
}

/** Traduz o erro em "o que fazer agora". */
export function dicaDoErro(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('cancelad')) return 'Você fechou a janela da Meta antes de terminar. Clique de novo e vá até o fim.'
  if (m.includes('minutos') || m.includes('código')) return 'Demorou demais entre a janela da Meta e a Atena. Clique de novo e conclua sem pausar.'
  if (m.includes('outra empresa')) return 'Esse número já está ligado em outra conta da Atena. Desconecte lá primeiro ou fale com o suporte.'
  if (m.includes('bloqueador')) return 'Algum bloqueador do navegador impediu a janela da Meta. Desligue e recarregue a página.'
  if (m.includes('liberada') || m.includes('aguardando')) return 'A conexão automática ainda está sendo liberada pela Meta. Use a conexão manual ou fale com a Atena.'
  if (m.includes('pin') || m.includes('two-step') || m.includes('verificação em duas etapas')) return 'O número tem verificação em duas etapas com outro PIN. Desligue a verificação em duas etapas no WhatsApp desse número e tente de novo.'
  return 'Tente de novo. Se repetir, mande um print desta mensagem pro suporte da Atena.'
}

interface Config {
  disponivel: boolean
  appId: string | null
  configId: string | null
  versao: string
}

declare global {
  interface Window {
    FB?: any
    fbAsyncInit?: () => void
  }
}

function carregarSdk(appId: string, versao: string): Promise<void> {
  return new Promise((ok, falhou) => {
    if (window.FB) return ok()
    window.fbAsyncInit = () => {
      window.FB.init({ appId, autoLogAppEvents: true, xfbml: true, version: versao })
      ok()
    }
    const s = document.createElement('script')
    s.src = 'https://connect.facebook.net/pt_BR/sdk.js'
    s.async = true
    s.defer = true
    s.crossOrigin = 'anonymous'
    s.onerror = () => falhou(new Error('Não deu pra abrir o login da Meta. Desligue o bloqueador de anúncios e tente de novo.'))
    document.body.appendChild(s)
  })
}

export function ConectarMeta({ simulado, aoConectar }: { simulado: boolean; aoConectar: () => void }) {
  const { api } = useSessao()
  const { avisar } = useToast()
  const { dados: cfg } = useDados<Config>('/api/whatsapp/cadastro')
  const [rodando, setRodando] = useState<'app' | 'novo' | null>(null)
  const [andamento, setAndamento] = useState<Andamento | null>(null)
  const sessaoMeta = useRef<{ wabaId?: string; phoneNumberId?: string; fim?: string }>({})

  // A janela da Meta avisa por postMessage quais conta e número a pessoa escolheu.
  useEffect(() => {
    function ouvir(ev: MessageEvent) {
      if (!String(ev.origin).endsWith('facebook.com')) return
      try {
        const d = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data
        if (d?.type !== 'WA_EMBEDDED_SIGNUP') return
        if (d.event === 'CANCEL') sessaoMeta.current = { fim: 'CANCEL' }
        else if (d.event === 'ERROR') sessaoMeta.current = { fim: `ERRO: ${d.data?.error_message ?? ''}` }
        else sessaoMeta.current = { wabaId: d.data?.waba_id, phoneNumberId: d.data?.phone_number_id, fim: d.event }
      } catch {
        /* outras mensagens do Facebook */
      }
    }
    window.addEventListener('message', ouvir)
    return () => window.removeEventListener('message', ouvir)
  }, [])

  async function concluir(modo: 'app' | 'novo', code: string) {
    const s = sessaoMeta.current
    setAndamento({ fase: 'servidor', modo })
    const r = await api<{ numero: string; nome: string; coexistencia: boolean; passos: Passo[] }>('/api/whatsapp/cadastro', {
      corpo: { modo, code, wabaId: s.wabaId, phoneNumberId: s.phoneNumberId },
    })
    setAndamento({ fase: 'ok', numero: r.numero, nome: r.nome, coexistencia: r.coexistencia, passos: r.passos ?? [] })
    avisar(`WhatsApp conectado: ${r.nome || r.numero}${r.coexistencia ? ' — continua no app do celular' : ''}`, 'sucesso')
    aoConectar()
  }

  async function conectar(modo: 'app' | 'novo') {
    setRodando(modo)
    setAndamento({ fase: 'meta', modo })
    sessaoMeta.current = {}
    try {
      if (simulado) {
        await concluir(modo, 'simulado')
        return
      }
      if (!cfg?.disponivel || !cfg.appId || !cfg.configId) throw new Error('Conexão automática ainda não liberada pela Meta. Use a conexão manual abaixo ou fale com a Atena.')
      await carregarSdk(cfg.appId, cfg.versao)
      const extras: Record<string, unknown> = { setup: {} }
      if (modo === 'app') Object.assign(extras, { featureType: 'whatsapp_business_app_onboarding', sessionInfoVersion: '3' })
      const code = await new Promise<string>((ok, falhou) => {
        window.FB.login(
          (resp: any) => {
            const c = resp?.authResponse?.code
            if (c) ok(c)
            else falhou(new Error(sessaoMeta.current.fim?.startsWith('ERRO') ? sessaoMeta.current.fim : 'Conexão cancelada.'))
          },
          { config_id: cfg.configId, response_type: 'code', override_default_response_type: true, extras },
        )
      })
      await concluir(modo, code)
    } catch (e) {
      const msg = (e as Error).message
      setAndamento({ fase: 'erro', msg, dica: dicaDoErro(msg) })
      avisar(msg, 'erro')
    } finally {
      setRodando(null)
    }
  }

  return (
    <Cartao className="border-atendimento/40">
      <CabecalhoCartao titulo="Conectar em 2 minutos" descricao="Entre com o Facebook da empresa e escolha o número. A Atena faz o resto." />
      <CorpoCartao className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-xl bg-superficie-2 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-texto">
            <Smartphone className="size-4 text-atendimento" /> Já uso o WhatsApp Business
          </p>
          <p className="text-[13px] leading-relaxed text-texto-2">
            Mesmo número, mesmas conversas. Você continua usando o app no celular e a IA responde junto. Quando você responder pelo celular, a IA para naquela conversa.
          </p>
          <p className="text-xs text-texto-3">Precisa do app WhatsApp Business atualizado. Grupos e listas de transmissão não passam pela Atena.</p>
          <Botao onClick={() => conectar('app')} carregando={rodando === 'app'} disabled={!!rodando} icone={<Sparkles className="size-4" />}>
            Conectar meu WhatsApp Business
          </Botao>
        </div>
        <div className="flex flex-col gap-3 rounded-xl bg-superficie-2 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-texto">
            <Sparkles className="size-4 text-acento" /> Número novo só pra IA
          </p>
          <p className="text-[13px] leading-relaxed text-texto-2">
            Um chip que não está em nenhum WhatsApp. A Meta manda um código por SMS ou ligação pra confirmar.
          </p>
          <p className="text-xs text-texto-3">Esse número não poderá ser usado no app do celular.</p>
          <Botao variante="secundario" onClick={() => conectar('novo')} carregando={rodando === 'novo'} disabled={!!rodando}>
            Conectar número novo
          </Botao>
        </div>
        <AvisoCobrancaMeta />
        {andamento && <PainelAndamento a={andamento} />}
        {cfg && !cfg.disponivel && !simulado && (
          <p className="text-[13px] text-atencao sm:col-span-2">A conexão automática está aguardando a aprovação da Meta. Enquanto isso, use a conexão manual abaixo.</p>
        )}
      </CorpoCartao>
    </Cartao>
  )
}

/**
 * Quem paga as mensagens: a empresa, direto pra Meta (a Atena não cobra mensagem).
 * Doc oficial lida em 08/12/2026 (embedded-signup/onboarding-customers-as-a-tech-provider): o cliente de um Tech Provider
 * PRECISA cadastrar forma de pagamento na conta do WhatsApp; sem ela não envia nem recebe mensagens pela API.
 */
function AvisoCobrancaMeta() {
  return (
    <div className="flex gap-3 rounded-xl border border-borda bg-superficie-2 p-4 sm:col-span-2">
      <CreditCard className="mt-0.5 size-4 shrink-0 text-acento" />
      <div className="text-[13px] leading-relaxed text-texto-2">
        <p className="font-medium text-texto">As mensagens do WhatsApp são pagas direto pra Meta, no cartão da sua empresa.</p>
        <p className="mt-1">
          A Atena não cobra por mensagem. A Meta cobra pela tabela dela, no cartão que você cadastrar na conta do WhatsApp. O cartão é obrigatório: sem ele
          a Meta não deixa enviar nem receber mensagens. Cadastre na janela da Meta, se ela pedir, ou depois em{' '}
          <a href="https://business.facebook.com/wa/manage/home/" target="_blank" rel="noreferrer" className="font-medium text-acento hover:underline">
            Gerenciador do WhatsApp → Visão geral → Adicionar forma de pagamento
          </a>
          .
        </p>
      </div>
    </div>
  )
}

function PainelAndamento({ a }: { a: Andamento }) {
  if (a.fase === 'meta' || a.fase === 'servidor')
    return (
      <div className="flex items-center gap-3 rounded-xl border border-acento/30 bg-acento/10 p-4 text-[13px] text-texto sm:col-span-2" role="status">
        <Loader2 className="size-4 shrink-0 animate-spin text-acento" />
        {a.fase === 'meta'
          ? 'Termine os passos na janela da Meta (entrar, escolher a empresa e o número). Não feche esta página.'
          : 'Ligando o número na Atena: acesso, mensagens, modelos de lembrete…'}
      </div>
    )
  if (a.fase === 'erro')
    return (
      <div className="flex gap-3 rounded-xl border border-erro/30 bg-erro/10 p-4 text-[13px] sm:col-span-2" role="alert">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-erro" />
        <div>
          <p className="font-medium text-texto">Não conectou: {a.msg}</p>
          <p className="mt-1 text-texto-2">{a.dica}</p>
        </div>
      </div>
    )
  return (
    <div className="rounded-xl border border-sucesso/30 bg-sucesso/10 p-4 text-[13px] sm:col-span-2" role="status">
      <p className="font-medium text-texto">
        Conectado: {a.nome || 'seu número'} {a.numero && <span className="numero">({a.numero})</span>}
        {a.coexistencia ? ' — continua funcionando no app do celular' : ''}
      </p>
      <ul className="mt-2 flex flex-col gap-1">
        {a.passos.map((p) => (
          <li key={p.etapa} className="flex items-start gap-2 text-texto-2">
            {p.ok ? <Check className="mt-0.5 size-3.5 shrink-0 text-sucesso" /> : <X className="mt-0.5 size-3.5 shrink-0 text-atencao" />}
            <span>
              <span className="text-texto">{NOME_ETAPA[p.etapa] ?? p.etapa}</span> — {p.msg}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-texto-3">Falta só conferir o cartão da Meta (aviso acima). Depois mande um “oi” de outro celular pro número e veja a conversa aparecer no Atendimento.</p>
    </div>
  )
}
