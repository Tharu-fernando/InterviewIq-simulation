export const scoreColor = (v) => (v >= 75 ? '#10b981' : v >= 55 ? '#f59e0b' : '#ef4444');
export const scoreLabel = (v) => (v >= 85 ? 'Excellent' : v >= 70 ? 'Good' : v >= 55 ? 'Fair' : 'Needs work');

export default function ScoreRing({ value = 0, size = 140, stroke = 12, label = 'Score', color }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, value)) / 100) * c;
  const col = color || scoreColor(value);
  return (
    <div className="score-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--surface-3)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2} cy={size / 2} r={r} stroke={col} strokeWidth={stroke} fill="none"
          strokeDasharray={c} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s ease' }}
        />
      </svg>
      <div className="ring-label">
        <div className="ring-value" style={{ fontSize: size * 0.24 }}>{value}</div>
        {label && <div className="subtle" style={{ fontSize: Math.max(11, size * 0.085) }}>{label}</div>}
      </div>
    </div>
  );
}
