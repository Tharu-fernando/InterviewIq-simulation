/**
 * Authentication: users sign up / log in with Supabase Auth in the browser and send their
 * Supabase access token (a JWT) as `Authorization: Bearer <token>`. The API verifies it
 * against the project's public signing keys (JWKS) — no call to Supabase per request.
 */
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { config } from '../config.js';
import { users } from '../store/index.js';
import { HttpError } from './http.js';

const testMode = config.store === 'memory';
const jwks = testMode ? null : createRemoteJWKSet(new URL(config.supabase.jwksUrl));

/** Returns the token's claims ({ sub, email, user_metadata, ... }) or throws. */
async function verifyToken(token) {
  if (testMode) {
    // Tests only: "test|<user id>|<email>". Never accepted with the Supabase store.
    const [prefix, sub, email] = token.split('|');
    if (prefix !== 'test' || !sub || !email) throw new Error('bad test token');
    return { sub, email, user_metadata: {} };
  }
  const { payload } = await jwtVerify(token, jwks, { issuer: config.supabase.issuer, audience: 'authenticated' });
  return payload;
}

/** Express middleware: requires a valid token and sets req.user to the user's profile row (created on first use). */
export async function requireAuth(req, _res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Please log in.'));

  let claims;
  try {
    claims = await verifyToken(token);
  } catch {
    return next(new HttpError(401, 'Your session has expired. Please log in again.'));
  }
  if (!claims.sub || !claims.email) return next(new HttpError(401, 'Please log in.'));

  try {
    req.user = await users.ensure({
      id: claims.sub,
      email: claims.email,
      name: claims.user_metadata?.name,
      university: claims.user_metadata?.university,
    });
    next();
  } catch (err) {
    // 23503 = foreign key violation: the token is still valid but the account was deleted in Supabase.
    if (err.code === '23503') return next(new HttpError(401, 'This account no longer exists.'));
    next(err);
  }
}
