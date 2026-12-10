/**
 * Captures each episode's card art for the New Game list (add-episode-select D3) from the game itself, at the shot its
 * manifest names (`artShot` in `src/data/episodes/<id>/episode.json`: an optional debug jump, the camera's `at` and
 * `look`), and writes `public/<art>` as a 960x400 WebP. Rerun it after a level change that the shots show.
 *
 *   node scripts/capture-episode-art.mjs                            build and serve a private copy, capture, stop it
 *   node scripts/capture-episode-art.mjs --url http://127.0.0.1:4180/   capture from a copy that is already serving
 *   node scripts/capture-episode-art.mjs --only ep02                one episode
 *
 * It opens `?level=<level>&debug&slot=scratch&nosplash[&jump=<jump>]` in a headless Chromium through `playwright-core`
 * (set PLAYWRIGHT_CORE to its folder and PLAYWRIGHT_CHROMIUM to a Chromium when they are not installed here), pins the
 * camera with the debug `window.__view`, hides every overlay, lets the lights settle, screenshots the canvas and encodes
 * it with ffmpeg. A Coming soon episode has no level of its own yet: its shot is taken in Episode 1's station.
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const EPISODES = join(ROOT, 'src/data/episodes');
const W = 960;
const H = 400;
/** WebP quality: about 60-110 KB a card at 960x400. */
const QUALITY = 72;
const MAX_BYTES = 160 * 1024;
/** Seconds after the camera is pinned before the shot: textures stream in and the lights settle. */
const SETTLE = 6;

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

async function loadPlaywright() {
  const where = process.env.PLAYWRIGHT_CORE;
  if (where) return import(pathToFileURL(join(where, 'index.mjs')).href);
  try {
    return await import('playwright-core');
  } catch {
    throw new Error('[episode-art] playwright-core not found: install it, or set PLAYWRIGHT_CORE to its folder');
  }
}

/** Start `npm run playtest:serve` and wait for its URL. */
function startServer() {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', join(ROOT, 'scripts/playtest-serve.ts')], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    child.stdout.on('data', (chunk) => {
      text += chunk;
      process.stdout.write(chunk);
      const m = /serving (http:\/\/\S+)/.exec(text);
      if (m) done({ url: m[1], child, port: Number(new URL(m[1]).port) });
    });
    child.once('exit', (code) => fail(new Error(`[episode-art] the playtest server exited (${code}) before serving`)));
  });
}

function stopServer(server) {
  if (!server) return;
  try {
    execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', join(ROOT, 'scripts/playtest-serve.ts'), 'stop', String(server.port)], { cwd: ROOT, stdio: 'inherit' });
  } finally {
    server.child.kill();
  }
}

function manifests() {
  const only = flag('--only');
  return readdirSync(EPISODES)
    .filter((id) => !only || id === only)
    .map((id) => JSON.parse(readFileSync(join(EPISODES, id, 'episode.json'), 'utf8')))
    .filter((e) => e.artShot);
}

async function capture(browser, base, e, tmp) {
  const context = await browser.newContext({ viewport: { width: W * 2, height: H * 2 } });
  try {
    // Only the world belongs in the picture: everything over the canvas (visor HUD, prompts, subtitles, cutscene bars,
    // debug panels, the scratch badge) is hidden.
    await context.addInitScript(() => {
      // A headless Chromium pointer lock can still confine the shared Windows cursor.
      Element.prototype.requestPointerLock = async () => {};
      const style = document.createElement('style');
      style.textContent = 'body > *:not(#game) { display: none !important; }';
      document.addEventListener('DOMContentLoaded', () => document.head.append(style));
    });
    const page = await context.newPage();
    page.on('pageerror', (err) => console.log(`[${e.id} page error]`, err.message));
    const shot = e.artShot;
    const query = `?level=${shot.level ?? e.level ?? 'slice01'}&debug&slot=scratch&nosplash${shot.jump ? `&jump=${shot.jump}` : ''}`;
    await page.goto(new URL(query, base).href);
    const deadline = Date.now() + 180_000;
    while (Date.now() < deadline) {
      if (await page.evaluate(() => Boolean(globalThis.__scene))) break;
      await page.waitForTimeout(500);
    }
    if (!(await page.evaluate(() => Boolean(globalThis.__scene)))) throw new Error(`[episode-art] ${e.id}: the session never started`);
    await page.waitForTimeout(1500);
    await page.evaluate(({ at, look }) => void (globalThis.__view = { at, look }), { at: shot.at, look: shot.look });
    await page.waitForTimeout((shot.settle ?? SETTLE) * 1000);
    const png = join(tmp, `${e.id}.png`);
    await page.locator('#game').screenshot({ path: png });
    const out = join(ROOT, 'public', e.art);
    mkdirSync(dirname(out), { recursive: true });
    execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', png, '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`, '-c:v', 'libwebp', '-quality', String(QUALITY), out]);
    const bytes = statSync(out).size;
    console.log(`[episode-art] ${e.id}: ${out} (${(bytes / 1024).toFixed(0)} KB)`);
    if (bytes > MAX_BYTES) throw new Error(`[episode-art] ${e.id}: ${bytes} bytes is over ${MAX_BYTES}; lower QUALITY`);
  } finally {
    await context.close();
  }
}

const list = manifests();
if (!list.length) throw new Error('[episode-art] no episode has an artShot');
const given = flag('--url');
const server = given ? null : await startServer();
const tmp = mkdtempSync(join(tmpdir(), 'episode-art-'));
const { chromium } = await loadPlaywright();
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  for (const e of list) await capture(browser, given ?? server.url, e, tmp);
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
  stopServer(server);
}
