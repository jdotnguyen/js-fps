import * as THREE from 'three';
import type { Interactions } from '../../../actors/interaction.ts';
import { PLAYER_TUNING, type Player } from '../../../actors/player.ts';
import type { NpcDirector } from '../../../ai/npcs.ts';
import type { SoundName } from '../../../audio/sounds.ts';
import type { EventBus } from '../../../core/events.ts';
import type { SpeechManager } from '../../../dialogue/speech.ts';
import type { Game } from '../../../game/game.ts';
import { firstUse, readyToSeparate, returnChanges, seedVisit, stageOf, storyVisit, upperSection, type Visit } from '../../../game/upperDeck.ts';
import { wireUpperOpening } from '../../upperOpening.ts';
export { WATCH_MODELS } from '../../upperOpening.ts';
import { restorePoweredRoute, wireUpperHunt } from '../../upperHunt.ts';
import { wireUpperEnding } from '../../upperEnding.ts';
import { boothVisible } from '../../upperWindow.ts';
import { upperRifle } from '../../upperRifle.ts';
import type { Level } from '../../../world/level.ts';
import { wireStorage } from '../../upperStorage.ts';
import { wireUpperServices } from '../../upperServices.ts';
import type { SetPieceEnemies, SetPieceEnemy } from '../../../world/setpieces/types.ts';

declare module '../../../core/events.ts' {
  interface EventMap {
    'upper:stage': { stage: string };
  }
}

export type UpperCue = 'watch' | 'danny' | 'rise' | 'aftermath' | 'seat' | 'empty' | 'reveal' | 'laundry' | 'loss' | 'rail';

export interface UpperSession {
  camera: THREE.PerspectiveCamera;
  toast?(title: string, detail: string): void;
  score(cue: UpperCue): void;
  signal(stage: string): void;
  checkpoint(id: string, label: string): void;
  equipRifles(): void;
  rifleModel: THREE.Object3D | undefined;
  guardBones(id: string): import('../../../actors/humanoid.ts').Humanoid['bones'] | undefined;
  assistGuard(id: string, amount: number): void;
  visit: Visit;
  level: Level;
  npcs: NpcDirector;
  game: Game;
  events: EventBus;
  interactions: Interactions;
  player: Player;
  speech: SpeechManager;
  enemies: SetPieceEnemies;
  ensureAmmo?(weapon: 'pistol' | 'rifle', minimum: number): void;
  giveAmmo(amount: number): void;
  fade(value: number, duration: number): void;
  sound(name: SoundName, pos: THREE.Vector3, gain?: number, rate?: number): void;
}

const hallDoor = 'D_U06_U11';
const laundryDoor = 'D_U11_U12';
const serviceDoor = 'D_U09_U13';
const point = (x: number, z: number) => new THREE.Vector3(x, 4, z);
export const searchMarks = new Map([
  ['U07', 'u07_katie_locker'],
  ['U08', 'u08_katie_door'],
  ['U09', 'u06_katie_washroom'],
  ['U19', 'u19_katie_look'],
  ['U20', 'u06_katie_hall'],
  ['U24', 'u24_katie'],
  ['U25', 'u25_katie'],
  ['U26', 'u26_katie'],
]);

/** What Jay and Katie say over each keepsake, in order. The window cuts these off. */
const remarks: Record<string, string[]> = {
  ud_book: ['book', 'book_long', 'book_pages'],
  ud_ship: ['ship', 'ship_time', 'ship_four', 'ship_sleep', 'ship_here'],
};
/** What Jay tells Katie after the window. Katie listens while they walk. */
const sighting = ['saw_katie', 'saw_priya', 'saw_where', 'saw_booth', 'saw_dead', 'saw_is', 'saw_sure', 'saw_seat'];
const jayLines = new Set(['book_long', 'ship_time', 'ship_sleep', 'saw_priya', 'saw_booth', 'saw_is', 'saw_seat', 'anything', 'wait', 'jay', 'reply']);
const EARSHOT = 5;

