/**
 * Boot splash sequence:
 *   0. Loading screen (`#splash-loader`): mirrors boot progress while assets and the menu theme
 *      ("Pressure") render in parallel. Once ready, if browser autoplay keeps audio suspended,
 *      prompts for a click/keypress so the music starts *before* the splash screens begin.
 *   1. Engine splash (`#splash-engine`): the JUST-IN-TIME intro video (`public/assets/brand/just-in-time-intro.mp4`),
 *      its flap ticks routed through the SFX bus. With reduced motion it holds the final lockup as a still.
 *   2. Developer splash (`#splash-dev`): the J00K80 signature intro video (`public/assets/brand/j00k80-intro.mp4`),
 *      the same way (or the legacy zombie act on the logo image with `?zombiesplash`).
 *
 * The splash cannot be skipped: it is the window the title uses to prepare the first session (title-preload spec).
 * Only the audio-unlock prompt in stage 0 takes a click or key press, because browsers require one for sound.
 * Add `?nosplash` to the URL to skip the splash while developing.
 */
import type { AudioEngine } from '../audio/engine.ts';
import { ZOMBIE_SPLASH_VARIANT, type SampleName } from '../audio/sounds.ts';
import type { Act, ActSounds } from './splashAct.ts';

/** Recorded cues owned by the alternate `?zombiesplash` act (openspec stream-gameplay-audio). */
export const ZOMBIE_SPLASH_SAMPLES: readonly SampleName[] = ['zombieVoice', 'shotgunShot', 'shotgunPump'];

/** An intro video: its length, and the frame with the whole logo up, shown as a still with reduced motion. */
interface Intro {
  sec: number;
  stillSec: number;
}
const ENGINE_INTRO: Intro = { sec: 4.2, stillSec: 3.6 };
const DEV_INTRO: Intro = { sec: 5.6, stillSec: 4.5 };
/** Give up on a video that stalls or never loads this long after its own length. */
const STALL_GRACE_MS = 3000;
const REDUCED_HOLD_MS = 3200;
const FADE_OUT_MS = 700;

export interface Splash {
  /** Give the splash the audio engine once it exists. */
  attachAudio(audio: AudioEngine): void;
  /** Boot succeeded: wait for audio unlock, play engine & dev splashes, then fade out. The menu theme fades in whenever its render lands. */
  finish(): Promise<void>;
  /** Boot failed: drop the splash at once so the error box is visible. */
  abort(): void;
}

const noop: Splash = {
  attachAudio: () => undefined,
  finish: () => Promise.resolve(),
  abort: () => undefined,
};

function waitForGesture(root: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    const done = (): void => {
      removeEventListener('keydown', onKey, { capture: true });
      root.removeEventListener('pointerdown', done);
      resolve();
    };
    const onKey = (e: KeyboardEvent): void => {
      if (!e.repeat) done();
    };
    addEventListener('keydown', onKey, { capture: true });
    root.addEventListener('pointerdown', done);
  });
}

