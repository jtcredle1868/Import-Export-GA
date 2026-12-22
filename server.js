import './lib/env.js';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sources } from './lib/sources.js';
import { load, save } from './lib/store.js';
import { buildModel } from './lib/analysis.js';
import { redact } from './lib/http.js';

const PUBLIC = fileURLToPath(new URL('./public', import.meta.url));
const PORT = +process.env.PORT || 4173, HOST = process.env.HOST || '127.0.0.1';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const COOLDOWN = 60_000;

const state = {}, running = new Map();
for (const id of Object.keys(sources)) state[id] = load(id) || {};

const needsKey = s => Boolean(s.keyNeeded && !process.env[s.key]);
async function refresh(id) {
  if (running.has(id)) return running.get(id);
  const job = (async () => {
    const attemptedAt = new Date().toISOString();
    try {
      if (needsKey(sources[id])) throw new Error(`Needs ${sources[id].keyKind || 'a free key'}. Set ${sources[id].key} in the .env file and restart.`);
      const data = await sources[id].pull();
      state[id] = { fetchedAt: attemptedAt, attemptedAt, data, error: null };
    } catch (e) { state[id] = { ...state[id], attemptedAt, error: redact(e.message) }; } // keep last good data
    save(id, state[id]);
    console.log(`${attemptedAt} ${id}: ${state[id].error || 'ok'}`);
  })().finally(() => running.delete(id));
  running.set(id, job);
  return job;
}
const age = t => t ? Date.now() - Date.parse(t) : Infinity;
export const status = () => Object.entries(sources).map(([id, s]) => ({
  id, name: s.name, gives: s.gives, keyName: s.key, keyUrl: s.keyUrl, keyKind: s.keyKind || 'a free key', keyMissing: needsKey(s), keySet: Boolean(s.key && process.env[s.key]), everyHours: s.every / 36e5,
  asOf: state[id].data?.asOf || null, fetchedAt: state[id].fetchedAt || null, error: state[id].error || null, warnings: state[id].data?.warnings || [], running: running.has(id),
  state: state[id].data ? (state[id].error ? 'stale' : age(state[id].fetchedAt) > 2 * s.every ? 'stale' : 'live') : 'file' }));

function sweep() { // refresh anything past its schedule; retry failures hourly
  for (const [id, s] of Object.entries(sources)) if (!needsKey(s) && age(state[id].fetchedAt) > s.every && (!state[id].error || age(state[id].attemptedAt) > 36e5)) refresh(id);
}

const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
export const server = http.createServer(async (req, res) => {
  res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer');
  res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'self'");
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api/model' && req.method === 'GET') return json(res, 200, { model: buildModel(state), sources: status(), generatedAt: new Date().toISOString() });
    if (url.pathname === '/api/status' && req.method === 'GET') return json(res, 200, status());
    if (url.pathname === '/api/refresh' && req.method === 'POST') {
      if (req.headers['x-requested-with'] !== 'ga-chem-trade') return json(res, 403, { error: 'Missing request header' }); // blocks cross-site form posts
      const want = url.searchParams.get('source'), ids = want ? [want] : Object.keys(sources);
      if (want && !Object.hasOwn(sources, want)) return json(res, 404, { error: 'Unknown source' });
      await Promise.all(ids.filter(id => !needsKey(sources[id]) && age(state[id].attemptedAt) > COOLDOWN).map(refresh));
      return json(res, 200, { sources: status() });
    }
    if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'Not found' });
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Method not allowed' });
    const path = normalize(join(PUBLIC, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
    if (!path.startsWith(PUBLIC + '/')) return json(res, 404, { error: 'Not found' });
    const body = await readFile(path);
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': extname(path) === '.woff2' ? 'max-age=604800' : 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'EISDIR' || e instanceof URIError) return json(res, 404, { error: 'Not found' });
    console.error(e); json(res, 500, { error: 'Server error' });
  }
});
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, HOST, () => console.log(`Georgia Chemical Trade Monitor: http://${HOST}:${PORT}`));
  if (process.env.AUTO_REFRESH !== 'off') { sweep(); setInterval(sweep, 15 * 60_000).unref(); }
}
