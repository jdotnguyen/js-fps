/**
 * Records the CAM 04 clip the post-credits scene plays on the tablet (openspec post-credits-topside-call D4, task 4.1),
 * from the game's own stinger: Priya's body rising on the medical bay feed. Rerun it whenever the stinger changes.
 *
 *   node scripts/capture-cam04.mjs                       build and serve a private copy, record, encode, stop it
 *   node scripts/capture-cam04.mjs --url http://127.0.0.1:4180/   record from a copy that is already serving
 *   node scripts/capture-cam04.mjs --dry-run             record and report the key times; write nothing
 *
 * It opens `?debug&slot=scratch&jump=stinger_priya` in a headless Chromium through `playwright-core` with Playwright's
 * video recording (the feed's CAM 04 label is drawn into the picture), notes when each beat of her rise starts
 * (`kill:<beat>` events), and stops a moment after the cut to static. ffmpeg then cuts the clip for the scene, scales
 * it to 640 x 360 and encodes it with no audio, as H.264 MP4 and a VP9 WebM for browsers without H.264 (like the
 * splash videos), into `public/assets/cinematic/cam04-feed.{mp4,webm}`.
 *
 * The clip is laid out on the scene's clock (data/episodes/ep01/cinematic/topside_call.json). It starts on the cut to the tablet
 * shot, `feed.start`, with her still body; she stirs and begins to rise while that shot is on, and the frame holds
 * while the tablet is out of view (the tablet's grain keeps a held frame looking live, design D3), so her face turns
 * to the camera at `feed.faceAt`. It writes the clip's cut to static into `feed.staticAt`.
 *
 * `playwright-core` is not a project dependency: install it, or point `PLAYWRIGHT_CORE` at a copy (an `npx` cache
 * works). `PLAYWRIGHT_CHROMIUM` picks the browser executable. The script stops its server and browser when done.
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..');
const SCENE = join(ROOT, 'src/data/episodes/ep01/cinematic/topside_call.json');
const SEQUENCES = join(ROOT, 'src/data/episodes/ep01/sequences/action_climax.json');
const OUT = join(ROOT, 'public/assets/cinematic');
const W = 640;
const H = 360;
const FPS = 24;
/** The rise begins this long before the cut away from the tablet shot. */
const RISE_SEEN = 1.6;
/** Kept after the cut to static. */
const AFTER_STATIC = 1;
/** How long the stinger waits after `kill:face` before it cuts to static, read from its own steps. */
const FACE_TO_STATIC = faceToStatic();
const MAX_BYTES = 1024 * 1024;

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const dryRun = args.includes('--dry-run');

function faceToStatic() {
  const stinger = JSON.parse(readFileSync(SEQUENCES, 'utf8')).find((s) => s.id === 'stinger_priya');
  const branches = (stinger?.steps ?? []).flatMap((s) => s.parallel ?? []);
  const steps = branches.map((b) => b.steps ?? []).find((list) => list.some((s) => s.event === 'kill:face')) ?? [];
  const after = steps.slice(steps.findIndex((s) => s.event === 'kill:face') + 1);
  const cut = after.findIndex((s) => s.do === 'cameraFeed' && s.state === 'static');
  if (cut < 0) throw new Error('[cam04] stinger_priya has no cut to static after kill:face');
  return after.slice(0, cut).reduce((sum, s) => sum + (s.do === 'wait' ? s.s : 0), 0);
}

