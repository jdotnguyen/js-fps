#!/usr/bin/env node
/**
 * Draws the topside call at chosen moments and saves a frame and a body probe for each (openspec fix-topside-body D1).
 *
 *   npx vite --mode playtest --port 5200                  (your own dev server: AGENTS.md, Shared Machine)
 *   node scripts/topside-call-frames.mjs --url http://127.0.0.1:5200/ [--out <dir>] [--times 19.5,31,50] [--shots]
 *
 * With no `--times`, it draws the middle of every shot plus each move's moment (the taps, the lift, the head tilt). With
 * `--shots`, only the middles. Frames are `<out>/<t>-<shot>.png`, and `<out>/probe.json` holds what
 * `topsideCall.probe()` measured at each (sandbox/topside-call.html). The page's Vite connection is stubbed, so another
 * agent saving a file never reloads it mid-run.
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
if (!url) throw new Error('usage: node scripts/topside-call-frames.mjs --url http://127.0.0.1:5200/ [--out dir] [--times a,b] [--shots]');
const out = flag('--out') ?? join(tmpdir(), 'topside-call-frames');
mkdirSync(out, { recursive: true });

const scene = JSON.parse(readFileSync(join(ROOT, 'src/data/episodes/ep01/cinematic/topside_call.json'), 'utf8'));
const shots = scene.shots.map((s, i) => ({ ...s, end: scene.shots[i + 1]?.start ?? scene.bassHit.at }));

/** The middle of each shot, and, unless only shots were asked for, each move's peak and the head tilt's end. */
function defaultTimes() {
  const times = shots.map((s) => +(s.start + (s.end - s.start) / 2).toFixed(3));
  if (args.includes('--shots')) return times;
  for (const s of shots) {
    for (const m of s.moves ?? []) if (m.line === undefined) times.push(+(s.start + m.at + m.duration / 2).toFixed(3));
    if (s.headTilt) times.push(+(s.start + s.headTilt.at + s.headTilt.duration + 0.1).toFixed(3));
  }
  return [...new Set(times)].sort((a, b) => a - b);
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
  // Keep Vite's hot reload from reloading the page when anyone saves a file (AGENTS.md).
  await context.addInitScript(() => {
    const Real = globalThis.WebSocket;
    /** A socket that never opens: Vite's client waits on it for good, and so never reloads. */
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
  await page.goto(new URL(`sandbox/topside-call.html?t=${times[0]}`, url).href);
  await page.waitForFunction(() => globalThis.topsideCall?.ready === true, null, { timeout: 120_000, polling: 200 });
  const probes = {};
  for (const t of times) {
    await page.evaluate((at) => globalThis.topsideCall.seek(at), t);
    // Let the tablet's video land on its frame, then draw again.
    await page.waitForTimeout(250);
    await page.evaluate((at) => globalThis.topsideCall.seek(at), t);
    const shot = [...shots].reverse().find((s) => s.start <= t);
    const name = `${t.toFixed(2).padStart(6, '0')}-${shot?.id ?? 'card'}`;
    await page.screenshot({ path: join(out, `${name}.png`) });
    probes[name] = await page.evaluate(() => globalThis.topsideCall.probe());
    console.log(name, JSON.stringify(probes[name]));
  }
  writeFileSync(join(out, 'probe.json'), JSON.stringify(probes, null, 1));
  console.log(`[frames] ${times.length} frames in ${out}`);
} finally {
  await browser.close();
}