/** Only the current section may own Katie, interactables or enemies. Switch between ticks. */
export function wireUpperDeck(input: Omit<UpperSession, 'signal' | 'checkpoint'> & { ending(): void; prepareCredits(): void }) {
  const { game, events, level, player, visit } = input;
  const o: UpperSession = {
    ...input,
    signal: stage => events.emit('upper:stage', { stage }),
    checkpoint: (id, label) => events.emit('checkpoint:reached', { id, label }),
  };
  const rifle = o.rifleModel ? upperRifle(o.rifleModel) : null;
  if (rifle) rifle.mount(level.roomGroup('U05')!);
  let current: { update(dt: number): void; dispose(): void; stage?(): string; target?(): SetPieceEnemy | null } | undefined;
  let section: ReturnType<typeof upperSection> | 'prototype' | 'review';
  let pending = false;
  let finished = false;
  let generation = 0;
  function reset(parting = false) {
    // On a fast walk the last question and reply can still be playing when
    // the Laundry door shuts. Queue the farewell behind them, without holding Jay.
    const line = parting ? input.speech.speaking()?.id : undefined;
    generation++;
    pending = finished = false;
    rifle?.stow();
    current?.dispose();
    current = undefined;
    if (!line?.startsWith('ud_saw_')) input.speech.stopChannel('ud_quarters');
  }
  function placeOnEntry() {
    if (!player.alive || finished || (current && !pending)) return;
    const parting = pending && section === 'quarters';
    const leavingOperations = pending && section === 'hunt';
    reset(parting);
    const f = game.flags;
    const fresh = !f.ud_visit;
    if (fresh) seedVisit(visit, f);
    rifle?.locker(!!f.ud_equipped, 0);
    if (fresh && f.ud_equipped) o.equipRifles();
    if (visit.startsWith('ud_quarters') || visit === 'ud_release' || visit === 'ud_services') f.ud_crew = true;
    section = visit === 'ud_armfight' ? 'prototype' : !storyVisit(visit) ? 'review' : upperSection(f);
    const run = generation;
    const advance = () => {
      if (generation !== run || pending || finished || !player.alive) return;
      if (section === 'ending') {
        finished = true;
        o.signal('complete');
        input.ending();
        return;
      }
      if (section === 'opening') f.ud_crew = true;
      pending = true;
    };
    const jump = fresh && section !== 'review' && section !== 'quarters' && visit !== 'ud_start';
    if (jump || section === 'prototype') {
      const cp = level.checkpointSpot('cp_' + visit)!;
      player.placeAtEye(cp.position, cp.yaw);
    }
    if (section === 'prototype') {
      current = { update() {}, dispose() {} };
    } else if (section === 'quarters' || section === 'review') {
      const quarters = wireQuarters(o, advance);
      current = quarters;
      quarters.start(fresh || !f.ud_residences);
    } else if (section === 'opening') current = wireUpperOpening(o, advance);
    else {
      level.setDoor(laundryDoor, 'locked');
      if (section === 'hunt') {
        // The door is already shut. Jay can reach the racks before the farewell ends.
        if (parting || (f.ud_farewell === false && !f.ud_defeated)) {
          const door = point(20, -13.7).setY(5.5);
          const lines = ['jay', 'stand', 'muster', 'reply', 'better'];
          void Promise.all(lines.map(id => {
            const local = jayLines.has(id);
            return o.speech.say('ud_' + id, { channel: 'ud_quarters', at: () => local ? player.body : door,
              ...(!local ? { through: 'wall' as const } : {}) }).done;
          })).then(results => {
            if (run === generation && results.every(r => r === 'finished')) f.ud_farewell = true;
          });
        }
        f.ud_key = true;
        for (const id of ['survive', 'finish']) delete f['obj:obj_ud_' + id];
        const storage = wireStorage(o, true, () => {}, () => {});
        storage.start();
        const hunt = wireUpperHunt(o, advance);
        const services = wireUpperServices(o);
        current = {
          stage: hunt.stage,
          update(dt) { storage.update(dt); services.update(dt); hunt.update(dt); },
          dispose() { storage.dispose(); services.dispose(); hunt.dispose(); },
        };
      } else {
        input.prepareCredits();
        if (!leavingOperations) restorePoweredRoute(o);
        current = wireUpperEnding(o, advance);
      }
    }
    if (jump && section !== 'opening') o.checkpoint('cp_' + visit, level.source.name ?? 'Upper Deck');
  }
  let awaitingRoom = false;
  const restoredEye = new THREE.Vector3();
  const off = events.on('game:restarted', () => {
    reset();
    awaitingRoom = true;
  });
  return {
    placeOnEntry,
    warmProp: rifle?.prop,
    stage: () => current?.stage?.() ?? section,
    update(dt: number) {
      if (finished || !player.alive) return;
      // The rendered room can still be the one where Jay died. Do not start
      // an encounter or take a new checkpoint there on the first restored tick.
      if (awaitingRoom && current) {
        const { x, y, z } = player.body;
        const room = level.roomAt(restoredEye.set(x, y + PLAYER_TUNING.eyeHeight, z));
        if (room && level.currentRoomId() !== room.data.id) return;
        awaitingRoom = false;
      }
      current?.update(dt);
      if (section === 'opening' && rifle) {
        const focus = o.interactions.focus;
        rifle.locker(!!game.flags.ud_equipped, focus?.target.id === 'ud_draw_rifles' ? focus.progress : 0);
      }
      if (rifle && game.flags.ud_equipped) rifle.update(o.npcs.actor('heins', false), current?.target?.() ?? null, dt, o);
    },
    dispose() { off(); reset(); rifle?.dispose(); },
  };
}

