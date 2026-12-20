import * as THREE from 'three';
import type { P3 } from '../../../ai/nav.ts';
import type { Humanoid } from '../../../actors/humanoid.ts';
import type { SoundName } from '../../../audio/sounds.ts';
import type { EventBus } from '../../../core/events.ts';
import { STALKER_REF_DISTANCE } from '../../../audio/stalkerAudio.ts';
import type { StairwellGilesMove, StairwellMusicCue } from '../../../world/setpieces/stairwellChase.ts';

/**
 * Runtime session wiring for Episode 3's Main Stairwell chase (`stairwellChase`, openspec ep03-stairwell-overhaul).
 *
 * Plays positional reverberant shaft audio (pounding metal grates, electrical breaker pops, echoing Stalker roars with a
 * vertical shaft slapback copy), plays the panicked Giles/Okafor barks, and hands the session what it acts on: Giles's
 * lead run, the Deck 9 door and the catch. Sounds Deck 1's alarm, the bulkhead's
 * rumble through the view, and the chase's music (ep03-stairwell-overhaul D7).
 */

/** A looping sound the wiring holds (the engine's `LoopHandle`). */
export interface StairwellLoop {
  setGain(value: number, timeConstant?: number): void;
  stop(fadeSeconds?: number): void;
}

export interface StairwellAudioTarget {
  hasSound(name: SoundName): boolean;
  play(
    name: SoundName,
    opts?: {
      bus?: 'sfx' | 'ambience' | 'voice';
      position?: THREE.Vector3;
      variant?: number;
      gain?: number;
      rate?: number;
      reverb?: number;
      delay?: number;
      cutoff?: number;
      occlude?: boolean;
      refDistance?: number;
    },
  ): void;
  /** Low-pass everything but speech for `seconds` (the engine's damage muffle), then open back up. */
  muffle?(seconds?: number, cutoff?: number): void;
  loop?(
    name: SoundName,
    opts?: { bus?: 'sfx' | 'ambience' | 'music'; position?: THREE.Vector3; gain?: number; reverb?: number; offset?: number; refDistance?: number; occlude?: boolean },
  ): StairwellLoop;
}

export interface StairwellWiringDeps {
  events: EventBus;
  audio: StairwellAudioTarget;
  isPlaying: () => boolean;
  reducedFlashing: () => boolean;
  /** Play a dialogue line id from `stairwell_chase.json` (with subtitles). */
  sayLine?: (lineId: string) => void;
  /** Cancel an active or queued stairwell line, including its subtitle. */
  stopLine?: (lineId: string) => void;
  /** Draw on the empty flight, fire on the charge, then release for the brace. */
  aim?: (target: P3) => void;
  cover?: (target: P3 | null) => void;
  onFall?: () => void;
  onCaught?: (at: P3) => void;
  /** Giles's scripted lead run (D2): on or off, and each run up the stairs. */
  lead?: {
    set(on: boolean): void;
    move(move: StairwellGilesMove): void;
    body?(): Pick<Humanoid, 'aimTarget' | 'setPose' | 'handTargets' | 'handTargetWeights' | 'speed' | 'gaitRate'> | undefined;
    /** Adjust his stride or rail contacts after squad AI updates, before the director animates him. */
    hold?(pose: (() => void) | null): void;
  };
  /** Open the Deck 9 door (`D_S01_S02`) for Giles to hold. */
  openExit?: () => void;
  /** Shake the player's view (`amount` radians, dying over `seconds`); the player drops it under reduced motion. */
  rumble?: (amount: number, seconds: number) => void;
}

/**
 * Both locks and the tear must carry from the west wall to the opposite corner of the Deck 4 landing.
 */
