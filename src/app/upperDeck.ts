import * as THREE from 'three';
import type { Interactions } from '../actors/interaction.ts';
import { PLAYER_TUNING, type Player } from '../actors/player.ts';
import type { NpcDirector } from '../ai/npcs.ts';
import type { SoundName } from '../audio/sounds.ts';
import type { EventBus } from '../core/events.ts';
import type { SpeechManager } from '../dialogue/speech.ts';
import type { Game } from '../game/game.ts';
import { firstUse, readyToSeparate, returnChanges, seedVisit, stageOf, storyVisit, upperSection, type Stage, type Visit } from '../game/upperDeck.ts';
import { wireUpperOpening } from './upperOpening.ts';
import { wireUpperHunt } from './upperHunt.ts';
import { wireUpperEnding } from './upperEnding.ts';
import type { Level } from '../world/level.ts';
import { residentialFixtures } from '../world/kit/upperResidentialParts.ts';
import { buildRelease } from '../world/setpieces/upper/upperRelease.ts';
import type { SetPieceEnemies, SetPieceEnemy } from '../world/setpieces/types.ts';

declare module '../core/events.ts' {
  interface EventMap {
    'upper:stage': { stage: string };
  }
}

export interface UpperSession {
  signal(stage: string): void;
  checkpoint(id: string, label: string): void;
  equipRifles(): void;
  assistGuard(id: string, amount: number): void;
  cloudEye(id: string, seconds: number): void;
  burst(pos: THREE.Vector3): void;
  visit: Visit;
  level: Level;
  npcs: NpcDirector;
  game: Game;
  events: EventBus;
  interactions: Interactions;
  player: Player;
  speech: SpeechManager;
  enemies: SetPieceEnemies;
  operator: Parameters<typeof buildRelease>[3];
  fade(value: number, duration: number): void;
  sound(name: SoundName, pos: THREE.Vector3): void;
}

const hallDoor = 'D_U06_U11';
const laundryDoor = 'D_U11_U12';
const serviceDoor = 'D_U09_U13';
const point = (x: number, z: number) => new THREE.Vector3(x, 4, z);
export const searchMarks = new Map([
  ['U07', 'u07_katie_locker'],
  ['U08', 'u08_katie_door'],
  ['U09', 'u09_katie_entrance'],
  ['U19', 'u19_katie_look'],
  ['U20', 'u06_katie_hall'],
]);

/** What Jay and Katie say over each keepsake, in order. The window cuts these off. */
const remarks: Record<string, string[]> = {
  ud_book: ['book', 'book_long', 'book_pages'],
  ud_ship: ['ship', 'ship_time', 'ship_four', 'ship_sleep', 'ship_here'],
};
/** What Jay tells Katie after the window. The ambush waits for it. */
const sighting = ['saw_katie', 'saw_priya', 'saw_where', 'saw_booth', 'saw_dead', 'saw_is'];
const jayLines = new Set(['book_long', 'ship_time', 'ship_sleep', 'saw_priya', 'saw_booth', 'saw_is', 'jay', 'reply']);
const EARSHOT = 5;

