import { TrendingUp, TrendingDown } from 'lucide-react';

export function StatCard({ icon: Icon, label, value, color = '#8b5cf6', trend, suffix }) {
  return (
    <div className="card stat">
      <div className="stat-icon" style={{ background: `${color}22`, color }}><Icon size={22} /></div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}{suffix && <span className="subtle" style={{ fontSize: '.9rem', marginLeft: 3 }}>{suffix}</span>}</div>
        {trend != null && trend !== 0 && (
          <span className={`trend ${trend > 0 ? 'up' : 'down'}`}>
            {trend > 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />} {trend > 0 ? '+' : ''}{trend} vs last
          </span>
        )}
      </div>
    </div>
  );
}

export function MetricBar({ label, value, max = 100, color, hint }) {
  return (
    <div className="metric-row">
      <div className="row-between">
        <span className="muted">{label}</span>
        <strong>{value}{max === 100 ? '%' : ''}{hint && <span className="subtle"> {hint}</span>}</strong>
      </div>
      <div className="bar"><span style={{ width: `${Math.min(100, (value / max) * 100)}%`, ...(color ? { background: color } : {}) }} /></div>
    </div>
  );
}
