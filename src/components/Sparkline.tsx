export function Sparkline({
  points,
  width = 80,
  height = 24,
  color,
  base,
  strokeWidth = 1.5,
  fill = true,
}: {
  points: number[];
  width?: number;
  height?: number;
  color?: string;
  base?: number;
  strokeWidth?: number;
  fill?: boolean;
}) {
  if (points.length < 2) return <svg width={width} height={height} aria-hidden="true" />;
  const lo = Math.min(...points, base ?? Infinity);
  const hi = Math.max(...points, base ?? -Infinity);
  const span = hi - lo || 1;
  const pad = strokeWidth;
  const x = (i: number) => (i / (points.length - 1)) * (width - pad * 2) + pad;
  const y = (v: number) => height - pad - ((v - lo) / span) * (height - pad * 2);
  const d = points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const up = points[points.length - 1] >= (base ?? points[0]);
  const c = color ?? (up ? 'var(--color-gain)' : 'var(--color-loss)');
  const gid = `sg-${Math.round(points[0] * 100)}-${points.length}-${up ? 1 : 0}`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="overflow-visible">
      {fill && (
        <>
          <defs>
            <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={c} stopOpacity="0.28" />
              <stop offset="100%" stopColor={c} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${d} L${x(points.length - 1)},${height} L${x(0)},${height} Z`} fill={`url(#${gid})`} />
        </>
      )}
      {base !== undefined && (
        <line x1={0} x2={width} y1={y(base)} y2={y(base)} stroke="rgb(255 255 255 / 0.15)" strokeDasharray="2 3" />
      )}
      <path d={d} fill="none" stroke={c} strokeWidth={strokeWidth} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