async function loadPlaywright() {
  const where = process.env.PLAYWRIGHT_CORE;
  if (where) return import(pathToFileURL(join(where, 'index.mjs')).href);
  try {
    return await import('playwright-core');
  } catch {
    throw new Error('[cam04] playwright-core not found: install it, or set PLAYWRIGHT_CORE to its folder');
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
    child.once('exit', (code) => fail(new Error(`[cam04] the playtest server exited (${code}) before serving`)));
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

const ffprobe = (file, entries) => execFileSync('ffprobe', ['-v', 'error', ...entries, '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim();

/**
 * The first frame from `from` seconds on where the picture turns to noise: the frame-to-frame difference (signalstats
 * YDIF) jumps far above what the slow feed ever moves.
 */
function findStatic(video, from) {
  const list = join(tmpdir(), `cam04-ydif-${process.pid}.txt`);
  // The metadata filter's `file` takes a filter-escaped path: forward slashes, and the drive's colon escaped.
  const escaped = list.replace(/\\/g, '/').replace(/:/g, '\\:');
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-ss', String(Math.max(0, from)), '-i', video, '-vf', `signalstats,metadata=print:key=lavfi.signalstats.YDIF:file='${escaped}'`, '-an', '-f', 'null', '-']);
  const out = readFileSync(list, 'utf8');
  rmSync(list, { force: true });
  return out;
}

async function record(url) {
  const { chromium } = await loadPlaywright();
  const dir = mkdtempSync(join(tmpdir(), 'cam04-'));
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } });
    // Only the feed belongs in the picture: not the debug panels (stats, lil-gui, the running-sequence overlay), the
    // scratch badge, the skip prompt, or the cutscene bars, which would letterbox the feed.
    await context.addInitScript(() => {
      // A headless Chromium pointer lock can still confine the shared Windows cursor.
      Element.prototype.requestPointerLock = async () => {};
      const style = document.createElement('style');
      style.textContent =
        '.lil-gui, body > pre, body > div[style*="z-index: 20"], body > div[style*="z-index: 30"], body > div[style*="z-index:20"], body > div[style*="z-index:30"], .skip-prompt, .cine { display: none !important; }';
      document.addEventListener('DOMContentLoaded', () => document.head.append(style));
    });
    const page = await context.newPage();
    const videoStart = Date.now();
    page.on('pageerror', (e) => console.log('[page error]', e.message));
    await page.goto(new URL('?level=slice01&debug&slot=scratch&nosplash&jump=stinger_priya', url).href);
    // The title shows first: New game starts the jump.
    const deadline = Date.now() + 180_000;
    while (Date.now() < deadline) {
      if (await page.evaluate(() => Boolean(globalThis.__scene))) break;
      const button = page.getByRole('button', { name: /new game/i }).first();
      if (await button.isVisible().catch(() => false)) await button.click().catch(() => undefined);
      await page.waitForTimeout(500);
    }
    await page.evaluate(() => {
      const events = globalThis.__scene.game.d.events;
      const emit = events.emit.bind(events);
      globalThis.__beats = [];
      events.emit = (name, payload) => {
        if (String(name).startsWith('kill:')) globalThis.__beats.push({ name, at: Date.now() });
        return emit(name, payload);
      };
    });
    console.log('[cam04] waiting for the stinger');
    await page.waitForFunction(() => globalThis.__beats.some((b) => b.name === 'kill:face'), null, { timeout: 120_000, polling: 100 });
    await page.waitForTimeout((FACE_TO_STATIC + AFTER_STATIC + 0.6) * 1000);
    const beats = await page.evaluate(() => globalThis.__beats);
    const video = page.video();
    await context.close();
    return { video: await video.path(), beats: Object.fromEntries(beats.map((b) => [b.name.slice(5), (b.at - videoStart) / 1000])), dir };
  } finally {
    await browser.close();
  }
}

/** Where the noise starts in the raw recording, near where the stinger's timing puts it. */
function staticFrame(video, expected) {
  const text = findStatic(video, expected - 1.5);
  const frames = [...text.matchAll(/pts_time:([\d.]+)[\s\S]*?YDIF=([\d.]+)/g)].map((m) => ({ t: Number(m[1]) + Math.max(0, expected - 1.5), ydif: Number(m[2]) }));
  const jump = frames.find((f, i) => i > 0 && f.ydif > 12 && f.ydif > 4 * Math.max(1, frames[i - 1].ydif));
  if (!jump) throw new Error(`[cam04] no cut to static found near ${expected.toFixed(2)} s`);
  return jump.t;
}

const scene = JSON.parse(readFileSync(SCENE, 'utf8'));
const tablet = scene.shots.findIndex((s) => s.start === scene.feed.start);
if (tablet < 0) throw new Error('[cam04] no shot starts on feed.start');
const tabletLength = scene.shots[tablet + 1].start - scene.shots[tablet].start;

