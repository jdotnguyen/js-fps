/**
 * New Game from the title menu (cold-open spec, openspec intro-cold-open D5, D7): the menu tears into static while the
 * menu music is crushed under a low-pass and fades, then the cold open plays over the session loading underneath. The
 * coordinator decides the handoff (coordinator.ts `throughColdOpen`); this owns the overlay and the menu's way out.
 */
import type { AudioEngine } from '../audio/engine.ts';
import type { ColdOpenRun } from './coordinator.ts';
import type { ColdOpenSpec } from '../data/types/coldOpen.ts';
import type { GamepadInput } from '../core/gamepad.ts';
import { ColdOpen, type ColdOpenClips } from '../ui/coldOpen.ts';

/** The signal loss (coldOpen.css `.signal-loss`): about 1.2 s. */
export const SIGNAL_LOSS_MS = 1200;
/** Longest the cold open waits past the signal loss for its clips (D5); after that it plays as text on silence. */
export const CLIPS_GRACE_MS = 2500;

export interface ColdOpenRunDeps {
  parent: HTMLElement;
  menuRoot: HTMLElement;
  hideMenu(): void;
  hideBackdrop(): void;
  /** The menu engine: the cold open plays on it, and its muffle crushes the menu theme. */
  menuAudio: AudioEngine;
  menuMusic: { hold(on: boolean, fadeIn?: number): void };
  settings(): { subtitles: boolean; reducedMotion: boolean; reducedFlashing: boolean; skipHoldSeconds: number; skipAssist: boolean };
  skipKeys: readonly string[];
  skipLabel: string;
  gamepad?: GamepadInput;
  /** The starting episode's text and baked call (`coldOpen.json`, `coldOpenCall.json`). */
  spec: ColdOpenSpec;
  /** The episode's decoded clips (the title's preload when it holds them), or null when nothing was prepared. */
  clips: Promise<ColdOpenClips | null> | null;
  /** Timers, injectable for tests. */
  after?: (ms: number, fn: () => void) => () => void;
}

const defaultAfter = (ms: number, fn: () => void): (() => void) => {
  const id = setTimeout(fn, ms);
  return () => clearTimeout(id);
};

export function runColdOpen(d: ColdOpenRunDeps): ColdOpenRun {
  const after = d.after ?? defaultAfter;
  const s = d.settings();
  const calm = s.reducedMotion || s.reducedFlashing;
  let settle!: (how: 'ended' | 'skipped') => void;
  const ended = new Promise<'ended' | 'skipped'>((r) => (settle = r));
  const overlay = new ColdOpen(d.parent, {
    spec: d.spec,
    arriving: true,
    subtitles: s.subtitles,
    reducedMotion: s.reducedMotion,
    reducedFlashing: s.reducedFlashing,
    skip: { seconds: s.skipHoldSeconds, assist: s.skipAssist, keys: d.skipKeys, label: d.skipLabel },
    ...(d.gamepad ? { gamepad: d.gamepad } : {}),
    onEnd: (how) => settle(how),
  });

  // The menu breaks up; its music muffles and fades. The theme stays held until the intro's own music (stop() lets go,
  // by which time the game is playing and the theme is silent anyway).
  d.menuRoot.classList.add('signal-loss');
  d.menuRoot.classList.toggle('reduced', calm);
  d.menuMusic.hold(true);
  d.menuAudio.sweepMuffle(300, SIGNAL_LOSS_MS / 1000);

  let stopped = false;
  let clips: ColdOpenClips | null = null;
  let clipsSettled = d.clips === null;
  let lossOver = false;
  const cancels: Array<() => void> = [];
  const begin = (): void => {
    if (stopped || !lossOver || !clipsSettled) return;
    d.menuRoot.classList.remove('signal-loss', 'reduced');
    d.hideMenu();
    d.hideBackdrop();
    d.menuAudio.openMuffle();
    const engine = d.menuAudio;
    overlay.start(clips ? { ctx: engine.ctx, voice: engine.buses.voice, sfx: engine.buses.sfx, clips } : null);
  };
  d.clips?.then(
    (c) => {
      clips = c;
      clipsSettled = true;
      begin();
    },
    () => {
      clipsSettled = true;
      begin();
    },
  );
  cancels.push(
    after(SIGNAL_LOSS_MS, () => {
      lossOver = true;
      begin();
    }),
    after(SIGNAL_LOSS_MS + CLIPS_GRACE_MS, () => {
      clipsSettled = true;
      begin();
    }),
  );

  return {
    ended,
    fadeOut: () => overlay.fadeOut(),
    stop: () => {
      if (stopped) return;
      stopped = true;
      for (const c of cancels.splice(0)) c();
      overlay.dispose();
      d.menuRoot.classList.remove('signal-loss', 'reduced');
      d.menuAudio.openMuffle();
      d.menuMusic.hold(false, 0.3);
    },
  };
}
