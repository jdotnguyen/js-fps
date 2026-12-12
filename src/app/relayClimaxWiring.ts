import * as THREE from 'three';
import type { SoundName } from '../audio/sounds.ts';
import type { EventBus } from '../core/events.ts';
import { STALKER_REF_DISTANCE } from '../audio/stalkerAudio.ts';
import { HALE_GLASS_WALK, VENT_POS, type HaleBeat } from '../world/setpieces/relayClimax.ts';

/**
 * Runtime session wiring for Episode 3's Skybridge & Surface Relay climax (`relayClimax`,
 * openspec ep03-skybridge-and-relay Task 4.2, ep03-relay-finale-polish D2).
 *
 * Routes positional hull groans, glass impacts, water-inrush roars, dialogue lines, camera shakes,
 * HUD toasts, credits pre-preparation, and Episode 3's ambient-only credits handoff on `relay:finished`.
 * A line the scene waits on (`relay:bark` with a token) is answered with `relay:line_done` once it has been said; with
 * no voice to say it (no speech, the game not playing, a line dropped) the answer carries how long its subtitle holds,
 * so the scene keeps the same pace. Hale's beats become commands on his NPC, Giles's moves become his.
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
  /** Whether an NPC is in the scene (Hale is gone after the flood until a reset or restore brings him back). */
  hasNpc?: (id: string) => boolean;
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

const VENT: [number, number, number] = [VENT_POS.x, VENT_POS.y, VENT_POS.z];

/**
 * The NPC commands for one of Hale's beats (D2). His marks are H02's anchors `hale_booth_stand` (the intercom),
 * `hale_booth_glass` (the partition) and `hale_booth_swept` (where the flood drives him).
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
    case 'vent':
      return [
        ['npcAnim', { npc: 'hale', anim: 'hale_vent_recoil', ...i }],
        ['npcLookAt', { npc: 'hale', target: VENT }],
      ];
    case 'appeal':
      return [
        ['npcLookAt', { npc: 'hale', target: 'player' }],
        ['npcMoveTo', { npc: 'hale', to: 'anchor:hale_booth_glass', via: HALE_GLASS_WALK, speed: 2.6, accel: 9, settle: 'hale_hand_glass', ...i }],
      ];
    case 'swept':
      return [['npcMoveTo', { npc: 'hale', to: 'anchor:hale_booth_swept', speed: 1.1, pose: 'panic_brace', face: 'anchor:hale_booth_glass', ...i }]];
    case 'gone':
      return [['despawn', { npc: 'hale' }]];
  }
}

export function wireRelayClimax(deps: RelayClimaxWiringDeps): () => void {
  const { events, audio, isPlaying, sayLine, lineSeconds, npc, hasNpc, onShake, onToast, prepareCredits, onEpisodeComplete } = deps;
  let completed = false;
  let live = true;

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
    let chain: Promise<void> = Promise.resolve();
    for (const [action, step] of cmds) {
      if (action === 'npcMoveTo' && step['instant'] !== true) void npc(action, step);
      else chain = chain.then(() => npc(action, step) ?? undefined);
    }
    void chain.catch(() => undefined);
  };

  const unsubs = [
    events.on('relay:sound', (cue) => {
      if (!isPlaying() || !audio.hasSound(cue.sound)) return;
      const isStalker = cue.sound.startsWith('stalker');
      const pos = cue.at ? new THREE.Vector3(cue.at.x, cue.at.y, cue.at.z) : undefined;
      audio.play(cue.sound, {
        bus: 'sfx',
        ...(pos ? { position: pos } : {}),
        gain: cue.gain ?? 0.85,
        reverb: cue.reverb ?? 0.7,
        ...(cue.rate !== undefined ? { rate: cue.rate } : {}),
        ...(pos && isStalker ? { refDistance: STALKER_REF_DISTANCE } : {}),
        occlude: false,
      });
    }),
    events.on('relay:bark', ({ id, token }) => {
      const said = isPlaying() ? sayLine?.(id) : undefined;
      if (token === undefined) return;
      if (!said || typeof (said as Promise<unknown>).then !== 'function') {
        // No voice to say it: the scene holds for as long as the subtitle would have.
        answer(id, token, subtitleSeconds(id));
        return;
      }
      (said as Promise<unknown>).then(
        (reason) => answer(id, token, reason === 'dropped' ? subtitleSeconds(id) : 0),
        () => answer(id, token, subtitleSeconds(id)),
      );
    }),
    events.on('relay:hale', ({ beat, instant }) => {
      const here = hasNpc?.('hale') ?? true;
      if (beat === 'gone') {
        if (here) run(haleCommands(beat, true));
        return;
      }
      // Back at his intercom after the flood took him (a restore to the gallery checkpoint): he is put back first.
      const cmds = haleCommands(beat, instant === true);
      run(here || beat !== 'intercom' ? cmds : [['spawn', { npc: 'hale', kind: 'hale', at: 'anchor:hale_booth_stand' }], ...cmds]);
    }),
    events.on('relay:giles', ({ beat, instant }) => {
      const i = instant ? { instant: true } : {};
      if (beat === 'console') {
        run([['npcMoveTo', { npc: 'giles', to: 'anchor:relay_giles_console', settle: 'idle', face: 'anchor:relay_glass_view', speed: 1.4, ...i }]]);
      } else {
        run([['npcMoveTo', { npc: 'giles', to: 'anchor:relay_giles_cctv', settle: 'sit_chair', speed: 1.3, ...i }]]);
        events.emit('camera:feed', { id: RELAY_CCTV_ID, state: 'live' });
      }
    }),
    events.on('relay:shake', ({ intensity, duration }) => {
      if (!isPlaying()) return;
      onShake?.(intensity, duration);
    }),
    events.on('relay:state', ({ state, silent }) => {
      if (state === 'relay_ready') {
        prepareCredits?.();
        if (!silent) onToast?.('Flood interlock tripped', 'Surface Relay Console unlocked');
      } else if (state === 'buoy_launched' && !silent) {
        prepareCredits?.();
        onToast?.('Distress buoy deployed', '7 of 7 distress packets transmitted');
      }
    }),
    events.on('relay:finished', () => {
      if (completed) return;
      completed = true;
      onEpisodeComplete?.();
    }),
    events.on('level:reset' as never, () => {
      completed = false;
      events.emit('camera:feed', { id: RELAY_CCTV_ID, state: 'static' });
    }),
  ];

  return () => {
    live = false;
    for (const off of unsubs) off();
  };
}
