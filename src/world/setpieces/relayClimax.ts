import { createBoothSurge } from './relaySurge.ts';
import type { P3 } from '../../ai/nav.ts';
import type { SoundName } from '../../audio/sounds.ts';
import type { SetPiece, SetPieceInstance, SetPieceLevel } from './types.ts';

/**
 * Episode 3 Skybridge, Director Hale Confrontation, Duct Breach & Surface Relay Climax
 * (`relayClimax`, openspec ep03-skybridge-and-relay D4, staged by ep03-relay-finale-polish).
 *
 * State spine:
 * - `skybridge`: crossing B01_skybridge (20 m ocean-glass tube), deep-sea pressure groans & quiet dialogue.
 * - `hale_confrontation`: approaching the booth after the Topside call. Okafor confronts Hale about the seven calls
 *   and the Halcyon denial. Each line starts when the previous one finishes (ep03-relay-finale-polish D2).
 * - `ocean_breach`: once Okafor's Halcyon line is finished, Hale's panic line starts, a glancing contact outside grows through `hairline` -> `cracked` ->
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
  | 'ocean_breach'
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
  /** Looks over his shoulder at the moving shadow, still seated. */
  | 'window'
  /** Ducks at the crack, then pushes away from the desk. */
  | 'flinch'
  | 'rise'
  /** At the partition glass, reaching toward Okafor. */
  | 'appeal'
  /** Still at the glass, his eyes on Mina as she answers him (ep03-left-outside D10). */
  | 'mina'
  /** Driven back by the flood. */
  | 'swept'
  /** Motionless apart from the current, including on restore. */
  | 'floating';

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
    'relay:buoy_launch': { instant?: boolean };
    'relay:sound': RelaySoundCue;
    /** Say a line. With a `token` the piece waits for `relay:line_done` carrying it back. */
    'relay:bark': { id: string; token?: number };
    /** A line asked for with `token` has been said; `after` s more when only its subtitle stands in for it. */
    'relay:line_done': { id: string; token: number; after?: number; minimum?: number };
    'relay:hale': { beat: HaleBeat; instant?: boolean };
    /** Giles goes to the console bench (`console`) or takes the camera watch (`cameras`). */
    'relay:giles': { beat: 'console' | 'cameras'; instant?: boolean };
    /** Mina's beat; `cameras` with a `token` is answered by `relay:mina_seated` once she is sitting. */
    'relay:mina': { beat: MinaBeat; instant?: boolean; token?: number };
    /** Mina asked to sit with `token` is in her chair. */
    'relay:mina_seated': { token: number };
    'relay:clear': Record<string, never>;
    'relay:check': { mark: 'glass' | 'notebook' | 'chairs'; ready: boolean };
    'relay:pass': { time: number; contact: number };
    /** Hale's departure display: the Halcyon's berth on hold, or its departure denied. */
    'relay:departure': { denied: boolean };
    /** Water disturbance, with an optional view rumble in radians. */
    'relay:shake': { intensity: number; duration: number; view?: number };
    'relay:finished': { reason?: 'writing' | 'recovery' };
    'glass:set': { id: string; state: string };
    /** A CCTV screen's state (`security_monitor`, `cctv_wall`): the relay's camera wall goes live for Giles's watch. */
    'camera:feed': { id: string; state: 'live' | 'static' | 'off' };
  }
}

const GALLERY_ROOM = 'H01_relay_gallery';
const BOOTH_ROOM = 'H02_hale_booth';

// The bridge and the Exchange overlap in Z. Only the five cells in B01 flex.
const BRIDGE_END = -98;
const inSpan = ({ x, z }: Readonly<P3>): boolean => x >= 2 && x <= 6 && z > BRIDGE_END && z < -78;
const FLEX_INTERVAL = 8.5;

