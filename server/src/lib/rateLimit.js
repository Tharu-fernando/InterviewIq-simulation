import { HttpError } from './http.js';

/**
 * Minimal fixed-window, in-memory rate limiter (fine for a single server process).
 * Use a shared store such as Redis if you run several instances.
 */
export function rateLimit({ windowMs, max, key, message = 'Too many requests. Please slow down.' }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, e] of hits) if (e.reset <= now) hits.delete(k);
  }, windowMs).unref();

  return (req, res, next) => {
    const k = key(req);
    const now = Date.now();
    let e = hits.get(k);
    if (!e || e.reset <= now) {
      e = { count: 0, reset: now + windowMs };
      hits.set(k, e);
    }
    e.count += 1;
    if (e.count > max) {
      res.set('Retry-After', String(Math.ceil((e.reset - now) / 1000)));
      return next(new HttpError(429, message));
    }
    next();
  };
}