export const BREACH_REF_DISTANCE = 18;
const BREACH_SOUNDS: ReadonlySet<string> = new Set([
  'signalsHaleLock', 'batteryLeverLock', 'stairwellBreachBoom', 'concourseMetalTear', 'stairwellDoorRip', 'stairwellDoorSlam',
]);
/** The faulting riser box's alarm (D9): its gain and how near it is heard at full level (m). */
export const BREAKER_FAULT = { gain: 0.85, refDistance: 3 } as const;
/** Deck 1's alarm speaker, over the bulkhead, and its loop's gain. */
const ALARM_AT = { x: -5.4, y: 3.3, z: -1.6 } as const;
const ALARM_GAIN = 0.55;
/**
 * The chase cue (D7): its gain with the Stalker far behind and on the player's heels, its fade in, and how fast it rides
 * between them. The drone after the fall, its gain and fade in; and the fade out of either when it stops. The music bus
 * sits at 0.3 (`BUS_BASE_LEVELS`) and the adaptive scores play at level 4.5-5 over it: these sit with them, above the
 * chase's booms and roars, not 20 dB under them as first set.
 */
export const CHASE_MUSIC = { low: 2.6, high: 3.2, fadeIn: 0.4, ride: 0.6 } as const;
export const AFTERMATH_MUSIC = { gain: 2.2, fadeIn: 2.5 } as const;
const MUSIC_FADE_OUT = 2.0;

/** Cutoff (Hz) of the ringing near-silence after the Flight 8B fall: dull enough to read as ears ringing, speech stays clear. */
export const COLLAPSE_RING_CUTOFF = 380;

/** Vertical shaft slapback echo delay (s) and gain scale for roaring/metallic impacts in the 32 m shaft. */
const SHAFT_ECHO_DELAY = 0.22;
const SHAFT_ECHO_GAIN = 0.38;

/** Register before the objective tracker. Restore its saved flags without announcing old objectives. */
export function wireStairwellObjectives(events: EventBus, flags: () => Record<string, unknown>): () => void {
  return events.on('stairwell:state', ({ state, silent }) => {
    if (!silent || (state !== 'inspect' && state !== 'secured' && state !== 'chase' && state !== 'collapsed')) return;
    const saved = flags();
    for (const step of ['desk', 'alert', 'handle', 'climb']) {
      const key = 'obj:obj_stairwell_' + step;
      if (state === 'inspect') delete saved[key];
      else saved[key] = step === 'climb' && state !== 'collapsed' ? 'active' : 'done';
    }
    if (state === 'inspect') saved['obj:obj_stairwell_desk'] = 'active';
  });
}