/** Hale at his intercom in the booth's first clear bay, between the partition's north mullions as seen from the gallery door (D1). */
export const HALE_STAND: P3 = { x: 7.41, y: 32.0, z: -104.77 };
/** At the partition glass, facing the gallery. */
export const HALE_GLASS: P3 = { x: 6.76, y: 32.0, z: -103.05 };
/** Where the flood drives him, along the partition. */
export const HALE_SWEPT: P3 = { x: 8.91, y: 32.0, z: -102.65 };
/** The passing shadow on the north ocean window, behind Hale from the gallery door (D3). */
export const PASS_POS: P3 = { x: 8.3, y: 33.9, z: -105.7 };
/** The failing ocean pane behind Hale (`h02_ocean_window`, the booth's north wall at z = -106). */
export const OCEAN_WINDOW_POS: P3 = { x: 8.61, y: 33.65, z: -105.77 };
/** The buoy's cradle outside the gallery's north launch window. */
export const BUOY_POS: P3 = { x: 3.0, y: 33.5, z: -113.5 };
/** The receiver beside the signal lock, on the dry side of the launch window. */
const RECEIVER: P3 = { x: 2.99, y: 33.3, z: -102.35 };
/**
 * Mina's mark in the gallery (H01's `relay_mina_glass`; ep03-rootworks-to-relay D5, plate 08): at the dry talkback on the
 * partition sill (`relay_gallery_intercom`), across the glass from where Hale comes to beg, a little north of him so the
 * gallery door sees her face and his hand side by side, the failing ocean pane between them.
 */
export const MINA_GLASS: P3 = { x: 5.28, y: 32.0, z: -103.35 };
/** Mina's chair at the cameras, beside Giles's (H01's `relay_mina_cctv`). */
export const MINA_CCTV: P3 = { x: 3.36, y: 32.0, z: -105.46 };
/** Her head's height above the floor, where Hale looks as she answers. */
export const MINA_EYE = 1.55;
export const GILES_CCTV: P3 = { x: 3.36, y: 32, z: -104.32 };

/**
 * The climax's staging points and the room each must lie in (ep03-conservatory-overhaul D1: they moved 32 m north
 * with the rooms). The buoy rises outside the gallery's north glass, so it names no room. A level-contract test checks
 * these against the level.
 */
export const RELAY_STAGING: readonly { id: string; room: string | null; pos: P3 }[] = [
  { id: 'hale_stand', room: BOOTH_ROOM, pos: HALE_STAND },
  { id: 'hale_glass', room: BOOTH_ROOM, pos: HALE_GLASS },
  { id: 'hale_swept', room: BOOTH_ROOM, pos: HALE_SWEPT },
  { id: 'window', room: BOOTH_ROOM, pos: PASS_POS },
  { id: 'ocean_window', room: BOOTH_ROOM, pos: OCEAN_WINDOW_POS },
  { id: 'skybridge_groan', room: 'B01_skybridge', pos: { x: 4.0, y: 34.0, z: -86.0 } },
  { id: 'interlock_release', room: GALLERY_ROOM, pos: { x: 5.73, y: 33.3, z: -105.8 } },
  { id: 'mina_glass', room: GALLERY_ROOM, pos: MINA_GLASS },
  { id: 'mina_cctv', room: GALLERY_ROOM, pos: MINA_CCTV },
  { id: 'buoy', room: null, pos: BUOY_POS },
];

/** Hale's walk from his intercom round the desk's east end to the partition glass (H02's `hale_to_glass`). */
export const HALE_GLASS_WALK = 'hale_to_glass';
/** Leave room for Okafor to turn back to the scope as the interlock releases. */
export const GILES_CONSOLE_WALK = 'giles_past_scope';
/** Hale's moves in the booth, in order: intercom, partition glass, swept along it. */
export const HALE_PATH: readonly P3[] = [HALE_STAND, HALE_GLASS, HALE_SWEPT];

/** The opening exchange, said one after another: Okafor's Halcyon line is last. */
export const CONFRONTATION_LINES = ['relay_hale_01', 'relay_okafor_01', 'relay_hale_02', 'relay_okafor_02'] as const;
/** Hale's panic, said as the shadow passes: the pane holds until it is finished. */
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
/** Breach beats, seconds into `ocean_breach`: one exterior contact and two pressure cracks. */
export const STRIKE_AT = [3.6, 4.9, 6.1] as const;
const NOTICE_AT = STRIKE_AT[0] - 0.55;
export const RECOIL_AT = STRIKE_AT[0] + 0.08;
const RISE_AT = RECOIL_AT + 0.3;
export const APPEAL_AT = RISE_AT + 0.43;
/** The pane bursts no sooner than this, and only once the panic line is said. */
export const BREACH_MIN_DURATION = 6.8;
export const HALE_RELEASE = 9.55;
// Hold on the drifting body before Giles speaks and the interlock releases.
export const FLOOD_DURATION = HALE_RELEASE + 2.55;
export const BOOTH_RISE_SECONDS = 2.65;
/** Before the first closing line: the buoy clears its cradle. */
export const ENDING_LEAD = 1.4;
/** Surface static after the last closing line, before the credits. */
export const ENDING_STATIC_HOLD = 3.0;
/** The move completes when the sit blend starts. Leave a moment for her to settle and write. */
const NOTEBOOK_HOLD = 2.4;
/** The credits wait for Mina to sit at the cameras no longer than this after the static starts, wherever she is. */
export const MINA_SEAT_LIMIT = 12;
export const BOOTH_DRY_WATER_Y = 31.85;
export const BOOTH_FLOODED_WATER_Y = 35.2;

