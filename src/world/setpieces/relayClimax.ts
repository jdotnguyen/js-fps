import * as THREE from 'three';
import type { P3 } from '../../ai/nav.ts';
import type { SoundName } from '../../audio/sounds.ts';
import { loadStalker, type Stalker } from '../../render/fx/stalker.ts';
import type { SetPiece, SetPieceInstance, SetPieceLevel } from './types.ts';

/**
 * Episode 3 Skybridge, Director Hale Confrontation, Charred Stalker Breach & Surface Relay Climax
 * (`relayClimax`, openspec ep03-skybridge-and-relay D4, staged by ep03-relay-finale-polish).
 *
 * State spine:
 * - `skybridge`: crossing B01_skybridge (24 m ocean-glass tube), deep-sea pressure groans & quiet dialogue.
 * - `hale_confrontation`: entering H01_relay_gallery; Director Hale at his intercom in H02_hale_booth refuses to drop
 *   Tokyo's hold until Okafor reads him the relay audit (the Halcyon stays docked). Each line starts when the one before
 *   it has been said (ep03-relay-finale-polish D2).
 * - `stalker_breach`: once Okafor's Halcyon line is finished, Hale's panic line starts, the vent above the north ocean
 *   window bursts, the charred Stalker drops behind Hale and strikes the window through `hairline` -> `cracked` ->
 *   `critical`. The pane holds until Hale's line has been said, and then until Mina has answered him from the gallery
 *   (ep03-left-outside D10): he turns to her at the glass as she does.
 * - `flooding`: the ocean pane bursts, spray and rising standing water fill the sealed booth and trip the flood
 *   interlock, unlocking the Relay Console.
 * - `relay_ready`: post-flood stillness; the player operates `relay_signal_console` (Signal Lock).
 * - `buoy_launched` -> `complete`: `signal:completed` releases the buoy from its cradle; the closing exchange is said line
 *   after line, Giles takes up the camera watch, Okafor gives Mina his notebook and she takes the chair beside Giles,
 *   the surface static plays out and `relay:finished` hands off to the ambient credits once she is sitting (or has had
 *   long enough to).
 *
 * Mina (ep03-left-outside D10) follows the scene through `relay:mina` beats the session turns into NPC commands: she comes
 * into the gallery behind Okafor and stands where Hale can see her, answers him, crosses to Okafor as the buoy rises and
 * takes the chair at the cameras. Her seat is answered with `relay:mina_seated` and a token, as lines are.
 *
 * Hale is a level NPC on his cast rig (H02's `npcs`), acted through `relay:hale` beats the session turns into NPC
 * commands. Lines are asked for with `relay:bark` and a token; the session answers `relay:line_done` with the same token
 * when the line has been said (or how long its subtitle would hold when there is no voice). A reset, a restore or
 * disposal forgets the line waited on, so a late answer to it moves nothing.
 */

export type RelayClimaxState =
  | 'skybridge'
  | 'hale_confrontation'
  | 'stalker_breach'
  | 'flooding'
  | 'relay_ready'
  | 'buoy_launched'
  | 'complete';

/** What Hale is doing, for the session to act on his body (ep03-relay-finale-polish D2). */
export type HaleBeat =
  /** At the intercom, speaking to the gallery. */
  | 'intercom'
  /** Hand on the manual override, listening and refusing. */
  | 'override'
  /** Looking down at the Halcyon departure display. */
  | 'denial'
  /** Startled by the vent above and behind him. */
  | 'vent'
  /** At the partition glass, reaching toward Okafor. */
  | 'appeal'
  /** Still at the glass, his eyes on Mina as she answers him (ep03-left-outside D10). */
  | 'mina'
  /** Driven back by the flood. */
  | 'swept'
  /** Under the water: gone from the scene. */
  | 'gone';

/** What Mina is doing in the relay (ep03-left-outside D10), for the session to act on her body. */
export type MinaBeat =
  /** In the gallery, a few steps from the partition, where Hale can see her. */
  | 'gallery'
  /** Turned to Hale at the glass as she answers him. */
  | 'answer'
  /** Across to Okafor as the buoy rises. */
  | 'to_okafor'
  /** Okafor's notebook in her hand. */
  | 'notebook'
  /** In the chair beside Giles at the cameras, writing in the notebook. */
  | 'cameras';

export interface RelaySoundCue {
  sound: SoundName;
  at?: P3;
  gain?: number;
  rate?: number;
  reverb?: number;
}

export interface RelayRestorePayload {
  state: RelayClimaxState;
}

