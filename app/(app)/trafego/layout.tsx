import type { ReactNode } from 'react';
import { NavTrafego } from './_componentes/NavTrafego';

export const metadata = { title: 'Tráfego · ATENA' };

export default function LayoutTrafego({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-full">
      <NavTrafego />
      {children}
    </div>
  );
}
