import * as THREE from 'three';
import type { SessionServices } from '../../episodeSession.ts';
import { atLeast, stageOf, type RoadStage } from '../../../game/joshEvening.ts';
import { ROAD, roadCarOffset } from '../../../world/kit/ep04/road.ts';
import type { Flags } from '../../../script/types.ts';
import { nickProps } from './nickProps.ts';

const { PI } = Math;
const point = (x: number, z: number, y = 0) => new THREE.Vector3(x, y, z);

// Stops on either side of each opening. In particular, walk round the table
// and sofa, never through the bathroom or between Josh and the board.
const stops = {
  outside: point(0.38, 6.82),
  door: point(0.52, 4.92),
  hall: point(0, 4),
  lounge: point(-3.2, 4),
  east: point(-4.94, 4.02),
  chair: new THREE.Vector3(...ROAD.nickSeat),
  corner: point(-4.99, 5.19),
  north: point(-5.08, 2.41),
  west: point(-7.91, 2.56),
  kitchen: point(-7.96, 4.4),
  books: point(-3.4, 1.91),
  desk: point(0.67, 0.23),
  case: point(0.64, 1.03),
  study: point(0, 1.56),
  bed: point(3.55, 3.05),
  tv: point(-5.07, 0.66),
  stereo: point(-5.8, -0.73),
  wait: point(-6.88, 1.64),
  tape: point(-7.06, 0),
  window: point(-7.61, -1.11),
  balcony: point(-7.5, -3.05),
  photo: new THREE.Vector3(...ROAD.nickPose),
  landing: point(0.45, 7.42),
  second: point(0.45, 15, -4),
  first: point(0.45, 23, -8),
  bottom: point(0.45, 31.5, -12),
  street: point(0.3, 35.44, -12),
  curb: point(4.02, 36.9, -12),
  car: new THREE.Vector3(...ROAD.carStep),
};
type Stop = keyof typeof stops;
const faces: Partial<Record<Stop, [number, number, number]>> = {
  tape: ROAD.darts, wait: ROAD.darts, photo: ROAD.selfie, tv: ROAD.tv, stereo: ROAD.stereo,
};
const paths: Stop[][] = [
  ['outside', 'door', 'hall', 'lounge', 'east', 'corner', 'chair'],
  ['hall', 'study', 'desk'],
  ['study', 'case'],
  ['hall', 'bed'],
  // Approach from the table side. Josh can already be standing at the photo mark.
  ['lounge', 'books'],
  ['photo', 'north', 'west', 'kitchen'],
  ['east', 'north', 'tv', 'stereo'],
  ['north', 'wait', 'tape', 'window', 'balcony'],
  ['west', 'wait'],
  ['outside', 'landing', 'second', 'first', 'bottom', 'street', 'car'],
  ['street', 'curb', 'car'],
];
const names = Object.keys(stops) as Stop[];
function walkRoute(from: THREE.Vector3, target: Stop): THREE.Vector3[] {
  if (from.z >= stops.landing.z && from.z < stops.bottom.z) {
    // A resumed descent never doubles back to the head of a flight.
    if (target === 'car' || target === 'curb') return [stops.bottom, stops.street, stops[target]];
    if (target === 'first' || target === 'second' || target === 'bottom') return [stops[target]];
  }
  const start = names.reduce((near, k) => (from.distanceToSquared(stops[k]) < from.distanceToSquared(stops[near]) ? k : near));
  const visited = new Set<Stop>([start]);
  const queue = [[start]];
  for (const route of queue) {
    const end = route.at(-1)!;
    if (end === target) {
      if (route.length > 1 && from.distanceTo(stops[start]) < 0.5) route.shift();
      return route.map((k) => stops[k]);
    }
    for (const path of paths) {
      const i = path.indexOf(end);
      if (i < 0) continue;
      for (const next of [path[i - 1], path[i + 1]]) {
        if (!next || visited.has(next)) continue;
        visited.add(next);
        queue.push([...route, next]);
      }
    }
  }
  throw Error('Unreachable Nick stop ' + target);
}

function initialStop(stage: RoadStage, flags: Flags): Stop {
  if (stage === 'dinner') return flags.road_door ? 'outside' : 'kitchen';
  if (stage === 'home') return 'chair';
  if (stage === 'darts') return 'wait';
  if (stage === 'favour') return 'case';
  if (stage === 'photo') return 'photo';
  if (stage === 'ready' || stage === 'stairs') return 'door';
  if (stage === 'street') return 'car';
  return 'books';
}

