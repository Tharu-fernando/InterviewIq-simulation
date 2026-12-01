import { Router } from 'express';
import multer from 'multer';
import { users, toPublicUser } from '../store/index.js';
import { requireAuth } from '../lib/auth.js';
import { HttpError, v } from '../lib/http.js';
import { rateLimit } from '../lib/rateLimit.js';
import { extractCvText } from '../lib/cv.js';
import { extractCvSkills } from '../ai/index.js';
import { ROLE_IDS } from '../data/roles.js';

const router = Router();
router.use(requireAuth);

// Each upload runs an AI call (skill extraction), so cap it per user.
const cvLimiter = rateLimit({ windowMs: 60 * 60_000, max: 10, key: (req) => req.user.id, message: 'Too many CV uploads. Please try again later.' });

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

router.get('/me', (req, res) => res.json({ user: toPublicUser(req.user) }));

router.patch('/me', async (req, res) => {
  const b = req.body || {};
  const patch = {};
  if (b.name !== undefined) patch.name = v.str(b.name, 'Name', { max: 100 });
  if (b.university !== undefined) patch.university = v.str(b.university, 'University', { max: 150, required: false });
  if (b.headline !== undefined) patch.headline = v.str(b.headline, 'Headline', { max: 150, required: false });
  if (b.bio !== undefined) patch.bio = v.str(b.bio, 'Bio', { max: 2000, required: false });
  if (b.targetRole !== undefined) {
    if (!ROLE_IDS.includes(b.targetRole)) throw new HttpError(400, 'Unknown target role.');
    patch.targetRole = b.targetRole;
  }
  if (b.interests !== undefined) patch.interests = v.strList(b.interests, 'Interests');
  if (b.skills !== undefined) patch.skills = v.strList(b.skills, 'Skills');
  if (b.cv === null) patch.cv = null; // removing the CV; uploads go through POST /me/cv
  res.json({ user: toPublicUser(await users.update(req.user.id, patch)) });
});

/** Upload a CV (PDF, DOCX or TXT). The text is extracted and kept server-side to personalise questions. */
router.post('/me/cv', cvLimiter, upload.single('cv'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Please choose a CV file to upload.');
  const text = await extractCvText(req.file);
  const meta = { name: req.file.originalname, size: req.file.size, uploadedAt: new Date().toISOString(), parsed: text.length > 0 };
  const detectedSkills = text ? await extractCvSkills(text) : [];
  const row = await users.setCv(req.user.id, meta, text);
  res.json({ user: toPublicUser(row), detectedSkills });
});

router.delete('/me/cv', async (req, res) => {
  res.json({ user: toPublicUser(await users.update(req.user.id, { cv: null })) });
});

export default router;
