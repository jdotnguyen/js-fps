import * as THREE from 'three';
import type { SoundName } from '../../../audio/sounds.ts';
import type { EventBus } from '../../../core/events.ts';
import { Rng } from '../../../core/rng.ts';
import { getSignalLock } from '../../../game/signalLock.ts';
import { HALE_GLASS, HALE_GLASS_WALK, GILES_CONSOLE_WALK, HALE_STAND, GILES_CCTV, MINA_CCTV, MINA_EYE, MINA_GLASS, PASS_POS, type HaleBeat, type MinaBeat } from '../../../world/setpieces/relayClimax.ts';

/**
 * Runtime session wiring for Episode 3's Skybridge & Surface Relay climax (`relayClimax`,
 * openspec ep03-skybridge-and-relay Task 4.2, ep03-relay-finale-polish D2).
 *
 * Routes positional hull groans, glass impacts, water-inrush roars, dialogue lines, camera shakes,
 * HUD toasts, credits pre-preparation, and Episode 3's ambient-only credits handoff on `relay:finished`.
 * A line the scene waits on (`relay:bark` with a token) is answered with `relay:line_done` once it has been said; with
 * no voice to say it (no speech, the game not playing, a line dropped) the answer carries how long its subtitle holds,
 * so the scene keeps the same pace. Hale's beats become commands on his NPC, Giles's moves become his, and Mina's hers
 * (ep03-left-outside D10), with Okafor's notebook put in her hand.
 */

export interface RelayAudioTarget {
  hasSound(name: SoundName): boolean;
  play(
    name: SoundName,
    opts?: {
      bus?: 'sfx' | 'ambience' | 'voice';
      position?: THREE.Vector3;
      gain?: number;
      rate?: number;
      reverb?: number;
      occlude?: boolean;
      refDistance?: number;
      cutoff?: number;
      duration?: number;
      offset?: number;
    },
  ): void;
}

/** How a line ended (`SpeechManager`): `dropped` means it was never shown. */
export type RelayLineEnd = 'finished' | 'interrupted' | 'dropped' | 'stopped';

export interface RelayClimaxWiringDeps {
  events: EventBus;
  audio: RelayAudioTarget;
  isPlaying: () => boolean;
  /** Say a line; the promise settles when it ends. Nothing returned: there is no voice to say it. */
  sayLine?: (lineId: string) => void | Promise<unknown> | null | undefined;
  /** Seconds a line's subtitle holds (`subtitleDuration`), for pacing a line nobody says. */
  lineSeconds?: (lineId: string) => number;
  /** Run an NPC command (`NpcDirector.command`) on Hale or Giles. */
  npc?: (action: string, step: Readonly<Record<string, unknown>>) => Promise<void> | void;
  /** Whether an NPC is in the scene. */
  hasNpc?: (id: string) => boolean;
  /** Put an item in an NPC's hand as handed to them (`ai/carriedProps.ts`), or take it back out (`held` false). */
  carry?: (npc: string, item: string, held: boolean) => void;
  actor?: (id: string) => { x: number; z: number; pose: string; moving: boolean } | null;
  player?: () => { x: number; z: number };
  onShake?: (intensity: number, duration: number) => void;
  onToast?: (title: string, detail: string) => void;
  /** Pre-prepare Episode 3's ambient-only credits scene once the Relay Console unlocks. */
  prepareCredits?: () => void;
  /** Complete Episode 3 and open its ambient-only credits when `relay:finished` fires. */
  onEpisodeComplete?: () => void;
}

/** Seconds a line nobody can say holds the scene when its subtitle length is not known. */
export const RELAY_LINE_FALLBACK_S = 4;
/** The CCTV wall Giles watches at the end, and the tile that follows Jay and Katie. */
export const RELAY_CCTV_ID = 'relay_cctv';
/** Okafor's notebook (ep03-left-outside D10): the item he hands Mina, which she writes the names in. */
export const NOTEBOOK_ITEM = 'notebook';
/** Mina's pose in the chair at the cameras, head down over the notebook. */
export const MINA_WRITE_POSE = 'sit_mina_write';
/** How far short of Okafor she stops when she crosses to him. */
const MINA_TO_OKAFOR_M = 1.1;