/** Only the current section may own Katie, interactables or enemies. Switch between ticks. */
export function wireUpperDeck(input: Omit<UpperSession, 'signal' | 'checkpoint'> & { ending(): void; prepareCredits(): void }) {
  const { game, events, level, player, visit } = input;
  const o: UpperSession = {
    ...input,
    signal: stage => events.emit('upper:stage', { stage }),
    checkpoint: (id, label) => events.emit('checkpoint:reached', { id, label }),
  };
  let current: { update(dt: number): void; dispose(): void; stage?(): string } | undefined;
  let section: ReturnType<typeof upperSection> | 'prototype' | 'review';
  let pending = false;
  let finished = false;
  let generation = 0;
  function reset() {
    generation++;
    pending = finished = false;
    current?.dispose();
    current = undefined;
  }
  function placeOnEntry() {
    if (!player.alive || finished || (current && !pending)) return;
    reset();
    const f = game.flags;
    const fresh = !f.ud_visit;
    if (fresh) seedVisit(visit, f);
    if (fresh && f.ud_equipped) o.equipRifles();
    if (visit.startsWith('ud_quarters') || visit === 'ud_release') f.ud_crew = true;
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
      if (section === 'hunt') current = wireUpperHunt(o, advance);
      else {
        input.prepareCredits();
        current = wireUpperEnding(o, advance);
      }
    }
    if (jump && section !== 'opening') o.checkpoint('cp_' + visit, level.source.name ?? 'Upper Deck');
  }
  const off = events.on('game:restarted', reset);
  return {
    placeOnEntry,
    stage: () => current?.stage?.() ?? section,
    update(dt: number) { if (!finished && player.alive) current?.update(dt); },
    dispose() { off(); reset(); },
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
  const signal = (stage: Stage) => events.emit('upper:stage', { stage });
  const checkpoint = (id: string, label: string) => events.emit('checkpoint:reached', { id: 'cp_ud_' + id, label });
  const release = story
    ? buildRelease(level.roomGroup('U06')!, interactions, player, o.operator, katie, () => stage() === 'release' && player.alive)
    : null;
  const booth = level.anchor('ud_window_focus')!;
  const landing = level.anchor('ud_window_view')!;
  const say = (id: string) =>
    speech.say('ud_' + id, { channel: 'ud_quarters', at: jayLines.has(id) ? () => p : () => katie()?.position ?? null });
  let examining = false;
  let telling = false;
  let dip = -1;
  let unlock: (() => void) | null = null;
  let ambush: SetPieceEnemy | null = null;
  let attackTime = 0;
  let retreat = false;
  let departure = false;
  let departureTime = 0;
  let goal = new THREE.Vector3(Infinity, 0, 0);
  let generation = 0;
  const crew: SetPieceEnemy[] = [];
  let sheltered = false;
  function clearCrew() {
    for (const actor of crew.splice(0)) if (actor.alive) actor.remove();
    sheltered = false;
  }
  function wake(id: string, x: number, z: number) {
    const actor = enemies.spawn('shambler', point(x, z), Math.PI, { id: 'ud_' + id });
    if (actor) {
      crew.push(actor);
      actor.hunt();
    }
  }
  function disappear() {
    if (npcs.actor('priya', false)) void npcs.command('despawn', { npc: 'priya' });
  }
  function finishDip() {
    if (!unlock) return;
    unlock();
    unlock = null;
    player.cancelWalk();
    player.frameView(null);
    level.setLight('ud_commons_booth', 'steady');
    level.setLight('ud_commons_pendant_booth', 'steady');
    o.fade(0, 0.18);
    dip = -1;
  }
  function reset() {
    generation++;
    examining = telling = departure = retreat = false;
    attackTime = 0;
    goal.set(Infinity, 0, 0);
    finishDip();
    clearCrew();
    if (ambush?.alive) ambush.remove();
    ambush = null;
    release?.reset(false);
    disappear();
    if (katie()) void npcs.command('despawn', { npc: 'heins' });
    speech.stopChannel('ud_quarters');
  }

  const fixtures = ['U06', 'U07', 'U08', 'U09', 'U19', 'U20'].flatMap((room) => {
    const group = level.roomGroup(room)!;
    return residentialFixtures(group).map((f) => {
      const pos = f.node.getWorldPosition(new THREE.Vector3());
      const key = 'ud_' + f.id;
      const power = f.kind === 'lamp' || f.kind === 'tv';
      const curtain = f.kind === 'curtain' || f.kind === 'shower';
      const radius = curtain ? 0.22 : f.kind === 'lamp' ? 0.065 : 0.17;
      const targetBox = { min: pos.toArray(), max: pos.toArray() };
      const bounds = () => {
        f.node.getWorldPosition(pos);
        for (const axis of [0, 1, 2] as const) {
          targetBox.min[axis] = pos.getComponent(axis) - radius;
          targetBox.max[axis] = pos.getComponent(axis) + radius;
        }
      };
      bounds();
      const contents = f.node.parent?.getObjectByName('supplies:' + f.id);
      const item = { f, pos, key, power, value: 0, contents, bounds, curtain };
      if (!story) return item;
      cleanup.push(
        interactions.add({
          id: key,
          get prompt() {
            return (
              (power ? (game.flags[key] ? 'Switch off ' : 'Switch on ') : game.flags[key] ? 'Close ' : 'Open ') +
              (curtain ? 'curtain' : f.kind)
            );
          },
          box: targetBox,
          enabled: () => level.currentRoomId() === room && (f.id !== 'jay_lamp' || !!game.flags.ud_jay_curtain),
          use() {
            game.flags[key] = !game.flags[key];
            if (!power && !curtain) o.sound('metalKnock', pos);
            if (f.id === 'infected_curtain' && stage() === 'stairs' && firstUse(game.flags, 'ud_infected_seen')) {
              const at = level.anchor('u07_infected_rise')!.pos;
              wake('bunk', at.x, at.z);
            }
          },
        }),
      );
      if (contents) {
        const taken = key + '_taken';
        cleanup.push(
          interactions.add({
            id: taken,
            prompt: 'Take medical supplies',
            box: { min: [pos.x - 0.4, pos.y - 0.4, pos.z - 0.4], max: [pos.x + 0.4, pos.y + 0.4, pos.z + 0.4] },
            enabled: () =>
              level.currentRoomId() === room && item.value > 0.95 && !!game.flags[key] && !game.flags[taken] && player.vitals.hp < 100,
            use() {
              if (firstUse(game.flags, taken)) player.heal(40);
            },
          }),
        );
      }
      return item;
    });
  });
  function updateFixtures(dt: number, snap = false) {
    game.flags.ud_jay_closed = !game.flags.ud_jay_curtain;
    for (const item of fixtures) {
      const { f, key } = item;
      if (item.contents) item.contents.visible = !game.flags[key + '_taken'];
      const on = game.flags[key] ?? item.power;
      const swingPending = f.id === 'hall_locker' && game.flags.ud_swing && !game.flags.ud_hinge;
      const target = on && !swingPending ? 1 : 0;
      if (snap || target !== item.value) {
        item.value = snap ? target : THREE.MathUtils.clamp(target, item.value - dt * 1.8, item.value + dt * 1.8);
        f.apply(item.value, true);
        if (item.curtain) item.bounds();
      }
    }
  }
  function start(first: boolean) {
    const flags = game.flags;
    const fresh = !story || first;
    flags.ud_residences = true;
    if (fresh) {
      delete flags.ud_window;
      delete flags.ud_saw_told;
      flags.ud_visit = visit;
      for (const item of fixtures) flags[item.key] = item.f.initial > 0.5;
      if (visit === 'ud_quarters_return' || visit === 'ud_release') flags.ud_jay_curtain = true;
      if (visit === 'ud_release') {
        returnChanges(flags);
        flags.ud_escaped = true;
      }
      if (visit === 'ud_quarters' || visit === 'ud_release') {
        const cp = level.checkpointSpot(visit === 'ud_release' ? 'cp_ud_release' : 'cp_ud_crew')!;
        player.placeAtEye(cp.position, cp.yaw);
      } else if (!story || visit === 'ud_quarters_return') {
        const a = visit === 'ud_quarters_return' ? landing : level.anchor(visit + '_view')!;
        player.placeAtEye(a.pos.clone().setY(a.pos.y + PLAYER_TUNING.eyeHeight), a.yaw);
      }
    }
    updateFixtures(0, true);
    if (visit === 'ud_laundry' || visit === 'ud_operations') {
      const laundry = visit === 'ud_laundry';
      void npcs.command('spawn', {
        npc: 'priya',
        kind: 'priya',
        at: 'anchor:' + visit + '_priya',
        model: laundry ? 'priya_arm' : 'priya_chest',
        pose: laundry ? 'priya_blade_stance' : 'priya_chest_stance',
      });
      return;
    }
    if (visit === 'ud_bunks') return;
    if (!flags.ud_window) void npcs.command('spawn', { npc: 'priya', kind: 'priya', at: 'anchor:ud_window_priya', pose: 'sit_chair' });
    if (!story) return;
    const x = flags.ud_split || flags.ud_open || flags.ud_window || visit === 'ud_quarters_return' ? 20 : 56;
    void npcs.command('spawn', { npc: 'heins', kind: 'heins', at: [x, 4, flags.ud_split ? -11 : x === 56 ? 2.4 : 0.6] });
    level.setDoor('D_U06_U09', 'open');
    level.setDoor(hallDoor, flags.ud_open ? 'open' : 'locked');
    level.setDoor(laundryDoor, flags.ud_split ? 'locked' : 'open');
    if (flags.ud_ajar) level.pryDoor(serviceDoor, 0.2, 0);
    release?.reset(!!flags.ud_open);
    signal(flags.ud_split ? 'apart' : flags.ud_open ? 'cross' : flags.ud_window ? 'return' : 'stairs');
    if (fresh && visit !== 'ud_quarters_return' && visit !== 'ud_release') {
      say('giles_01');
      say('giles_02');
      flags.ud_hail = true;
      checkpoint('crew', 'Crew quarters');
    } else if (fresh && visit === 'ud_release') checkpoint('release', 'Passage release');
    departure = !!flags.ud_split;
  }

  function windowBeat(dt: number) {
    if (dip < 0) {
      if (game.flags.ud_window || examining || p.y > 2.45 || p.z < 7.65 || level.currentRoomId() !== 'U10') return;
      dip = 0;
      // Jay can sprint here mid-remark, and nobody talks over the window.
      for (const id of Object.values(remarks).flat()) speech.stop('ud_' + id);
      unlock =player.control.push({ move: 'locked', look: 'clamped', weapons: false, interact: false }, 'ud_window');
      if (close(landing.pos.x, landing.pos.z) > 0.15) void player.walkTo(landing.pos, 2.25);
      player.frameView(booth.pos, { duration: 0.86, give: 2, hold: 3, returnTime: 0.3, zoom: 7 });
    }
    const before = dip;
    dip += dt;
    if (before < 2.85 && dip >= 2.85) {
      level.setLight('ud_commons_booth', 'off');
      level.setLight('ud_commons_pendant_booth', 'off');
      o.fade(1, 0.13);
    }
    if (before < 3.05 && dip >= 3.05) {
      disappear();
      if (story) {
        game.flags.ud_swing = !game.flags.ud_hall_locker;
        returnChanges(game.flags);
        level.pryDoor(serviceDoor, 0.2, 0.6);
        signal('return');
      } else game.flags.ud_window = true;
    }
    if (dip >= 3.3) {
      finishDip();
      if (story) checkpoint('return', 'Commons stairs');
    }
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
  const follow = () => move(point(Math.max(20, Math.round(p.x - 2)), 0.7), Math.PI / 2);
  function tellSighting() {
    const actor = katie();
    if (telling || !actor || close(actor.position.x, actor.position.z) > EARSHOT) return;
    telling = true;
    const run = generation;
    // Delivery is saved apart from the window, so a restart partway through hears it again.
    void Promise.all(sighting.map((id) => say(id).done)).then(() => {
      if (run !== generation) return;
      telling = false;
      game.flags.ud_saw_told = true;
    });
  }
  function residences(room: string | null) {
    const flags = game.flags;
    if (visit === 'ud_quarters_return') return;
    if (flags.ud_hail && p.x < 52 && firstUse(flags, 'ud_awake')) wake('hall', 39, 0.1);
    if (room === 'U09' && firstUse(flags, 'ud_shower_noise')) o.sound('metalKnock', point(40, -7));
    if (!speech.speaking() && room === 'U06') {
      if (p.x < 34 && firstUse(flags, 'ud_plan')) say('stairs');
      else if (p.x > 34 && !flags.ud_plan && firstUse(flags, 'ud_quiet')) say('quiet');
    }
    if (room === 'U10' || room === 'U08') clearCrew();
    else if (sheltered !== atLounge(room, 1.7)) {
      sheltered = !sheltered;
      for (const actor of crew)
        if (actor.alive) {
          actor.errand(sheltered ? point(43, -0.5) : null);
          if (!sheltered) actor.hunt();
        }
    }
    const mark = level.anchor(searchMarks.get(room ?? '') ?? '');
    if (mark && !crew.some((e) => e.alive && close(e.feet().x, e.feet().z) < 4)) move(mark.pos, mark.yaw);
    else if (p.x < 32 || room === 'U10') move(point(21.28, -0.98));
    else follow();
  }

  function encounter(dt: number, room: string | null) {
    const flags = game.flags;
    if (stage() === 'return') {
      if (room !== 'U06' || examining || !player.control.state.interact) return;
      if (!flags.ud_saw_told) return tellSighting();
      if (flags.ud_swing && firstUse(flags, 'ud_hinge'))
        o.sound('metalKnock', fixtures.find((i) => i.f.id === 'hall_locker')?.pos ?? point(29, -1));
      flags.ud_ambush = true;
    }
    if (!ambush) {
      ambush = enemies.spawn('priyaArm', point(40, -3.5), Math.PI, { look: 'priya', model: 'priya_arm', id: 'ud_arm' });
      if (!ambush) return;
      ambush.hunt(4.8);
    }
    attackTime += dt;
    if (!retreat && (attackTime > 7 || atLounge(room, 1.4))) retreat = true;
    if (retreat && ambush.alive && firstUse(flags, 'ud_retreat')) ambush.errand(point(40, -7.9), 4.6);
    if (!ambush.alive || (retreat && ambush.feet().z < -5) || attackTime > 14) {
      if (ambush.alive) ambush.remove();
      ambush = null;
      flags.ud_escaped = true;
      checkpoint('release', 'Passage release');
    }
  }

  function passage(dt: number) {
    const flags = game.flags;
    const actor = katie();
    if (!actor || !release) return;
    if (stage() === 'release') {
      move(release.mark());
      if (close(20, -1) < 4 && firstUse(flags, 'ud_braces')) say('braces');
      if (!release.update(dt)) return;
      flags.ud_open = true;
      release.reset(true);
      level.setDoor(hallDoor, 'open');
      signal('cross');
      checkpoint('passage', 'Passage open');
      say('lead');
    }
    if (stage() === 'cross') {
      if (p.z < -3) move(point(20.6, Math.max(-11, p.z + 2.5)), 0, 3.4);
      else move(point(21.3, -0.55));
      if (!readyToSeparate(p, actor.position)) return;
      flags.ud_split = true;
      level.setDoor(laundryDoor, 'locked');
      signal('apart');
      events.emit('camera:shake', { amount: 0.5, seconds: 0.62 });
      o.sound('floodDoorSlam', point(20, -14));
      const run = generation;
      say('jay');
      say('muster');
      void say('reply').done.then(() => {
        if (run === generation) departure = true;
      });
      checkpoint('laundry', 'Laundry');
    }
    if (departure) {
      const exit = level.anchor('ud_security_depart')!.pos;
      move(exit, Math.PI, 3);
      // The closed bulkhead hides her. A blocked return path must not strand Jay in Laundry.
      departureTime += dt;
      if (actor.position.z > -6 || departureTime >= 3) advance();
    }
  }

  cleanup.push(
    events.on('player:died', finishDip),
    events.on('enemy:attack', ({ id }) => {
      if (id === 'ud_arm') retreat = true;
    }),
    events.on('enemy:hit', ({ id }) => {
      if (id === 'ud_arm') retreat = true;
    }),
    events.on('examine:opened', ({ object }) => {
      examining = true;
      const actor = katie();
      if (!story || !actor || speech.speaking() || stage() !== 'stairs' || close(actor.position.x, actor.position.z) > 5) return;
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
    start,
    update(dt: number) {
      if (!player.alive) return;
      updateFixtures(dt);
      if (!story && visit !== 'ud_window') return;
      windowBeat(dt);
      if (!story || unlock) return;
      const room = level.currentRoomId();
      if (stage() === 'stairs') residences(room);
      else if (stage() === 'return' || stage() === 'attack') {
        // Katie comes along the hall to hear him out, then goes back to the releases.
        if (stage() === 'return' && !game.flags.ud_saw_told && room === 'U06') follow();
        else if (!telling) move(point(21.28, -0.98));
        encounter(dt, room);
      } else passage(dt);
    },
    dispose() {
      reset();
      release?.dispose();
      for (const off of cleanup) off();
    },
  };
}
