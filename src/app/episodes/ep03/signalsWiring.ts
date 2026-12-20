import * as THREE from 'three';
import type { SoundName } from '../../../audio/sounds.ts';
import type { EventBus } from '../../../core/events.ts';
import type { SquadPost } from '../../../ai/squadBrain.ts';
import type { EndReason } from '../../../dialogue/speech.ts';
import type { StitchCue } from '../../../game/woundStitch.ts';
import { SIGNALS_STAFF, type SignalsRestorePayload } from '../../../world/setpieces/signalsWing.ts';
import { pistolOffered, signalsStepIndex, UNHEARD_CALL, type CallLine, type SignalsStep } from '../../../world/setpieces/signalsWing/steps.ts';
import { DARK_CHARGE, DarkRisen, type DarkBeam, type DarkStart } from '../../../world/setpieces/signalsWing/darkRisen.ts';
import { ZOMBIE_CLIP_SECONDS as ZOMBIE_CLIPS } from '../../../audio/zombieVoices.ts';

/**
 * The Signals wing in a session (openspec ep03-left-outside D1): the set piece (`world/setpieces/signalsWing.ts`) says what
 * has happened, and this gives it its voices, sounds, people, risen staff and doors, and takes Okafor's pistol in and out
 * of his hands. All of it can be put back at any step (`signals:step` with `silent`).
 */

type P3 = { x: number; y: number; z: number };

export interface SignalsAudio {
  hasSound(name: SoundName): boolean;
  play(name: SoundName, opts?: { bus?: 'sfx' | 'ambience' | 'voice' | 'music'; position?: THREE.Vector3; gain?: number; rate?: number; reverb?: number; occlude?: boolean; refDistance?: number; delay?: number; variant?: number; offset?: number; duration?: number }): void;
  loop(name: SoundName, opts?: { bus?: 'sfx' | 'ambience' | 'voice' | 'music'; position?: THREE.Vector3; gain?: number; reverb?: number; occlude?: boolean; refDistance?: number; offset?: number }): { stop(fadeSec?: number): void; setPosition?(x: number, y: number, z: number): void };
}

export interface SignalsSayOptions {
  at?: () => P3 | null;
  channel?: string;
  handset?: 'speaker';
  overlap?: boolean;
}

export interface SignalsEnemy {
  readonly id: string;
  readonly group: string | null;
  readonly alive: boolean;
  readonly position: P3;
}

export interface SignalsWiringDeps {
  events: EventBus;
  audio: SignalsAudio;
  isPlaying: () => boolean;
  flags: () => Record<string, string | number | boolean>;
  say: (id: string, opts?: SignalsSayOptions) => { done: Promise<EndReason> } | null | undefined;
  stopLine: (id: string) => void;
  setDoor: (id: string, state: 'open' | 'closed' | 'locked') => void;
  anchor: (id: string) => { pos: P3; yaw: number } | null;
  npc: {
    command(action: string, step: Readonly<Record<string, unknown>>): Promise<void>;
    has(id: string): boolean;
    head(id: string): P3 | null;
    body(id: string): { pos: P3; yaw: number } | null;
    /** The gauze on the NPC's right upper arm, on or off. */
    bandage?(id: string, on: boolean): void;
  };
  enemies: {
    /** `hold`: up on its feet at once, and held there turned to this point (the risen standing in the dark). */
    spawnGroup(group: string, from?: { pos: P3; yaw?: number; hold?: P3 }): boolean;
    despawnGroup(group: string): boolean;
    /** Hold a group's enemies where they stand, turned to `face`, or (null) let them go at the player, rushing at `charge` m/s. */
    hold(group: string, face: P3 | null, charge?: number): void;
    list(): readonly SignalsEnemy[];
    /** Giles's shot that ends it. */
    finish(id: string, from: P3): void;
  };
  giles: {
    post(post: SquadPost | null): void;
    watch?(at: P3 | null): void;
    position(): P3;
    /** A short scripted volley at a point: the shots that are seen and heard. */
    fireAt(at: P3, bursts: number): void;
    /** His weapon light, on in the dark wing (D8 revised). */
    light(on: boolean): void;
    /** Where his weapon light shines from and along, or null while it is off. */
    beam(): DarkBeam | null;
  };
  player: {
    feet(): P3;
    /** Health left, 0 to 1. */
    health(): number;
    /** Put him on his feet at an anchor, facing its way. */
    place(anchor: string): void;
    lookAt(at: P3, seconds: number): void;
    /** His flashlight's beam, from his eye along his view, or null while it is off. */
    beam(): DarkBeam | null;
  };
  /** Rounds left in the pistol, magazine and reserve. */
  rounds: () => number;
  onScreen: (at: P3, radius: number) => boolean;
  /** A wall or a shut door between two points. */
  blocked: (a: P3, b: P3) => boolean;
  /** The room the player is in. */
  room: () => string | null;
  startSequence: (id: string) => void;
  toast: (title: string, detail: string) => void;
}

export interface SignalsWiring {
  /** One step of play. */
  update(dt: number): void;
  dispose(): void;
}

export const SIGNALS_PISTOL_FLAG = 'signals_pistol';
export const SIGNALS_PISTOL_DOWN_FLAG = 'signals_pistol_down';
const OPERATOR = 'signals_operator';
const ELIAS_GROUP = 'signals_elias';
const ELIAS_BODY = 'signals_elias_body';
const RISEN = [OPERATOR, ...SIGNALS_STAFF];

