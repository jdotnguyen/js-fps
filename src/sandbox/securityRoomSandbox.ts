import { loadSecurityRoom } from '../cinematic/securityRoomData.ts';
import { loadSecurityRoomAssets } from '../cinematic/securityRoomAssets.ts';
import { createView, sources } from '../cinematic/securityRoomBrowser.ts';
import { SecurityRoomStage } from '../cinematic/securityRoomStage.ts';
import { preludeSeconds, sampleMidRoll, samplePrelude, type ShotSample } from '../cinematic/securityRoomTimeline.ts';
import { midRollSeconds } from '../cinematic/securityRoomData.ts';
import type { FeedDraw } from '../render/cameraFeed.ts';

/**
 * The Security Room's shots drawn at any moment, without playing Episode 2 to its end (openspec ep02-ending-and-credits
 * D8). Open /sandbox/security-room.html on a dev server: it builds the scene as the credits would, but never starts
 * its clock. From the console (or a capture script):
 *
 * - `securityRoom.seek(t)` draws prelude time `t`, stepping Priya and the feed forward from where they are. Times must
 *   rise: reload the page to go back. `securityRoom.seekMid(t)` draws the mid-roll shot at `t` (from its start).
 * - `securityRoom.play()` plays the prelude, then the mid-roll, in real time.
 * - `securityRoom.ready` is true once loaded; `securityRoom.length` is the prelude's length.
 *
 * `?t=<seconds>` draws that prelude moment on load; `?mid=<seconds>` a mid-roll one. `?film` draws the mid-roll shot
 * through the film's lens instead of the office's CCTV.
 */

const STEP = 1 / 30;

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
  const readout = document.querySelector<HTMLDivElement>('#readout')!;
  const params = new URLSearchParams(location.search);
  const quality = (params.get('quality') as 'low' | 'medium' | 'high' | null) ?? 'high';
  const loaded = loadSecurityRoom();
  // `?film`: the mid-roll shot through the film's lens, not the office's CCTV (to compare the two).
  const { cctv: _cctv, ...lens } = loaded.midRoll;
  const data = params.has('film') ? { ...loaded, midRoll: lens } : loaded;
  const assets = await loadSecurityRoomAssets(sources(quality), data, new AbortController().signal);
  let draw: FeedDraw | null = null;
  const forward: FeedDraw = { scene: (f, c) => draw?.scene(f, c), look: (f, t) => draw?.look(f, t) };
  const stage = new SecurityRoomStage(data, assets, forward);
  const view = createView(canvas, quality, stage.scene, stage.camera);
  draw = view.draw;
  const resize = (): void => {
    stage.camera.aspect = innerWidth / Math.max(1, innerHeight);
    stage.camera.updateProjectionMatrix();
    view.setSize(innerWidth, innerHeight, devicePixelRatio);
  };
  resize();
  addEventListener('resize', resize);
  await view.compile();

  const length = preludeSeconds(data);
  let now = 0;
  let mid: number | null = null;
  const frame = (s: ShotSample, dt: number, label: string): void => {
    stage.apply(s, dt);
    stage.update(dt);
    canvas.style.visibility = s.black ? 'hidden' : 'visible';
    const cctv = s.cctv ? stage.cctv : null;
    if (!s.black) {
      if (cctv && view.overlay) view.overlay(cctv);
      else view.render(s.focus, dt);
    }
    readout.textContent = `${label}\nfocus ${s.focus.distance.toFixed(2)} m  bokeh ${s.focus.bokeh}  feed fov ${s.feed.fov.toFixed(1)}${s.black ? '\nBLACK' : ''}`;
  };
  /** Step the prelude to `t`, drawing every step so the body and the feed move as they would. */
  const seek = (t: number): void => {
    if (t < now) throw new Error('times must rise: reload to go back');
    if (now === 0) frame(samplePrelude(data, 0, false), 0, 'prelude 0.00 s');
    while (now < t) {
      const dt = Math.min(STEP, t - now);
      now += dt;
      frame(samplePrelude(data, now, false), dt, `prelude ${now.toFixed(2)} s / ${length.toFixed(2)}`);
    }
  };
  const seekMid = (t: number): void => {
    mid ??= 0;
    if (t < mid) throw new Error('times must rise: reload to go back');
    if (mid === 0) frame(sampleMidRoll(data, 0), 0, 'mid-roll 0.00 s');
    while (mid < t) {
      const dt = Math.min(STEP, t - mid);
      mid += dt;
      frame(sampleMidRoll(data, mid), dt, `mid-roll ${mid.toFixed(2)} s / ${midRollSeconds(data.midRoll).toFixed(2)}`);
    }
  };
  const play = (): void => {
    let last = performance.now();
    const tick = (time: number): void => {
      const dt = Math.min(0.1, (time - last) / 1000);
      last = time;
      if (now < length) seek(Math.min(length, now + dt));
      else if ((mid ?? 0) < midRollSeconds(data.midRoll)) seekMid((mid ?? 0) + dt);
      else return;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  (window as unknown as { securityRoom: unknown }).securityRoom = { seek, seekMid, play, ready: true, length, stage };
  const t = params.get('t');
  const m = params.get('mid');
  if (t !== null) seek(Number(t));
  else if (m !== null) seekMid(Number(m));
  else seek(0);
}

void boot().catch((err: unknown) => {
  document.querySelector<HTMLDivElement>('#readout')!.textContent = `failed: ${(err as Error)?.message ?? String(err)}`;
  (window as unknown as { securityRoom: unknown }).securityRoom = { ready: false, error: String(err) };
});
