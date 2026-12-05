#!/usr/bin/env node
/**
 * Draws the Sub Descent at chosen moments and saves a frame and a probe for each (openspec ep02-sub-descent-cinematic
 * tasks 7.4, 8.3, 11.2, 13.10, 15.3-15.6, 15.8).
 *
 *   npx vite --mode playtest --port 5200                  (your own dev server: AGENTS.md, Shared Machine)
 *   node scripts/sub-descent-frames.mjs --url http://127.0.0.1:5200/ [--out <dir>] [--times 8,31.5,46] [--reduced]
 *
 * With no `--times`, it draws the start, middle and end of every shot, plus the flicker, the shape's shot every 0.6 s,
 * the glance's turn, and the reveal every 0.2 s as the docking light comes down his face. Frames are `<out>/<t>-<shot>.png`, and `<out>/probe.json` holds what
 * `subDescent.probe()` measured at each (sandbox/sub-descent.html). `--reduced` draws with reduced flashing. The page's
 * Vite connection is stubbed, so another agent saving a file never reloads it mid-run.
 *
 * Needs playwright-core (set PLAYWRIGHT_CORE to its folder when it is not installed here) and a Chromium (PLAYWRIGHT_CHROMIUM
 * for a path).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const url = flag('--url');
if (!url) throw new Error('usage: node scripts/sub-descent-frames.mjs --url http://127.0.0.1:5200/ [--out dir] [--times a,b] [--reduced]');
const out = flag('--out') ?? join(tmpdir(), 'sub-descent-frames');
mkdirSync(out, { recursive: true });

const scene = JSON.parse(readFileSync(join(ROOT, 'src/data/episodes/ep02/cinematic/sub_descent.json'), 'utf8'));
const shots = scene.shots.map((s, i) => ({ ...s, end: scene.shots[i + 1]?.start ?? scene.cut }));

function defaultTimes() {
  const times = shots.flatMap((s) => [s.start + 0.1, s.start + (s.end - s.start) / 2, s.end - 0.15]);
  const { flicker } = scene.cues;
  times.push(flicker.at + flicker.duration * 0.5);
  const shot = (id) => shots.find((s) => s.id === id);
  // The shape's shot every 0.6 s: the roll and a dimming beam before the mass crosses (task 15.4).
  for (let t = shot('shapeViewport').start + 0.6; t < shot('shapeViewport').end; t += 0.6) times.push(t);
  // The glance's turn from behind him (task 15.3).
  const glance = shot('glance');
  const turn = glance.cast.josh.lookTo;
  for (const u of [0, 0.25, 0.5, 0.75, 1, 1.5]) times.push(glance.start + turn.at + turn.duration * u);
  // The reveal every 0.2 s: dark, then the docking light down his face (tasks 15.5, 15.6).
  for (let t = shot('reveal').start; t < scene.cut; t += 0.2) times.push(t);
  return [...new Set(times.map((t) => +t.toFixed(3)))].sort((a, b) => a - b);
}
const times = flag('--times') ? flag('--times').split(',').map(Number).sort((a, b) => a - b) : defaultTimes();

async function loadPlaywright() {
  const where = process.env.PLAYWRIGHT_CORE;
  if (where) return import(pathToFileURL(join(where, 'index.mjs')).href);
  return import('playwright-core');
}

const { chromium } = await loadPlaywright();
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await context.addInitScript(() => {
    const Real = globalThis.WebSocket;
    class Silent extends EventTarget {
      readyState = 0;
      send() {}
      close() {}
    }
    globalThis.WebSocket = new Proxy(Real, {
      construct(target, [u, protocols]) {
        if ([].concat(protocols ?? []).some((x) => String(x).includes('vite'))) return new Silent();
        return new target(u, protocols);
      },
    });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('[page error]', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('[console]', m.text()));
  const query = `t=${times[0]}${args.includes('--reduced') ? '&flashing=reduced' : ''}`;
  await page.goto(new URL(`sandbox/sub-descent.html?${query}`, url).href);
  await page.waitForFunction(() => globalThis.subDescent?.ready === true, null, { timeout: 180_000, polling: 200 });
  await page.addStyleTag({ content: '#controls,#readout{display:none}' });
  const probes = {};
  for (const t of times) {
    await page.evaluate((at) => globalThis.subDescent.seek(at), t);
    const shot = [...shots].reverse().find((s) => s.start <= t);
    const name = `${t.toFixed(2).padStart(6, '0')}-${shot?.id ?? 'black'}`;
    await page.screenshot({ path: join(out, `${name}.png`) });
    probes[name] = await page.evaluate(() => globalThis.subDescent.probe());
    console.log(name, JSON.stringify(probes[name]));
  }
  writeFileSync(join(out, 'probe.json'), JSON.stringify(probes, null, 1));
  console.log(`[frames] ${times.length} frames in ${out}`);
} finally {
  await browser.close();
}
