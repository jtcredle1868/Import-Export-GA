import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
// One JSON file per source. A failed pull never overwrites the last good data.
const dir = process.env.DATA_DIR || fileURLToPath(new URL('../data', import.meta.url));
mkdirSync(dir, { recursive: true });
const path = id => join(dir, `${id}.json`);
export function load(id) { try { return JSON.parse(readFileSync(path(id), 'utf8')); } catch { return null; } }
export function save(id, record) {
  const tmp = `${path(id)}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(record));
  renameSync(tmp, path(id));
}