const PASS: [number, number, number] = [PASS_POS.x, PASS_POS.y, PASS_POS.z];
/** Hale's head at his intercom and at the glass, where Mina looks; hers at her mark, where he looks. */
const HEAD_Y = 1.6;
const HALE_AT_INTERCOM: [number, number, number] = [HALE_STAND.x, HALE_STAND.y + HEAD_Y - 0.41, HALE_STAND.z];
const HALE_AT_GLASS: [number, number, number] = [HALE_GLASS.x, HALE_GLASS.y + HEAD_Y, HALE_GLASS.z];
const MINA_AT_GLASS: [number, number, number] = [MINA_GLASS.x, MINA_GLASS.y + MINA_EYE, MINA_GLASS.z];

/**
 * The NPC commands for one of Mina's beats (ep03-left-outside D10), but for the notebook, which is no command, and her
 * seat at the cameras, which is waited on. Her marks are H01's anchors `relay_mina_glass` and `relay_mina_cctv`.
 */
export function minaCommands(beat: MinaBeat, instant: boolean): Array<[string, Record<string, unknown>]> {
  const i = instant ? { instant: true } : {};
  switch (beat) {
    case 'gallery':
      return [
        ['npcMoveTo', { npc: 'mina', to: 'anchor:relay_mina_glass', speed: 1.2, ...i }],
        ['npcLookAt', { npc: 'mina', target: HALE_AT_INTERCOM }],
      ];
    case 'answer':
      return [['npcLookAt', { npc: 'mina', target: HALE_AT_GLASS }]];
    case 'to_okafor':
      return [
        ['npcMoveTo', { npc: 'mina', to: 'player', chase: MINA_TO_OKAFOR_M, speed: 1.1, ...i }],
        ['npcLookAt', { npc: 'mina', target: 'player' }],
      ];
    case 'cameras':
      return [['npcMoveTo', { npc: 'mina', to: 'anchor:relay_mina_cctv', ...(!instant ? { approach: 'anchor:relay_mina_approach' } : {}), settle: MINA_WRITE_POSE, settleReach: 0.9, speed: 1.35, ...i }]];
    case 'notebook':
      return [];
  }
}

/**
 * The NPC commands for one of Hale's beats (D2). His marks are H02's anchors `hale_booth_stand` (the intercom),
 * `hale_booth_glass` (the partition). The episode drives his rig from this mark during the flood.
 */
export function haleCommands(beat: HaleBeat, instant: boolean): Array<[string, Record<string, unknown>]> {
  const i = instant ? { instant: true } : {};
  switch (beat) {
    case 'intercom':
      return [
        ['npcMoveTo', { npc: 'hale', to: 'anchor:hale_booth_stand', instant: true }],
        ['npcAnim', { npc: 'hale', anim: 'hale_intercom', ...i }],
        ['npcLookAt', { npc: 'hale', target: 'player' }],
      ];
    case 'override':
      return [['npcAnim', { npc: 'hale', anim: 'hale_override_grip', ...i }]];
    case 'denial':
      return [
        ['npcAnim', { npc: 'hale', anim: 'hale_denial_look', ...i }],
        ['npcLookAt', { npc: 'hale', target: 'none' }],
      ];
    case 'window':
      return [
        ['npcAnim', { npc: 'hale', anim: 'sit_hale_window', ...i }],
        ['npcLookAt', { npc: 'hale', target: PASS }],
      ];
    case 'flinch':
      return [
        ['npcLookAt', { npc: 'hale', target: 'none' }],
        ['npcAnim', { npc: 'hale', anim: 'sit_hale_recoil', ...i }],
      ];
    case 'rise':
      return [['npcAnim', { npc: 'hale', anim: 'hale_rise', ...i }]];
    case 'appeal':
      return [
        ['npcAnim', { npc: 'hale', anim: 'idle', ...i }],
        ['npcLookAt', { npc: 'hale', target: 'player' }],
        ['npcMoveTo', { npc: 'hale', to: 'anchor:hale_booth_glass', via: HALE_GLASS_WALK, speed: 2.6, accel: 9, settle: 'hale_hand_glass', ...i }],
      ];
    case 'mina':
      return [['npcLookAt', { npc: 'hale', target: MINA_AT_GLASS }]];
    case 'swept':
    case 'floating':
      return [
        ['npcLookAt', { npc: 'hale', target: 'none' }],
        ['npcMoveTo', { npc: 'hale', to: 'anchor:hale_booth_glass', instant: true }],
      ];
  }
}

