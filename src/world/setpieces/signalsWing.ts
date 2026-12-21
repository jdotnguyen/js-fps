import * as THREE from 'three';
import type { P3 } from '../../ai/nav.ts';
import { BREAKERS, CALL_LINES, FriendFight, OFFICE_RISE_LIMIT, OPERATOR_CHANGES, OperatorWatch, pickWave, SignalsProgress, signalsStepIndex, waitingDoorShut, type BreakerId, type CallLine, type SignalsStep } from './signalsWing/steps.ts';
import type { SetPiece, SetPieceActors, SetPieceInstance } from './types.ts';

/**
 * The Signals wing (openspec ep03-left-outside D1, ep03-rootworks-to-relay D5): on the way from the north airlock to the
 * bridge. The held calls, the operator who turns round, Mina knocking at the waiting room glass, Elias, the one local
 * transfer and its dark crossing to the front office's bridge door, and Giles's work on Hale's door at the far end of the
 * bridge. The order and the rules are in
 * `signalsWing/steps.ts`; this runs them in the level and says what has changed, and `src/app/signalsWiring.ts` answers with
 * the people, the voices, the doors and the risen staff.
 */

/** What the wing is put back to. */
export interface SignalsRestorePayload {
  step: SignalsStep;
  /** Hale's door: shut with the talk still to come, the talk starting over on the bridge, or open with no talk. */
  hale: 'shut' | 'talk' | 'open';
  /** The player is outside the wing with the dome cleared, and the side door is the way in (`signals:way`). Absent: not. */
  way?: boolean;
  /** Inside the relay already. The bridge objective ends here, even when the entry trigger cannot fire again. */
  crossed?: boolean;
}

declare module '../../core/events.ts' {
  interface EventMap {
    /** The player came into the Signals hall (its trigger). */
    'signals:phone_pose': { time: number };
    'signals:phone': { cue: 'ring' | 'music' | 'impact' | 'stop' };
    'signals:entered': Record<string, never>;
    /** The player came into the waiting room (its trigger). */
    'signals:patient_seen': Record<string, never>;
    /** The player stepped into the front office (its trigger): in the dark, some of the lying dead get up behind him. */
    'signals:office_entered': Record<string, never>;
    /** The player reached the front office's bridge door (its trigger): in the dark, the transfer completes. */
    'signals:office_exit': Record<string, never>;
    'signals:step': { step: SignalsStep; silent: boolean };
    'signals:restore': SignalsRestorePayload;
    /**
     * The door into the wing is the player's way on (its objective, D13): `shown` once Giles and Okafor are together in the
     * north airlock (`cp_skybridge_airlock`, ep03-rootworks-to-relay D5), and on every restore, which says it again
     * whatever the save held, true only from the airlock to the hall.
     */
    'signals:way': { shown: boolean };
    'signals:crossed': Record<string, never>;
    /** Play a held line from the board's speaker (cutting off the one before), and its answer that it is over. */
    'signals:call': { line: CallLine };
    'signals:call_done': { line: CallLine };
    /** How many of the board's seven lines are patched (the objectives end on the sixth, D13). */
    'signals:patched': { count: number };
    /** The operator as he is now: `changes` of the four are made (D4). Sent only while nobody can see him, or on a restore. */
    'signals:operator': { changes: number };
    'signals:door': { id: string; state: 'open' | 'closed' | 'locked' };
    'signals:knock': { at: P3 };
    /** The stitching screen is wanted, and how it ended (finished and skipped are the same). */
    'signals:stitch': Record<string, never>;
    'signals:stitched': Record<string, never>;
    /** Rounds left in Okafor's pistol (null: he has none). */
    'signals:rounds': { rounds: number | null; hurt?: boolean };
    /** Giles has to end the fight with Elias. */
    'signals:finish': Record<string, never>;
    'signals:friend_dead': Record<string, never>;
    /** The lines after Elias's death are over: the transfer can be engaged. */
    'signals:aftermath_over': Record<string, never>;
    /**
     * These get up now (NPC ids; their spawn groups have the same names). `stand`: on their feet at once, unseen in the
     * dark, and still until a light finds them, the player comes near or keeps them waiting (D8 revised, `darkRisen.ts`).
     */
    'signals:wake': { ids: readonly string[]; stand?: boolean };
    /** One of those standing in the dark starts at the player, and why: lit, near, kept waiting, hit, or the power back. */
    'signals:risen': { id: string; why: 'lit' | 'near' | 'waited' | 'hit' | 'power' };
    /** The bridge has its power back. */
    'signals:power': { instant: boolean };
    /** Hale's door, at the far end of the bridge. */
    'signals:hale': { state: SignalsRestorePayload['hale']; silent: boolean };
    /** The talk at Hale's door is over, however it ended. */
    'signals:hale_talk_over': Record<string, never>;
    /** Giles has the lock: the door opens now. */
    'signals:hale_opened': Record<string, never>;
    /** Something drags itself along the duct over the bridge: start it, where it is now, and over. */
    'signals:duct_start': Record<string, never>;
    'signals:duct_at': { at: P3 | null };
    /** The bent vent by Hale's door: shut, or hanging open. */
    'signals:vent': { open: boolean };
    /**
     * The wing's lamps (D8 revised): out from the hall breaker until the power is back. `silent`: a restore or a step
     * reached, not the breaker's surge; only the surge starts the flashlight scene.
     */
    'signals:dark': { dark: boolean; silent: boolean };
    'signals:beam_return': Record<string, never>;
    /** The flashlight scene after the hall breaker is over (its sequence's last step): the dark Exchange's risen can come. */
    'signals:dark_ready': Record<string, never>;
  }
}