/** The calls come out of the board's speaker, on a channel of their own so that patching one never waits for a talker. */
const BOARD_CHANNEL = 'signals_board';
const BOARD_SPEAKER: P3 = { x: -6.25, y: 33.3, z: -81.4 };
const ROOM_CHANNEL = 'signals_room';
/** The captions behind Okafor follow the sounds immediately, even during speech. */
const ELIAS_CHANNEL = 'signals_elias';
/** The flashlight scene after the transfer (sequences/signals_wing.json); its last step sends `signals:dark_ready`. */
export const LIGHTS_OUT = 'signals_lights_out';

/** The operator after each of his changes: how he sits, and which way (the anchors turn with the chair, `OPERATOR_TURN`). */
const OPERATOR_LOOKS: ReadonlyArray<readonly [pose: string, seat: string]> = [
  ['sig_op_0', 'signals_op_seat'],
  ['sig_op_1', 'signals_op_seat'],
  ['sig_op_1', 'signals_op_seat_turned'],
  ['sig_op_1', 'signals_op_seat_board'],
  ['sig_op_4', 'signals_op_seat_board'],
];

/** What the room does at each of the stitching's cues (D6): Mina's line, and what comes from behind him. */
type Behind = { caption: string; sound: SoundName; gain: number };
const STITCH_CUES: Readonly<Record<StitchCue, { okafor?: string; mina?: string; elias?: string; behind?: Behind }>> = {
  wipe: { elias: 'sig_elias_s1' },
  pinch: { behind: { caption: 'sig_elias_cough', sound: 'signalsEliasCough', gain: 1.5 }, elias: 'sig_elias_s2', okafor: 'sig_okafor_hold' },
  stitch1: { behind: { caption: 'sig_elias_breath_01', sound: 'signalsEliasBreath1', gain: 1.55 }, mina: 'sig_mina_s2' },
  stitch2: { behind: { caption: 'sig_elias_breath_02', sound: 'signalsEliasBreath2', gain: 1.95 }, mina: 'sig_mina_s4' },
  stitch3: { behind: { caption: 'sig_elias_breath_03', sound: 'signalsEliasBreath3', gain: 2.4 }, mina: 'sig_mina_s5' },
  stitch4: { behind: { caption: 'sig_elias_exhale', sound: 'signalsEliasExhale', gain: 1.55 } },
  stitch5: { behind: { caption: 'sig_elias_chair', sound: 'signalsChairCreak', gain: 2.6 }, mina: 'sig_mina_s6' },
};

/** Giles comes in against Elias once the player has less than this of his health left. */
const HURT_AT = 0.45;
/** Who can be shot of the risen, for Giles at Mina's door: within this of it goes first. */
const DOOR_GUARD_M = 4;
/** The dark's waiting counts from the player's first step into one of these (D8 revised). */
const DARK_ROOMS: readonly string[] = ['E02_signals_exchange', 'E03_front_office'];
/** The standing dead face the transfer, where the player is when the lamps go. */
const DARK_FACE = 'signals_breaker_hall';
/** Mina at the waiting room glass beside the board for line 07 and the knock (plate 07), her hand up on the pane. */
const MINA_GLASS = 'signals_mina_glass';
const MINA_GLASS_POSE = 'mina_hand_glass';
/** With the power back, Giles puts down any of the risen still up, one after another this far apart (s). */
const CLEAR_EVERY_S = 0.45;
/** Okafor puts the pistol down this long after the power is back, whoever is still about. */
const POWERED_DISARM_S = 8;
/** The operator stands up out of his chair: this far ahead of it, the way it faces (m). */
const OPERATOR_STEP_M = 0.7;
/** Where the operator stands up, from his seated body: a step ahead of the chair, the way it faces (the board, D4). */
export const operatorStandPoint = (body: { pos: P3; yaw: number }): P3 => ({
  x: body.pos.x - Math.sin(body.yaw) * OPERATOR_STEP_M,
  y: body.pos.y,
  z: body.pos.z - Math.cos(body.yaw) * OPERATOR_STEP_M,
});
/** Seconds one that starts spends turning on the player with its shriek before it comes: from afar, and from near or shot. */
const ROUSE_S: Readonly<Record<DarkStart | 'power', number>> = { lit: 0.5, waited: 0.5, power: 0.5, near: 0.3, hit: 0.2 };

const v = (p: P3, up = 0): THREE.Vector3 => new THREE.Vector3(p.x, p.y + up, p.z);

