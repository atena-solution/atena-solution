// Central da agência. Fase 0 (09/12/2026): sem conexão com a Meta ainda → devolve a DEMONSTRAÇÃO
// (agência e clientes fictícios), marcada com demo: true. Quando houver trafegoClientes, lê do Firestore
// (trafegoDias/trafegoEstrutura gravados pelo cron) — ver docs/trafego/modelo-de-dados.md.
import { rota } from '@/lib/api/rota';
import { montarCentral } from '@/lib/trafego/central';
import { REGRAS_PADRAO } from '@/lib/trafego/regras';
import { dadosDemo } from '@/lib/trafego/simulado';

export const dynamic = 'force-dynamic';

function hojeSP() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

export const GET = rota(['dono', 'gestor'], async () => {
  const hoje = hojeSP();
  return Response.json({ demo: true, central: montarCentral(dadosDemo(hoje), REGRAS_PADRAO, hoje) });
});