const EXCHANGE = 'E02_signals_exchange';
const WING_ROOMS: readonly string[] = ['E01_signals_hall', EXCHANGE, 'E03_front_office', 'E04_waiting_room'];
const OPERATOR = 'signals_operator';
const CHAIR = 'signals_op_chair';
/** The staff who lie dead in the wing until the transfer. */
export const SIGNALS_STAFF: readonly string[] = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `signals_staff_${n}`);
/**
 * On their feet in the dark Exchange once the transfer's surge has put the lamps out (D8 revised): the operator and the
 * Exchange's own dead. The front office's three stay down until the player comes in there on the crossing.
 */
export const DARK_STANDING: readonly string[] = [OPERATOR, ...[1, 2, 3, 4, 8].map((n) => `signals_staff_${n}`)];

const DOOR_WAITING = 'D_E02_E04';
/** The front office's door onto the bridge (its id is the old airlock door's). */
const DOOR_BRIDGE = 'D_B01E_B01';
const DOOR_HALE = 'D_B01_H01';
/** The waiting room's floor (x -14..-6, z -78..-70): with the player in there its door never shuts on him. */
export const inWaitingRoom = (feet: Readonly<{ x: number; z: number }>): boolean => feet.x < -6.3 && feet.x > -14 && feet.z > -78 && feet.z < -70;

/** The chair's turn from facing its desk after each change (degrees): head tilted, turned a little, turned to the board, eyes open. */
export const OPERATOR_TURN: readonly number[] = [0, 0, 38, 180, 180];
/** A call that never answers (no speech in this build) is over after this long. */
const CALL_LIMIT_S = 20;
const AFTERMATH_LIMIT_S = 30;
/** The talk at Hale's door can never hold it shut longer than this. */
export const HALE_TALK_LIMIT_S = 150;
const HALE_OPEN_LIMIT_S = 12;
const KNOCK_EVERY_S = 6.5;
const FRIEND_LAST_RESORT_S = 9;
/** The drag overhead: from the Signals end of the bridge to the gallery. */
export const DUCT = { from: -78.5, to: -97.0, x: 4.0, y: 36.2, seconds: 9 } as const;

const LIGHTS = {
  wing: ['signals_hall_l0', 'signals_ex_board', 'signals_ex_desk', 'signals_ex_west', 'signals_office_l0', 'signals_office_l1'],
  exchange: ['signals_ex_desk', 'signals_ex_west', 'signals_hall_l0'],
  /** Mina's, left as authored until the transfer's surge puts them out with the rest. */
  waiting: ['signals_wait_l0', 'signals_wait_l1', 'signals_wait_glass'],
  bridge: ['skybridge_spine_0', 'skybridge_spine_1', 'skybridge_spine_2'],
} as const;
const DIM = 0.62;
/** The hall breaker's surge: the lamps die over this long before they go out. */
const SURGE_S = 0.45;
/** Should the flashlight scene never say it is over, it counts as over after this long, and the standing dead can start. */
export const DARK_SCENE_LIMIT_S = 20;
const BRIDGE_DARK = 0.16;

