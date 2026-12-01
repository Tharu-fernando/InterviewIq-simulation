import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { config } from './config.js';
import { HttpError } from './lib/http.js';
import { aiStatus } from './ai/index.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import sessionRoutes from './routes/sessions.js';
import interviewRoutes from './routes/interviews.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');

  // Only needed when the frontend is served from a different origin than the API.
  if (config.corsOrigin) {
    app.use((req, res, next) => {
      res.set('Access-Control-Allow-Origin', config.corsOrigin);
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      if (req.method === 'OPTIONS') return res.status(204).end();
      next();
    });
  }

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true, ai: aiStatus() }));
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/sessions', sessionRoutes);
  app.use('/api/interviews', interviewRoutes);
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Not found.')));

  // Production: serve the built frontend (npm run build) from the same server.
  if (fs.existsSync(path.join(config.distDir, 'index.html'))) {
    app.use(express.static(config.distDir));
    // `root` keeps the dotfile check relative to dist/ (the project may live under a dot-folder).
    // Paths with a file extension (missing assets) get a real 404 instead of the app page.
    app.get('/{*splat}', (req, res, next) =>
      (path.extname(req.path) ? next() : res.sendFile('index.html', { root: config.distDir })));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? 'File must be smaller than 5 MB.' : 'Upload failed.';
      return res.status(400).json({ error: msg });
    }
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' });
    const status = err instanceof HttpError ? err.status : 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side.' : err.message });
  });

  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const app = createApp();
  app.listen(config.port, () => {
    const { provider, model } = aiStatus();
    console.log(`InterviewIQ API listening on http://localhost:${config.port}`);
    console.log(`AI provider: ${provider}${model ? ` (${model})` : ' (offline evaluator: set DEEPSEEK_API_KEY or ANTHROPIC_API_KEY in server/.env to use an AI model)'}`);
  });
}