export function roadNick(s: SessionServices) {
  const actor = () => s.npcs?.actor('nick', false);
  const items = nickProps(s.level.roomGroup('JE_FLAT')!);
  const absent = point(0, 6.8);
  const driver = new THREE.Vector3();
  const seat = new THREE.Vector3(...ROAD.carSeat);
  seat.y -= 0.43;
  let outfit = '',
    target: Stop | null = null;
  let settled = false,
    routine = 0,
    throwing = 0,
    retry = 0,
    gathering = 0;
  function remove() {
    if (outfit) void s.npcs?.command('despawn', { npc: 'nick', instant: true });
    outfit = '';
    target = null;
    settled = false;
  }
  function spawn(home: boolean, at: THREE.Vector3, heading: number, pose: string) {
    remove();
    outfit = home ? 'nick_home' : 'nick';
    s.game.flags.road_indoor = home;
    void s.npcs?.command('spawn', { npc: 'nick', kind: outfit, at: at.toArray(), pose });
    actor()?.place(at, heading);
  }
  function destination(stage: RoadStage, group: string, turn: 'josh' | 'nick' | null, flags: Flags): Stop {
    if (turn) return turn === 'nick' ? 'tape' : 'wait';
    if (stage === 'ready') return 'door';
    if (stage === 'stairs' || stage === 'street') {
      if (outfit === 'nick_home') {
        if (group === 'keys' && Number(flags.line_keys || 0) < 2) return 'door';
        return flags.road_wallet ? 'corner' : 'east';
      }
      if (stage === 'stairs') {
        const z = Math.max(s.player.body.z, Number(flags.road_nz) - 7);
        if (z < 7) return 'landing';
        if (z < 13) return 'second';
        if (z < 21) return 'first';
        if (z < 29) return 'bottom';
      }
      // Josh can stand on the objective marker. Leave room beside the door
      // so getting there first cannot stall the last exchange.
      const { x, z } = s.player.body;
      return Math.hypot(x - stops.car.x, z - stops.car.z) < 0.74 ? 'curb' : 'car';
    }
    if (stage === 'photo') return 'photo';
    if (group === 'show') return 'desk';
    if (stage === 'home') return 'chair';
    if (stage === 'favour' || group === 'favour') return flags.road_case ? 'bed' : 'case';
    if (group === 'record18500' || group === 'recordOther') return 'desk';
    if (group === 'football' || group === 'marine' || group === 'news') return 'tv';
    if (group.startsWith('music')) return 'stereo';
    if (flags.road_balcony && (group === 'balcony' || s.player.body.z < -2)) return 'balcony';
    if (stage === 'dinner') return 'kitchen';
    if (stage === 'darts') return 'wait';
    if (['grey', 'navy', 'box', 'packing'].includes(group)) return 'bed';
    if (['refusals', 'notice', 'buds'].includes(group)) return 'desk';
    if (group === 'pass' || group === 'wine') return 'kitchen';
    if (group === 'fish' || group === 'grad' || group === 'tide') return 'books';
    if (group && target && target !== 'balcony' && target !== 'tape') return target;
    const idle: Stop[] = ['books', 'tv', 'kitchen', 'east'];
    return idle[Math.floor(routine / 16) % idle.length]!;
  }

  function update(dt: number, group: string, turn: 'josh' | 'nick' | null) {
    const flags = s.game.flags,
      stage = stageOf(flags);
    flags.road_raised = false;
    const seconds = Number(flags.road_car) || 0;
    // His first local lines come from the landing, before Josh opens the door.
    if (stage === 'bell') {
      if (!outfit) spawn(false, stops.outside, 0, 'nickCarry');
      items.update(actor()?.body, false, true, false);
      return;
    }
    if (!atLeast(stage, 'dinner') || stage === 'return' || seconds >= 6) {
      remove();
      items.update(undefined, false, false, false);
      return;
    }
    if (!outfit) {
      const initial = initialStop(stage, flags);
      const home =
        typeof flags.road_indoor === 'boolean'
          ? flags.road_indoor
          : (atLeast(stage, 'home') && !atLeast(stage, 'stairs')) || (stage === 'dinner' && !flags.road_door);
      const position =
        typeof flags.road_nx === 'number'
          ? new THREE.Vector3(flags.road_nx, Number(flags.road_ny), Number(flags.road_nz))
          : stops[initial];
      spawn(home, position, Number(flags.road_yaw) || 0, initial === 'chair' ? 'nickDinner' : 'idle');
    }
    let a = actor();
    if (!a) return;
    if (seconds > 0) {
      // Car coordinates are absolute. Driving is kinematic, independent of the
      // foot motor and the parked car's temporary blocker.
      const [x, , z] = roadCarOffset(seconds);
      const t = THREE.MathUtils.smoothstep(seconds, 0.18, 0.72);
      driver.set(Number(flags.road_nx) || stops.car.x, stops.car.y, Number(flags.road_nz) || stops.car.z);
      driver.lerp(seat, t);
      driver.x += x;
      driver.z += z;
      a.stopMove();
      a.lookAt(null);
      a.place(driver, -PI / 2);
      if (seconds > 0.16 && a.body.poseName !== 'nickDinner') a.resetPose('nickDinner');
      items.update(a.body, false, false, false);
      return;
    }
    const p = a.position;
    flags.road_nx = p.x;
    flags.road_ny = p.y;
    flags.road_nz = p.z;
    flags.road_yaw = a.body.heading;
    if (!atLeast(stage, 'stairs') && p.z < 5.3 && s.player.body.z < 5.7) flags.road_door = false;
    if (atLeast(stage, 'stairs')) flags.road_door = true;
    // Let him clear the balcony threshold before the sliding door shuts.
    if (p.z < -1.62 && !flags.road_balcony) {
      flags.road_balcony = true;
      flags.road_closing = true;
    }
    if (flags.road_closing && p.z >= -1.62) flags.road_balcony = flags.road_closing = false;
    if (!group && !turn) routine += dt;
    retry -= dt;
    throwing = Math.max(0, throwing - dt);
    const arriving = outfit === 'nick' && !atLeast(stage, 'ready');
    const next = flags.road_closing ? 'window' : arriving ? 'kitchen' : destination(stage, group, turn, flags);
    const leaving = atLeast(stage, 'stairs') && outfit === 'nick_home';
    if (next !== target) {
      a.stopMove();
      a.lookAt(null);
      target = next;
      retry = 0;
      gathering = 0;
      settled = false;
    }
    const goal = stops[next];
    const exact = next === 'tape' || next === 'photo' || next === 'chair' || leaving;
    const near = p.distanceTo(goal) < (exact ? 0.16 : 0.42);
    if (!near) settled = false;
    if (!near && !a.moving && retry <= 0) {
      retry = 0.55;
      const route = walkRoute(p, next);
      a.resetPose(arriving ? 'nickCarry' : 'idle');
      void a.moveTo(goal, { speed: atLeast(stage, 'stairs') ? 1.77 : 1.4, track: route, seat: true });
    }
    if (near) {
      if (!settled) {
        a.stopMove();
        settled = true;
        if (arriving) {
          spawn(true, p.clone(), a.body.heading, 'idle');
          a = actor();
          if (!a) return;
        }
      }
      let pose = 'idle';
      const facing = faces[next] ?? (leaving && next !== 'door' ? ROAD.dinner : null);
      if (leaving) {
        gathering += dt;
        pose = next === 'door' ? 'nickPockets' : 'nickCollect';
        if (next === 'east' && gathering > 0.94) flags.road_wallet = true;
        if (next === 'corner' && gathering > 1) {
          spawn(false, p.clone(), a.body.heading, 'nickPockets');
          items.update(actor()?.body, false, false, false);
          return;
        }
      }
      if (next === 'chair') {
        // line_letter counts finished lines. He asks before lifting the letter,
        // puts it down for the shared memory, then raises a drink for Dr Burrill.
        const done = Number(flags.line_letter) || 0;
        flags.road_raised = done >= 29 || !!flags.heard_letter;
        pose = flags.road_raised ? 'nickToast_mug' : done >= 6 && done < 18 ? 'nickRead' : 'nickDinner';
      }
      if (next === 'tape') pose = throwing > 0 && throwing < 0.44 ? 'nickDartRelease' : 'nickDartAim';
      if (next === 'books' && !group && routine % 16 > 6) pose = 'nickPhone';
      if (a.body.poseName !== pose) {
        a.resetPose(pose);
        if (pose === 'nickDartRelease') a.body.setPose(pose, 0.16);
      }
      const x = facing?.[0] ?? s.player.body.x,
        z = facing?.[2] ?? s.player.body.z;
      const yaw = next === 'chair' ? 0 : Math.atan2(p.x - x, p.z - z);
      if (Math.abs(Math.sin((a.body.heading - yaw) / 2)) > 0.06) a.turnTo(yaw);
      a.lookAt(facing || pose === 'nickRead' || pose === 'nickPhone' ? null : () => s.camera.position);
    }
    items.update(
      a.body,
      outfit === 'nick_home',
      arriving && !near,
      next === 'tape' && near && (!throwing || throwing > 0.35),
      !!flags.road_wallet,
    );
  }
  return {
    update,
    ready: () => settled && target === 'tape',
    nearCar: () => settled && (target === 'car' || target === 'curb'),
    inPhoto: () => settled && target === 'photo',
    position: () => actor()?.position ?? absent,
    throwDart() {
      throwing = 0.7;
    },
    reset() {
      remove();
      throwing = routine = retry = gathering = 0;
      items.update(undefined, false, false, false);
    },
    dispose() {
      remove();
      items.dispose();
    },
  };
}
