import { Router } from 'express';
import { toPublicUser } from '../store/index.js';
import { requireAuth } from '../lib/auth.js';
import { rateLimit } from '../lib/rateLimit.js';
import { demoSession } from '../demo.js';

// Sign-up, login, logout and password resets happen in the browser with Supabase Auth.
// The API only adds the demo login and returns the profile for the current token.
const router = Router();
// Each demo login creates an account, so keep this tight.
const demoLimiter = rateLimit({ windowMs: 15 * 60_000, max: 10, key: (req) => req.ip, message: 'Too many attempts. Please wait a few minutes.' });

router.post('/demo', demoLimiter, async (_req, res) => {
  res.json({ session: await demoSession() });
});

router.get('/me', requireAuth, (req, res) => res.json({ user: toPublicUser(req.user) }));

export default router;
