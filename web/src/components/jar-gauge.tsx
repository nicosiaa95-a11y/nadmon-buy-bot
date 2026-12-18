// Il barattolo: l'avanzamento della curva come miele che lo riempie. È l'unico elemento
// decorativo dell'app, e porta un dato vero (percentuale verso la graduation).
type Props = { bps: bigint | number; size?: number; label?: string; done?: boolean };

export function JarGauge({ bps, size = 64, label, done }: Props) {
  const p = Math.max(0, Math.min(10_000, Number(bps))) / 10_000;
  // Interno del barattolo: da y=30 (collo) a y=150 (fondo).
  const top = 34;
  const bottom = 148;
  const level = bottom - (bottom - top) * p;
  const id = `jar-clip-${Math.round(p * 10_000)}-${size}`;
  return (
    <svg
      className="jar"
      width={size}
      height={(size * 160) / 120}
      viewBox="0 0 120 160"
      role="img"
      aria-label={label ?? `Curva riempita al ${(p * 100).toFixed(1)}%`}
    >
      <defs>
        <clipPath id={id}>
          <path d="M28 30 h64 q8 0 8 8 v4 q12 8 12 24 v70 q0 12 -12 12 h-80 q-12 0 -12 -12 v-70 q0 -16 12 -24 v-4 q0 -8 8 -8z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect x="0" y={level} width="120" height={160 - level} className={done ? 'jar-honey done' : 'jar-honey'} />
        {p > 0 && p < 1 && <path d={`M0 ${level} q15 -4 30 0 t30 0 t30 0 t30 0`} className="jar-surface" />}
      </g>
      <path
        d="M28 30 h64 q8 0 8 8 v4 q12 8 12 24 v70 q0 12 -12 12 h-80 q-12 0 -12 -12 v-70 q0 -16 12 -24 v-4 q0 -8 8 -8z"
        className="jar-glass"
      />
      <rect x="22" y="14" width="76" height="16" rx="3" className="jar-lid" />
      <path d="M22 52 q0 -6 6 -8" className="jar-shine" />
    </svg>
  );
}
