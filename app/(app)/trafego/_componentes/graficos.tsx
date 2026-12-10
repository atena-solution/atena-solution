// Gráficos em SVG puro (sem biblioteca): linha fina + área suave, barras discretas.
import { useId } from 'react';

function caminho(pontos: [number, number][]) {
  if (!pontos.length) return '';
  // Curva suave (Catmull-Rom → Bézier), tensão baixa pra não "inventar" pico.
  let d = `M${pontos[0][0]},${pontos[0][1]}`;
  for (let i = 0; i < pontos.length - 1; i++) {
    const p0 = pontos[i - 1] ?? pontos[i];
    const p1 = pontos[i];
    const p2 = pontos[i + 1];
    const p3 = pontos[i + 2] ?? p2;
    const t = 0.18;
    d += ` C${p1[0] + (p2[0] - p0[0]) * t},${p1[1] + (p2[1] - p0[1]) * t} ${p2[0] - (p3[0] - p1[0]) * t},${p2[1] - (p3[1] - p1[1]) * t} ${p2[0]},${p2[1]}`;
  }
  return d;
}

export function Linha({ valores, cor = 'var(--aba-trafego)', altura = 40, largura = 160, area = true }: { valores: number[]; cor?: string; altura?: number; largura?: number; area?: boolean }) {
  const id = useId();
  if (valores.length < 2) return <svg width={largura} height={altura} aria-hidden />;
  const max = Math.max(...valores) || 1;
  const min = Math.min(...valores);
  const faixa = max - min || 1;
  const pts = valores.map((v, i) => [(i / (valores.length - 1)) * largura, altura - 3 - ((v - min) / faixa) * (altura - 8)] as [number, number]);
  const d = caminho(pts);
  const ultimo = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${largura} ${altura}`} width="100%" height={altura} preserveAspectRatio="none" aria-hidden className="overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={cor} stopOpacity="0.22" />
          <stop offset="1" stopColor={cor} stopOpacity="0" />
        </linearGradient>
      </defs>
      {area && <path d={`${d} L${largura},${altura} L0,${altura} Z`} fill={`url(#${id})`} />}
      <path d={d} fill="none" stroke={cor} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
      <circle cx={ultimo[0]} cy={ultimo[1]} r="2.6" fill={cor} />
    </svg>
  );
}

/** Gráfico principal: área do gasto + barras dos resultados, com eixo de dias. */
export function GraficoAgencia({ serie, formatarGasto }: { serie: { dia: string; gasto: number; resultados: number }[]; formatarGasto: (n: number) => string }) {
  const id = useId();
  const L = 720;
  const A = 250;
  const topo = 14;
  const base = A - 24;
  if (serie.length < 2) return null;
  const maxG = Math.max(...serie.map((s) => s.gasto)) * 1.12 || 1;
  const maxR = Math.max(...serie.map((s) => s.resultados)) * 1.6 || 1;
  const x = (i: number) => (i / (serie.length - 1)) * L;
  const yG = (v: number) => base - (v / maxG) * (base - topo);
  const pts = serie.map((s, i) => [x(i), yG(s.gasto)] as [number, number]);
  const d = caminho(pts);
  const larguraBarra = Math.max(3, (L / serie.length) * 0.38);
  const linhasGuia = [0.25, 0.5, 0.75, 1].map((f) => maxG * f / 1.12);
  return (
    <svg viewBox={`0 0 ${L} ${A}`} className="h-[250px] w-full" preserveAspectRatio="none" role="img" aria-label="Gasto e resultados por dia nos últimos 30 dias">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--aba-trafego)" stopOpacity="0.28" />
          <stop offset="1" stopColor="var(--aba-trafego)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {linhasGuia.map((v) => (
        <g key={v}>
          <line x1="0" x2={L} y1={yG(v)} y2={yG(v)} stroke="var(--borda)" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
          <text x="4" y={yG(v) - 4} fontSize="10" fill="var(--texto-3)" className="font-mono">{formatarGasto(v)}</text>
        </g>
      ))}
      {serie.map((s, i) => {
        const h = (s.resultados / maxR) * (base - topo);
        return <rect key={s.dia} x={x(i) - larguraBarra / 2} y={base - h} width={larguraBarra} height={h} rx="1.5" fill="var(--acento-2)" opacity="0.28" />;
      })}
      <path d={`${d} L${L},${base} L0,${base} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke="var(--aba-trafego)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
      {serie.map((s, i) =>
        i % 5 === 0 || i === serie.length - 1 ? (
          <text key={s.dia} x={Math.min(Math.max(x(i), 14), L - 14)} y={A - 6} fontSize="10" textAnchor="middle" fill="var(--texto-3)" className="font-mono">
            {s.dia.slice(8, 10)}/{s.dia.slice(5, 7)}
          </text>
        ) : null,
      )}
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3.5" fill="var(--aba-trafego)" stroke="var(--superficie)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Anel da nota de saúde (0–100). */
export function AnelNota({ nota, cor }: { nota: number; cor: string }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 44 44" className="size-11 -rotate-90" aria-label={`Nota ${nota} de 100`}>
      <circle cx="22" cy="22" r={r} fill="none" stroke="var(--borda)" strokeWidth="3.5" />
      <circle cx="22" cy="22" r={r} fill="none" stroke={cor} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${(nota / 100) * c} ${c}`} style={{ transition: 'stroke-dasharray 600ms ease' }} />
      <text x="22" y="22" transform="rotate(90 22 22)" textAnchor="middle" dominantBaseline="central" fontSize="12" fontWeight="600" fill="var(--texto)" className="font-mono">{nota}</text>
    </svg>
  );
}

/** Barra de ritmo da verba: preenchido = gasto, marcador = onde deveria estar hoje. */
export function RitmoVerba({ gasto, verba, fracaoDoMes }: { gasto: number; verba: number; fracaoDoMes: number }) {
  const pct = Math.min(1, gasto / verba);
  const passou = gasto / verba > fracaoDoMes * 1.15;
  const sobrando = gasto / verba < fracaoDoMes * 0.8;
  const cor = passou ? 'var(--atencao)' : sobrando ? 'var(--texto-3)' : 'var(--aba-trafego)';
  return (
    <div className="relative h-1.5 w-full rounded-full bg-superficie-2" aria-hidden>
      <div className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500" style={{ width: `${pct * 100}%`, background: cor }} />
      <div className="absolute -top-1 h-3.5 w-px bg-texto-2" style={{ left: `${fracaoDoMes * 100}%` }} title="Onde o gasto deveria estar hoje" />
    </div>
  );
}
