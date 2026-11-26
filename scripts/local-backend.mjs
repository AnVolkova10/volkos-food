// Serves the real backend code (apps-script/*.gs) on this machine, in memory, so the app can be tried end to end
// without touching the sheet. Data: the latest backup of `npm run sheets -- backup`, or the test kitchen.
//
//   npm run backend:local                 latest backup in .sheets-backups/
//   npm run backend:local -- --fixture    the small kitchen of the tests
//   npm run backend:local -- --file <backup.json>   a given backup, for example one a migration rewrote
//   VITE_APPS_SCRIPT_URL=http://127.0.0.1:8787/exec npm run dev
//
// Writes change only the copy in memory; restarting starts over. Set LOCAL_WRITE_KEY to try the write key.
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { kitchen, loadBackend } from '../tests/backend/harness.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT ?? 8787);

function latestBackup() {
  const dir = join(ROOT, '.sheets-backups');
  const file = readdirSync(dir).filter(name => name.endsWith('-all.json')).sort().at(-1);
  if (!file) throw new Error('No backup yet: run `npm run sheets -- backup` or use --fixture.');
  return { name: file, tabs: JSON.parse(readFileSync(join(dir, file), 'utf8')).tabs };
}

const fileArgument = process.argv.indexOf('--file');
const source = fileArgument !== -1
  ? { name: basename(process.argv[fileArgument + 1] ?? ''), tabs: JSON.parse(readFileSync(process.argv[fileArgument + 1], 'utf8')).tabs }
  : process.argv.includes('--fixture') ? { name: 'test kitchen', tabs: kitchen() } : latestBackup();
const properties = { SPREADSHEET_ID: 'local', ...(process.env.LOCAL_WRITE_KEY ? { WRITE_KEY: process.env.LOCAL_WRITE_KEY } : {}) };
const backend = loadBackend({ tabs: source.tabs, properties });
// A backup taken before a release lacks the columns the code in this repo reads: they are added to the copy in memory,
// as a release adds them to the sheet before its first read.
const migrated = backend.get('migrateSchema', properties.WRITE_KEY ? { key: properties.WRITE_KEY } : {});
const added = Object.entries(migrated.data?.addedHeaders ?? {}).map(([tab, headers]) => `${tab}: ${headers.join(', ')}`);
if (added.length > 0) console.log(`Columns added in memory: ${added.join('; ')}`);

createServer((request, response) => {
  const url = new URL(request.url, `http://localhost:${PORT}`);
  let body = '';
  request.on('data', chunk => { body += chunk; });
  request.on('end', () => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    if (request.method === 'OPTIONS') { response.writeHead(204, { 'Access-Control-Allow-Headers': 'Content-Type' }).end(); return; }
    const started = Date.now();
    let answer;
    if (request.method === 'POST') {
      const parsed = JSON.parse(body || '{}');
      answer = backend.post(parsed.action, parsed.payload, parsed.key === undefined ? {} : { key: parsed.key });
    } else {
      answer = backend.get(url.searchParams.get('action') ?? '', Object.fromEntries(url.searchParams));
    }
    console.log(`${request.method} ${answer.meta?.action ?? '?'} ok=${answer.ok}${answer.ok ? '' : ` ${answer.errors?.[0]?.code}`} (${Date.now() - started} ms)`);
    response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(answer));
  });
// Only this machine can reach it: it serves a copy of the real kitchen.
}).listen(PORT, '127.0.0.1', () => console.log(`Local backend on http://127.0.0.1:${PORT}/exec with ${source.name}${properties.WRITE_KEY ? ', write key on' : ''}`));