export function wireStairwellChase(deps: StairwellWiringDeps): () => void {
  const { events, audio, isPlaying, reducedFlashing, sayLine, onCaught, lead, openExit, rumble } = deps;
  let alarm: StairwellLoop | null = null;
  // The faulting riser box's alarm loop, and where the chase last said the fault is (started in play).
  let breaker: StairwellLoop | null = null;
  let breakerAt: P3 | null = null;
  let music: { cue: Exclude<StairwellMusicCue, 'stop'>; loop: StairwellLoop } | null = null;
  let intensity = 0.5;
  // The cue the chase last asked for: one asked for out of play (a jump's restore) starts with the chase's first tick.
  let wanted: StairwellMusicCue = 'stop';
  // Giles's 1.6 m jog would play over eight footfalls a second at full sprint.
  // Cap the clip near five, letting the contacts and footstep sounds follow it
  // while his motor keeps its lead. Leave slower steps on the turns alone.
  let sprinting = false;
  const paceRun = (): void => {
    const body = lead?.body?.();
    if (body) body.gaitRate = body.speed > 4 ? 4 / body.speed : 1;
  };
  const setSprint = (active: boolean): void => {
    if (active === sprinting) return;
    sprinting = active;
    lead?.hold?.(active ? paceRun : null);
    if (!active) {
      const body = lead?.body?.();
      if (body) body.gaitRate = 1;
    }
  };
  // Giles's existing chest light tracks aimTarget. Plant both palms across the intact landing rail.
  const brace = { R: new THREE.Vector3(2.78, 33.068, -3.26), L: new THREE.Vector3(3.26, 33.068, -3.26) };
  const beam = new THREE.Vector3(4.64, 29.76, -1.8);
  let checking = false;
  const maintainBrace = (): void => {
    const body = lead?.body?.();
    if (!checking || !body) return;
    body.aimTarget = beam;
    for (const side of ['L', 'R'] as const) {
      body.handTargets[side] = brace[side];
      body.handTargetWeights[side] = 1;
    }
  };
  const checkDrop = (active: boolean): void => {
    if (active === checking) return;
    checking = active;
    lead?.hold?.(active ? maintainBrace : null);
    const body = lead?.body?.();
    if (!body) return;
    if (active) {
      body.setPose('lean_counter', 0.48);
      maintainBrace();
    } else {
      if (body.aimTarget === beam) body.aimTarget = null;
      for (const side of ['L', 'R'] as const) {
        if (body.handTargets[side] !== brace[side]) continue;
        body.handTargets[side] = null;
        body.handTargetWeights[side] = 1;
      }
      body.setPose('idle', 0.4);
    }
  };

  const stopMusic = (cut: boolean): void => {
    music?.loop.stop(cut ? 0.05 : MUSIC_FADE_OUT);
    music = null;
  };
  const playMusic = (cue: StairwellMusicCue, cut: boolean): void => {
    wanted = cue;
    if (cue === 'stop') return stopMusic(cut);
    if (music?.cue === cue) return;
    stopMusic(cut);
    const name = cue === 'chase' ? 'stairwellChaseMusic' : 'stairwellAftermathDrone';
    if (!isPlaying() || !audio.loop || !audio.hasSound(name)) return;
    // From its head: the cue opens on its first hit.
    const loop = audio.loop(name, { bus: 'music', gain: 0, offset: 0 });
    const target = cue === 'chase' ? CHASE_MUSIC.low + (CHASE_MUSIC.high - CHASE_MUSIC.low) * intensity : AFTERMATH_MUSIC.gain;
    loop.setGain(target, (cue === 'chase' ? CHASE_MUSIC.fadeIn : AFTERMATH_MUSIC.fadeIn) / 3);
    music = { cue, loop };
  };
  const setBreaker = (at: P3 | null): void => {
    breaker?.stop(0.05);
    breaker = null;
    breakerAt = at;
    if (!at || !isPlaying() || !audio.loop || !audio.hasSound('stairwellBreakerFault')) return;
    breaker = audio.loop('stairwellBreakerFault', {
      bus: 'sfx',
      position: new THREE.Vector3(at.x, at.y, at.z),
      gain: BREAKER_FAULT.gain,
      reverb: 0.55,
      refDistance: BREAKER_FAULT.refDistance,
      occlude: false,
    });
  };
  const setAlarm = (on: boolean): void => {
    if (!on) {
      alarm?.stop(0.4);
      alarm = null;
      return;
    }
    if (alarm || !isPlaying() || !audio.loop || !audio.hasSound('stairwellAlarm')) return;
    alarm = audio.loop('stairwellAlarm', {
      bus: 'sfx',
      position: new THREE.Vector3(ALARM_AT.x, ALARM_AT.y, ALARM_AT.z),
      gain: 0,
      reverb: 0.6,
      refDistance: 4,
      occlude: false,
    });
    alarm.setGain(ALARM_GAIN, 0.1);
  };

  events.emit('stairwell:reduced_flashing', { enabled: reducedFlashing() });

  const unsubs = [
    events.on('stairwell:sound', (cue) => {
      if (!isPlaying() || !audio.hasSound(cue.sound)) return;
      const isStalker = cue.sound.startsWith('stalker');
      const pos = cue.at ? new THREE.Vector3(cue.at.x, cue.at.y, cue.at.z) : undefined;
      const gain = cue.gain ?? 0.85;
      const reverb = cue.reverb ?? 0.75;
      // The shaft returns the same strike at the same range as the direct sound.
      const refDistance = cue.refDistance ?? (isStalker ? STALKER_REF_DISTANCE : undefined);
      const sample = {
        ...(cue.variant !== undefined ? { variant: cue.variant } : {}),
        ...(pos && refDistance !== undefined ? { refDistance } : {}),
      };
      audio.play(cue.sound, {
        bus: 'sfx',
        ...(pos ? { position: pos } : {}),
        gain,
        reverb,
        ...(cue.rate !== undefined ? { rate: cue.rate } : {}),
        ...(cue.delay ? { delay: cue.delay } : {}),
        ...sample,
        ...(pos && cue.sound === 'stairwellSpanSnap' ? { refDistance: 5 } : {}),
        ...(pos && BREACH_SOUNDS.has(cue.sound) ? { refDistance: BREACH_REF_DISTANCE } : {}),
        occlude: false,
      });
      // Add a band-limited vertical shaft echo copy for roars and heavy metallic impacts
      // A step is heard clean: delayed, low-passed copies would smear each thud (as in Freight Storage).
      const isStep = cue.sound.startsWith('stalkerStep');
      if (pos && !isStep && (isStalker || BREACH_SOUNDS.has(cue.sound) || cue.sound === 'floodDoorSlam' || cue.sound === 'stairwellBulkheadHit' || cue.sound === 'stairwellBreachBoom')) {
        audio.play(cue.sound, {
          bus: 'sfx',
          position: new THREE.Vector3(pos.x * 0.5, pos.y + 6.0, pos.z * 0.5),
          gain: gain * SHAFT_ECHO_GAIN,
          reverb: Math.min(1, reverb + 0.15),
          delay: SHAFT_ECHO_DELAY + (cue.delay ?? 0),
          cutoff: 1900,
          rate: (cue.rate ?? 1) * 0.96,
          ...sample,
          occlude: false,
        });
      }
    }),
    events.on('stairwell:bark', ({ deck, id }) => {
      if (!isPlaying()) return;
      // Giles breaks the silence. Follow the encounter clock even with VO muted.
      if (deck === 9 && music?.cue === 'aftermath') {
        music.loop.setGain(AFTERMATH_MUSIC.gain, AFTERMATH_MUSIC.fadeIn / 3);
      }
      sayLine?.(id);
    }),
    events.on('stairwell:interrupt', ({ id }) => deps.stopLine?.(id)),
    events.on('stairwell:alarm', ({ on }) => setAlarm(on)),
    events.on('stairwell:breaker', ({ deck, at }) => setBreaker(deck !== null && at ? at : null)),
    events.on('stairwell:rumble', ({ amount, seconds }) => {
      if (isPlaying()) rumble?.(amount, seconds);
    }),
    events.on('stairwell:music', ({ cue, cut }) => playMusic(cue, Boolean(cut))),
    events.on('stairwell:music_intensity', ({ value }) => {
      intensity = Math.min(1, Math.max(0, value));
      if (wanted === 'chase' && !music) playMusic('chase', false);
      // A fault set out of play (a jump's restore) sounds with the chase's first tick.
      if (breakerAt && !breaker) setBreaker(breakerAt);
      if (music?.cue === 'chase') music.loop.setGain(CHASE_MUSIC.low + (CHASE_MUSIC.high - CHASE_MUSIC.low) * intensity, CHASE_MUSIC.ride / 3);
    }),
    events.on('stairwell:ring', ({ seconds }) => {
      if (!isPlaying()) return;
      // The low drone sits below the muffle cutoff. Let the impact tail ring
      // out on its own, keeping the loop in phase for the return.
      if (music?.cue === 'aftermath') music.loop.setGain(0, 0.06);
      audio.muffle?.(seconds, COLLAPSE_RING_CUTOFF);
    }),
    events.on('stairwell:aim', ({ target }) => deps.aim?.(target)),
    events.on('stairwell:cover', ({ target }) => deps.cover?.(target)),
    events.on('stairwell:fall', () => { if (isPlaying()) deps.onFall?.(); }),
    events.on('stairwell:caught', ({ at }) => {
      if (isPlaying()) onCaught?.(at);
    }),
    events.on('stairwell:giles_lead', ({ on }) => {
      if (!on) setSprint(false);
      lead?.set(on);
    }),
    events.on('stairwell:check_drop', ({ active }) => checkDrop(active)),
    events.on('stairwell:giles_move', (move) => lead?.move(move)),
    events.on('stairwell:exit_open', () => openExit?.()),
    // The setting may have changed since the level loaded: the chase reads it again as it starts.
    events.on('stairwell:state', ({ state }) => {
      setSprint(state === 'secured' || state === 'chase');
      if (state === 'assist' || state === 'chase') events.emit('stairwell:reduced_flashing', { enabled: reducedFlashing() });
    }),
  ];

  return () => {
    for (const off of unsubs) off();
    setSprint(false);
    checkDrop(false);
    setAlarm(false);
    setBreaker(null);
    stopMusic(true);
  };
}