declare module '../../core/events.ts' {
  interface EventMap {
    'relay:skybridge_entered': Record<string, never>;
    'relay:gallery_entered': Record<string, never>;
    'relay:state': { state: RelayClimaxState; silent?: boolean };
    'relay:restore': RelayRestorePayload;
    'relay:console_state': { status: 'locked' | 'ready' | 'flushed' };
    'relay:interlock_state': { unlocked: boolean };
    'relay:buoy_launch': { instant?: boolean };
    'relay:sound': RelaySoundCue;
    /** Say a line. With a `token` the piece waits for `relay:line_done` carrying it back. */
    'relay:bark': { id: string; token?: number };
    /** A line asked for with `token` has been said; `after` s more when only its subtitle stands in for it. */
    'relay:line_done': { id: string; token: number; after?: number };
    'relay:hale': { beat: HaleBeat; instant?: boolean };
    /** Giles goes to the console bench (`console`) or takes the camera watch (`cameras`). */
    'relay:giles': { beat: 'console' | 'cameras'; instant?: boolean };
    /** Mina's beat; `cameras` with a `token` is answered by `relay:mina_seated` once she is sitting. */
    'relay:mina': { beat: MinaBeat; instant?: boolean; token?: number };
    /** Mina asked to sit with `token` is in her chair (or will not get there). */
    'relay:mina_seated': { token: number };
    /** The vent grille above the booth's ocean window is blown out (`open`) or in place. */
    'relay:vent': { open: boolean; instant?: boolean };
    /** Hale's departure display: the Halcyon's berth on hold, or its departure denied. */
    'relay:departure': { denied: boolean };
    'relay:shake': { intensity: number; duration: number };
    'relay:finished': Record<string, never>;
    'glass:set': { id: string; state: string };
    /** A CCTV screen's state (`security_monitor`, `cctv_wall`): the relay's camera wall goes live for Giles's watch. */
    'camera:feed': { id: string; state: 'live' | 'static' | 'off' };
  }
}

const GALLERY_ROOM = 'H01_relay_gallery';
const BOOTH_ROOM = 'H02_hale_booth';

/** Hale at his intercom in the booth's first clear bay, between the partition's north mullions as seen from the gallery door (D1). */
export const HALE_STAND: P3 = { x: 11.45, y: 32.0, z: -108.9 };
/** At the partition glass, facing the gallery. */
export const HALE_GLASS: P3 = { x: 10.62, y: 32.0, z: -105.4 };
/** Where the flood drives him, along the partition. */
export const HALE_SWEPT: P3 = { x: 10.9, y: 32.0, z: -100.8 };
/** The vent above the booth's north ocean window, behind Hale from the gallery door (D3). */
export const VENT_POS: P3 = { x: 15.8, y: 35.6, z: -109.6 };
/** Where the Stalker lands under the vent. */
const STALKER_ENTRY: P3 = { x: 15.8, y: 32.0, z: -108.9 };
const CHARRED_APPROACH: P3 = { x: 14.3, y: 32.0, z: -109.0 };
const CHARRED_WINDOW: P3 = { x: 12.9, y: 32.0, z: -109.05 };
/** The failing ocean pane behind Hale (`h02_ocean_window`, the booth's north wall at z = -110). */
export const OCEAN_WINDOW_POS: P3 = { x: 12.4, y: 33.4, z: -109.6 };
/** The buoy's cradle outside the gallery's north launch window. */
export const BUOY_POS: P3 = { x: 3.0, y: 33.5, z: -113.5 };
/**
 * Mina's mark in the gallery (H01's `relay_mina_glass`; ep03-rootworks-to-relay D5, plate 08): at the dry talkback on the
 * partition sill (`relay_gallery_intercom`), across the glass from where Hale comes to beg, a little north of him so the
 * gallery door sees her face and his hand side by side, the failing ocean pane between them.
 */
export const MINA_GLASS: P3 = { x: 9.35, y: 32.0, z: -105.75 };
/** Mina's chair at the cameras, beside Giles's (H01's `relay_mina_cctv`). */
export const MINA_CCTV: P3 = { x: -0.4, y: 32.0, z: -105.1 };
/** Her head's height above the floor, where Hale looks as she answers. */
export const MINA_EYE = 1.55;

/**
 * The climax's staging points and the room each must lie in (ep03-conservatory-overhaul D1: they moved 32 m north
 * with the rooms). The buoy rises outside the gallery's north glass, so it names no room. A level-contract test checks
 * these against the level.
 */
export const RELAY_STAGING: readonly { id: string; room: string | null; pos: P3 }[] = [
  { id: 'hale_stand', room: BOOTH_ROOM, pos: HALE_STAND },
  { id: 'hale_glass', room: BOOTH_ROOM, pos: HALE_GLASS },
  { id: 'hale_swept', room: BOOTH_ROOM, pos: HALE_SWEPT },
  { id: 'stalker_entry', room: BOOTH_ROOM, pos: STALKER_ENTRY },
  { id: 'vent', room: BOOTH_ROOM, pos: VENT_POS },
  { id: 'ocean_window', room: BOOTH_ROOM, pos: OCEAN_WINDOW_POS },
  { id: 'charred_approach', room: BOOTH_ROOM, pos: CHARRED_APPROACH },
  { id: 'charred_window', room: BOOTH_ROOM, pos: CHARRED_WINDOW },
  { id: 'skybridge_groan', room: 'B01_skybridge', pos: { x: 4.0, y: 34.0, z: -86.0 } },
  { id: 'interlock_release', room: GALLERY_ROOM, pos: { x: 9.6, y: 33.2, z: -101.9 } },
  { id: 'mina_glass', room: GALLERY_ROOM, pos: MINA_GLASS },
  { id: 'mina_cctv', room: GALLERY_ROOM, pos: MINA_CCTV },
  { id: 'buoy', room: null, pos: BUOY_POS },
];