export function startSplash(root: HTMLElement | null, search = location.search): Splash {
  if (!root) return noop;
  const params = new URLSearchParams(search);
  if (params.has('nosplash') || params.has('vmlab')) {
    root.remove();
    return noop;
  }

  const zombieEasterEgg = params.has('zombiesplash');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const loaderEl = root.querySelector<HTMLElement>('#splash-loader');
  const barEl = root.querySelector<HTMLElement>('.splash-bar');
  const status = root.querySelector<HTMLElement>('#splash-status');
  const engineEl = root.querySelector<HTMLElement>('#splash-engine');
  const devEl = root.querySelector<HTMLElement>('#splash-dev');
  const logo = root.querySelector<HTMLImageElement>('#splash-dev img');
  const engineVideo = root.querySelector<HTMLVideoElement>('#splash-engine video');
  const devVideo = root.querySelector<HTMLVideoElement>('#splash-dev video');

  let audio: AudioEngine | null = null;
  let activeAct: Act | null = null;
  let zombieSamplesReady: Promise<void> | null = null;

  // Mirror the loading prompt ("Generating textures…") during Stage 0.
  const prompt = document.querySelector<HTMLElement>('#prompt');
  const mirror = (): void => {
    if (status && prompt && !status.classList.contains('prompt')) {
      status.textContent = prompt.hidden ? '' : (prompt.textContent ?? '');
    }
  };
  const observer = new MutationObserver(mirror);
  if (prompt) observer.observe(prompt, { attributes: true, childList: true, characterData: true, subtree: true });
  mirror();

  const say = (name: Parameters<AudioEngine['play']>[0], opts: Parameters<AudioEngine['play']>[1]): void => {
    if (!audio || audio.ctx.state !== 'running') return;
    try {
      audio.play(name, { bus: 'sfx', ...opts });
    } catch {
      // Sample not loaded yet: stay silent rather than break the splash.
    }
  };
  const zombieSounds: ActSounds = {
    voice: () => say('zombieVoice', { gain: 0.85, reverb: 0.15, variant: ZOMBIE_SPLASH_VARIANT }),
    shot: () => say('shotgunShot', { gain: 0.9, reverb: 0.4, rate: 0.97 + Math.random() * 0.06 }),
    pump: () => say('shotgunPump', { gain: 0.8, reverb: 0.2 }),
  };

  const cleanup = (): void => {
    observer.disconnect();
  };

  // Show a card for a fixed hold (reduced motion, or no video in the page).
  const holdCard = async (el: HTMLElement): Promise<void> => {
    el.hidden = false;
    await new Promise((resolve) => window.setTimeout(resolve, REDUCED_HOLD_MS));
    el.hidden = true;
  };

  // Play an intro video to its end. Its sound goes through the SFX bus so the volume settings apply.
  const playVideo = async (el: HTMLElement, video: HTMLVideoElement, intro: Intro): Promise<void> => {
    if (audio) {
      try {
        audio.ctx.createMediaElementSource(video).connect(audio.buses.sfx);
      } catch {
        // No routing: the element plays its own sound.
      }
    }
    el.hidden = false;
    // With <source> children, a video nothing can play reports its error on the last source, not on itself.
    const lastSource = video.querySelector?.('source:last-of-type') ?? null;
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = (): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        video.removeEventListener('ended', done);
        video.removeEventListener('error', done);
        lastSource?.removeEventListener('error', done);
        resolve();
      };
      const timer = window.setTimeout(done, intro.sec * 1000 + STALL_GRACE_MS);
      video.addEventListener('ended', done);
      video.addEventListener('error', done);
      lastSource?.addEventListener('error', done);
      video.currentTime = 0;
      video.play().catch(() => {
        // Autoplay refused with sound: play it muted rather than skip the card.
        video.muted = true;
        video.play().catch(done);
      });
    });
    video.pause();
    el.hidden = true;
  };

  const runIntro = async (el: HTMLElement | null, video: HTMLVideoElement | null, intro: Intro): Promise<void> => {
    if (!el) return;
    if (video && !reduceMotion) return playVideo(el, video, intro);
    if (video) video.currentTime = intro.stillSec;
    return holdCard(el);
  };

  return {
    attachAudio(engine) {
      audio = engine;
      if (zombieEasterEgg && !reduceMotion && typeof engine.loadSamples === 'function') {
        zombieSamplesReady = engine.loadSamples({ names: ZOMBIE_SPLASH_SAMPLES, concurrency: 3 }).catch(() => undefined);
      }
    },
    async finish() {
      // Do not wait for the menu theme: MenuMusic starts looping when its worker render lands.
      observer.disconnect();

      if (audio && audio.ctx.state !== 'running') {
        barEl?.classList.add('ready');
        if (status) {
          status.classList.add('prompt');
          status.textContent = 'CLICK OR PRESS ANY KEY TO START';
        }
        await waitForGesture(root);
        await audio.resume().catch(() => undefined);
      }

      if (loaderEl) loaderEl.hidden = true;

      // Stage 1: Engine splash (the JUST-IN-TIME intro video).
      await runIntro(engineEl, engineVideo, ENGINE_INTRO);

      // Stage 2: Developer splash (the J00K80 signature intro video).
      if (zombieEasterEgg && !reduceMotion && devEl && logo) {
        const [{ playAct }] = await Promise.all([import('./splashAct.ts'), zombieSamplesReady]);
        if (devVideo) devVideo.hidden = true;
        logo.hidden = false;
        devEl.hidden = false;
        await new Promise<void>((resolve) => {
          const done = (): void => {
            activeAct?.stop();
            activeAct = null;
            resolve();
          };
          try {
            activeAct = playAct(root, logo, zombieSounds);
            void activeAct.finished.then(done);
          } catch (err) {
            console.warn('[splash] zombie act failed', err);
            logo.style.visibility = '';
            done();
          }
        });
      } else {
        await runIntro(devEl, devVideo, DEV_INTRO);
      }

      cleanup();
      root.classList.add('out');
      await new Promise((r) => setTimeout(r, FADE_OUT_MS));
      root.remove();
    },
    abort() {
      activeAct?.stop();
      engineVideo?.pause();
      devVideo?.pause();
      cleanup();
      root.remove();
    },
  };
}
