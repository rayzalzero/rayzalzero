import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const fs = require('fs');
const path = require('path');

/**
 * Generate language-stats.svg — a self-contained SVG reproducing the
 * agreed "RAYZALZERO coding activity" card (rounded colored bars,
 * time left-aligned, percent right-aligned).
 *
 * Data source: WakaTime API (all_time) via WAKATIME_API_KEY.
 * Falls back to the bundled sample data when the key is unavailable,
 * so the committed SVG is never empty.
 */

const LANG_COLORS = {
  typescript: '#5b8cff', python: '#ffb547', c: '#f2e55a', 'c++': '#ff4f64',
  'c#': '#a78bff', assembly: '#a78bff', javascript: '#f2e55a', go: '#3ddc84',
  rust: '#ff9d5c', swift: '#ff4f64', kotlin: '#7fb8ff', css: '#a78bff',
  html: '#ff7b72', shell: '#8fa3b8', sql: '#8fa3b8', plpgsql: '#8fa3b8',
  php: '#7f8cff', java: '#ff9d5c', dart: '#4fe3ff', lua: '#5b8cff',
  'vim script': '#3ddc84', vue: '#3ddc84', svelte: '#ff7b72', scss: '#a78bff',
  yaml: '#8fa3b8', markdown: '#8fa3b8', json: '#8fa3b8', other: '#5d6678',
};
function colorFor(name) {
  return LANG_COLORS[(name || '').toLowerCase().trim()] || '#4fe3ff';
}
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const SAMPLE = [
  ['C', '828 hrs 25 mins', 18.03],
  ['Python', '667 hrs 29 mins', 14.53],
  ['C++', '557 hrs 50 mins', 12.14],
  ['Assembly', '510 hrs', 11.1],
  ['Other', '388 hrs 1 min', 8.45],
  ['TypeScript', '352 hrs 7 mins', 7.66],
  ['Go', '289 hrs 44 mins', 6.3],
  ['Rust', '231 hrs 8 mins', 5.03],
  ['JavaScript', '198 hrs 51 mins', 4.33],
  ['Swift', '94 hrs 17 mins', 2.05],
  ['Shell', '61 hrs 3 mins', 1.33],
  ['Kotlin', '44 hrs 29 mins', 0.97],
];

async function fetchWaka() {
  const key = process.env.WAKATIME_API_KEY;
  if (!key) return null;
  const auth = 'Basic ' + Buffer.from(key + ':').toString('base64');
  const res = await fetch('https://wakatime.com/api/v1/users/current/stats/all_time', {
    headers: { Authorization: auth, Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const json = await res.json();
  const langs = (json && json.data && json.data.languages) || [];
  return langs
    .filter((l) => typeof l.percent === 'number' && l.name)
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 12)
    .map((l) => [l.name, l.text || '', l.percent]);
}

function buildSvg(rows) {
  const W = 720;
  const padX = 42;
  const nameW = 210;      // swatch + language name
  const barW = 300;       // progress bar
  const timeX = padX + nameW + barW + 26;
  const pctX = W - padX;  // right-aligned anchor
  const rowH = 38;
  const top = 30;
  const innerH = rows.length * rowH - 10;
  const H = top + innerH + 32;
  const radius = 18;

  let rowsSvg = '';
  rows.forEach((r, i) => {
    const [name, time, pct] = r;
    const y = top + i * rowH;
    const c = colorFor(name);
    const fillW = Math.max(0, Math.min(barW, (pct / 100) * barW));
    rowsSvg += `
    <g>
      <circle cx="${padX + 6}" cy="${y + 10}" r="4.5" fill="${c}"/>
      <text x="${padX + 22}" y="${y + 14.5}" font-family="'JetBrains Mono','DejaVu Sans Mono',monospace" font-size="13" font-weight="600" fill="#a9b2c5">${esc(name)}</text>
      <rect x="${padX + nameW - 24}" y="${y + 5}" width="${barW}" height="10" rx="5" fill="#161d2e"/>
      <rect x="${padX + nameW - 24}" y="${y + 5}" width="${fillW}" height="10" rx="5" fill="${c}" opacity="0.92"/>
      <text x="${timeX}" y="${y + 14.5}" font-family="'JetBrains Mono','DejaVu Sans Mono',monospace" font-size="12" fill="#a9b2c5">${esc(time)}</text>
      <text x="${pctX}" y="${y + 14.5}" text-anchor="end" font-family="'JetBrains Mono','DejaVu Sans Mono',monospace" font-size="12" fill="#5d6678">${pct.toFixed(2).replace(/\.?0+$/, '')}%</text>
    </g>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="RAYZALZERO WakaTime language stats">
  <defs>
    <linearGradient id="border" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#4fe3ff" stop-opacity="0.5"/>
      <stop offset="45%" stop-color="#4fe3ff" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#a78bff" stop-opacity="0.42"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="0%" r="90%">
      <stop offset="0%" stop-color="#0c1320" stop-opacity="0"/>
      <stop offset="100%" stop-color="#05070d" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="${radius}" fill="#0a0e19"/>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="${radius}" fill="none" stroke="url(#border)" stroke-width="1.4"/>
  ${rowsSvg}
</svg>
`;
}

(async () => {
  let rows = await fetchWaka();
  const fromLive = !!rows;
  if (!rows) rows = SAMPLE;
  const out = buildSvg(rows);
  const dest = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'language-stats.svg');
  fs.writeFileSync(dest, out);
  console.log(`wrote ${dest} (${out.length} bytes) — ${fromLive ? 'LIVE wakatime data' : 'sample data (no WAKATIME_API_KEY)'}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
