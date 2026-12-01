import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="center-screen" style={{ minHeight: '100vh' }}>
      <div>
        <h1 className="grad-text" style={{ fontSize: '5rem', fontWeight: 800 }}>404</h1>
        <p className="muted" style={{ marginBottom: 20 }}>This page doesn’t exist.</p>
        <Link to="/" className="btn btn-primary">Go home</Link>
      </div>
    </div>
  );
}
