/**
 * Smoke check for the character sandboxes (lean-test-suite D5): opens the cast motion, actors, poses, blade creature,
 * creature rig and examine objects sandboxes one after another in a headless browser and fails when one throws, logs a
 * console error, fails to fetch an asset, or does not report ready in time. The cast motion sandbox must also show every row of its cast with
 * a body. It judges loading, never looks or motion: those are judged by eye in the sandbox (docs/cast-motion-sandbox.md).
 *
 *   npm run smoke:sandboxes                 start a private dev server, check, stop it
 *   npm run smoke:sandboxes -- --only poses check one sandbox
 *
 * It runs its own `vite --mode playtest` on port 5210 (not the player's 5173/4300 or the playtest servers' 4180-4183), loads
 * `playwright-core` the way `scripts/capture-episode-art.mjs` does (set PLAYWRIGHT_CORE to its folder and
 * PLAYWRIGHT_CHROMIUM to a Chromium when they are not installed here), and closes the browser and the server when done.
 */
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const PORT = 5210;
const BASE = `http://127.0.0.1:${PORT}`;
/** Milliseconds a sandbox gets to report ready (models and textures decode in software GL). */
const READY_LIMIT = 60_000;

/** Each sandbox page and the `window` hook it sets at the end of its setup, after its models have loaded. */
const SANDBOXES = [
  { name: 'cast-motion', hook: 'castMotion' },
  { name: 'actors', hook: 'actorsBench' },
  { name: 'poses', hook: 'bench' },
  { name: 'blade-creature', hook: 'blade' },
  { name: 'creature-rig', hook: 'creatureRig' },
  { name: 'examine', hook: 'examine' },
];

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : undefined;

async function loadPlaywright() {
  const where = process.env.PLAYWRIGHT_CORE;
  if (where) return import(pathToFileURL(join(where, 'index.mjs')).href);
  try {
    return await import('playwright-core');
  } catch {
    throw new Error('[sandbox-smoke] playwright-core not found: install it, or set PLAYWRIGHT_CORE to its folder');
  }
}

/** Start Vite on `PORT` and wait until it answers. */
async function startServer() {
  const vite = join(ROOT, 'node_modules/vite/bin/vite.js');
  const child = spawn(process.execPath, [vite, '--mode', 'playtest', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
    cwd: ROOT,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  let exited = null;
  child.once('exit', (code) => (exited = code));
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (exited !== null) throw new Error(`[sandbox-smoke] the dev server exited (${exited}) before serving; is port ${PORT} taken?`);
    try {
      if ((await fetch(`${BASE}/sandbox/poses.html`)).ok) return child;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  child.kill();
  throw new Error('[sandbox-smoke] the dev server did not start in 60 s');
}

/** Checks one sandbox page; returns the list of problems (empty when it is fine). */
async function check(browser, sb) {
  const problems = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    await context.addInitScript(() => {
      // A headless Chromium pointer lock can still confine the shared Windows cursor.
      Element.prototype.requestPointerLock = async () => {};
      // Vite's HMR socket would reload the page whenever any agent saves a file.
      const Native = window.WebSocket;
      const Stub = function (url, protocols) {
        if ([].concat(protocols ?? []).some((p) => String(p).includes('vite'))) return Object.assign(new EventTarget(), { send() {}, close() {}, readyState: 0 });
        return new Native(url, protocols);
      };
      Stub.prototype = Native.prototype;
      Object.assign(Stub, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
      window.WebSocket = Stub;
    });
    const page = await context.newPage();
    const note = (text) => {
      if (!problems.includes(text)) problems.push(text);
    };
    page.on('pageerror', (err) => note(`page error: ${err.message}`));
    page.on('console', (msg) => {
      const text = msg.text();
      // A failed fetch is also reported (with its URL) by the response and request listeners below.
      if (msg.type() === 'error' && !/^Failed to load resource/.test(text)) note(`console error: ${text}`);
      // The body model library logs a model it cannot load and carries on with procedural bodies.
      if (msg.type() === 'warning' && text.startsWith('[body-models]')) note(`model not loaded: ${text}`);
    });
    page.on('requestfailed', (req) => note(`request failed: ${req.url()} (${req.failure()?.errorText ?? 'unknown'})`));
    page.on('response', (res) => {
      if (res.status() >= 400 && !/favicon/.test(res.url())) note(`HTTP ${res.status()}: ${res.url()}`);
    });
    await page.goto(`${BASE}/sandbox/${sb.name}.html`, { waitUntil: 'domcontentloaded' });
    const deadline = Date.now() + READY_LIMIT;
    let ready = false;
    while (Date.now() < deadline && !ready) {
      ready = await page.evaluate((hook) => Boolean(window[hook]), sb.hook);
      // A thrown setup never sets the hook: stop waiting as soon as it has said why.
      if (!ready && problems.length && problems.some((p) => p.startsWith('page error'))) break;
      if (!ready) await page.waitForTimeout(250);
    }
    if (!ready) note(`never reported ready (window.${sb.hook} not set within ${READY_LIMIT / 1000} s)`);
    if (ready && sb.name === 'cast-motion') {
      const missing = await page.evaluate(async () => {
        const cm = window.castMotion;
        const out = [];
        // Rows only build near the camera: fly to each in turn and wait for its cells.
        for (const row of cm.rows) {
          const pick = document.querySelector('#soloRow');
          pick.value = row.id;
          pick.dispatchEvent(new Event('change'));
          const until = performance.now() + 5000;
          let mine = [];
          while (performance.now() < until) {
            mine = cm.cells.filter((c) => c.row.id === row.id);
            if (mine.length) break;
            await new Promise((r) => setTimeout(r, 100));
          }
          if (!mine.length) out.push(`${row.id}: no cells built`);
          for (const c of mine) {
            let meshes = 0;
            c.h.group.traverse((o) => void (o.isMesh && meshes++));
            if (!meshes) out.push(`${row.id}/${c.col.id}: no body loaded`);
          }
        }
        return out;
      });
      for (const m of missing) note(`cast member missing: ${m}`);
    }
  } finally {
    await context.close();
  }
  return problems;
}

const list = SANDBOXES.filter((s) => !only || s.name === only);
if (!list.length) throw new Error(`[sandbox-smoke] no sandbox named "${only}"`);
let server;
let browser;
let failed = 0;
try {
  server = await startServer();
  const { chromium } = await loadPlaywright();
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  for (const sb of list) {
    let problems;
    try {
      problems = await check(browser, sb);
    } catch (err) {
      problems = [`check crashed: ${err.message}`];
    }
    if (problems.length) {
      failed++;
      console.log(`FAIL ${sb.name}`);
      for (const p of problems) console.log(`     ${p}`);
    } else {
      console.log(`PASS ${sb.name}`);
    }
  }
  console.log(failed ? `[sandbox-smoke] ${failed} of ${list.length} sandboxes failed` : `[sandbox-smoke] all ${list.length} sandboxes loaded`);
} finally {
  await browser?.close();
  server?.kill();
}
process.exit(failed ? 1 : 0);
