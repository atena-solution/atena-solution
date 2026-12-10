'use client';
import { BellRing, FileText, LayoutGrid, PiggyBank, Plug, Users } from 'lucide-react';
import { SubNav } from '@/app/ui';

export const SECOES = [
  { href: '/trafego', rotulo: 'Central', icone: LayoutGrid, exato: true },
  { href: '/trafego/clientes', rotulo: 'Clientes', icone: Users },
  { href: '/trafego/economia', rotulo: 'Economia', icone: PiggyBank },
  { href: '/trafego/alertas', rotulo: 'Alertas', icone: BellRing },
  { href: '/trafego/relatorios', rotulo: 'Relatórios', icone: FileText },
  { href: '/trafego/conexoes', rotulo: 'Conexões', icone: Plug },
];

export function NavTrafego() {
  return <SubNav rotulo="Tráfego" itens={SECOES} />;
}