/** The Stalker's walk in the booth, in order: dropped under the vent, along the ocean pane, at the pane behind Hale. */
export const STALKER_PATH: readonly P3[] = [STALKER_ENTRY, CHARRED_APPROACH, CHARRED_WINDOW];
/** Hale's walk from his intercom round the desk's east end to the partition glass (H02's `hale_to_glass`). */
export const HALE_GLASS_WALK = 'hale_to_glass';
/** Hale's moves in the booth, in order: intercom, partition glass, swept along it. */
export const HALE_PATH: readonly P3[] = [HALE_STAND, HALE_GLASS, HALE_SWEPT];

/** The opening exchange, said one after another: Okafor's Halcyon line is last. */
export const CONFRONTATION_LINES = ['relay_hale_01', 'relay_okafor_01', 'relay_hale_02', 'relay_okafor_02'] as const;
/** Hale's panic, said as the Stalker comes: the pane holds until it is finished. */
export const PANIC_LINE = 'relay_hale_03';
/** Mina's answer to his begging (ep03-left-outside D10): the pane holds until it is finished too. */
export const MINA_LINE = 'relay_mina_paused';
/**
 * The closing exchange after the buoy leaves its cradle: Okafor and Giles, then Okafor's notebook to Mina and her answer
 * (ep03-left-outside D10).
 */
export const ENDING_LINES = ['relay_okafor_03', 'relay_giles_03', 'relay_okafor_notebook', 'relay_mina_names'] as const;

/** Seconds after entering the gallery before Hale speaks. */
export const CONFRONTATION_LEAD = 0.4;
/** Breath between one line ending and the next starting. */
export const LINE_GAP = 0.35;
/** A line never holds the scene longer than this, whatever becomes of it. */
export const LINE_TIMEOUT = 30;
/** Breach beats, seconds into `stalker_breach`: the vent bursts, Hale bolts for the glass (about 4 s round his desk), the strikes land. */
export const VENT_BURST_AT = 1.6;
export const APPEAL_AT = 2.2;
export const STRIKE_AT = [3.6, 4.9, 6.1] as const;
/** The pane bursts no sooner than this, and only once the panic line is said. */
export const BREACH_MIN_DURATION = 6.8;
export const FLOOD_DURATION = 4.2;
/** Before the first closing line: the buoy clears its cradle. */
export const ENDING_LEAD = 1.4;
/** Surface static after the last closing line, before the credits. */
export const ENDING_STATIC_HOLD = 3.0;
/** The move completes when the sit blend starts. Leave a moment for her to settle and write. */
const NOTEBOOK_HOLD = 2.4;
/** The credits wait for Mina to sit at the cameras no longer than this after the static starts, wherever she is. */
export const MINA_SEAT_LIMIT = 12;
export const BOOTH_DRY_WATER_Y = 31.85;
export const BOOTH_FLOODED_WATER_Y = 35.8;

const EMBER_GLOW = 0.35;

/**
 * Apply a charred, soot-blackened material overlay with faint ember crevices onto the Stalker mesh; `keep` is the share
 * of its own colour left. `embers` scales their glow (1 as applied, 0 cold); `undo` gives it its own materials back and
 * frees the charred ones.
 */
export function applyCharredStalkerLook(root: THREE.Object3D, keep = 0.14): { embers(k: number): void; undo(): void } {
  const undo: (() => void)[] = [];
  const glowing: THREE.MeshStandardMaterial[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const own = o.material as THREE.Material | THREE.Material[];
    const remap = (m: THREE.Material): THREE.Material => {
      const std = m as THREE.MeshStandardMaterial;
      if (!std || typeof std.clone !== 'function') return m;
      const charred = std.clone();
      if (charred.color) charred.color.multiplyScalar(keep);
      if ('roughness' in charred) charred.roughness = 0.86;
      if ('metalness' in charred) charred.metalness = 0.08;
      if (charred.emissive) {
        charred.emissive.setHex(0x3a1206);
        charred.emissiveIntensity = EMBER_GLOW;
        glowing.push(charred);
      }
      charred.name = `${m.name || 'stalker'}:charred`;
      return charred;
    };
    o.material = Array.isArray(o.material) ? o.material.map(remap) : remap(o.material);
    const burnt = [o.material].flat() as THREE.Material[];
    undo.push(() => {
      o.material = own;
      const kept = [own].flat();
      for (const m of burnt) if (!kept.includes(m)) m.dispose();
    });
  });
  return {
    embers(k) {
      for (const m of glowing) m.emissiveIntensity = EMBER_GLOW * k;
    },
    undo() {
      for (const f of undo.splice(0)) f();
    },
  };
}