const DUST = 70;

/** Against the blue glass even a small point reads as a white square up close. */
function bridgeDustMap(): THREE.DataTexture {
  const size = 16;
  const pixels = new Uint8Array(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      pixels[4 * (y * size + x) + 3] = 255 * Math.max(0, 1 - r * r) ** 2;
    }
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const signalsWing: SetPiece = {
  id: 'signals_wing',
  attach(level) {
    if (level.id === 'mina_morning') return null;
    const exchange = level.roomGroup(EXCHANGE);
    if (!exchange) return null;
    const { events } = level;
    const seat = level.anchor?.('signals_op_seat') ?? null;
    // The knock comes from Mina's hand on the glass beside the board (plate 07), or the door's side when there is no glass.
    const knockAt = level.anchor?.('signals_mina_glass') ?? level.anchor?.('signals_waiting_door') ?? null;

    const progress = new SignalsProgress();
    const operator = new OperatorWatch();
    const fight = new FriendFight();
    let actors: SetPieceActors | null = null;
    const lying = new Set<string>(SIGNALS_STAFF);
    let operatorLies = true;
    let officeEntered = false;
    let officeRises = 0;
    let playing: CallLine | null = null;
    let playingT = 0;
    let knockT = 0;
    let stepT = 0;
    let rounds: number | null = null;
    let hurt = false;
    let finishT = -1;
    let flickerT = 0;
    /** The hall breaker's surge, then the flashlight scene: seconds since the lamps went, or -1 when the scene is over. */
    let surgeT = 0;
    let darkT = -1;
    let waitingShut: boolean | null = null;
    let hale: SignalsRestorePayload['hale'] = 'shut';
    let releaseLeft = 0;
    let haleOpen = false;
    let ductT = -1;
    let disposed = false;

    // Dust shaken off the bridge's ribs under whatever passes over them: points, so no light or shadow of their own.
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(DUST * 3).fill(-999);
    const dustFall = new Float32Array(DUST);
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({ color: 0xb9c2c4, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false });
    const bridgeDust = dustMat.clone();
    bridgeDust.map = bridgeDustMap();
    const dust = new THREE.Points(dustGeo, dustMat);
    dust.frustumCulled = false;
    dust.visible = false;
    const stage = level.stageGroup?.() ?? null;
    stage?.add(dust);
    let dustNext = 0;
    let dustOwed = 0;
    let dustLeft = 0;
    const clearDust = () => {
      dustLeft = dustOwed = dustNext = 0;
      dustPos.fill(-999);
      dust.visible = false;
      dust.material = dustMat;
    };

    const board = (): void => {
      events.emit('signals:board', { lit: CALL_LINES.filter((l) => progress.lineLit(l)), patched: [...progress.patched], playing });
      events.emit('signals:patched', { count: progress.patched.size });
    };
    const people = (): void => {
      events.emit('signals:people', { mina: progress.step === 'patient', elias: progress.step === 'patient' });
    };
    /** Whether the transfer can be engaged now. */
    const arm = (): void => {
      events.emit('signals:breakers', { armed: progress.step === 'breakers', open: BREAKERS.filter((id) => progress.breakerOpen(id)) });
    };
    const breakers = (instant: boolean): void => {
      arm();
      for (const id of BREAKERS) events.emit('signals:breaker', { id, thrown: progress.thrown.has(id), instant });
    };
    const doors = (feet: Readonly<P3> | null): void => {
      const shut = waitingDoorShut(progress.step);
      // Never shut on the player: with him in the waiting room it stays open until he has left.
      const want = shut && !(feet && progress.step === 'breakers' && inWaitingRoom(feet));
      if (want === waitingShut) return;
      waitingShut = want;
      events.emit('signals:door', { id: DOOR_WAITING, state: want ? 'locked' : progress.step === 'knocking' ? 'closed' : 'open' });
    };
    const lights = (): void => {
      const on = progress.step === 'powered';
      for (const id of LIGHTS.bridge) level.setLight?.(id, 'steady', undefined, on ? 1 : BRIDGE_DARK);
      // The dark (D8 revised): every lamp of the wing switched to off, never hidden, so the count of lights stays as it is
      // (render-lighting), as the Conservatory's blackout does. The surge first makes them die for a moment.
      // The rooms' ambient goes dark with them, or the room's fill would still show every face.
      for (const room of WING_ROOMS) level.setAmbient?.(room, progress.dark ? 'dark' : null);
      if (progress.dark) {
        for (const id of [...LIGHTS.wing, ...LIGHTS.waiting]) level.setLight?.(id, surgeT > 0 ? 'dying' : 'off');
        return;
      }
      const power = on ? 1 : signalsStepIndex(progress.step) >= signalsStepIndex('breakers') ? DIM * 0.8 : DIM;
      for (const id of LIGHTS.wing) level.setLight?.(id, flickerT > 0 && (LIGHTS.exchange as readonly string[]).includes(id) ? 'flicker' : 'steady', undefined, id === 'signals_ex_board' ? 1 : power);
      for (const id of LIGHTS.waiting) level.setLight?.(id, 'steady');
    };
    const turnChair = (): void => {
      if (seat) level.setPropTransform?.(CHAIR, seat.pos, seat.yaw + THREE.MathUtils.degToRad(OPERATOR_TURN[operator.changes]!));
    };
    const showOperator = (): void => {
      turnChair();
      events.emit('signals:operator', { changes: operator.changes });
    };
    const checkpoint = (id: string, label: string): void => events.emit('checkpoint:reached', { id, label });

    const setHale = (state: SignalsRestorePayload['hale'], silent: boolean): void => {
      hale = state;
      // The lock sequence spends the remainder of the conversation's deadline.
      releaseLeft = state === 'talk' ? HALE_TALK_LIMIT_S : Math.min(releaseLeft, HALE_OPEN_LIMIT_S);
      if (state !== 'talk' && ductT >= 0) {
        stopDuct();
        clearDust();
      }
      haleOpen = state === 'open' && silent;
      events.emit('signals:door', { id: DOOR_HALE, state: haleOpen ? 'closed' : 'locked' });
      events.emit('signals:hale', { state, silent });
    };
    const openHale = (): void => {
      if (hale !== 'open' || haleOpen) return;
      haleOpen = true;
      events.emit('signals:door', { id: DOOR_HALE, state: 'open' });
      checkpoint('cp_relay_door', 'Ocean Glass Skybridge · Hale\'s Door');
    };
    const stopDuct = (): void => {
      if (ductT < 0) return;
      ductT = -1;
      events.emit('signals:duct_at', { at: null });
    };

    /** Everything that follows the step, on reaching it or on a restore. */
    const entered = (silent: boolean): void => {
      stepT = 0;
      knockT = 1.2;
      const { step } = progress;
      board();
      people();
      breakers(silent);
      doors(null);
      surgeT = 0;
      darkT = -1;
      officeEntered = false;
      officeRises = 0;
      lights();
      events.emit('signals:dark', { dark: progress.dark, silent: true });
      events.emit('signals:step', { step, silent });
      if (step === 'friend') {
        fight.reset();
        finishT = -1;
      }
      if (step === 'powered') {
        events.emit('signals:door', { id: DOOR_BRIDGE, state: silent ? 'closed' : 'open' });
        events.emit('signals:vent', { open: true });
        events.emit('signals:power', { instant: silent });
      } else {
        events.emit('signals:door', { id: DOOR_BRIDGE, state: 'locked' });
        events.emit('signals:vent', { open: false });
      }
    };

    /** The transfer's surge is over and every lamp is out: the Exchange's dead are on their feet, unseen. */
    const stand = (): void => {
      const ids = DARK_STANDING.filter((id) => (id === OPERATOR ? operatorLies : lying.has(id)));
      operatorLies = false;
      for (const id of ids) lying.delete(id);
      if (ids.length > 0) events.emit('signals:wake', { ids, stand: true });
    };
    /** On the crossing, into the front office: the nearest of those still lying out of sight get up behind him. */
    const wake = (player: Readonly<P3>): void => {
      const at = [...lying].flatMap((id) => {
        const p = actors?.feet(id);
        // The origin is at the boots. A prone hand can be over two metres away.
        return p ? [{ id, x: p.x, z: p.z, inView: level.onScreen?.({ x: p.x, y: p.y + 0.4, z: p.z }, 2.3) ?? true }] : [];
      });
      const ids = pickWave(at, player, OFFICE_RISE_LIMIT - officeRises);
      if (!ids.length) return;
      for (const id of ids) lying.delete(id);
      officeRises += ids.length;
      events.emit('signals:wake', { ids });
    };

    // Armed on the safe side. A hall crossing can span the whole approach in one update.
    let phoneArmed = false;
    let phoneTime = -1;
    const settlePhone = (broken: boolean) => {
      if (phoneTime >= 0) {
        events.emit('signals:phone', { cue: 'stop' });
        events.emit('signals:duct_at', { at: null });
        clearDust();
      }
      phoneTime = -1;
      phoneArmed = false;
      events.emit('signals:phone_pose', { time: broken ? 10 : -1 });
    };
    const ring = () => {
      if (!phoneArmed) return;
      phoneArmed = false;
      phoneTime = 0;
      events.emit('signals:phone', { cue: 'ring' });
    };
    const updatePhone = (dt: number): P3 | null => {
      if (phoneTime < 0 || dt <= 0) return null;
      const prev = phoneTime;
      phoneTime += dt;
      events.emit('signals:phone_pose', { time: phoneTime });
      if (prev < 0.62 && phoneTime >= 0.62) events.emit('signals:phone', { cue: 'music' });
      if (prev < 2.25 && phoneTime >= 2.25) {
        events.emit('signals:duct_at', { at: null });
        events.emit('signals:phone', { cue: 'impact' });
      }
      if (phoneTime >= 4.5) settlePhone(true);
      if (phoneTime < 1 || phoneTime >= 2.25) return null;
      const at = { x: 1.42 - 2.48 * (phoneTime - 1) / 1.25, y: 34.6, z: -73.3 };
      dustLeft = 2;
      events.emit('signals:duct_at', { at });
      return at;
    };

    const restore = (p: SignalsRestorePayload): void => {
      settlePhone(p.step !== 'sealed');
      phoneArmed = p.way === true && p.step === 'sealed';
      progress.restore(p.step);
      operator.reset(signalsStepIndex(p.step) > signalsStepIndex('calls') ? OPERATOR_CHANGES : 0);
      lying.clear();
      for (const id of SIGNALS_STAFF) lying.add(id);
      operatorLies = true;
      playing = null;
      flickerT = 0;
      waitingShut = null;
      rounds = null;
      finishT = -1;
      clearDust();
      stopDuct();
      showOperator();
      entered(true);
      setHale(p.hale, true);
      events.emit('signals:way', { shown: p.way === true });
      if (p.crossed) events.emit('signals:crossed', {});
    };

    const offs = [
      // The north threshold saves before the phone can ring.
      events.on('checkpoint:reached', ({ id }) => {
        if (id === 'cp_skybridge_airlock' && progress.step === 'sealed') {
          phoneArmed = true;
          events.emit('signals:way', { shown: true });
        }
      }),
      events.on('relay:gallery_entered', () => events.emit('signals:crossed', {})),
      events.on('signals:entered', () => {
        if (!progress.enterWing()) return;
        ring();
        entered(false);
        checkpoint('cp_signals_entry', 'Signals Exchange');
      }),
      events.on('signals:use', ({ what, id }) => {
        if (what === 'line') {
          const line = id as CallLine;
          if (!progress.patch(line)) return;
          if (phoneTime >= 0) settlePhone(true);
          playing = line;
          playingT = 0;
          board();
          events.emit('signals:call', { line });
        } else if (what === 'mina') {
          if (!progress.startStitching()) return;
          entered(false);
          events.emit('signals:stitch', {});
        } else if (what === 'breaker') {
          // Early, repeated or out of turn: nothing happens and the task in hand stays as it is.
          if (!progress.throwBreaker(id as BreakerId)) return;
          events.emit('signals:breaker', { id: String(id), thrown: true });
          arm();
          // Its surge puts out every lamp in the wing; nobody gets up until the flashlight scene is over (D8 revised).
          surgeT = SURGE_S;
          darkT = 0;
          lights();
          events.emit('signals:dark', { dark: true, silent: false });
        }
      }),
      // Triggers run before the frame's feet arrive. Arm once, then look for safe openings during the crossing.
      events.on('signals:office_entered', () => {
        if (progress.dark) officeEntered = true;
      }),
      events.on('signals:office_exit', () => {
        if (!progress.reachExit()) return;
        flickerT = 1.4;
        entered(false);
        checkpoint('cp_signals_powered', 'Signals Exchange · Front Office');
      }),
      // The scene is over: the standing dead can start (the wiring runs `darkRisen.ts` from here).
      events.on('signals:dark_ready', () => {
        darkT = -1;
      }),
      events.on('signals:call_done', ({ line }) => {
        if (playing !== line) return;
        playing = null;
        if (progress.lastCallOver()) entered(false);
        else board();
      }),
      events.on('signals:patient_seen', () => {
        if (!progress.findPatient()) return;
        entered(false);
        checkpoint('cp_signals_patient', 'Signals Exchange · Waiting Room');
      }),
      events.on('signals:stitched', () => {
        if (!progress.stitched()) return;
        entered(false);
        checkpoint('cp_signals_friend', 'Signals Exchange · Waiting Room');
      }),
      events.on('signals:rounds', (e) => {
        rounds = e.rounds;
        hurt = e.hurt === true;
      }),
      events.on('signals:friend_dead', () => {
        if (!progress.friendDead()) return;
        entered(false);
        checkpoint('cp_signals_breakers', 'Signals Exchange · Breakers');
      }),
      events.on('signals:aftermath_over', () => {
        if (progress.startBreakers()) entered(false);
      }),
      events.on('relay:skybridge_entered', () => {
        if (progress.step === 'powered' && hale === 'shut') setHale('talk', false);
      }),
      events.on('signals:hale_talk_over', () => {
        if (hale === 'talk') setHale('open', false);
      }),
      events.on('signals:hale_opened', openHale),
      events.on('signals:duct_start', () => {
        if (hale !== 'talk' || ductT >= 0) return;
        ductT = 0;
        dust.material = bridgeDust;
        dustLeft = DUCT.seconds + 3;
      }),
      events.on('signals:restore', restore),
      events.on('level:reset', () => restore({ step: 'sealed', hale: 'shut' })),
    ];

    const updateDust = (dt: number, at: P3 | null): void => {
      if (dustLeft <= 0) return;
      dustLeft -= dt;
      dust.visible = dustLeft > 0;
      if (dust.material === bridgeDust) bridgeDust.opacity = 0.46 * Math.min(1, Math.max(0, dustLeft));
      if (at) {
        dustOwed += dt * 16;
        while (dustOwed >= 1) {
          dustOwed--;
          const i = dustNext++ % DUST;
          dustPos[i * 3] = at.x + (Math.random() - 0.5) * 1.5;
          dustPos[i * 3 + 1] = at.y - 0.25;
          dustPos[i * 3 + 2] = at.z + (Math.random() - 0.5) * 1.6;
          dustFall[i] = 0.5 + Math.random() * 0.7;
        }
      }
      for (let i = 0; i < DUST; i++) {
        const y = dustPos[i * 3 + 1]!;
        if (y > 32) dustPos[i * 3 + 1] = y - dustFall[i]! * dt;
        else dustPos[i * 3 + 1] = -999;
      }
      dustGeo.attributes['position']!.needsUpdate = true;
    };

    const instance: SetPieceInstance = {
      setActors(a) {
        actors = a;
      },
      update(rawDt, playerFeet) {
        if (disposed) return;
        const dt = Math.min(Math.max(rawDt, 0), 0.1);
        stepT += dt;
        if (flickerT > 0) {
          flickerT -= dt;
          if (flickerT <= 0) lights();
        }
        if (surgeT > 0) {
          surgeT -= dt;
          if (surgeT <= 0) {
            lights();
            // Out with the lamps and the dead beam: nobody can see them get up.
            if (progress.dark) stand();
          }
        }
        if (darkT >= 0) {
          darkT += dt;
          if (darkT > DARK_SCENE_LIMIT_S && progress.dark) events.emit('signals:dark_ready', {});
        }
        if (dt > 0 && officeEntered && progress.dark && surgeT <= 0 && darkT < 0 && officeRises < OFFICE_RISE_LIMIT && playerFeet) {
          wake(actors?.playerFeet?.() ?? playerFeet);
        }
        doors(playerFeet ?? null);
        const { step } = progress;

        // The operator (D4): only out of the player's sight, and never spent before he has been seen. Past the calls what is
        // still owed is made as soon as nobody looks, so he always faces the board when he gets up.
        if (seat && step !== 'sealed' && operatorLies && operator.changes < OPERATOR_CHANGES) {
          const head = { x: seat.pos.x, y: seat.pos.y + 1.15, z: seat.pos.z };
          const onScreen = level.onScreen?.(head, 0.75) ?? false;
          const noticed = onScreen && (level.seen?.(head, 0.35) ?? false);
          if (operator.update(dt, onScreen, progress.patched.size, noticed) !== null) showOperator();
          else if (signalsStepIndex(step) >= signalsStepIndex('patient') && !onScreen) {
            operator.reset(OPERATOR_CHANGES);
            showOperator();
          }
        }

        if (playing !== null) {
          playingT += dt;
          if (playingT > CALL_LIMIT_S) events.emit('signals:call_done', { line: playing });
        }
        if (step === 'knocking' && knockAt) {
          knockT -= dt;
          if (knockT <= 0) {
            knockT = KNOCK_EVERY_S;
            events.emit('signals:knock', { at: { x: knockAt.pos.x, y: knockAt.pos.y + 1.45, z: knockAt.pos.z } });
          }
        }
        if (step === 'friend') {
          if (finishT < 0 && fight.update(dt, rounds, hurt)) {
            finishT = 0;
            events.emit('signals:finish', {});
          } else if (finishT >= 0) {
            finishT += dt;
            if (finishT > FRIEND_LAST_RESORT_S) events.emit('signals:friend_dead', {});
          }
        }
        if (step === 'aftermath' && stepT > AFTERMATH_LIMIT_S) events.emit('signals:aftermath_over', {});

        // Reserve time to show the release even if the conversation never finishes.
        if (hale !== 'shut' && !haleOpen) {
          releaseLeft -= dt;
          if (hale === 'talk' && releaseLeft <= HALE_OPEN_LIMIT_S) events.emit('signals:hale_talk_over', {});
          if (releaseLeft <= 1e-6) openHale();
        }
        if (phoneArmed && playerFeet && playerFeet.x < 3.4 && playerFeet.z < -70 && playerFeet.z > -74) ring();
        let ductAt: P3 | null = updatePhone(dt);
        if (ductT >= 0) {
          ductT += dt;
          const k = ductT / DUCT.seconds;
          if (k >= 1) stopDuct();
          else {
            // Hauled along in pulls, not slid.
            const pull = k + Math.sin(k * Math.PI * 2 * 6) * 0.012;
            ductAt = { x: DUCT.x, y: DUCT.y, z: DUCT.from + (DUCT.to - DUCT.from) * Math.min(1, Math.max(0, pull)) };
            events.emit('signals:duct_at', { at: ductAt });
          }
        }
        updateDust(dt, ductAt);
      },
      reset() {
        restore({ step: 'sealed', hale: 'shut' });
      },
      dispose() {
        disposed = true;
        settlePhone(false);
        stopDuct();
        for (const off of offs) off();
        stage?.remove(dust);
        dustGeo.dispose();
        dustMat.dispose();
        bridgeDust.map?.dispose();
        bridgeDust.dispose();
        actors = null;
      },
    };
    return instance;
  },
};