let server = null;
let recorded = null;
try {
  const url = flag('--url') ?? (server = await startServer()).url;
  recorded = await record(url);
} finally {
  stopServer(server);
}
const { video, beats, dir } = recorded;
console.log('[cam04] beats (s into the recording):', Object.fromEntries(Object.entries(beats).map(([k, v]) => [k, +v.toFixed(2)])));
for (const beat of ['still', 'rise', 'face']) if (beats[beat] === undefined) throw new Error(`[cam04] no kill:${beat} beat was seen`);

// The page clock and the video clock differ by the recorder's start-up; the cut to static pins them together.
const cut = staticFrame(video, beats.face + FACE_TO_STATIC);
const shift = cut - (beats.face + FACE_TO_STATIC);
console.log(`[cam04] static at ${cut.toFixed(3)} s in the recording (${shift >= 0 ? '+' : ''}${shift.toFixed(3)} s from the beats)`);
const at = (beat) => beats[beat] + shift;

// The clip: [from, hold] at speed, the frame at `hold` held, then [hold, end] at speed.
const hold = at('rise') + RISE_SEEN;
const from = Math.max(at('still'), hold - tabletLength);
const pad = tabletLength - (hold - from);
const end = cut + AFTER_STATIC;
const faceRaw = at('face');
const holdSeconds = scene.feed.faceAt - pad - (faceRaw - from);
if (holdSeconds < 0) throw new Error(`[cam04] the scene puts the face turn ${(-holdSeconds).toFixed(2)} s too early for the stinger's pace`);
const staticAt = +(pad + (cut - from) + holdSeconds).toFixed(3);
console.log(`[cam04] clip: ${pad.toFixed(2)} s still, ${from.toFixed(2)}-${hold.toFixed(2)} s, hold ${holdSeconds.toFixed(2)} s, ${hold.toFixed(2)}-${end.toFixed(2)} s; face at ${scene.feed.faceAt} s, static at ${staticAt} s`);

if (dryRun) {
  console.log(`[cam04] dry run: raw recording left in ${dir}`);
  process.exit(0);
}

mkdirSync(OUT, { recursive: true });
const graph = [
  `[0:v]trim=start=${from.toFixed(3)}:end=${hold.toFixed(3)},setpts=PTS-STARTPTS[a]`,
  `[0:v]trim=start=${hold.toFixed(3)}:end=${end.toFixed(3)},setpts=PTS-STARTPTS[b]`,
  `[a]tpad=start_mode=clone:start_duration=${pad.toFixed(3)}:stop_mode=clone:stop_duration=${holdSeconds.toFixed(3)}[a2]`,
  `[a2][b]concat=n=2:v=1:a=0,fps=${FPS},scale=${W}:${H}:flags=lanczos,format=yuv420p[out]`,
].join(';');
const encode = (file, codec) => execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', video, '-filter_complex', graph, '-map', '[out]', '-an', ...codec, file], { stdio: 'inherit' });
const mp4 = join(OUT, 'cam04-feed.mp4');
const webm = join(OUT, 'cam04-feed.webm');
encode(mp4, ['-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-profile:v', 'high', '-movflags', '+faststart']);
encode(webm, ['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '42', '-row-mt', '1', '-deadline', 'good']);
rmSync(dir, { recursive: true, force: true });

for (const file of [mp4, webm]) {
  const bytes = statSync(file).size;
  console.log(`[cam04] ${file}: ${ffprobe(file, ['-show_entries', 'format=duration'])} s, ${(bytes / 1024).toFixed(0)} KB`);
  if (bytes > MAX_BYTES) throw new Error(`[cam04] ${file} is over 1 MB`);
}

scene.feed.staticAt = staticAt;
const text = readFileSync(SCENE, 'utf8').replace(/("feed": \{[^}]*"staticAt": )[\d.]+/, `$1${staticAt}`);
writeFileSync(SCENE, text);
const bass = scene.bassHit.at - (scene.feed.start + staticAt);
console.log(`[cam04] wrote feed.staticAt = ${staticAt}; the bass hit is ${bass >= 0 ? '+' : ''}${bass.toFixed(3)} s from the static${Math.abs(bass) > 0.2 ? ' (over 0.2 s: retime the scene)' : ''}`);
if (!existsSync(mp4)) process.exit(1);