export function wireRelayClimax(deps: RelayClimaxWiringDeps): () => void {
  const { events, audio, isPlaying, sayLine, lineSeconds, npc, hasNpc, carry, onShake, onToast, prepareCredits, onEpisodeComplete } = deps;
  let completed = false;
  let live = true;
  let generation = 0;
  let pendingSeat: number | undefined;
  const air = new Rng('relay-air');
  let arrived = false;
  const clear = (): void => {
    generation++;
    pendingSeat = undefined;
    arrived = false;
    completed = false;
  };
  const at = (id: string, mark: { x: number; z: number }, reach: number, pose?: string): boolean => {
    const actor = deps.actor?.(id);
    return !!actor && !actor.moving && (!pose || actor.pose === pose) &&
      Math.hypot(actor.x - mark.x, actor.z - mark.z) <= reach;
  };

  const subtitleSeconds = (id: string): number => {
    const s = lineSeconds?.(id);
    return typeof s === 'number' && Number.isFinite(s) && s > 0 ? s : RELAY_LINE_FALLBACK_S;
  };

  const answer = (id: string, token: number, after = 0): void => {
    if (!live) return;
    events.emit('relay:line_done', { id, token, ...(after > 0 ? { after } : {}) });
  };

  const run = (cmds: Array<[string, Record<string, unknown>]>): void => {
    if (!npc) return;
    // One after another, so a move lands before the pose that follows it.
    const owner = generation;
    const current = (): boolean => live && generation === owner;
    let chain: Promise<void> = Promise.resolve();
    for (const [action, step] of cmds) {
      if (action === 'npcMoveTo' && step['instant'] !== true) {
        void Promise.resolve(npc(action, { ...step, stillCurrent: current })).catch(() => undefined);
      } else chain = chain.then(() => current() ? npc(action, step) ?? undefined : undefined);
    }
    void chain.catch(() => undefined);
  };

  const unsubs = [
    events.on('relay:clear', clear),
    events.on('relay:check', check => {
      if (check.mark === 'glass') {
        check.ready = at('hale', HALE_GLASS, 0.18, 'hale_hand_glass') && at('mina', MINA_GLASS, 0.42);
      } else if (check.mark === 'notebook') {
        const player = deps.player?.();
        check.ready = !!player && at('mina', player, 1.45);
      } else {
        check.ready = at('mina', MINA_CCTV, 0.2, MINA_WRITE_POSE) && at('giles', GILES_CCTV, 0.2, 'sit_chair');
        if (check.ready && arrived && pendingSeat !== undefined) {
          const token = pendingSeat;
          pendingSeat = undefined;
          void npc?.('npcLookAt', { npc: 'mina', target: 'none' });
          events.emit('relay:mina_seated', { token });
        }
      }
    }),
    events.on('relay:sound', (cue) => {
      if (!isPlaying() || !audio.hasSound(cue.sound)) return;
      const overhead = cue.sound === 'signalsDuctDrag' || cue.sound === 'concourseMetalTear';
      const pressure = cue.sound === 'relayShepherdPass' || cue.sound === 'relayShepherdImpact';
      const bubbles = cue.sound === 'cultureBubble';
      const submerged = bubbles || cue.sound === 'waterSplashKick' || cue.sound === 'waterSplashTakeoff';
      const breach = cue.sound === 'wingKillGlassShatter' || cue.sound === 'waterSplashStomp' ||
        cue.sound === 'waterSplashBody' || cue.sound === 'body_glass_hit' || cue.sound === 'palm_glass_hit';
      const pos = cue.at ? new THREE.Vector3(cue.at.x, cue.at.y, cue.at.z) : undefined;
      audio.play(cue.sound, {
        bus: 'sfx',
        ...(pos ? { position: pos } : {}),
        gain: cue.gain ?? 0.85,
        reverb: pressure ? 0.18 : cue.reverb ?? 0.7,
        ...(cue.rate !== undefined ? { rate: cue.rate } : {}),
        ...(pos && (overhead || breach) ? { refDistance: overhead ? 7 : 4 } : {}),
        // The whole pane transmits the low end across the dry gallery.
        ...(pos && pressure ? { refDistance: 7, relay: false } : {}),
        // Through water and the sealed partition. Keep the strikes on glass distinct.
        ...(submerged ? { refDistance: 3, cutoff: bubbles ? 1150 : 710, duration: bubbles ? 0.46 : 0.31 } : {}),
        ...(bubbles ? { offset: air.range(0, 9) } : {}),
        occlude: false,
      });
    }),
    events.on('relay:bark', ({ id, token }) => {
      const owner = generation;
      const said = isPlaying() ? sayLine?.(id) : undefined;
      if (token === undefined) return;
      if (!said || typeof (said as Promise<unknown>).then !== 'function') {
        // No voice to say it: the scene holds for as long as the subtitle would have.
        answer(id, token, subtitleSeconds(id));
        return;
      }
      (said as Promise<unknown>).then(
        (reason) => {
          if (!live || owner !== generation) return;
          if (reason === 'stopped' || reason === 'interrupted') {
            events.emit('relay:line_done', { id, token, minimum: subtitleSeconds(id) });
          } else answer(id, token, reason === 'dropped' ? subtitleSeconds(id) : 0);
        },
        () => { if (owner === generation) answer(id, token, subtitleSeconds(id)); },
      );
    }),
    events.on('relay:hale', ({ beat, instant }) => {
      const here = hasNpc?.('hale') ?? true;
      const cmds = haleCommands(beat, instant === true);
      // Earlier saves may have removed him entirely.
      if (!here && (beat === 'intercom' || beat === 'floating' || beat === 'swept')) {
        cmds.unshift(['spawn', { npc: 'hale', kind: 'hale', at: 'anchor:hale_booth_stand' }]);
      }
      run(cmds);
    }),
    events.on('relay:giles', ({ beat, instant }) => {
      // This set piece runs outside the sequence player. Keep the squad AI from cancelling his walk next frame.
      void npc?.('npcFollow', { npc: 'giles', stay: true });
      const i = instant ? { instant: true } : {};
      if (beat === 'console') {
        // Take the open side of the operator, unless Giles has already passed the scope.
        const via = !instant && (deps.actor?.('giles')?.z ?? 0) > -101.5 ? GILES_CONSOLE_WALK : undefined;
        run([['npcMoveTo', { npc: 'giles', to: 'anchor:relay_giles_console', via, settle: 'idle', face: 'anchor:relay_glass_view', speed: 1.4, ...i }]]);
      } else {
        run([['npcMoveTo', { npc: 'giles', to: 'anchor:relay_giles_cctv', approach: 'anchor:relay_giles_approach', settle: 'sit_chair', settleReach: 0.9, speed: 1.3, ...i }]]);
        events.emit('camera:feed', { id: RELAY_CCTV_ID, state: 'live' });
      }
    }),
    events.on('relay:mina', ({ beat, instant, token }) => {
      const here = hasNpc?.('mina') ?? true;
      if (beat === 'gallery' || beat === 'cameras') {
        arrived = false;
        pendingSeat = token;
      }
      // Back in the gallery from a restore: whatever she was handed after it is not hers yet.
      if (beat === 'gallery') carry?.('mina', NOTEBOOK_ITEM, false);
      if (beat === 'notebook') {
        if (here) carry?.('mina', NOTEBOOK_ITEM, true);
        return;
      }
      if (!npc || !here) return;
      const cmds = minaCommands(beat, instant === true);
      if (beat !== 'cameras') {
        run(cmds);
        return;
      }
      const owner = generation;
      const current = (): boolean => live && owner === generation && token === pendingSeat;
      const [action, step] = cmds[0]!;
      void Promise.resolve(npc(action, { ...step, stillCurrent: current })).then(() => {
        if (!current()) return;
        arrived = true;
        // A completed checkpoint has no pending chair token to release her scripted gaze.
        if (instant && token === undefined) void npc('npcLookAt', { npc: 'mina', target: 'none' });
      }, () => undefined);
    }),
    events.on('relay:shake', ({ intensity, duration }) => {
      if (!isPlaying()) return;
      onShake?.(intensity, duration);
    }),
    events.on('relay:state', ({ state, silent }) => {
      // Back on the bridge (a load from before the relay): the notebook is Okafor's again.
      if (state === 'skybridge') carry?.('mina', NOTEBOOK_ITEM, false);
      if (state === 'relay_ready') {
        prepareCredits?.();
        if (!silent) onToast?.('Flood interlock tripped', 'Surface Relay Console unlocked');
      } else if (state === 'buoy_launched' && !silent) {
        prepareCredits?.();
        const { packets } = getSignalLock('relay_tokyo_hold');
        onToast?.('Distress buoy deployed', `${packets} of ${packets} distress packets transmitted`);
      }
    }),
    events.on('relay:finished', () => {
      if (completed) return;
      completed = true;
      onEpisodeComplete?.();
    }),
    events.on('level:reset' as never, () => {
      clear();
      carry?.('mina', NOTEBOOK_ITEM, false);
      events.emit('camera:feed', { id: RELAY_CCTV_ID, state: 'static' });
    }),
  ];

  return () => {
    live = false;
    for (const off of unsubs) off();
  };
}
