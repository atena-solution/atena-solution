// Tráfego pago (módulo "Atena Ads"). Contrato de dados — ver docs/trafego/modelo-de-dados.md.
// A empresa da Atena é a AGÊNCIA (ou o gestor de tráfego). Dentro dela ficam os clientes de tráfego,
// e cada cliente tem contas de anúncio (Meta primeiro; Google e TikTok depois).

export type Plataforma = 'meta' | 'google' | 'tiktok';

/** Cliente da agência (ex.: Clínica Luz dentro da Potencial Mídia). empresas/{id}/trafegoClientes/{id} */
export interface ClienteTrafego {
  id: string;
  nome: string;
  segmento?: string;
  /** Objetivo principal — decide qual métrica é "o resultado" (CPA de lead, de compra, de mensagem). */
  objetivo: 'mensagens' | 'leads' | 'vendas' | 'trafego' | 'alcance';
  /** Meta de custo por resultado (R$) e de ROAS, usadas nas regras e no farol. */
  metaCpa?: number;
  metaRoas?: number;
  /** Verba mensal combinada com o cliente (R$). */
  verbaMensal?: number;
  /** CPA de fechamento: quanto pode custar cada cliente FECHADO (R$). A Meta não sabe quem fechou: a agência informa. */
  metaCustoFechamento?: number;
  /** Clientes fechados por mês ("AAAA-MM" → quantidade), informados à mão. */
  fechamentos?: Record<string, number>;
  /** uids da equipe que cuidam desse cliente (gestor só vê os dele). */
  responsaveis: string[];
  /** WhatsApp para o relatório automático. */
  whatsappRelatorio?: string;
  ativo: boolean;
  criadoEm: string;
}

/** Conta de anúncio ligada a um cliente. empresas/{id}/trafegoContas/{plataforma}_{idExterno} */
export interface ContaAnuncio {
  id: string;
  clienteId: string;
  plataforma: Plataforma;
  /** Meta: "act_123"; Google: customer id sem traço; TikTok: advertiser_id. */
  idExterno: string;
  nome: string;
  moeda: string;
  fuso?: string;
  /** Portfólio (Business Manager) dono da conta, quando a Meta informa. */
  portfolioId?: string;
  portfolioNome?: string;
  /** Situação na plataforma (Meta account_status: 1 ativa, 2 desativada, 3 pendência de pagamento…). */
  situacao: 'ativa' | 'pagamento' | 'desativada' | 'em-analise' | 'desconhecida';
  /** Qual conexão (token) lê essa conta. */
  conexaoId: string;
  ultimaLeitura?: string;
}

/** Métricas normalizadas (todas as plataformas viram isso). Valores em reais e contagens. */
export interface Metricas {
  gasto: number;
  impressoes: number;
  alcance: number;
  cliques: number;
  /** Resultado principal do objetivo do cliente (mensagens, leads ou compras). */
  resultados: number;
  /** Receita atribuída (compras), quando houver. */
  receita: number;
  mensagens: number;
  leads: number;
  compras: number;
}

export interface MetricasDerivadas extends Metricas {
  frequencia: number;
  ctr: number; // %
  cpc: number;
  cpm: number;
  cpa: number; // custo por resultado (0 quando não há resultado)
  roas: number;
}

export type Nivel = 'conta' | 'campanha' | 'conjunto' | 'anuncio';

/** Uma linha lida da plataforma, já normalizada. */
export interface LinhaDesempenho {
  nivel: Nivel;
  id: string;
  nome: string;
  contaId: string;
  campanhaId?: string;
  conjuntoId?: string;
  situacao?: 'ativo' | 'pausado' | 'outro';
  orcamentoDiario?: number;
  /** Dia (AAAA-MM-DD) quando a linha é diária; ausente = soma do período. */
  dia?: string;
  metricas: Metricas;
}

/** Um login na Meta/Google/TikTok. empresas/{id}/trafegoConexoes/{id}. O TOKEN não fica aqui: segredos/trafego_{empresaId}_{conexaoId}. */
export interface ConexaoTrafego {
  id: string;
  plataforma: Plataforma;
  /** Quem é o dono do acesso na plataforma (usuário do sistema ou pessoa). */
  idExterno: string;
  nome: string;
  conectadoPor: string;
  conectadoEm: string;
  contas: number;
  /** Última leitura com erro (token revogado, sem permissão…). */
  erro?: string;
  simulada?: boolean;
}
