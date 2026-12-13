import '../ui/styles/base.css';
import '../ui/styles/coldOpen.css';
import { loadColdOpenClips } from '../app/coldOpenClips.ts';
import { coldOpenFor } from '../app/coldOpens.ts';
import { DEFAULT_SETTINGS } from '../core/settings.ts';
import { MainStairwell, loadMainStairwellData } from '../cinematic/mainStairwell.ts';
import { startMainStairwellAudio } from '../cinematic/mainStairwellAudio.ts';
import type { MainStairwellAssets } from '../cinematic/mainStairwellAssets.ts';
import type { MainStairwellStage } from '../cinematic/mainStairwellStage.ts';
import { mainStairwellSchedule } from '../cinematic/mainStairwellTimeline.ts';
import type { SceneSound } from '../cinematic/sceneAudio.ts';
import sceneJson from '../data/episodes/ep03/cinematic/main_stairwell.json' with { type: 'json' };
import { createRenderer } from '../render/renderer.ts';
import { ColdOpen } from '../ui/coldOpen.ts';
import { DECK_COUNT } from '../world/stairwellTower.ts';

/**
 * Standalone review harness for Episode 3's opening (`sandbox/main-stairwell.html`,
 * openspec ep03-opening-and-cold-open). Supports scrubbing shots (`?shot=<id>&at=<sec>` or `?t=<sec>`),
 * `?motion=reduced`, `?flashing=reduced`, real-time playback from any shot with synchronized audio & subtitles,
 * playing the full Meridian cold open -> Main Stairwell sequence end to end, and previewing the 8-deck
 * open-grate shaft + floor-by-floor blackout cascade (`?view=up`, `?view=down`, `?kill=3`).
 */

interface SceneInternals {
  stage: MainStairwellStage | null;
  assets: MainStairwellAssets | null;
  overlay: unknown;
  draw(t: number): unknown;
}

