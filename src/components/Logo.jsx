import { Link } from 'react-router-dom';

export default function Logo({ to = '/dashboard' }) {
  return (
    <Link to={to} className="logo">
      <span className="logo-mark">IQ</span>
      <span>Interview<span className="grad-text">IQ</span></span>
    </Link>
  );
}