function wireQuarters(o: UpperSession, advance: () => void) {
  const { visit, level, game, player, speech, npcs, events, interactions, enemies } = o;
  const story = storyVisit(visit);
  const katie = () => npcs.actor('heins', false);
  const cleanup: (() => void)[] = [];
  const p = player.body;
  const close = (x: number, z: number) => Math.hypot(p.x - x, p.z - z);
  const atLounge = (room: string | null, radius: number) =>
    room === 'U19' || (room === 'U06' && p.y < 5 && close(36, 14) < radius);
  const stage = () => stageOf(game.flags);
  const signal = o.signal;
  const checkpoint = (id: string, label: string) => events.emit('checkpoint:reached', { id: 'cp_ud_' + id, label });
  const booth = level.anchor('ud_window_priya')!;
  const landing = level.anchor('ud_window_view')!;
  const say = (id: string) =>
    speech.say('ud_' + id, { channel: 'ud_quarters', at: jayLines.has(id) ? () => p : () => katie()?.position ?? null });
  let examining = false;
  let telling = false;
  const emptySeat = level.anchor('ud_window_seat_empty')!.pos.clone();
  let heldLook = 0;
  let seen = false;
  let focusing = false;
  let target: SetPieceEnemy | null = null;
  const goal = new THREE.Vector3(Infinity, 0, 0);
  let generation = 0;
  const crew: SetPieceEnemy[] = [];
  const services = story ? wireUpperServices(o, crew) : null;
  let sheltered = false;
  function clearCrew() {
    for (const actor of crew.splice(0)) if (actor.alive) actor.remove();
    sheltered = false;
  }
  function wake(id: string, x: number, z: number, resting = false) {
    if (game.flags['ud_' + id + '_dead'] || crew.some(e => e.id === 'ud_' + id)) return;
    const actor = enemies.spawn(resting ? 'playDead' : 'shambler', point(x, z), Math.PI, { id: 'ud_' + id });
    if (actor) {
      crew.push(actor);
      if (!resting) actor.hunt();
    }
  }
  const storage = wireStorage(o, story, () => {
    const at = level.anchor('u07_infected_rise')!.pos;
    wake('bunk', at.x, at.z);
  }, () => {
    signal('key');
    if (game.flags.ud_window) signal('return');
  });

  function disappear() {
    if (npcs.actor('priya', false)) void npcs.command('despawn', { npc: 'priya' });
  }
  function reset() {
    if (focusing) player.focusZoom = 1;
    focusing = false;
    generation++;
    examining = telling = false;
    goal.set(Infinity, 0, 0);
    seen = false;
    heldLook = 0;
    clearCrew();
    disappear();
    if (katie()) void npcs.command('despawn', { npc: 'heins' });
  }

  function start(first: boolean) {
    const flags = game.flags;
    const fresh = !story || first;
    flags.ud_residences = true;
    if (fresh) {
      delete flags.ud_window;
      delete flags.ud_saw_told;
      flags.ud_visit = visit;

      if (visit === 'ud_quarters_return' || visit === 'ud_release') flags.ud_jay_curtain = true;
      if (visit === 'ud_release') {
        returnChanges(flags);
        flags.ud_key = flags.ud_saw_told = true;
      }
      if (visit === 'ud_quarters' || visit === 'ud_release' || visit === 'ud_services') {
        const cp = level.checkpointSpot(visit === 'ud_quarters' ? 'cp_ud_crew' : 'cp_' + visit)!;
        player.placeAtEye(cp.position, cp.yaw);
      } else if (!story || visit === 'ud_quarters_return') {
        const a = visit === 'ud_quarters_return' ? landing : level.anchor(visit + '_view')!;
        player.placeAtEye(a.pos.clone().setY(a.pos.y + PLAYER_TUNING.eyeHeight), a.yaw);
      }
    }
    // Existing saves at the old paired release have already earned access.
    if (flags.ud_escaped || flags.ud_open) flags.ud_key = true;
    storage.start();
    if (visit === 'ud_bunks' || visit === 'ud_operations') return;
    if (!flags.ud_window) void npcs.command('spawn', { npc: 'priya', kind: 'priya', at: 'anchor:ud_window_priya', pose: 'sit_chair' });
    if (!story) return;
    const x = flags.ud_open || flags.ud_window || visit === 'ud_quarters_return' ? 20 : 56;
    // On the live walk she is already moving out of Security. Only restores and jumps need a spawn.
    if (!katie()) {
      const kitchen = visit === 'ud_services' && fresh;
      // A restore can place Jay before the camera has updated the visible room.
      const room = !fresh && flags.ud_services_seen ? level.roomAt(point(p.x, p.z).setY(p.y + 0.5))?.data.id : undefined;
      const mark = room && ['U24', 'U25', 'U26'].includes(room) ? searchMarks.get(room) : undefined;
      const at = kitchen ? [16.95, 4, 0.73] : mark ? 'anchor:' + mark : [x, 4, x === 56 ? 2.4 : 0.6];
      void npcs.command('spawn', { npc: 'heins', kind: 'heins', at });
    }
    level.setDoor('D_U06_U09', 'open');
    level.setDoor(hallDoor, flags.ud_open ? 'open' : 'locked');
    level.setDoor(laundryDoor, 'open');
    if (flags.ud_ajar) level.pryDoor(serviceDoor, 0.2, 0);
    if (flags.ud_open) signal('cross');
    else {
      if (!flags.ud_key || !flags.ud_window) {
        if (flags['obj:obj_ud_return'] === 'active') delete flags['obj:obj_ud_return'];
        signal('search');
      }
      if (flags.ud_key) signal('key');
      if (flags.ud_window) signal('window');
      if (flags.ud_key && flags.ud_window) signal('return');
    }
    if (fresh && visit === 'ud_services') checkpoint('services', 'Crew Kitchen');
    else if (fresh && visit !== 'ud_quarters_return' && visit !== 'ud_release') {
      say('giles_01');
      say('giles_02');
      say('try');
      say('anything');
      say('oneway');
      flags.ud_hail = true;
      checkpoint('crew', 'Crew quarters');
    } else if (fresh && visit === 'ud_release') checkpoint('release', 'Laundry passage');
  }

  function windowBeat(dt: number) {
    if (examining) return;
    const atWindow = level.currentRoomId() === 'U10';
    const visible = atWindow && boothVisible(o.camera, booth.pos, seen);
    // A deliberate aim through the glass lets Jay study the far booth. Keep
    // the same view on a return visit, without steering the player's look.
    // Latch until aim is released so the narrower lens cannot toggle itself.
    if (player.aimBlend > 0 && atWindow && (visible || focusing)) {
      focusing = true;
      player.focusZoom = 1 + 1.7 * player.aimBlend;
    } else if (focusing) {
      focusing = false;
      player.focusZoom = 1;
    }
    if (game.flags.ud_window) return;
    if (!seen) {
      if (!visible) return;
      seen = true;
      for (const id of ['stairs', 'stairs_key', ...Object.values(remarks).flat()]) speech.stop('ud_' + id);
      o.score('seat');
      return;
    }
    if (visible) {
      // She looks down at Jay's place, never at the player.
      if (heldLook < 1.8 && heldLook + dt >= 1.8) npcs.actor('priya', false)?.lookAt(() => emptySeat);
      heldLook += dt;
      return;
    }
    disappear();
    o.score('empty');
    if (story) {
      game.flags.ud_swing = !game.flags.ud_hall_locker;
      returnChanges(game.flags);
      level.pryDoor(serviceDoor, 0.2, 0.6);
      signal('window');
      if (game.flags.ud_key) signal('return');
      checkpoint('return', 'Commons stairs');
    } else game.flags.ud_window = true;
  }

  function move(to: { x: number; y: number; z: number }, yaw = 0, speed = 2.6) {
    const actor = katie();
    if (!actor) return;
    if (
      Math.hypot(goal.x - to.x, goal.z - to.z) < 0.15 &&
      (actor.moving || Math.hypot(actor.position.x - to.x, actor.position.z - to.z) < 0.15)
    )
      return;
    goal.copy(to);
    void actor.moveTo(to, { speed, yaw });
  }
  const passagePost = point(21.28, -0.98);
  const resting = (enemy: SetPieceEnemy) => enemy.id === 'ud_sleeper' && enemy.head().y - enemy.feet().y < 0.6;
  function cover(enemy: SetPieceEnemy) {
    const actor = katie();
    if (!actor || !enemy.alive || !game.flags.ud_equipped) return false;
    const at = enemy.feet();
    if (resting(enemy)) return false;
    if (actor.position.distanceToSquared(at) > 12 ** 2 || !level.navGraph().direct(actor.position, at, 0)) return false;
    if (actor.moving) actor.stopMove();
    actor.turnTo(Math.atan2(actor.position.x - at.x, actor.position.z - at.z));
    target = enemy;
    return true;
  }
  function tellSighting() {
    const actor = katie();
    if (telling || !actor || close(actor.position.x, actor.position.z) > 3.2) return;
    if (actor.moving) actor.stopMove();
    actor.turnTo(Math.atan2(actor.position.x - p.x, actor.position.z - p.z));
    telling = true;
    const run = generation;
    // Delivery is saved apart from the window, so a restart partway through hears it again.
    void Promise.all(sighting.map((id) => say(id).done)).then(results => {
      if (run !== generation) return;
      telling = false;
      if (!results.some(r => r === 'stopped')) game.flags.ud_saw_told = true;
    });
  }
  function residences(room: string | null) {
    const flags = game.flags;
    if (room === 'U08' || room === 'U09' || (room === 'U06' && !game.flags.ud_window && p.x < 38 && p.x > 28)) wake('sleeper', 34.9, -6.9, true);
    if (room === 'U09' || (room === 'U07' && p.z < -5) || (room === 'U08' && p.z < -5)) {
      wake('wash_west', 40.45, -5.45);
      wake('wash_east', 39.8, -8.45);
    }
    if (room === 'U09' && firstUse(flags, 'ud_shower_noise')) o.sound('metalKnock', point(40, -7));
    const actor = katie();
    // Katie waits outside the stair, then rejoins unfinished searches.
    // Keep the plan at the stair. The door opposite the workshop window
    // opens from inside and Katie isn't working on that one.
    const nearStair = room === 'U06' && p.x >= 30 && p.x < 35 && p.z < 2;
    if (visit !== 'ud_quarters_return' && !flags.ud_window && !flags.ud_plan && actor && (room === 'U10' || (nearStair && !speech.speaking()
        && close(actor.position.x, actor.position.z) <= EARSHOT)) && !seen) {
      flags.ud_plan = true;
      say(flags.ud_key ? 'stairs_key' : 'stairs');
    }
    const safe = room === 'U10' || room === 'U20' || atLounge(room, 2.2);
    if (sheltered !== safe) {
      sheltered = safe;
      for (const actor of crew)
        if (actor.alive && !resting(actor)) {
          actor.errand(sheltered ? point(43, -0.5) : null);
          if (!sheltered) actor.hunt();
        }
    }
    if (!sheltered && crew.some(cover)) return;
    if (!actor) return;
    if (room === 'U06' && flags.ud_window && !flags.ud_saw_told && !examining && player.control.state.interact) {
      if (close(actor.position.x, actor.position.z) > (telling ? EARSHOT : 3.2)) {
        if (!actor.moving || goal.distanceTo(p) > 3.5)
          move(point(THREE.MathUtils.clamp(p.x - 2, 20, 55), 0.7), -Math.PI / 2, 3.6);
      } else tellSighting();
      return;
    }
    if (room === 'U10' || (room === 'U06' && flags.ud_key && (flags.ud_plan || flags.ud_window))) {
      move(passagePost);
      return;
    }
    const mark = searchMarks.get(room ?? '');
    const search = mark && level.anchor(mark);
    if (search) {
      move(search.pos, search.yaw);
      return;
    }
    if (room !== 'U06') return;
    const distance = actor.position.distanceTo(p);
    if (distance < 2.2) {
      if (actor.moving) actor.stopMove();
      return;
    }
    // Follow a trail of reachable player positions. Keep a dead band around doorways.
    if (distance > 3.4 && (!actor.moving || goal.distanceTo(p) > 2.3)) {
      const to = new THREE.Vector3(p.x, p.y, p.z);
      if (p.z < 1.7 && p.y < 5) {
        to.z = p.z < 0 ? 0.78 : -0.78;
        to.x = THREE.MathUtils.clamp(p.x + Math.sign(actor.position.x - p.x) * 1.6, 19, 56);
      }
      move(to, Math.atan2(to.x - p.x, to.z - p.z), distance > 6 ? 3.9 : 2.85);
    }
  }

  function passage() {
    const actor = katie();
    if (!actor) return;
    if (p.z < -3) move(point(20.6, -11), 0, 3.4);
    else move(point(21.3, -0.55));
    if (level.currentRoomId() !== 'U12' || !readyToSeparate(p, actor.position)) return;
    game.flags.ud_farewell = false;
    game.flags.ud_split = true;
    level.setDoor(laundryDoor, 'locked');
    signal('apart');
    events.emit('camera:shake', { amount: 0.5, seconds: 0.62 });
    o.sound('floodDoorSlam', point(20, -14), 1.85);
    checkpoint('laundry', 'Laundry');
    advance();
  }

  if (story) cleanup.push(interactions.add({
    id: 'ud_passage_key',
    box: { min: [18.85, 4.25, -2.1], max: [21.82, 6.2, -1.43] },
    enabled: () => !game.flags.ud_open && level.currentRoomId() === 'U06',
    get prompt() {
      if (!game.flags.ud_key) return 'Requires Laundry maintenance key';
      if (!game.flags.ud_window) return 'Check the Commons Stair window';
      return 'Unlock Laundry passage';
    },
    use() {
      if (stage() !== 'return') return o.sound('signalsDeadButton', point(21.5, -1.7));
      game.flags.ud_open = true;
      level.setDoor(hallDoor, 'open');
      o.sound('relayClick', point(21.5, -1.7));
      signal('cross');
      checkpoint('passage', 'Passage open');
      say('lead');
    },
  }));

  cleanup.push(
    events.on('speech:ended', ({ id, reason }) => {
      if (id === 'ud_try' && reason === 'finished') o.sound('intercomStatic', new THREE.Vector3().copy(p), 1.3);
    }),
    events.on('enemy:died', ({ id }) => {
      if (crew.some(actor => actor.id === id)) game.flags[id + '_dead'] = true;
    }),
    events.on('examine:opened', ({ object }) => {
      examining = true;
      const actor = katie();
      if (!story || !actor || speech.speaking() || game.flags.ud_open || telling || close(actor.position.x, actor.position.z) > 5) return;
      const expected = object === 'ud_book' ? 'U07' : object === 'ud_ship' ? 'U20' : null;
      if (!expected || level.currentRoomId() !== expected) return;
      if (crew.some((e) => e.alive && close(e.feet().x, e.feet().z) < 5)) return;
      if (firstUse(game.flags, object + '_comment')) for (const id of remarks[object]!) say(id);
    }),
    events.on('examine:closed', () => {
      examining = false;
    }),
  );
  return {
    stage,
    target: () => target,
    start,
    update(dt: number) {
      if (!player.alive) return;
      target = null;
      storage.update(dt);
      if (!story && visit !== 'ud_window') return;
      windowBeat(dt);
      if (!story) return;
      const room = level.currentRoomId();
      services?.update(dt);
      if (stage() === 'cross' && !services?.inside()) passage();
      else {
        if (room === 'U06' && game.flags.ud_window && firstUse(game.flags, 'ud_hinge'))
          o.sound('metalKnock', point(40, -7));
        residences(room);
      }
    },
    dispose() {
      reset();
      services?.dispose();
      storage.dispose();
      for (const off of cleanup) off();
    },
  };
}
