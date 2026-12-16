// Load-tests the main API routes of a running backend with autocannon and prints a
// Markdown table. Usage: npm run api -- [baseUrl] [seconds] [connections]
// The backend needs at least one dataset loaded (DEMO_DATASET_PATH does this).
import autocannon from 'autocannon';
import os from 'node:os';

const BASE = process.argv[2] || 'http://localhost:8000';
const DURATION = Number(process.argv[3] || 15);
const CONNECTIONS = Number(process.argv[4] || 50);

const res = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'admin@aiconsultant.com', password: 'AdminPass123!' }),
});
if (!res.ok) throw new Error(`Login failed: ${res.status}`);
const token = (await res.json()).access_token;
const auth = { Authorization: `Bearer ${token}` };
const json = { ...auth, 'Content-Type': 'application/json' };

const datasets = await (await fetch(`${BASE}/api/datasets`, { headers: auth })).json();
if (!datasets.length) throw new Error('No dataset loaded: start the backend with DEMO_DATASET_PATH set');
const ds = datasets[0].id;

const scenarios = [
  { name: 'Health check: `GET /api/health`', path: '/api/health' },
  { name: 'List datasets: `GET /api/datasets`', path: '/api/datasets', headers: auth },
  { name: 'Dashboard summary: `GET /api/analytics/{id}/summary`', path: `/api/analytics/${ds}/summary`, headers: auth },
  {
    name: 'Ask the data: `POST /api/analytics/{id}/query`',
    path: `/api/analytics/${ds}/query`,
    method: 'POST',
    headers: json,
    body: JSON.stringify({ question: 'Which region generated maximum revenue?' }),
  },
  {
    name: 'Forecast, 12 months: `POST /api/analytics/{id}/forecast`',
    path: `/api/analytics/${ds}/forecast`,
    method: 'POST',
    headers: json,
    body: JSON.stringify({ target_column: 'sales', date_column: 'order_date', periods: 12 }),
  },
  {
    name: 'Scenario: `POST /api/analytics/{id}/simulate`',
    path: `/api/analytics/${ds}/simulate`,
    method: 'POST',
    headers: json,
    body: JSON.stringify({ target_column: 'sales', date_column: 'order_date', modifiers: { price: -10, marketing: 40, discount: 5 } }),
  },
  {
    name: 'Login (bcrypt): `POST /api/auth/login`',
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@aiconsultant.com', password: 'AdminPass123!' }),
  },
  {
    name: 'Queue a brief: `POST /api/reports/{id}/generate`',
    path: `/api/reports/${ds}/generate`,
    method: 'POST',
    headers: auth,
  },
];

const only = process.env.ONLY ? new RegExp(process.env.ONLY, 'i') : null;
const selected = scenarios.filter((s) => !only || only.test(s.name));
const opts = (s, extra) => ({ url: BASE + s.path, method: s.method || 'GET', headers: s.headers, body: s.body, ...extra });

// Queue a brief runs last: it fills the Celery queue, and the worker's PDF work
// would otherwise compete for CPU with the routes measured after it.
// Warm up connection pools and caches before measuring
for (const s of selected) await autocannon(opts(s, { duration: 3, connections: 10 }));

const rows = [];
for (const s of selected) {
  const r = await autocannon(opts(s, { duration: DURATION, connections: CONNECTIONS }));
  const errors = r.errors + r.timeouts + r.non2xx;
  const rps = r.requests.average;
  rows.push(`| ${s.name} | ${rps >= 10 ? Math.round(rps).toLocaleString('en-US') : rps.toFixed(1)} | ${r.latency.p50} | ${r.latency.p97_5} | ${r.latency.p99} | ${errors} |`);
  console.error(`done: ${s.name}`);
}

console.log(`Run on ${os.cpus().length} vCPU (${os.cpus()[0].model.trim()}), ${Math.round(os.totalmem() / 2 ** 30)} GB RAM, Node ${process.version}.`);
console.log(`${CONNECTIONS} concurrent connections, ${DURATION} s per route after a warm-up, against ${BASE}.\n`);
console.log('| Route | Requests/s | p50 (ms) | p97.5 (ms) | p99 (ms) | Errors |');
console.log('|---|---:|---:|---:|---:|---:|');
console.log(rows.join('\n'));