/** Same smooth rise as the booth WaterBody, even while the room is culled. */
export function boothWaterY(seconds: number): number {
  const t = Math.min(1, Math.max(0, seconds / BOOTH_RISE_SECONDS));
  return BOOTH_DRY_WATER_Y + (BOOTH_FLOODED_WATER_Y - BOOTH_DRY_WATER_Y) * t * t * (3 - 2 * t);
}

/** A line the scene waits on: its token, and once said, when the scene may go on (scene seconds). */
interface PendingLine {
  id: string;
  token: number;
  t: number;
  doneAt: number | null;
}

export function createRelayClimax(): SetPiece {
  return {
    id: 'relay_climax',
    attach(level: SetPieceLevel): SetPieceInstance | null {
      if (level.id === 'mina_morning') return null;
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
      let panicSaid = false;
      /** Seconds from Hale's panic being said to Mina answering; null until it is said. */
      let minaDelay: number | null = null;
      let minaAsked = false;
      let minaSaid = false;
      let staticAt: number | null = null;
      /** The token Mina's seat at the cameras is waited on with, and whether she is sitting. */
      let seatToken: number | null = null;
      let handoffWait = 0;
      const ready = (mark: 'glass' | 'notebook' | 'chairs'): boolean => {
        const check = { mark, ready: true };
        level.events.emit('relay:check', check);
        return check.ready;
      };
      let seatedAt: number | null = null;
      let waterDisturbTimer = 0;

      let tokens = 0;
      let pending: PendingLine | null = null;

      const surge = createBoothSurge(booth, OCEAN_WINDOW_POS);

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

      const setBoothFloodedInstant = (): void => {
        hale('floating', true);
        surge.clear();
        level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'breached' });
        level.events.emit('relay:departure', { denied: true });
        level.setWaterLevel?.(BOOTH_ROOM, BOOTH_FLOODED_WATER_Y, 0);
        level.setLight?.('hale_booth_lamp', 'off', '#3a7c8c', 0);
        level.setLight?.('hale_booth_l0', 'steady', '#8dd7f0', 0.84);
      };

      const reset = (): void => {
        level.events.emit('relay:clear', {});
        level.events.emit('camera:feed', { id: 'relay_cctv', state: 'static' });
        handoffWait = 0;
        state = 'skybridge';
        stateTimer = 0;
        groanTimer = 4.5;
        lineIndex = 0;
        lineDelay = 0;
        breachStage = 0;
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
        surge.clear();
        level.setWaterLevel?.(BOOTH_ROOM, BOOTH_DRY_WATER_Y, 0);
        level.setLight?.('hale_booth_lamp', 'steady', '#ffd2a0', 1);
        level.setLight?.('hale_booth_l0', 'steady', '#ffd8a6', 1);
        level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'intact' });
        level.events.emit('relay:departure', { denied: false });
        level.events.emit('relay:console_state', { status: 'locked' });
      };

      const startConfrontation = (silent: boolean): void => {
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
        if (p.state === 'hale_confrontation' || p.state === 'ocean_breach') {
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
          groanTimer = FLEX_INTERVAL;
          emitSound('hullGroan', { x: 4.0, y: 34.0, z: -86.0 }, 0.78, 0.86);
          level.events.emit('relay:shake', { intensity: 0.018, duration: 1.1 });
          // The welder exchange now starts on these first steps across the glass.
          level.events.emit('checkpoint:reached' as never, { id: 'cp_skybridge_entry', label: 'Ocean Glass Skybridge' } as never);
        }),
        // Leave the moving scrape audible all the way to the grille.
        level.events.on('signals:duct_at', ({ at }) => {
          if (at && inSpan(at)) groanTimer = FLEX_INTERVAL;
        }),
        level.events.on('relay:gallery_entered', () => {
          if (state !== 'skybridge') return;
          startConfrontation(false);
          level.events.emit('checkpoint:reached' as never, { id: 'cp_relay_gallery', label: 'Surface Relay Gallery' } as never);
        }),
        level.events.on('relay:line_done', ({ id, token, after, minimum }) => {
          if (!pending || pending.token !== token || pending.id !== id || pending.doneAt !== null) return;
          pending.doneAt = Math.max(minimum ?? 0, pending.t + Math.max(0, after ?? 0));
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
          emitSound('archPass', RECEIVER, 0.85, 0.82);
          emitSound('hullGroan', BUOY_POS, 0.65, 0.9);
          enterState('buoy_launched');
        }),
        level.events.on('relay:restore', (p) => restore(p)),
        level.events.on('level:reset', () => reset()),
      );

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
        if (lines[lineIndex] === 'relay_okafor_notebook' && !ready('notebook') && (handoffWait += dt) < 5) return false;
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
        else if (id === 'relay_mina_names') {
          // Let her lead the player down the narrow aisle as she answers, before they converge on the chair.
          seatToken = ++tokens;
          mina('cameras', false, seatToken);
        }
      };

      const startBreach = (): void => {
        breachStage = 0;
        panicSaid = false;
        minaDelay = null;
        minaAsked = false;
        minaSaid = false;
        enterState('ocean_breach');
        emitSound('signalsDuctDrag', PASS_POS, 0.78);
        sayAndWait(PANIC_LINE);
      };

      const burstPane = (): void => {
        level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'breached' });
        surge.start();
        level.setWaterLevel?.(BOOTH_ROOM, BOOTH_FLOODED_WATER_Y, BOOTH_RISE_SECONDS);
        level.disturbWater?.(BOOTH_ROOM, OCEAN_WINDOW_POS.x, OCEAN_WINDOW_POS.z + 1.2, 1.8, -0.45);
        emitSound('concourseMetalTear', OCEAN_WINDOW_POS, 1.0, 0.72);
        emitSound('wingKillGlassShatter', OCEAN_WINDOW_POS, 0.95, 0.82);
        emitSound('waterSplashStomp', OCEAN_WINDOW_POS, 1, 0.69);
        emitSound('hullGroan', OCEAN_WINDOW_POS, 1.0, 0.62);
        level.events.emit('relay:shake', { intensity: 0.085, duration: 1.6 });
        hale('swept');
        enterState('flooding');
      };

      const instance: SetPieceInstance = {
        update(rawDt, playerFeet) {
          if (disposed) return;
          const dt = Math.min(Math.max(rawDt, 0), 0.1);
          const previousTime = stateTimer;
          stateTimer += dt;
          const crossed = (t: number) => previousTime < t && stateTimer >= t;
          if (pending) pending.t += dt;

          // 1. Skybridge ambient deep-sea hull flexes while crossing B01_skybridge
          if (state === 'skybridge') {
            // Feet derived from the standing eye height can sit below the deck when crouched.
            if (!playerFeet || !inSpan(playerFeet) || playerFeet.y < 31 || playerFeet.y >= 35) return;
            groanTimer -= dt;
            if (groanTimer <= 0) {
              groanTimer = FLEX_INTERVAL;
              emitSound('hullGroan', { x: 4.0, y: 34.0, z: Math.max(BRIDGE_END + 0.5, playerFeet.z - 2) }, 0.62, 0.78);
              level.events.emit('relay:shake', { intensity: 0.012, duration: 0.85 });
            }
            return;
          }

          // 2. The exchange at the intercom, line after line; the breach only once Okafor's Halcyon line is said
          if (state === 'hale_confrontation') {
            if (runLines(CONFRONTATION_LINES, dt)) startBreach();
            return;
          }

          // 3. The Shepherd brushes the exterior glass. Pressure carries the fracture across it.
          if (state === 'ocean_breach') {
            if (!panicSaid && lineSaid()) {
              panicSaid = true;
              pending = null;
            }
            // The brief pass ends before the plea. The second pane holds for both actors and the reply.
            if (stateTimer < STRIKE_AT[0] + 1.5) level.events.emit('relay:pass', { time: stateTimer, contact: STRIKE_AT[0] });
            if (panicSaid && !minaAsked && previousTime >= APPEAL_AT && (ready('glass') || stateTimer >= APPEAL_AT + 7)) {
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
            // The water swells for 1.25 s before the shoulder reaches the pane.
            if (crossed(STRIKE_AT[0] - 1.25)) emitSound('relayShepherdPass', PASS_POS, 1.25);
            if (crossed(NOTICE_AT)) {
              level.events.emit('relay:shake', { intensity: 0.035, duration: 0.75 });
              hale('window');
            }
            if (breachStage === 0 && stateTimer >= STRIKE_AT[0]) {
              breachStage = 1;
              level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'hairline' });
              emitSound('relayShepherdImpact', OCEAN_WINDOW_POS, 1.1);
              level.events.emit('relay:shake', { intensity: 0.07, duration: 0.38, view: 0.014 });
            } else if (breachStage === 1 && stateTimer >= STRIKE_AT[1]) {
              breachStage = 2;
              level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'cracked' });
              emitSound('concourseMetalTear', OCEAN_WINDOW_POS, 0.68, 1.35);
              level.events.emit('relay:shake', { intensity: 0.042, duration: 0.55 });
            } else if (breachStage === 2 && stateTimer >= STRIKE_AT[2]) {
              breachStage = 3;
              level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'critical' });
              emitSound('hullGroan', OCEAN_WINDOW_POS, 1.0, 1.2);
              level.events.emit('relay:shake', { intensity: 0.055, duration: 0.65 });
            } else if (breachStage === 3 && stateTimer >= BREACH_MIN_DURATION && minaSaid) {
              burstPane();
            }
            if (crossed(RECOIL_AT)) hale('flinch');
            if (crossed(RISE_AT)) hale('rise');
            if (crossed(APPEAL_AT)) hale('appeal');
            return;
          }

          // 4. The sealed booth floods: water rises past the fixed equipment and the work lamp drowns
          if (state === 'flooding') {
            surge.update(stateTimer, dt, boothWaterY(stateTimer));
            if (crossed(0.32)) emitSound('body_glass_hit', HALE_GLASS, 0.82, 0.85);
            if (crossed(0.63)) emitSound('waterSplashBody', HALE_GLASS, 0.93, 0.72);
            if (crossed(2.05) || crossed(3.71) || crossed(5.43)) {
              emitSound('palm_glass_hit', HALE_GLASS, 0.75 - stateTimer * 0.079, 0.84);
            }
            if (crossed(6.58)) emitSound('palm_glass_hit', HALE_GLASS, 0.39, 0.77);
            if (boothWaterY(stateTimer) >= 33.21 && boothWaterY(stateTimer - dt) < 33.21) {
              level.setLight?.('hale_booth_lamp', 'off', '#3a7c8c', 0);
              level.setLight?.('hale_booth_l0', 'steady', '#8dd7f0', 0.84);
            }
            waterDisturbTimer -= dt;
            if (waterDisturbTimer <= 0 && stateTimer < BOOTH_RISE_SECONDS) {
              waterDisturbTimer = 0.13;
              level.disturbWater?.(BOOTH_ROOM, 8.2 + Math.sin(stateTimer * 7) * 1.3, -104.65 + stateTimer * 0.72, 1.4, -0.45);
            }

            if (stateTimer >= FLOOD_DURATION) {
              hale('floating');
              surge.clear();
              level.events.emit('relay:console_state', { status: 'ready' });
              emitSound('archPass', { x: 5.73, y: 33.3, z: -105.8 }, 0.85, 0.95);
              level.events.emit('relay:bark', { id: 'relay_giles_02' });
              level.events.emit('relay:giles', { beat: 'console' });
              level.events.emit('checkpoint:reached' as never, { id: 'cp_relay_post_flood', label: 'Surface Relay' } as never);
              enterState('relay_ready');
            }
            return;
          }

          // 5. Buoy released -> the closing exchange line after line -> surface static -> ambient credits
          if (state === 'buoy_launched') {
            // She can reach the desk before the last line ends. Release her gaze as soon as she sits.
            const chairs = seatToken !== null && ready('chairs');
            if (staticAt === null) {
              if (runLines(ENDING_LINES, dt)) {
                staticAt = stateTimer;
                emitSound('conservatoryRadioStatic', RECEIVER, 0.5, 0.9);
              }
              return;
            }
            const held = stateTimer - staticAt;
            const writing = chairs && seatedAt !== null && stateTimer - seatedAt >= NOTEBOOK_HOLD;
            if (held >= ENDING_STATIC_HOLD && (writing || held >= MINA_SEAT_LIMIT)) {
              enterState('complete');
              level.events.emit('relay:finished', { reason: writing ? 'writing' : 'recovery' });
            }
          }
        },
        reset,
        dispose() {
          if (disposed) return;
          disposed = true;
          level.events.emit('relay:clear', {});
          pending = null;
          for (const off of unsubs) off();
          unsubs.length = 0;
          surge.dispose();
        },
      };

      reset();
      return instance;
    },
  };
}

export const relayClimax: SetPiece = createRelayClimax();