/** Alpha along the spray cone: solid at the pane (its tip), gone at its wide end. Null without a DOM (tests). */
function sprayFadeTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.35, '#888');
  g.addColorStop(1, '#000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 64);
  return new THREE.CanvasTexture(c);
}

export interface RelayClimaxOptions {
  loadModel?: (baseUrl?: string) => Promise<Stalker | null>;
}

/** A line the scene waits on: its token, and once said, when the scene may go on (scene seconds). */
interface PendingLine {
  id: string;
  token: number;
  t: number;
  doneAt: number | null;
}

export function createRelayClimax(opts: RelayClimaxOptions = {}): SetPiece {
  return {
    id: 'relay_climax',
    attach(level: SetPieceLevel): SetPieceInstance | null {
      const gallery = level.roomGroup(GALLERY_ROOM);
      const booth = level.roomGroup(BOOTH_ROOM);
      if (!gallery || !booth) return null;

      const unsubs: Array<() => void> = [];
      let state: RelayClimaxState = 'skybridge';
      let disposed = false;

      let stateTimer = 0;
      let groanTimer = 4.5;
      /** Index of the next confrontation or ending line to ask for. */
      let lineIndex = 0;
      /** Seconds to wait before asking for the next line. */
      let lineDelay = 0;
      let breachStage = 0;
      let breachBeat = 0;
      let panicSaid = false;
      /** Seconds from Hale's panic being said to Mina answering; null until it is said. */
      let minaDelay: number | null = null;
      let minaAsked = false;
      let minaSaid = false;
      let staticAt: number | null = null;
      /** The token Mina's seat at the cameras is waited on with, and whether she is sitting. */
      let seatToken: number | null = null;
      let seatedAt: number | null = null;
      let waterDisturbTimer = 0;

      let tokens = 0;
      let pending: PendingLine | null = null;

      // Pressurized ocean spray cone + shard burst group at H02's ruptured north ocean window
      // A jet that fades out toward its wide end, so it reads as water forced through the pane, not a solid cone.
      const sprayFade = sprayFadeTexture();
      const sprayMat = new THREE.MeshBasicMaterial({
        color: 0xa8e2f2,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        ...(sprayFade ? { alphaMap: sprayFade } : {}),
      });
      const sprayCone = new THREE.Mesh(new THREE.ConeGeometry(1.05, 4.6, 20, 4, true), sprayMat);
      sprayCone.name = 'h02_ocean_spray';
      sprayCone.position.set(OCEAN_WINDOW_POS.x, OCEAN_WINDOW_POS.y - 0.1, OCEAN_WINDOW_POS.z + 2.5);
      sprayCone.rotation.x = -Math.PI / 2;
      sprayCone.visible = false;
      booth.add(sprayCone);

      // Flying glass shards released on ocean-window breach
      const shardGeo = new THREE.BoxGeometry(0.18, 0.14, 0.02);
      const shardMat = new THREE.MeshStandardMaterial({
        color: 0xd8f6ff,
        emissive: 0x3b788e,
        emissiveIntensity: 0.35,
        roughness: 0.1,
        transparent: true,
        opacity: 0.85,
      });
      const shards: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; rot: THREE.Vector3 }> = [];
      const shardGroup = new THREE.Group();
      shardGroup.name = 'h02_glass_shards';
      shardGroup.visible = false;
      for (let i = 0; i < 18; i++) {
        const mesh = new THREE.Mesh(shardGeo, shardMat);
        shardGroup.add(mesh);
        shards.push({
          mesh,
          vel: new THREE.Vector3(((i % 5) - 2) * 1.1, 1.4 + (i % 3) * 0.85, 4.2 + (i % 4) * 1.1),
          rot: new THREE.Vector3(3 + (i % 4), 4 + (i % 3), 2 + (i % 5)),
        });
      }
      booth.add(shardGroup);

      // Charred, wounded Stalker inside H02_hale_booth
      let stalker: Stalker | null = null;
      let stalkerLoading = false;
      const stalkerPos = new THREE.Vector3(STALKER_ENTRY.x, STALKER_ENTRY.y, STALKER_ENTRY.z);
      let stalkerYaw = 0;
      let limpPhase = 0;
      /** Height above the floor while it drops out of the vent. */
      let stalkerDrop = 0;

      const emitSound = (sound: SoundName, at?: P3, gain = 0.85, rate = 1): void => {
        level.events.emit('relay:sound', { sound, ...(at ? { at } : {}), gain, rate, reverb: 0.7 });
      };

      const enterState = (next: RelayClimaxState, silent = false): void => {
        state = next;
        stateTimer = 0;
        level.events.emit('relay:state', { state, silent });
      };

      const hale = (beat: HaleBeat, instant = false): void => {
        level.events.emit('relay:hale', { beat, ...(instant ? { instant } : {}) });
      };

      const mina = (beat: MinaBeat, instant = false, token?: number): void => {
        level.events.emit('relay:mina', { beat, ...(instant ? { instant } : {}), ...(token !== undefined ? { token } : {}) });
      };

      /** Ask for a line the scene waits on. */
      const sayAndWait = (id: string): void => {
        const token = ++tokens;
        pending = { id, token, t: 0, doneAt: null };
        level.events.emit('relay:bark', { id, token });
      };

      /** The line waited on has been said (or has held the scene too long). */
      const lineSaid = (): boolean => {
        if (!pending) return true;
        if (pending.t >= LINE_TIMEOUT) return true;
        return pending.doneAt !== null && pending.t >= pending.doneAt;
      };

      const ensureStalkerLoaded = (): void => {
        if (stalker || stalkerLoading || disposed) return;
        stalkerLoading = true;
        const loader = opts.loadModel ?? ((base) => loadStalker(base));
        void loader(level.baseUrl).then((loaded) => {
          stalkerLoading = false;
          if (disposed || !loaded) {
            loaded?.dispose();
            return;
          }
          applyCharredStalkerLook(loaded.root);
          stalker = loaded;
          stalker.root.position.set(stalkerPos.x, stalkerPos.y + stalkerDrop, stalkerPos.z);
          stalker.root.rotation.y = stalkerYaw;
          stalker.root.visible = (state === 'stalker_breach' && stateTimer >= VENT_BURST_AT) || state === 'flooding';
          stalker.rig.setPose('standing_prowl');
          stalker.rig.resetSprings();
          booth.add(stalker.root);
        });
      };

      const resetShards = (): void => {
        shardGroup.visible = false;
        for (let i = 0; i < shards.length; i++) {
          const s = shards[i]!;
          s.mesh.position.set(
            OCEAN_WINDOW_POS.x + ((i % 6) - 2.5) * 0.55,
            OCEAN_WINDOW_POS.y + (Math.floor(i / 6) - 1) * 0.55,
            OCEAN_WINDOW_POS.z + 0.12,
          );
          s.mesh.rotation.set(0, 0, 0);
        }
      };

      const setBoothFloodedInstant = (): void => {
        hale('gone', true);
        if (stalker) stalker.root.visible = false;
        sprayCone.visible = false;
        sprayMat.opacity = 0;
        shardGroup.visible = false;
        level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'breached' });
        level.events.emit('glass:set', { id: 'h02_ocean_window_e', state: 'shattered' });
        level.events.emit('relay:vent', { open: true, instant: true });
        level.events.emit('relay:departure', { denied: true });
        level.setWaterLevel?.(BOOTH_ROOM, BOOTH_FLOODED_WATER_Y, 0);
        level.setLight?.('hale_booth_lamp', 'off', '#3a7c8c', 0);
        level.setLight?.('hale_booth_l0', 'dying', '#3a7c8c', 0.35);
        level.setLight?.('hale_booth_l1', 'dying', '#285c6b', 0.3);
        level.events.emit('relay:interlock_state', { unlocked: true });
      };

      const reset = (): void => {
        state = 'skybridge';
        stateTimer = 0;
        groanTimer = 4.5;
        lineIndex = 0;
        lineDelay = 0;
        breachStage = 0;
        breachBeat = 0;
        panicSaid = false;
        minaDelay = null;
        minaAsked = false;
        minaSaid = false;
        staticAt = null;
        seatToken = null;
        seatedAt = null;
        waterDisturbTimer = 0;
        // Whatever line was waited on is forgotten: its late answer carries a token nobody waits for.
        pending = null;
        stalkerPos.set(STALKER_ENTRY.x, STALKER_ENTRY.y, STALKER_ENTRY.z);
        stalkerDrop = 0;
        if (stalker) {
          stalker.root.visible = false;
          stalker.root.position.copy(stalkerPos);
          stalker.root.rotation.set(0, 0, 0);
        }
        sprayCone.visible = false;
        sprayMat.opacity = 0;
        resetShards();
        level.setWaterLevel?.(BOOTH_ROOM, BOOTH_DRY_WATER_Y, 0);
        level.setLight?.('hale_booth_lamp', 'steady', '#ffd2a0', 1);
        level.setLight?.('hale_booth_l0', 'steady', '#ffd8a6', 1);
        level.setLight?.('hale_booth_l1', 'steady', '#c8e6f6', 1);
        level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'intact' });
        level.events.emit('glass:set', { id: 'h02_ocean_window_e', state: 'intact' });
        level.events.emit('relay:vent', { open: false, instant: true });
        level.events.emit('relay:departure', { denied: false });
        level.events.emit('relay:interlock_state', { unlocked: false });
        level.events.emit('relay:console_state', { status: 'locked' });
      };

      const startConfrontation = (silent: boolean): void => {
        ensureStalkerLoaded();
        lineIndex = 0;
        lineDelay = CONFRONTATION_LEAD;
        hale('intercom', silent);
        // Mina comes in behind Okafor and stands where Hale can see her; restored, she is already there.
        mina('gallery', silent);
        enterState('hale_confrontation', silent);
      };

      const restore = (p: RelayRestorePayload): void => {
        reset();
        if (p.state === 'skybridge') {
          enterState('skybridge', true);
          return;
        }
        if (p.state === 'hale_confrontation' || p.state === 'stalker_breach') {
          // A restore inside the scene plays it again from the top.
          startConfrontation(true);
          return;
        }
        if (p.state === 'flooding' || p.state === 'relay_ready') {
          setBoothFloodedInstant();
          level.events.emit('relay:console_state', { status: 'ready' });
          level.events.emit('relay:giles', { beat: 'console', instant: true });
          mina('gallery', true);
          enterState('relay_ready', true);
          return;
        }
        setBoothFloodedInstant();
        level.events.emit('relay:console_state', { status: 'flushed' });
        level.events.emit('relay:buoy_launch', { instant: true });
        level.events.emit('relay:giles', { beat: 'cameras', instant: true });
        mina('notebook', true);
        mina('cameras', true);
        enterState(p.state, true);
      };

      unsubs.push(
        level.events.on('relay:skybridge_entered', () => {
          if (state !== 'skybridge') return;
          emitSound('hullGroan', { x: 4.0, y: 34.0, z: -86.0 }, 0.78, 0.86);
          level.events.emit('relay:shake', { intensity: 0.018, duration: 1.1 });
          // The welder exchange now starts on these first steps across the glass.
          level.events.emit('checkpoint:reached' as never, { id: 'cp_skybridge_entry', label: 'Ocean Glass Skybridge' } as never);
        }),
        level.events.on('relay:gallery_entered', () => {
          if (state !== 'skybridge') return;
          startConfrontation(false);
          level.events.emit('checkpoint:reached' as never, { id: 'cp_relay_gallery', label: 'Surface Relay Gallery' } as never);
        }),
        level.events.on('relay:line_done', ({ id, token, after }) => {
          if (!pending || pending.token !== token || pending.id !== id || pending.doneAt !== null) return;
          pending.doneAt = pending.t + Math.max(0, after ?? 0);
        }),
        level.events.on('relay:mina_seated', ({ token }) => {
          if (seatToken !== null && token === seatToken && seatedAt === null) seatedAt = stateTimer;
        }),
        level.events.on('signal:completed', (payload) => {
          if (payload.lockId !== 'relay_tokyo_hold' || state !== 'relay_ready') return;
          lineIndex = 0;
          lineDelay = ENDING_LEAD;
          pending = null;
          staticAt = null;
          seatToken = null;
          seatedAt = null;
          level.events.emit('relay:console_state', { status: 'flushed' });
          level.events.emit('relay:buoy_launch', { instant: false });
          emitSound('archPass', BUOY_POS, 0.9, 0.82);
          emitSound('hullGroan', BUOY_POS, 0.65, 0.9);
          enterState('buoy_launched');
        }),
        level.events.on('relay:restore', (p) => restore(p)),
        level.events.on('level:reset', () => reset()),
      );

      const placeStalker = (): void => {
        if (!stalker) return;
        stalker.root.visible = true;
        stalker.root.position.set(stalkerPos.x, stalkerPos.y + stalkerDrop, stalkerPos.z);
        stalker.root.rotation.y = stalkerYaw;
      };

      const moveCharredStalkerToward = (target: P3, speed: number, dt: number): number => {
        const dx = target.x - stalkerPos.x;
        const dz = target.z - stalkerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.05) {
          const step = Math.min(dist, speed * dt);
          stalkerPos.x += (dx / dist) * step;
          stalkerPos.z += (dz / dist) * step;
          stalkerYaw = Math.atan2(dx, dz);
        }
        limpPhase += dt * (speed * 2.1);
        if (stalker) {
          placeStalker();
          // Visible wounded limp & hunch after surviving the Conservatory O2 tank explosion
          stalker.root.rotation.z = Math.sin(limpPhase) * 0.14;
          stalker.root.rotation.x = 0.08 + Math.abs(Math.sin(limpPhase)) * 0.06;
          stalker.rig.setPose(Math.sin(limpPhase) >= 0 ? 'charge_pump_l' : 'standing_prowl');
          stalker.rig.update(dt);
        }
        return dist;
      };

      /** Run a list of lines one after another; true once the last has been said. */
      const runLines = (lines: readonly string[], dt: number): boolean => {
        if (pending) {
          if (!lineSaid()) return false;
          pending = null;
          lineDelay = LINE_GAP;
        }
        if (lineIndex >= lines.length) return true;
        lineDelay -= dt;
        if (lineDelay > 0) return false;
        const id = lines[lineIndex++]!;
        onLineStart(id);
        sayAndWait(id);
        return false;
      };

      /** Hale's acting on each line of the exchange (D2). */
      const onLineStart = (id: string): void => {
        if (id === 'relay_hale_01' || id === 'relay_hale_02') hale('intercom');
        else if (id === 'relay_okafor_01') hale('override');
        else if (id === 'relay_okafor_02') {
          level.events.emit('relay:departure', { denied: true });
          hale('denial');
        } else if (id === 'relay_okafor_03') mina('to_okafor');
        else if (id === 'relay_giles_03') level.events.emit('relay:giles', { beat: 'cameras' });
        else if (id === 'relay_okafor_notebook') mina('notebook');
      };

      const startBreach = (): void => {
        breachStage = 0;
        breachBeat = 0;
        panicSaid = false;
        minaDelay = null;
        minaAsked = false;
        minaSaid = false;
        stalkerPos.set(STALKER_ENTRY.x, STALKER_ENTRY.y, STALKER_ENTRY.z);
        stalkerDrop = 2.4;
        stalkerYaw = -Math.PI / 2;
        ensureStalkerLoaded();
        enterState('stalker_breach');
        sayAndWait(PANIC_LINE);
      };

      const burstPane = (): void => {
        level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'breached' });
        level.events.emit('glass:set', { id: 'h02_ocean_window_e', state: 'shattered' });
        sprayCone.visible = true;
        sprayMat.opacity = 0.5;
        resetShards();
        shardGroup.visible = true;
        level.setWaterLevel?.(BOOTH_ROOM, BOOTH_FLOODED_WATER_Y, 3.8);
        level.disturbWater?.(BOOTH_ROOM, OCEAN_WINDOW_POS.x, OCEAN_WINDOW_POS.z + 1.2, 1.8, -0.45);
        level.setLight?.('hale_booth_l1', 'dying', '#4ea0b5', 0.4);
        emitSound('concourseMetalTear', OCEAN_WINDOW_POS, 1.0, 0.72);
        emitSound('floodDoorSlam', OCEAN_WINDOW_POS, 1.0, 0.64);
        emitSound('hullGroan', OCEAN_WINDOW_POS, 1.0, 0.62);
        level.events.emit('relay:shake', { intensity: 0.085, duration: 1.6 });
        hale('swept');
        enterState('flooding');
      };

      const instance: SetPieceInstance = {
        update(rawDt, playerFeet) {
          if (disposed) return;
          const dt = Math.min(Math.max(rawDt, 0), 0.1);
          stateTimer += dt;
          if (pending) pending.t += dt;

          // 1. Skybridge ambient deep-sea hull flexes while crossing B01_skybridge
          if (state === 'skybridge') {
            groanTimer -= dt;
            if (groanTimer <= 0 && playerFeet && playerFeet.z < -74 && playerFeet.z > -98) {
              groanTimer = 8.5;
              emitSound('hullGroan', { x: 4.0, y: 34.0, z: playerFeet.z - 2 }, 0.62, 0.78);
              level.events.emit('relay:shake', { intensity: 0.012, duration: 0.85 });
            }
            return;
          }

          // 2. The exchange at the intercom, line after line; the Stalker only once Okafor's Halcyon line is said
          if (state === 'hale_confrontation') {
            if (runLines(CONFRONTATION_LINES, dt)) startBreach();
            return;
          }

          // 3. The vent bursts behind Hale, the Stalker drops and strikes the pane behind him while he begs at the glass
          if (state === 'stalker_breach') {
            if (!panicSaid && lineSaid()) {
              panicSaid = true;
              pending = null;
            }
            // He has begged for the booth to be opened and has come to the glass: Mina answers him, and he looks at her
            // while she does. (His move to the glass turns his eyes to Okafor, so she never answers before it.)
            if (panicSaid && !minaAsked && breachBeat >= 2) {
              minaDelay = (minaDelay ?? LINE_GAP) - dt;
              if (minaDelay <= 0) {
                minaAsked = true;
                hale('mina');
                mina('answer');
                sayAndWait(MINA_LINE);
              }
            } else if (minaAsked && !minaSaid && lineSaid()) {
              minaSaid = true;
              pending = null;
            }
            if (breachBeat === 0 && stateTimer >= VENT_BURST_AT) {
              breachBeat = 1;
              level.events.emit('relay:vent', { open: true });
              emitSound('concourseMetalTear', VENT_POS, 0.95, 0.85);
              emitSound('stalkerCatchRoar', VENT_POS, 0.95, 0.82);
              level.events.emit('relay:shake', { intensity: 0.035, duration: 0.75 });
              hale('vent');
              placeStalker();
            } else if (breachBeat === 1 && stateTimer >= APPEAL_AT) {
              breachBeat = 2;
              hale('appeal');
            }
            if (breachBeat >= 1) {
              // Drops out of the vent, then limps along the pane to the glass behind Hale.
              stalkerDrop = Math.max(0, stalkerDrop - dt * 6);
              const target = stateTimer < STRIKE_AT[0] - 0.6 ? CHARRED_APPROACH : CHARRED_WINDOW;
              moveCharredStalkerToward(target, stateTimer < STRIKE_AT[0] - 0.6 ? 2.6 : 1.8, dt);
            }

            if (breachStage === 0 && stateTimer >= STRIKE_AT[0]) {
              breachStage = 1;
              level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'hairline' });
              emitSound('floodDoorSlam', OCEAN_WINDOW_POS, 0.9, 1.12);
              level.events.emit('relay:shake', { intensity: 0.028, duration: 0.45 });
            } else if (breachStage === 1 && stateTimer >= STRIKE_AT[1]) {
              breachStage = 2;
              level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'cracked' });
              level.events.emit('glass:set', { id: 'h02_ocean_window_e', state: 'hairline' });
              emitSound('stalkerCatchRoar', OCEAN_WINDOW_POS, 1.0, 0.88);
              emitSound('floodDoorSlam', OCEAN_WINDOW_POS, 1.0, 0.92);
              level.events.emit('relay:shake', { intensity: 0.042, duration: 0.55 });
            } else if (breachStage === 2 && stateTimer >= STRIKE_AT[2]) {
              breachStage = 3;
              level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'critical' });
              level.events.emit('glass:set', { id: 'h02_ocean_window_e', state: 'cracked' });
              emitSound('hullGroan', OCEAN_WINDOW_POS, 1.0, 1.2);
              level.setLight?.('hale_booth_l1', 'failing', '#c8e6f6', 0.8);
              level.events.emit('relay:shake', { intensity: 0.055, duration: 0.65 });
            } else if (breachStage === 3 && stateTimer >= BREACH_MIN_DURATION && minaSaid) {
              burstPane();
            }
            return;
          }

          // 4. The sealed booth floods: water rises past the fixed equipment and the work lamp drowns
          if (state === 'flooding') {
            const u = Math.min(1, stateTimer / FLOOD_DURATION);
            if (shardGroup.visible) {
              for (const s of shards) {
                s.mesh.position.addScaledVector(s.vel, dt);
                s.vel.y -= 9.8 * dt;
                s.mesh.rotation.x += s.rot.x * dt;
                s.mesh.rotation.y += s.rot.y * dt;
                s.mesh.rotation.z += s.rot.z * dt;
              }
              if (stateTimer > 1.8) shardGroup.visible = false;
            }
            sprayMat.opacity = Math.max(0, 0.5 * (1 - u * 0.92));
            sprayCone.rotation.z += dt * 4.5;
            // The shielded desk lamp goes under about a third of the way up.
            if (u >= 0.3 && u - dt / FLOOD_DURATION < 0.3) {
              level.setLight?.('hale_booth_lamp', 'off', '#3a7c8c', 0);
              level.setLight?.('hale_booth_l0', 'dying', '#4ea0b5', 0.4);
            }

            if (stalker) {
              stalker.root.position.z = THREE.MathUtils.lerp(CHARRED_WINDOW.z, -104.0, u);
              stalker.root.rotation.x = u * 1.3;
              stalker.rig.update(dt);
            }

            waterDisturbTimer -= dt;
            if (waterDisturbTimer <= 0) {
              waterDisturbTimer = 0.25;
              level.disturbWater?.(BOOTH_ROOM, 12.2 + Math.sin(stateTimer * 7) * 1.6, -107.5 + u * 4.0, 1.4, -0.35);
            }

            if (stateTimer >= FLOOD_DURATION) {
              hale('gone');
              if (stalker) stalker.root.visible = false;
              sprayCone.visible = false;
              sprayMat.opacity = 0;
              shardGroup.visible = false;
              level.events.emit('relay:interlock_state', { unlocked: true });
              level.events.emit('relay:console_state', { status: 'ready' });
              emitSound('archPass', { x: 10.0, y: 34.5, z: -104.0 }, 0.85, 0.95);
              level.events.emit('relay:bark', { id: 'relay_giles_02' });
              level.events.emit('relay:giles', { beat: 'console' });
              level.events.emit('checkpoint:reached' as never, { id: 'cp_relay_post_flood', label: 'Surface Relay' } as never);
              enterState('relay_ready');
            }
            return;
          }

          // 5. Buoy released -> the closing exchange line after line -> surface static -> ambient credits
          if (state === 'buoy_launched') {
            if (staticAt === null) {
              if (runLines(ENDING_LINES, dt)) {
                staticAt = stateTimer;
                emitSound('conservatoryRadioStatic', BUOY_POS, 0.5, 0.9);
                // Mina takes the chair beside Giles with the notebook; the credits find her there.
                seatToken = ++tokens;
                seatedAt = null;
                mina('cameras', false, seatToken);
              }
              return;
            }
            const held = stateTimer - staticAt;
            const writing = seatedAt !== null && stateTimer - seatedAt >= NOTEBOOK_HOLD;
            if (held >= ENDING_STATIC_HOLD && (writing || held >= MINA_SEAT_LIMIT)) {
              enterState('complete');
              level.events.emit('relay:finished', {});
            }
          }
        },
        reset,
        dispose() {
          if (disposed) return;
          disposed = true;
          pending = null;
          for (const off of unsubs) off();
          unsubs.length = 0;
          stalker?.dispose();
          stalker = null;
          sprayCone.geometry.dispose();
          sprayFade?.dispose();
          sprayMat.dispose();
          sprayCone.removeFromParent();
          shardGeo.dispose();
          shardMat.dispose();
          shardGroup.removeFromParent();
        },
      };

      reset();
      return instance;
    },
  };
}

export const relayClimax: SetPiece = createRelayClimax();
