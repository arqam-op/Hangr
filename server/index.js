import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { UPLOAD_DIR } from './db.js';
import auth from './routes/auth.js';
import items from './routes/items.js';
import outfits from './routes/outfits.js';
import planner from './routes/planner.js';
import insights from './routes/insights.js';
import friends from './routes/friends.js';
import ai from './routes/ai.js';
import { aiEnabled } from './ai.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // behind Render/most hosts' HTTPS proxy, so secure cookies work
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Photos are stored under random UUID names.
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', fallthrough: false }));

app.get('/healthz', (req, res) => res.json({ ok: true }));

const api = express.Router();
for (const r of [auth, items, outfits, planner, insights, friends, ai]) api.use(r);
api.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use('/api', api);

// Serve the built web app in production
const dist = path.join(here, '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  const noCache = new Set(['/sw.js', '/manifest.webmanifest', '/index.html', '/']);
  app.use(express.static(dist, {
    setHeaders: (res, file) => {
      const rel = '/' + path.relative(dist, file).split(path.sep).join('/');
      if (noCache.has(rel)) res.setHeader('Cache-Control', 'no-cache');
      else if (rel.startsWith('/assets/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    },
  }));
  app.get('*', (req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(path.join(dist, 'index.html')); });
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'That photo is over 12 MB' : 'Something went wrong' });
});

const port = +process.env.PORT || 4000;
app.listen(port, () => console.log(`Hangr API on http://localhost:${port}  (stylist: ${aiEnabled() ? 'Claude' : 'built-in rules'})`));
