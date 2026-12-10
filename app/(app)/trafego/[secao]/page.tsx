// Seções da aba Tráfego que ainda estão em desenho (fase 0). Cada uma mostra o que vai ter — ver docs/trafego/telas.md.
import { notFound } from 'next/navigation';
import { BellRing, FileText, PiggyBank, Plug, Users } from 'lucide-react';
import { Cartao } from '@/app/ui';

const SECOES = {
  clientes: {
    icone: Users,
    titulo: 'Clientes da agência',
    texto: 'Cadastre cada cliente, ligue as contas de anúncio dele e defina as metas que a Atena vai vigiar.',
    itens: ['Objetivo do cliente: conversas no WhatsApp, leads ou vendas', 'Meta de custo por resultado ou de ROAS', 'Verba do mês (a Atena acompanha o ritmo)', 'Quem da equipe cuida dele', 'WhatsApp que recebe o relatório'],
  },
  economia: {
    icone: PiggyBank,
    titulo: 'Regras de economia',
    texto: 'Regras que olham as contas todo dia e sugerem onde cortar ou escalar. Você confirma antes de qualquer mudança.',
    itens: ['Pausar anúncio com custo 50% acima da meta', 'Pausar quem gastou 2× a meta sem resultado', 'Avisar fadiga (frequência acima de 3,5)', 'Avisar criativo fraco (CTR abaixo de 0,6%)', 'Escalar 20% quem está muito acima da meta', 'Histórico de tudo que foi aplicado, com desfazer'],
  },
  alertas: {
    icone: BellRing,
    titulo: 'Alertas',
    texto: 'A Atena avisa no celular e no WhatsApp quando algo sai do normal.',
    itens: ['Gasto do dia disparou', 'Conta parou de gastar (cartão, reprovação, orçamento)', 'Custo por resultado dobrou', 'Anúncio reprovado', 'Pixel parou de receber eventos'],
  },
  relatorios: {
    icone: FileText,
    titulo: 'Relatórios para o cliente',
    texto: 'Resumo semanal ou mensal escrito pela IA, com a cara da sua agência, mandado no WhatsApp do cliente.',
    itens: ['Texto curto em português simples', 'Imagem com os números principais', 'Comparação com o período anterior', 'Envio automático pelo WhatsApp da agência'],
  },
  conexoes: {
    icone: Plug,
    titulo: 'Conexões',
    texto: 'Conecte o Meta da agência uma vez e escolha as contas de anúncio de cada cliente.',
    itens: ['Meta: botão "Conectar com a Meta" (Login para Empresas, acesso que não expira)', 'As contas que os clientes compartilharam com o portfólio da agência aparecem sozinhas', 'Associe cada conta a um cliente', 'Google Ads e TikTok Ads: em breve'],
  },
} as const;

export default async function SecaoTrafego({ params }: { params: Promise<{ secao: string }> }) {
  const { secao } = await params;
  const s = SECOES[secao as keyof typeof SECOES];
  if (!s) notFound();
  const Icone = s.icone;
  return (
    <div className="mx-auto max-w-2xl py-6">
      <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-trafego/10 text-trafego">
        <Icone className="size-6" aria-hidden />
      </div>
      <p className="text-[13px] font-medium text-trafego">Em construção</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">{s.titulo}</h1>
      <p className="mt-2 text-texto-2">{s.texto}</p>
      <Cartao className="mt-6 p-5">
        <p className="mb-3 text-[13px] font-medium text-texto-2">O que vai ter aqui</p>
        <ul className="space-y-2.5">
          {s.itens.map((i) => (
            <li key={i} className="flex gap-2.5 text-[14px]">
              <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-trafego" />
              {i}
            </li>
          ))}
        </ul>
      </Cartao>
    </div>
  );
}
