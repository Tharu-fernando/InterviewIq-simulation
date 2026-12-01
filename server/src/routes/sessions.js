import { Router } from 'express';
import { sessions } from '../store/index.js';
import { requireAuth } from '../lib/auth.js';
import { HttpError, v } from '../lib/http.js';

const router = Router();
router.use(requireAuth);

const ID_RE = /^[\w-]{1,80}$/;
const checkId = (id) => {
  if (!ID_RE.test(id)) throw new HttpError(400, 'Invalid interview id.');
  return id;
};

router.get('/', async (req, res) => res.json({ sessions: await sessions.list(req.user.id) }));

router.get('/:id', async (req, res) => {
  const s = await sessions.get(req.user.id, checkId(req.params.id));
  if (!s) throw new HttpError(404, 'Interview not found.');
  res.json({ session: s });
});

/** Create or replace an interview session (the client owns the session document). */
router.put('/:id', async (req, res) => {
  const id = checkId(req.params.id);
  const body = v.obj(req.body?.session, 'session');
  const owner = await sessions.owner(id);
  if (owner && owner !== req.user.id) throw new HttpError(404, 'Interview not found.');
  if (!['in-progress', 'completed'].includes(body.status)) throw new HttpError(400, 'Invalid interview status.');
  res.json({ session: await sessions.upsert(req.user.id, { ...body, id }) });
});

router.delete('/:id', async (req, res) => {
  if (!(await sessions.remove(req.user.id, checkId(req.params.id)))) throw new HttpError(404, 'Interview not found.');
  res.status(204).end();
});

export default router;