export function wireSignalsWing(deps: SignalsWiringDeps): SignalsWiring {
  const { events, audio, say, npc, enemies, giles, player } = deps;
  let step: SignalsStep = 'sealed';
  /** Counts each step reached or restored: a talk started in an earlier one stops at its next line. */
  let scene = 0;
  let stepT = 0;
  let pending: { left: number; fn: () => void }[] = [];
  let lastRounds: string | undefined;
  // Identity distinguishes two plays of the same recording across a checkpoint restore.
  let call: { id: string } | null = null;
  const stopCall = (): void => {
    if (!call) return;
    const { id } = call;
    call = null;
    deps.stopLine(id);
  };
  /** The talk at Hale's door is due, and waits until nothing is left that could interrupt it. */
  let talkWaiting = false;
  let bridgeStage: SignalsRestorePayload['hale'] = 'shut';
  let dead = false;
  let finishing = -1;
  /** Where Giles is to stand: told to him every step, since a load or a death clears it after the scene is put back. */
  let post: SquadPost | null = null;
  let duct: ReturnType<SignalsAudio['loop']> | null = null;
  /** The dead standing in the dark (D8 revised), from the flashlight scene's end until the power is back. */
  const dark = new DarkRisen();
  let darkOn = false;
  let callingExit = false;
  let callPending = false;
  let breath: (Behind & { left: number }) | null = null;
  /** Those turning on the player with their shriek, and the seconds left before they come. */
  const rousing = new Map<string, number>();
  let shrieks = 0;
  /**
   * The relay has Mina from the gallery on (ep03-left-outside D10): a restore there puts her in the gallery itself, and
   * Hale's door, open, must not walk her back to her mark on the bridge. A restore sends `relay:state` before this hears
   * `signals:hale`.
   */
  let relayHasMina = false;

  const after = (seconds: number, fn: () => void): void => {
    const mine = scene;
    pending.push({ left: seconds, fn: () => mine === scene && fn() });
  };
  const sound = (name: SoundName, at?: P3 | null, opts: Parameters<SignalsAudio['play']>[1] = {}): void => {
    if (deps.isPlaying() && audio.hasSound(name)) audio.play(name, { bus: 'sfx', ...(at ? { position: v(at) } : {}), ...opts });
  };
  const headOf = (id: string) => (): P3 | null => npc.head(id);
  const eliasAt = (): P3 | null => npc.head('elias') ?? deps.anchor('signals_elias_seat')?.pos ?? null;

  /** One line after another, for as long as the scene it belongs to goes on. */
  const talk = async (lines: ReadonlyArray<string | readonly [string, () => P3 | null]>, gap = 0.35): Promise<boolean> => {
    const mine = scene;
    for (const l of lines) {
      const [id, at] = typeof l === 'string' ? [l, undefined] : l;
      const how = await say(id, { channel: ROOM_CHANNEL, ...(at ? { at } : {}) })?.done;
      if (mine !== scene || how === 'stopped') return false;
      if (gap > 0) await new Promise<void>((done) => pending.push({ left: gap, fn: done }));
      if (mine !== scene) return false;
    }
    return true;
  };
  const stopTalk = (): void => {
    for (const id of TALK) deps.stopLine(id);
  };

  const pistol = (): void => {
    const flags = deps.flags();
    const taken = flags[SIGNALS_PISTOL_FLAG] === true;
    const down = flags[SIGNALS_PISTOL_DOWN_FLAG] === true;
    const board = deps.anchor('signals_board_spot')?.pos ?? null;
    events.emit('signals:pistol', { shown: !taken || down, offered: !taken && !down && pistolOffered(step), ...(taken && down ? { at: putAt ?? board } : {}) });
  };
  let putAt: P3 | null = null;

  const sit = (id: 'mina' | 'elias', pose: string): void => {
    void npc.command('npcMoveTo', { npc: id, to: `anchor:signals_${id}_seat`, settle: pose, instant: true });
  };
  /** Elias is out of his chair: no body there, the risen one to meet, or his body where he fell. */
  const eliasGone = (): void => {
    if (npc.has('elias')) void npc.command('despawn', { npc: 'elias' });
  };
  const live = (): SignalsEnemy[] => enemies.list().filter((e) => e.alive && e.group !== null && RISEN.includes(e.group));
  const elias = (): SignalsEnemy | undefined => enemies.list().find((e) => e.alive && e.group === ELIAS_GROUP);

  // Several staff can scream together in the first beam. Leave room for the way out.
  const callExit = async (): Promise<void> => {
    const mine = scene;
    callingExit = true;
    await say('sig_giles_run', { channel: ROOM_CHANNEL })?.done;
    if (mine === scene) callingExit = false;
  };

  /**
   * One of the standing dead starts (D8 revised): it turns on the player with a shriek, its own voice sliced short and
   * pitched up, then comes.
   */
  const rouse = (group: string, why: DarkStart | 'power'): void => {
    const e = enemies.list().find((x) => x.alive && x.group === group);
    if (!e) return;
    const f = player.feet();
    enemies.hold(group, { x: f.x, y: f.y, z: f.z });
    rousing.set(group, ROUSE_S[why]);
    events.emit('signals:risen', { id: group, why });
    const clip = shrieks++ % ZOMBIE_CLIPS.length;
    const len = ZOMBIE_CLIPS[clip]!;
    const duration = 1.3 + Math.random() * 0.6;
    sound('zombieVoice', { x: e.position.x, y: e.position.y + 1.6, z: e.position.z }, {
      gain: callingExit ? 0.48 : 1.25, rate: 1.08 + Math.random() * 0.14, variant: clip, offset: Math.random() * Math.max(0, len - duration), duration, refDistance: 3, reverb: 0.35,
    });
  };

  const put = (id: string, anchor: string, opts: Record<string, unknown> = {}): void => void npc.command('npcMoveTo', { npc: id, to: `anchor:${anchor}`, ...opts });
  /** Mina on her feet and with the player, from wherever she is. */
  const minaFollows = (): void => void npc.command('npcFollow', { npc: 'mina', target: 'player' });

  /** Mina comes out: she tidies what she passes on the way, and then keeps by the player. */
  const bringMina = async (): Promise<void> => {
    const mine = scene;
    // An interrupted walk also resolves. A sprint onto the bridge hands Mina
    // to the conversation while the other power-restoration work continues.
    const stillInSignals = () => mine === scene && bridgeStage === 'shut' && !dead;
    await npc.command('npcMoveTo', { npc: 'mina', to: 'anchor:signals_elias_up', speed: 1 });
    if (!stillInSignals()) return;
    await npc.command('npcMoveTo', { npc: 'mina', to: 'anchor:signals_mina_desk', speed: 1.25 });
    if (!stillInSignals()) return;
    sound('signalsDrawer', npc.head('mina'), { gain: 0.8 });
    await npc.command('npcAnim', { npc: 'mina', anim: 'typing', hold: 1.6 });
    if (stillInSignals()) minaFollows();
  };

  /** Everybody where the step has them, from a load or a death. */
  const seat = (at: number): void => {
    if (at === signalsStepIndex('knocking')) {
      put('mina', MINA_GLASS, { instant: true, settle: MINA_GLASS_POSE });
      sit('elias', 'sit_elias_tired');
      if (npc.has(ELIAS_BODY)) void npc.command('despawn', { npc: ELIAS_BODY });
      return;
    }
    if (at < signalsStepIndex('friend')) {
      sit('mina', 'sit_mina_hurt');
      sit('elias', 'sit_elias_tired');
      if (npc.has(ELIAS_BODY)) void npc.command('despawn', { npc: ELIAS_BODY });
      return;
    }
    eliasGone();
    if (step !== 'friend' && !npc.has(ELIAS_BODY)) void npc.command('spawn', { npc: ELIAS_BODY, kind: 'elias', at: 'anchor:signals_elias_up', pose: 'corpseSupineElias', dead: true, blood: true });
    if (step !== 'powered') sit('mina', 'sit_mina_still');
  };

  const entered = (next: SignalsStep, silent: boolean): void => {
    stopCall();
    step = next;
    scene++;
    stepT = 0;
    pending = [];
    breath = null;
    callingExit = false;
    finishing = -1;
    // The power back clears the way (ep03-rootworks-to-relay D5): Giles puts down any of the risen still up, those standing
    // in the dark and those coming, so Mina can come out. A restore stands nobody there.
    if (step === 'powered' && !silent) {
      dark.startAll();
      rousing.clear();
      clearRisen();
    }
    if (silent) {
      dark.reset();
      rousing.clear();
    }
    darkOn = false;
    const at = signalsStepIndex(step);
    const flags = deps.flags();
    if (silent) {
      stopTalk();
      duct?.stop(0);
      duct = null;
      lastRounds = undefined;
      talkWaiting = false;
      callPending = false;
      dead = false;
      putAt = null;
      // The people, on the next step: a death or a load puts every NPC and enemy back as the level has them, before or after
      // this. (It takes the risen away itself; despawning their groups here would count them as beaten.)
      after(0, () => seat(at));
    }
    if (step === 'sealed') {
      delete flags[SIGNALS_PISTOL_FLAG];
      delete flags[SIGNALS_PISTOL_DOWN_FLAG];
    }
    // Whoever walked past it still has it in hand from here: nobody meets Elias with nothing.
    if (at >= signalsStepIndex('friend')) flags[SIGNALS_PISTOL_FLAG] = true;
    if (step === 'powered' && silent) flags[SIGNALS_PISTOL_DOWN_FLAG] = true;
    pistol();

    // Giles: with the player while there is nothing to guard, out of Elias's sight until he is needed, then Mina's door while
    // they get their breath back. At the transfer he keeps by the player, and across the dark to the office (D8 revised):
    // Mina is behind her shut door and never a target.
    const wait = deps.anchor('signals_giles_wait')?.pos;
    const guardAt = deps.anchor('signals_giles_post')?.pos;
    const door = deps.anchor('signals_waiting_door')?.pos;
    if ((step === 'knocking' || step === 'patient' || step === 'stitching' || step === 'friend') && wait) post = { at: wait, holdFire: true };
    else if (step === 'aftermath' && guardAt && door) post = { at: guardAt, guard: { at: door, radius: DOOR_GUARD_M } };
    else post = null;
    // His light is on only in the dark, which no step starts in.
    giles.light(false);

    // Leave space for the reunion as the player reaches the seven rings.
    if (step === 'knocking') after(2.2, () => void talk(['sig_okafor_knock', 'sig_giles_pistol', 'sig_okafor_pistol', 'sig_giles_pistol_02']));
    else if (step === 'patient' && !silent) {
      stopTalk();
      // She lowers her hand from the glass and goes back to her seat for the treatment while Giles speaks.
      const visit = scene;
      void npc.command('npcAnim', { npc: 'mina', anim: 'idle' });
      void npc.command('npcMoveTo', {
        npc: 'mina', to: 'anchor:signals_mina_seat', approach: 'anchor:signals_mina_approach',
        speed: 0.85, settle: 'sit_mina_hurt', settleReach: 0.9, stillCurrent: () => visit === scene,
      });
      void talk([
        'sig_giles_watch', ['sig_mina_01', headOf('mina')], ['sig_elias_01', headOf('elias')],
        'sig_okafor_side', ['sig_mina_02', headOf('mina')], 'sig_okafor_elias', ['sig_elias_02', headOf('elias')],
        ['sig_mina_s1', headOf('mina')], ['sig_mina_s3', headOf('mina')],
      ]);
    } else if (step === 'stitching') {
      stopTalk();
      deps.startSequence('signals_stitching');
    } else if (step === 'friend') {
      eliasGone();
      stopTalk();
      sit('mina', 'sit_mina_still');
      // One step later: a restore puts every enemy back first.
      after(0.05, () => {
        enemies.spawnGroup(ELIAS_GROUP);
        const up = deps.anchor('signals_elias_up')?.pos;
        if (up && !silent) player.lookAt({ x: up.x, y: up.y + 1.5, z: up.z }, 0.9);
        if (!silent) {
          void npc.command('npcLookAt', { npc: 'mina', target: 'anchor:signals_elias_up' });
          void say('sig_mina_panic', { channel: ROOM_CHANNEL, at: headOf('mina') });
        }
      });
    } else if (step === 'aftermath') {
      stopTalk();
      void npc.command('npcLookAt', { npc: 'mina', target: 'none' });
      // The three-breaker briefing is retired with the breakers: the objective names the transfer.
      after(1.6, () => void talk(['sig_okafor_fine'], 0.8).then((over) => over && events.emit('signals:aftermath_over', {})));
    } else if (step === 'powered') {
      deps.setDoor('D_E02_E03', 'open');
      if (!silent) {
        sound('signalsPowerUp', null, { gain: 0.9 });
        void talk(['sig_giles_mina']);
        void bringMina();
      }
    }
  };

  /** Giles's shots that end the risen still up when the power comes back, nearest first, then the rest out of sight. */
  const clearRisen = (): void => {
    const g = giles.position();
    const up = live().sort((a, b) => Math.hypot(a.position.x - g.x, a.position.z - g.z) - Math.hypot(b.position.x - g.x, b.position.z - g.z));
    up.forEach((e, i) => {
      after(0.3 + i * CLEAR_EVERY_S, () => {
        const still = enemies.list().find((x) => x.id === e.id && x.alive);
        if (!still || still.group === null) return;
        const at = { x: still.position.x, y: still.position.y + 1.25, z: still.position.z };
        if (deps.onScreen(at, 1)) {
          giles.fireAt(at, 2);
          const from = giles.position();
          after(0.4, () => enemies.finish(still.id, { x: from.x, y: from.y + 1.4, z: from.z }));
        } else enemies.despawnGroup(still.group);
      });
    });
  };

  /** Okafor puts the pistol down: he meets Hale with empty hands (D7). */
  const disarm = (): void => {
    const flags = deps.flags();
    const f = player.feet();
    putAt = { x: f.x, y: f.y, z: f.z };
    flags[SIGNALS_PISTOL_DOWN_FLAG] = true;
    pistol();
  };

  /**
   * Once the power is back: Giles has cleared the risen (`clearRisen`), so the pistol goes down as soon as nobody is left
   * up, and at the latest a few seconds on, so Okafor never meets Hale armed and the welder talk is never held (D7, D5).
   */
  const leaving = (): void => {
    if (deps.flags()[SIGNALS_PISTOL_DOWN_FLAG] === true) return;
    if ((live().length === 0 && stepT > 3) || stepT > POWERED_DISARM_S) disarm();
  };

  let ring: ReturnType<SignalsAudio['loop']> | undefined;
  let dread: ReturnType<SignalsAudio['loop']> | undefined;
  let phonePost: SquadPost | null = null;
  const phone = new THREE.Vector3(-1.06, 33.55, -73.36);
  const phoneLook = phone.clone();
  const caption = (text: string, duration: number) => {
    events.emit('subtitle:hide', { id: 'signals_phone' });
    events.emit('subtitle:show', {
      id: 'signals_phone', speaker: 'environment', name: 'Signals', text, duration,
      emote: null, channel: 'local', priority: 'hint',
    });
  };
  const stopPhone = () => {
    ring?.stop(0);
    dread?.stop(0.12);
    ring = dread = undefined;
    if (phonePost) giles.watch?.(null);
    phonePost = null;
    events.emit('subtitle:hide', { id: 'signals_phone' });
  };
  const offs = [
    events.on('signals:phone', ({ cue }) => {
      if (cue === 'stop') return stopPhone();
      if (cue === 'ring') {
        const at = deps.anchor('signals_air_giles')?.pos;
        if (at) phonePost = { at, holdFire: true };
        if (at) giles.watch?.(phoneLook.copy(phone));
        if (audio.hasSound('officePhone')) ring = audio.loop('officePhone', {
          position: phone, bus: 'sfx', gain: 1.35, offset: 0, occlude: false, refDistance: 4,
        });
        caption('[Telephone ringing in the hall]', 1);
      } else if (cue === 'music') {
        if (audio.hasSound('conservatoryDread')) dread = audio.loop('conservatoryDread', { bus: 'music', gain: 0.72, offset: 0 });
        caption('[Scraping overhead, moving toward the phone]', 1.6);
      } else {
        ring?.stop(0);
        dread?.stop(0.25);
        ring = dread = undefined;
        if (audio.hasSound('concourseMetalTear')) audio.play('concourseMetalTear', {
          position: new THREE.Vector3(phone.x, 34.55, phone.z), gain: 1.1, refDistance: 5, occlude: false,
        });
        caption('[Ceiling buckles. Ringing stops.]', 1.8);
      }
    }),
    events.on('signals:step', ({ step: next, silent }) => entered(next, silent)),
    events.on('signals:door', ({ id, state }) => {
      deps.setDoor(id, state);
      if (id === 'D_B01_H01' && state === 'open') callPending = true;
    }),
    events.on('signals:operator', ({ changes }) => {
      const [pose, seat] = OPERATOR_LOOKS[changes] ?? OPERATOR_LOOKS[0]!;
      if (npc.has(OPERATOR)) void npc.command('npcMoveTo', { npc: OPERATOR, to: `anchor:${seat}`, settle: pose, instant: true });
    }),
    events.on('signals:knock', ({ at }) => sound('signalsKnock', at, { gain: 1, refDistance: 3, occlude: false })),
    events.on('signals:call', ({ line }) => {
      if (call) {
        stopCall();
        sound('signalsPatchOut', BOARD_SPEAKER, { gain: 0.6 });
      }
      sound('signalsPatchIn', BOARD_SPEAKER, { gain: 0.8 });
      void playCall(line);
    }),
    events.on('signals:use', ({ what }) => {
      if (what === 'lift') deps.toast('Director’s lift', 'No power.');
      else if (what === 'elias') {
        stopTalk();
        void npc.command('npcAnim', { npc: 'elias', anim: 'sit_elias_wave', hold: 2.6 });
        void talk([[waved++ % 2 === 0 ? 'sig_elias_wave_01' : 'sig_elias_wave_02', headOf('elias')]]);
      } else if (what === 'pistol') {
        deps.flags()[SIGNALS_PISTOL_FLAG] = true;
        sound('pickupAmmo' as SoundName, player.feet());
        pistol();
      }
      // The transfer: the dark and its flashlight scene answer it (`signals:dark`); the power comes back at the office exit.
    }),
    // Line 07 is Mina at Hale's door: she is up at the glass beside the board by the time it ends, placed while unseen.
    events.on('signals:call', ({ line }) => {
      if (line === 7) put('mina', MINA_GLASS, { whenUnseen: true, settle: MINA_GLASS_POSE });
    }),
    events.on('signals:wound', ({ open }) => {
      if (open) {
        // A fast player can reach the treatment prompt before Mina finishes her walk.
        sit('mina', 'sit_mina_hurt');
        player.place('signals_treat_spot');
      }
    }),
    events.on('signals:wound_event', (e) => {
      // Each success has a short sound in the player's own ear (D16): a tick for a step, the thread's pull for a stitch.
      if (e.kind === 'pulled' || e.kind === 'tied') sound('signalsStitchPull', null, { gain: 1.5 });
      else if (e.kind === 'flinch') sound('signalsStitchPull', null, { gain: 1.25, rate: 0.68, duration: 0.28 });
      else if (e.kind === 'pierce' || e.kind === 'through' || e.kind === 'wiped' || e.kind === 'pinched') sound('signalsStitchTick', null, { gain: 2, rate: e.kind === 'through' ? 1.18 : 1 });
      if (e.kind !== 'cue') return;
      const c = STITCH_CUES[e.cue];
      // Slow hands still hear him struggling. The final exhale ends the repeats.
      breath = c.behind?.sound.startsWith('signalsEliasBreath') ? { ...c.behind, left: 5.2 } : null;
      if (c.behind) {
        sound(c.behind.sound, eliasAt(), { gain: c.behind.gain, refDistance: 5.5, reverb: 0.14, occlude: false });
        void say(c.behind.caption, { channel: ELIAS_CHANNEL, at: eliasAt });
      }
      if (c.elias) void say(c.elias, { channel: ROOM_CHANNEL, at: eliasAt });
      if (c.okafor) void say(c.okafor, { channel: ROOM_CHANNEL });
      if (c.mina) void say(c.mina, { channel: ROOM_CHANNEL, at: headOf('mina') });
      // The last breath is out: his chair is empty by the time anyone can look.
      if (e.cue === 'stitch5') eliasGone();
    }),
    events.on('signals:finish', () => {
      finishing = 0;
      const spot = deps.anchor('signals_giles_finish')?.pos;
      if (spot) post = { at: spot, holdFire: true };
      void say('sig_giles_finish', { channel: ROOM_CHANNEL });
    }),
    events.on('group:cleared', ({ group }) => {
      if (group === ELIAS_GROUP) events.emit('signals:friend_dead', {});
    }),
    // The transfer's surge (D8 revised): every lamp out, the power going down, then the flashlight scene with Giles
    // beside him in the dark. His weapon light comes on once Okafor's is back, for the way into the Exchange. A restore or
    // a step reached only ever brings the lamps back.
    events.on('signals:dark', ({ dark, silent }) => {
      giles.light(false);
      if (!dark || silent) return;
      stopTalk();
      sound('powerDown', null, { gain: 1 });
      deps.startSequence(LIGHTS_OUT);
    }),
    events.on('signals:beam_return', () => {
      if (step !== 'breakers' || darkOn) return;
      const eye = v(player.feet(), 1.62);
      const nearest = live().filter(e => e.group && dark.isStill(e.group))
        .map(e => v(e.position, 1.48))
        .filter(head => !deps.blocked(eye, head))
        .sort((a, b) => a.distanceToSquared(eye) - b.distanceToSquared(eye))[0];
      const target = nearest ?? deps.anchor('signals_dark_hall')?.pos;
      if (target) player.lookAt(target, 0.65);
      if (nearest) after(0.32, () => sound('freightJumpScareStinger', null, { gain: 0.9 }));
    }),
    events.on('signals:dark_ready', () => {
      if (step !== 'breakers' || darkOn) return;
      giles.light(true);
      darkOn = true;
      void callExit();
      // A second bearing if the player is still fighting in the dark.
      after(14, () => void callExit());
    }),
    events.on('signals:wake', ({ ids, stand }) => {
      const face = deps.anchor(DARK_FACE)?.pos ?? player.feet();
      for (const id of ids) {
        const body = npc.body(id);
        if (!body) continue;
        const pos = stand && id === OPERATOR ? operatorStandPoint(body) : { x: body.pos.x, y: body.pos.y, z: body.pos.z };
        if (stand) {
          // Up while the lamps are out and nobody can see: the operator out of his chair, the others where they lay.
          if (!enemies.spawnGroup(id, { pos, yaw: body.yaw, hold: { x: face.x, y: face.y, z: face.z } })) continue;
          dark.stand([id]);
        } else if (!enemies.spawnGroup(id, { pos, yaw: body.yaw })) continue;
        // The body on the floor and the one that gets up are the same one, in the same place and pose (as Kerrigan's).
        void npc.command('despawn', { npc: id });
      }
    }),
    // A shot or a blow on one of the standing dead starts it.
    events.on('enemy:hit', ({ id }) => {
      const group = enemies.list().find((e) => e.id === id)?.group ?? null;
      if (group !== null && dark.isStill(group)) dark.hit(group);
    }),
    events.on('signals:hale', ({ state, silent }) => hale(state, silent)),
    events.on('relay:state', ({ state }) => {
      relayHasMina = state !== 'skybridge';
    }),
    events.on('level:reset', () => {
      relayHasMina = false;
    }),
    // A death cancels the talk: the checkpoint starts it over, and the door stays shut.
    events.on('player:died', () => {
      dead = true;
      stopCall();
      talkWaiting = false;
    }),
    events.on('sequence:ended', ({ id }) => {
      if (dead) return;
      if (id === 'hale_door_talk') events.emit('signals:hale_talk_over', {});
      if (id === 'hale_door_open') events.emit('signals:hale_opened', {});
    }),
    events.on('signals:duct_at', ({ at }) => {
      if (at && phonePost) phoneLook.set(at.x, at.y, at.z);
      if (!at) {
        duct?.stop(phonePost ? 0 : 0.6);
        duct = null;
      } else if (duct) duct.setPosition?.(at.x, at.y, at.z);
      else if (deps.isPlaying() && audio.hasSound('signalsDuctDrag')) {
        duct = audio.loop('signalsDuctDrag', { bus: 'sfx', position: v(at), gain: 1.5, reverb: 0.5, occlude: false, refDistance: 4, offset: 0 });
      }
    }),
  ];
  let waved = 0;

  const playCall = async (line: CallLine): Promise<void> => {
    const response = { id: line === UNHEARD_CALL ? 'sig_okafor_medbay' : `sig_call_0${line}` };
    call = response;
    const opts: SignalsSayOptions = line === UNHEARD_CALL
      ? { channel: ROOM_CHANNEL }
      : { channel: BOARD_CHANNEL, handset: 'speaker', at: () => BOARD_SPEAKER };
    const reason = await say(response.id, opts)?.done;
    if (call !== response) return;
    if (line === 7 && reason === 'finished') {
      response.id = 'sig_call_07_elias';
      await say(response.id, opts)?.done;
      if (call !== response) return;
    }
    call = null;
    events.emit('signals:call_done', { line });
  };

  const hale = (state: SignalsRestorePayload['hale'], silent: boolean): void => {
    bridgeStage = state;
    callPending = silent && state === 'open' && !relayHasMina;
    const current = () => bridgeStage === state && !relayHasMina && !dead;
    if (silent && state !== 'shut') {
      // Restore at the same end as the player. The gallery may have taken over by this frame.
      after(0.05, () => {
        if (!current()) return;
        put('mina', state === 'talk' ? 'signals_bridge_mina' : 'bridge_mina', { instant: true });
        put('giles', state === 'talk' ? 'signals_bridge_giles' : 'bridge_giles_panel', { instant: true });
        if (state === 'open') void npc.command('npcFollow', { npc: 'giles', target: 'player' });
      });
      if (state === 'talk') after(1.2, () => {
        if (current()) deps.startSequence('hale_door_talk');
      });
    } else if (silent) {
      if (step === 'powered') {
        after(0.05, () => { if (current()) put('mina', 'signals_mina_desk', { instant: true }); });
        after(0.5, () => { if (current()) minaFollows(); });
      }
    } else {
      talkWaiting = state === 'talk';
      if (state === 'open') deps.startSequence('hale_door_open');
    }
  };

  const aisle = deps.anchor('signals_giles_wait')?.pos;
  const aislePost = aisle ? { at: aisle, holdFire: true } : null;
  return {
    update(dt) {
      stepT += dt;
      if (breath && (breath.left -= dt) <= 0) {
        sound(breath.sound, eliasAt(), { gain: breath.gain, refDistance: 5.5, rate: 0.91, occlude: false });
        void say(breath.caption, { channel: ELIAS_CHANNEL, at: eliasAt });
        breath.left = 5.6;
      }
      // A skip can release the lock while the player is still at the far end of the bridge.
      if (callPending && !dead && !relayHasMina && player.feet().z < -94.5) {
        callPending = false;
        deps.startSequence('relay_overhear');
      }
      // Cover the entrance instead of following onto the fallen staff in the patch aisle.
      const atBoard = step === 'calls' && player.feet().z < -78 && deps.room() === 'E02_signals_exchange';
      giles.post(phonePost ?? (atBoard ? aislePost : post));
      // Mina is dressed once the stitching is done, finished or skipped. Told every step, since a load or a streamed model
      // can give her a new body at any time (ep03-rootworks-to-relay, plate 08).
      npc.bandage?.('mina', signalsStepIndex(step) >= signalsStepIndex('friend'));
      for (const p of pending) p.left -= dt;
      const due = pending.filter((p) => p.left <= 0);
      if (due.length > 0) {
        pending = pending.filter((p) => p.left > 0);
        for (const p of due) p.fn();
      }
      const armed = deps.flags()[SIGNALS_PISTOL_FLAG] === true && deps.flags()[SIGNALS_PISTOL_DOWN_FLAG] !== true;
      const rounds = armed ? deps.rounds() : null;
      const hurt = player.health() < HURT_AT;
      const now = `${rounds} ${hurt}`;
      if (now !== lastRounds) {
        lastRounds = now;
        events.emit('signals:rounds', { rounds, hurt });
      }
      if (step === 'friend' && finishing >= 0) {
        finishing += dt;
        const e = elias();
        const g = giles.position();
        const spot = deps.anchor('signals_giles_finish')?.pos;
        const there = spot ? Math.hypot(g.x - spot.x, g.z - spot.z) < 1 : true;
        if (e && (there || finishing > 5)) {
          const at = { x: e.position.x, y: e.position.y + 1.25, z: e.position.z };
          giles.fireAt(at, 3);
          finishing = -1;
          after(0.75, () => {
            const still = elias();
            if (still) enemies.finish(still.id, { x: g.x, y: g.y + 1.4, z: g.z });
          });
        }
      }
      if (darkOn && step === 'breakers') {
        // The standing dead (D8 revised): who starts now, lit, near, kept waiting or shot.
        const risen = [];
        for (const e of enemies.list()) {
          if (e.group === null || !dark.isStill(e.group)) continue;
          if (!e.alive) dark.forget(e.group);
          else risen.push({ id: e.group, feet: { x: e.position.x, y: e.position.y, z: e.position.z } });
        }
        const f = player.feet();
        const room = deps.room();
        const starts = dark.update(dt, risen, {
          player: { x: f.x, y: f.y, z: f.z },
          entered: room !== null && DARK_ROOMS.includes(room),
          beams: { player: player.beam(), giles: giles.beam() },
          blocked: deps.blocked,
        });
        for (const s of starts) rouse(s.id, s.why);
      }
      for (const [group, left] of rousing) {
        if (left - dt > 0) rousing.set(group, left - dt);
        else {
          rousing.delete(group);
          enemies.hold(group, null, DARK_CHARGE);
        }
      }
      if (step === 'powered') leaving();
      if (talkWaiting && deps.flags()[SIGNALS_PISTOL_DOWN_FLAG] === true) {
        talkWaiting = false;
        deps.startSequence('hale_door_talk');
      }
    },
    dispose() {
      scene++;
      dark.reset();
      rousing.clear();
      stopPhone();
      giles.post(null);
      pending = [];
      stopCall();
      stopTalk();
      duct?.stop(0);
      duct = null;
      for (const off of offs) off();
    },
  };
}

/** Every line of the wing's own talks, stopped together when the scene moves on. */
const TALK: readonly string[] = [
  'sig_okafor_knock', 'sig_giles_pistol', 'sig_okafor_pistol', 'sig_giles_pistol_02', 'sig_giles_watch', 'sig_mina_01', 'sig_mina_02',
  'sig_mina_s1', 'sig_mina_s2', 'sig_mina_s3', 'sig_mina_s4', 'sig_mina_s5', 'sig_okafor_hold', 'sig_elias_01', 'sig_elias_02', 'sig_elias_wave_01', 'sig_elias_wave_02',
  'sig_elias_s1', 'sig_elias_s2', 'sig_elias_cough', 'sig_elias_breath_01', 'sig_elias_breath_02', 'sig_elias_breath_03', 'sig_elias_exhale', 'sig_elias_chair', 'sig_okafor_side', 'sig_okafor_elias', 'sig_okafor_friend',
  'sig_okafor_fine', 'sig_mina_s6', 'sig_mina_panic', 'sig_giles_run',
];
