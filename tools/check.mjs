// Checks updates.json, then opens each aircraft or ship it mentions, plus any levels named on the command line.
// Usage: node tools/check.mjs [--all] [--shots folder] [level ...]     Needs Playwright with Chromium.
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), args = process.argv.slice(2), bad = [];
const si = args.indexOf('--shots'), shots = si < 0 ? null : args.splice(si, 2)[1], ai = args.indexOf('--all'), all = ai >= 0 && !!args.splice(ai, 1);
const fail = m => { bad.push(m); console.error('FAIL', m); };

const news = JSON.parse(readFileSync(join(root, 'updates.json'), 'utf8')), STAMP = /^\d{4}-\d\d-\d\dT\d\d:\d\d-0[45]:00$/;
if (!STAMP.test(news.checked)) fail(`"checked" is not an Eastern timestamp: ${news.checked}`);
const seen = new Set();
news.entries.forEach((e, i) => {
  const w = `entry ${i + 1} (${e.at})`;
  if (!STAMP.test(e.at) || isNaN(new Date(e.at))) fail(`${w}: "at" must look like 2026-12-28T01:57-05:00`);
  else if (new Date(e.at) > Date.now()) fail(`${w}: is in the future`);
  if (!e.text || e.text.length > 420) fail(`${w}: text is missing or over 420 characters`);
  if (seen.has(e.text)) fail(`${w}: repeats another entry`); seen.add(e.text);
  if (!e.assets?.length) fail(`${w}: names no asset`);
  if (!e.sources?.length || !e.sources.every(([n, u]) => n && /^https:\/\//.test(u))) fail(`${w}: needs sources with https links`);
});

const need = createRequire(import.meta.url), T = join(tmpdir(), 'fleet-three');
let chromium; try { ({ chromium } = need('playwright')); } catch { ({ chromium } = createRequire(join(execFileSync('npm', ['root', '-g']).toString().trim(), 'x.js'))('playwright')); }
if (!existsSync(join(T, 'node_modules/three'))) { mkdirSync(T, { recursive: true }); execFileSync('npm', ['install', '--prefix', T, 'three@0.180.0'], { stdio: 'ignore' }); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = createServer((q, r) => { const f = join(root, normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html')); try { r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }).end(readFileSync(f)); } catch { r.writeHead(404).end(); } }).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

async function open(key, width = 1280) {
  const page = await browser.newPage({ viewport: { width, height: 900 } }), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('response', r => r.status() >= 400 && errs.push(`${r.status()} ${r.url()}`));
  await page.route(/jsdelivr/, r => r.fulfill({ path: join(T, 'node_modules/three', r.request().url().split('three@0.180.0/')[1]), contentType: 'text/javascript' }));
  await page.goto(`${base}#${key}`); await page.waitForFunction(() => window.explorer?.state, null, { timeout: 60000 }); await page.waitForTimeout(600); return { page, errs };
}
async function check(key, width) {
  const { page, errs } = await open(key, width);
  if (shots) { mkdirSync(shots, { recursive: true }); await page.screenshot({ path: join(shots, `${key}-${width || 1280}.png`) }); }
  const s = await page.evaluate(() => {
    const W = explorer.W(), t = p => explorer.TEXT[explorer.state.id]?.[p.kind] || explorer.TEXT.all[p.kind];
    const out = { id: explorer.state.id, n: W.pieces.length, items: document.querySelectorAll('.news li').length, wide: document.documentElement.scrollWidth > innerWidth, odd: /undefined|NaN/.test(document.body.innerText), mute: W.def.many ? [] : [...new Set(W.pieces.filter(p => !t(p)).map(p => p.kind))] };
    out.nan = W.pieces.filter(p => !Number.isFinite(p.geometry.boundingSphere.radius)).map(p => p.name); W.pieces.forEach(p => { p.to = 1; }); for (let i = 0; i < 60; i++) explorer.step(.05); W.pieces.forEach(p => { p.to = 0; }); return out;
  });
  const want = key === 'cuba' ? news.entries.length : news.entries.filter(e => e.assets.includes(key)).length;
  if (s.id !== key) errs.push(`opened ${s.id}: is "${key}" a level in src/data.js?`); if (s.items !== want) errs.push(`shows ${s.items} updates, expected ${want}`);
  if (s.wide) errs.push('scrolls sideways'); if (s.odd) errs.push('shows undefined or NaN'); if (s.nan.length) errs.push(`broken shapes: ${s.nan}`); if (s.mute.length) errs.push(`parts without a description: ${s.mute}`);
  await page.close(); errs.forEach(e => fail(`${key}: ${e}`)); if (!errs.length) console.log('ok  ', key, width || 1280, `${s.n} parts, ${s.items} updates`);
}
let keys = [...new Set(['cuba', ...Object.keys(news.roles), ...news.entries.flatMap(e => e.assets), ...args])];
if (all) { const { page } = await open('ship'); keys = await page.evaluate(() => Object.keys(explorer.WORLDS)); await page.close(); }
const jobs = [...keys.map(k => [k]), ['cuba', 390]];
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const j = jobs.shift(); await check(...j).catch(e => fail(`${j[0]}: ${e.message}`)); } }));
await browser.close(); server.close(); console.log(bad.length ? `${bad.length} problems` : 'All good'); process.exitCode = bad.length ? 1 : 0;
