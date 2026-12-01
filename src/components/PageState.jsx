import { AlertCircle } from 'lucide-react';

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="center-screen fade-in">
      <div>
        <div className="spinner spinner-lg" style={{ margin: '0 auto 16px' }} />
        <p className="muted">{label}</p>
      </div>
    </div>
  );
}

export function PageError({ error, onRetry }) {
  return (
    <div className="page"><div className="card empty">
      <AlertCircle size={32} />
      <h2>Something went wrong</h2>
      <p>{error?.message || 'Could not load this page.'}</p>
      {onRetry && <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={onRetry}>Try again</button>}
    </div></div>
  );
}