const readout = document.querySelector<HTMLDivElement>('#readout')!;
const subtitleEl = document.querySelector<HTMLDivElement>('#subtitle')!;
const params = new URLSearchParams(location.search);
const shots = sceneJson.shots.map((s, i) => ({
  id: s.id,
  lens: s.camera.lens,
  start: s.start,
  end: sceneJson.shots[i + 1]?.start ?? sceneJson.cut,
}));

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const quality = (params.get('quality') as 'low' | 'medium' | 'high' | null) ?? 'high';
  const renderer = createRenderer(canvas, { ...DEFAULT_SETTINGS, quality });
  renderer.setSize(innerWidth, innerHeight, false);
  const ctx = new AudioContext();
  const out = ctx.createGain();
  out.gain.value = 1;
  out.connect(ctx.destination);

  const reducedMotion = params.get('motion') === 'reduced';
  const reducedFlashing = params.get('flashing') === 'reduced';
  const data = loadMainStairwellData();
  const plan = mainStairwellSchedule(data.scene);
  const audioOut = { ctx, out, volumes: { voice: 1, music: 0.85, sfx: 0.9 } };
  const scene = new MainStairwell({
    renderer,
    audio: audioOut,
    quality,
    reducedMotion: () => reducedMotion,
    reducedFlashing: () => reducedFlashing,
    subtitles: () => true,
  });
  await scene.prepare();

  const inner = scene as unknown as SceneInternals;
  inner.overlay = {
    root: document.createElement('div'),
    show: () => undefined,
    say: (line: { name: string; text: string } | null) => {
      subtitleEl.textContent = line ? (line.name ? `${line.name}: ${line.text}` : line.text) : '';
    },
  };
  const stage = inner.stage!;

  let shown = -1;
  let playing = 0;
  let blackoutTimer = 0;
  let activeSound: SceneSound | null = null;
  let activeColdOpen: ColdOpen | null = null;
  let previewCamera: { pos: [number, number, number]; target: [number, number, number]; fov: number; label: string } | null = null;

  const stopPlayback = (): void => {
    cancelAnimationFrame(playing);
    clearInterval(blackoutTimer);
    blackoutTimer = 0;
    activeSound?.stop();
    activeSound = null;
    activeColdOpen?.dispose();
    activeColdOpen = null;
  };

  const renderPreview = (): void => {
    if (!previewCamera) {
      if (shown >= 0) inner.draw(shown);
      return;
    }
    stage.setCamera(
      { position: previewCamera.pos, target: previewCamera.target, fov: previewCamera.fov },
      innerWidth / Math.max(1, innerHeight),
    );
    renderer.render(stage.scene, stage.camera);
    const lit = Array.from({ length: DECK_COUNT }, (_, i) => (stage.tower.getDeckPower(i + 1) > 0.05 ? `D${i + 1}` : '..')).join(' ');
    readout.textContent = `${previewCamera.label}  |  decks: ${lit}`;
  };

  const reloadAt = (t: number, autoplay: boolean): void => {
    stopPlayback();
    const next = new URLSearchParams(params);
    for (const key of ['shot', 'at', 'view', 'kill', 'autoplay']) next.delete(key);
    next.set('t', String(t));
    if (autoplay) next.set('autoplay', '1');
    location.search = next.toString();
  };

  const api = {
    ready: true,
    shots,
    seek(t: number): void {
      previewCamera = null;
      // Rebuild the actor springs, speech and event cursor on backwards jumps.
      if (t < shown) {
        reloadAt(t, false);
        return;
      }
      shown = t;
      inner.draw(t);
      const shot = [...shots].reverse().find((s) => s.start <= t);
      readout.textContent = [
        `t ${t.toFixed(2)}s / ${sceneJson.cut.toFixed(1)}s`,
        `shot ${shot?.id ?? '-'} (${shot?.lens ?? '-'} mm)`,
        reducedMotion ? 'reduced motion' : '',
        reducedFlashing ? 'reduced flashing' : '',
      ]
        .filter(Boolean)
        .join('  |  ');
    },
    setDeckPower(deck: number, level: number): void {
      stage.tower.setDeckPower(deck, level);
      renderPreview();
    },
    lookUp(): void {
      stopPlayback();
      previewCamera = {
        pos: [-3.2, 1.45, 3.4],
        target: [1.35, 15.5, -2.4],
        fov: 68,
        label: 'PREVIEW · LOOK UP 8 DECKS (CARD SHOT)',
      };
      renderPreview();
    },
    lookDown(): void {
      stopPlayback();
      // Standing on Deck 5 (y = 16 m) open-grate landing peering down the shaft & stacked open grates
      previewCamera = {
        pos: [1.45, 17.6, -2.6],
        target: [2.3, 4.5, 1.2],
        fov: 60,
        label: 'PREVIEW · DECK 5 LOOKING DOWN THROUGH GRATES',
      };
      renderPreview();
    },
    runBlackout(): void {
      stopPlayback();
      for (let d = 1; d <= DECK_COUNT; d++) stage.tower.setDeckPower(d, 1);
      if (!previewCamera) api.lookDown();
      else renderPreview();
      let nextDeck = 1;
      blackoutTimer = window.setInterval(() => {
        if (nextDeck > DECK_COUNT) {
          clearInterval(blackoutTimer);
          blackoutTimer = 0;
          return;
        }
        stage.tower.setDeckPower(nextDeck, 0);
        nextDeck++;
        renderPreview();
      }, 900);
    },
    restoreLights(): void {
      clearInterval(blackoutTimer);
      blackoutTimer = 0;
      for (let d = 1; d <= DECK_COUNT; d++) stage.tower.setDeckPower(d, 1);
      renderPreview();
    },
    async play(): Promise<void> {
      stopPlayback();
      previewCamera = null;
      await ctx.resume();
      const startAt = Math.max(0, shown);
      const t0 = ctx.currentTime + 0.05;
      if (inner.assets) {
        activeSound = startMainStairwellAudio(audioOut, inner.assets.clips, (ms, fn) => void setTimeout(fn, ms), t0, plan, startAt);
      }
      const tick = (): void => {
        const t = Math.min(plan.end, startAt + Math.max(0, ctx.currentTime - t0));
        if (t >= shown) api.seek(Math.min(sceneJson.cut, t));
        if (t < plan.end) playing = requestAnimationFrame(tick);
        else {
          activeSound?.end();
          activeSound = null;
        }
      };
      playing = requestAnimationFrame(tick);
    },
    async playOpening(): Promise<void> {
      stopPlayback();
      await ctx.resume();
      const spec = coldOpenFor('ep03');
      if (!spec) return;
      const decode = async (url: string): Promise<AudioBuffer | null> => {
        const res = await fetch(url);
        if (!res.ok) return null;
        return ctx.decodeAudioData(await res.arrayBuffer());
      };
      const clips = await loadColdOpenClips(decode, import.meta.env.BASE_URL, spec.clip);
      const co = new ColdOpen(document.body, {
        spec,
        audio: clips ? { ctx, voice: out, sfx: out, clips } : null,
        subtitles: true,
        reducedMotion,
        reducedFlashing,
        skip: { seconds: 1.5, assist: false, keys: ['Space', 'Enter'], label: 'Space' },
        onEnd: () => {
          co.dispose();
          activeColdOpen = null;
          const next = new URLSearchParams(location.search);
          next.delete('shot');
          next.delete('at');
          next.delete('view');
          next.delete('kill');
          next.set('t', '0');
          next.set('autoplay', '1');
          location.search = next.toString();
        },
      });
      activeColdOpen = co;
      co.start();
    },
    stage,
  };
  (window as unknown as { mainStairwell: typeof api }).mainStairwell = api;
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight, false);
    renderPreview();
  });

  const picker = document.querySelector<HTMLSelectElement>('#shot')!;
  const into = document.querySelector<HTMLInputElement>('#at')!;
  const motion = document.querySelector<HTMLInputElement>('#motion')!;
  const flashing = document.querySelector<HTMLInputElement>('#flashing')!;
  for (const s of shots) picker.append(new Option(`${s.id} (${s.start.toFixed(1)} s, ${s.lens} mm)`, s.id));

  const shotId = params.get('shot');
  const shot = shotId ? shots.find((s) => s.id === shotId) : null;
  const t = shot ? shot.start + Number(params.get('at') ?? (shot.end - shot.start) / 2) : Number(params.get('t') ?? shots[0]!.start + 1.5);
  const current = [...shots].reverse().find((s) => s.start <= t) ?? shots[0]!;
  picker.value = current.id;
  into.value = String((t - current.start) / Math.max(0.01, current.end - current.start));
  motion.checked = reducedMotion;
  flashing.checked = reducedFlashing;

  const go = (): void => {
    const next = new URLSearchParams(params);
    const pick = shots.find((s) => s.id === picker.value)!;
    next.set('shot', pick.id);
    next.set('at', ((pick.end - pick.start) * Number(into.value)).toFixed(2));
    next.delete('t');
    next.delete('autoplay');
    next.delete('view');
    next.delete('kill');
    if (motion.checked) next.set('motion', 'reduced');
    else next.delete('motion');
    if (flashing.checked) next.set('flashing', 'reduced');
    else next.delete('flashing');
    location.search = next.toString();
  };
  document.querySelector('#restartFilm')!.addEventListener('click', () => reloadAt(0, true));
  document.querySelector('#handoff')!.addEventListener('click', () => reloadAt(shots.at(-1)!.start, false));
  picker.addEventListener('change', go);
  into.addEventListener('change', go);
  motion.addEventListener('change', go);
  flashing.addEventListener('change', go);
  document.querySelector<HTMLButtonElement>('#play')!.addEventListener('click', () => void api.play());
  document.querySelector<HTMLButtonElement>('#playOpening')!.addEventListener('click', () => void api.playOpening());
  document.querySelector<HTMLButtonElement>('#lookUp')!.addEventListener('click', () => api.lookUp());
  document.querySelector<HTMLButtonElement>('#lookDown')!.addEventListener('click', () => api.lookDown());
  document.querySelector<HTMLButtonElement>('#blackout')!.addEventListener('click', () => api.runBlackout());
  document.querySelector<HTMLButtonElement>('#restoreLights')!.addEventListener('click', () => api.restoreLights());

  api.seek(t);
  const killCount = Number(params.get('kill') ?? 0);
  if (killCount > 0) {
    for (let d = 1; d <= Math.min(DECK_COUNT, killCount); d++) stage.tower.setDeckPower(d, 0);
  }
  const view = params.get('view');
  if (view === 'up') api.lookUp();
  else if (view === 'down') api.lookDown();
  else if (killCount > 0) inner.draw(t);
  else if (params.get('autoplay') === '1') void api.play();
}

boot().catch((err: unknown) => {
  readout.textContent = `failed: ${String(err)}`;
  console.error(err);
});
