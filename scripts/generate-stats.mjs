import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const fs = require('fs');
const path = require('path');

/**
 * Generate language-stats.svg — self-contained SVG card reproducing the
 * agreed "RAYZALZERO coding activity" UI: rounded colored bars, code size
 * left-aligned, percent right-aligned.
 *
 * Data source: GitHub REST API — language byte counts aggregated across
 * all non-fork public repositories of the accounts below.
 * Uses GITHUB_TOKEN when available (5000 req/hr), otherwise unauthenticated.
 */

const ACCOUNTS = ['rayzalzero', 'fordewe'];
const GITHUB_API = 'https://api.github.com';

const LANG_COLORS = {
  typescript: '#5b8cff', python: '#ffb547', c: '#f2e55a', 'c++': '#ff4f64',
  'c#': '#a78bff', assembly: '#a78bff', javascript: '#f2e55a', go: '#3ddc84',
  rust: '#ff9d5c', swift: '#ff4f64', kotlin: '#7fb8ff', css: '#a78bff',
  html: '#ff7b72', shell: '#8fa3b8', sql: '#8fa3b8', plpgsql: '#8fa3b8',
  php: '#7f8cff', java: '#ff9d5c', dart: '#4fe3ff', lua: '#5b8cff',
  'vim script': '#3ddc84', vue: '#3ddc84', svelte: '#ff7b72', scss: '#a78bff',
  yaml: '#8fa3b8', markdown: '#8fa3b8', json: '#8fa3b8', 'emacs lisp': '#a78bff',
  makefile: '#8fa3b8', 'jupyter notebook': '#ff9d5c', ruby: '#ff4f64',
  other: '#5d6678',
};
function colorFor(name) {
  return LANG_COLORS[(name || '').toLowerCase().trim()] || '#4fe3ff';
}
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const SAMPLE = [
  ['TypeScript', 647000],
  ['Python', 378000],
  ['Swift', 224000],
  ['JavaScript', 219000],
  ['CSS', 148000],
  ['Go', 99000],
  ['Rust', 80000],
  ['Kotlin', 38000],
  ['Shell', 24000],
];

function fmtSize(bytes) {
  if (bytes >= 1024 * 1024) return '~' + (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  if (bytes >= 1024) return '~' + Math.round(bytes / 1024) + ' KB';
  return bytes + ' B';
}

function authHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'rayzalzero-profile-stats',
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) headers.Authorization = 'Bearer ' + token;
  return headers;
}

async function ghJson(url) {
  const res = await fetch(url, { headers: authHeaders() });
  if (!res.ok) throw new Error(`GitHub API ${res.status} for ${url}`);
  return res.json();
}

async function fetchGitHubLanguages() {
  const totals = new Map();
  for (const account of ACCOUNTS) {
    const repos = await ghJson(`${GITHUB_API}/users/${account}/repos?per_page=100&type=owner`);
    const own = (Array.isArray(repos) ? repos : []).filter((r) => !r.fork);
    for (const repo of own) {
      const langs = await ghJson(`${GITHUB_API}/repos/${repo.full_name}/languages`);
      for (const [name, bytes] of Object.entries(langs || {})) {
        totals.set(name, (totals.get(name) || 0) + Number(bytes || 0));
      }
    }
  }
  const total = Array.from(totals.values()).reduce((a, b) => a + b, 0);
  if (!total) return null;
  return Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([name, bytes]) => [name, bytes, (bytes / total) * 100]);
}

function buildSvg(rows) {
  const W = 720;
  const padX = 42;
  const nameW = 210;      // swatch + language name
  const barW = 300;       // progress bar
  const sizeX = padX + nameW + barW + 26;
  const pctX = W - padX;  // right-aligned anchor
  const rowH = 38;
  const top = 30;
  const innerH = rows.length * rowH - 10;
  const H = top + innerH + 32;
  const radius = 18;

  let rowsSvg = '';
  rows.forEach((r, i) => {
    const [name, bytes, pct] = r;
    const y = top + i * rowH;
    const c = colorFor(name);
    const fillW = Math.max(0, Math.min(barW, (pct / 100) * barW));
    rowsSvg += `
    <g>
      <circle cx="${padX + 6}" cy="${y + 10}" r="4.5" fill="${c}"/>
      <text x="${padX + 22}" y="${y + 14.5}" font-family="'JetBrains Mono','DejaVu Sans Mono',monospace" font-size="13" font-weight="600" fill="#a9b2c5">${esc(name)}</text>
      <rect x="${padX + nameW - 24}" y="${y + 5}" width="${barW}" height="10" rx="5" fill="#161d2e"/>
      <rect x="${padX + nameW - 24}" y="${y + 5}" width="${fillW.toFixed(2)}" height="10" rx="5" fill="${c}" opacity="0.92"/>
      <text x="${sizeX}" y="${y + 14.5}" font-family="'JetBrains Mono','DejaVu Sans Mono',monospace" font-size="12" fill="#a9b2c5">${esc(fmtSize(bytes))}</text>
      <text x="${pctX}" y="${y + 14.5}" text-anchor="end" font-family="'JetBrains Mono','DejaVu Sans Mono',monospace" font-size="12" fill="#5d6678">${pct.toFixed(2).replace(/\.?0+$/, '')}%</text>
    </g>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="RAYZALZERO language stats">
  <defs>
    <linearGradient id="border" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#4fe3ff" stop-opacity="0.5"/>
      <stop offset="45%" stop-color="#4fe3ff" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#a78bff" stop-opacity="0.42"/>
    </linearGradient>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="${radius}" fill="#0a0e19"/>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="${radius}" fill="none" stroke="url(#border)" stroke-width="1.4"/>
  ${rowsSvg}
</svg>
`;
}

(async () => {
  let rows = null;
  try {
    rows = await fetchGitHubLanguages();
  } catch (e) {
    console.warn('GitHub API failed:', e.message);
  }
  const fromLive = !!rows;
  if (!rows) {
    const total = SAMPLE.reduce((s, r) => s + r[1], 0);
    rows = SAMPLE.map(([name, bytes]) => [name, bytes, (bytes / total) * 100]);
  }
  const out = buildSvg(rows);
  const dest = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'language-stats.svg');
  fs.writeFileSync(dest, out);
  console.log(`wrote ${dest} (${out.length} bytes) — ${fromLive ? 'LIVE GitHub language data' : 'sample data'}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
