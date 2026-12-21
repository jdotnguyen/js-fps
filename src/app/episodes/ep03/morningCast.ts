import * as THREE from 'three';
import type { SessionServices } from '../../episodeSession.ts';
import { visitors, type Morning, type Visitor } from '../../../game/minaMorning.ts';

type Point = [number, number, number];
const waiting: Record<Visitor, [string, Point, number]> = {
  holm: ['botanist1', [-12.56, 32, -74.6], -1.57],
  ferreira: ['office1', [-11.9, 32, -71.35], 0],
  oyelaran: ['ruiz', [-9.7, 32, -71.48], 0],
  duval: ['office2', [-7.25, 32, -76.85], 1.6],
  brandt: ['bram', [-8.8, 32, -75.35], Math.PI],
  abara: ['sung', [-3.75, 32, -72.85], 1.57],
};
// Empty the Exchange before the waiting room feeds into it. Within the room,
// start with the clear aisle and alternate sides of the table.
const travellers = ['hale', 'abara', 'guard', 'elias', 'oyelaran', 'brandt', 'ferreira', 'duval', 'holm'];
const hall: Point = [44.2, 0, 5.6];
const counter: Point = [35.82, 0, 11.19];
const chair: Point = [52.95, 0, 4.55];

export function createCast(s: SessionServices, morning: Morning) {
  const cast = new Set<string>();
  const actor = (id: string) => s.npcs?.actor(id, false);
  const command = (npc: string, action: string, args: Record<string, unknown>) => s.npcs?.command(action, { npc, ...args });
  function spawn(id: string, kind: string, pos: Point, yaw = 0, model?: string, pose = 'idle') {
    if (cast.has(id)) return;
    cast.add(id);
    void command(id, 'spawn', { kind, at: pos, model, pose });
    actor(id)?.place(new THREE.Vector3(...pos), yaw);
  }
  function remove(id: string) {
    if (!cast.delete(id)) return;
    void command(id, 'despawn', { instant: true });
  }
  function move(id: string, to: Point, speed = 1.6, settle?: string) {
    void command(id, 'npcMoveTo', { to, speed, yieldToPlayer: true, settle });
  }
  function face(id: string) {
    const a = actor(id);
    if (!a) return;
    const p = s.player.body;
    a.turnTo(Math.atan2(a.position.x - p.x, a.position.z - p.z));
    a.lookAt(() => s.camera.position);
  }
  function place(id: string, pos: Point, yaw = 0) {
    actor(id)?.stopMove();
    actor(id)?.followTarget(null);
    actor(id)?.place(new THREE.Vector3(...pos), yaw);
  }
  function visible(p: THREE.Vector3) {
    const q = p.clone();
    q.y += 1;
    q.project(s.camera);
    return q.z < 1 && q.z > -1 && Math.abs(q.x) < 1.35 && Math.abs(q.y) < 1.4;
  }
  function recover(id: string, dest: Point) {
    const a = actor(id);
    if (!a || visible(a.position) || visible(new THREE.Vector3(...dest))) return false;
    if (Math.hypot(s.player.body.x - dest[0],s.player.body.z - dest[2]) < 1) return false;
    routes.delete(id);
    place(id,dest);
    face(id);
    return true;
  }
  function welcome() {
    spawn('visitor', 'lab', [35.81, 0, 10.23], -1.57, 'botanist3');
    spawn('jay', 'jay', [35.45, 0, 12.08], -1.57);
    spawn('visit_giles', 'giles', [34.94, 0, 10.73], -1.57);
    spawn('visit_okafor', 'okafor', [35.64, 0, 9.39], -1.88);
  }
  function arrivals() {
    for (const id of visitors) {
      if (id === 'abara' && !morning.has('door')) continue;
      const [model, pos, yaw] = waiting[id];
      if (id === 'abara' && !morning.has('sign')) spawn(id, 'crew', [-1.2, 32, -72], 1.57, model);
      else spawn(id, 'crew', pos, yaw, model);
    }
  }
  function rebuild() {
    clear();
    const has = (st: Parameters<Morning['has']>[0]) => morning.has(st);
    if (!has('garden')) {
      if (!has('staff')) {
        spawn('analyst', 'exec', [43, 0, 5.5], -1.57, 'office3');
        spawn('clerk', 'crew', [46.2, 0, 4.2], 0, 'office2');
      }
      if (!has('manifest')) {
        spawn('hale', 'hale', has('visitor') ? chair : [53.25, 0, 5.38],
          has('visitor') ? 1.57 : -1.57, undefined, has('visitor') ? 'sit_hale' : 'idle');
        if (has('visitor')) welcome();
      }
      const spot: Point = has('ride') ? [80.83,4,52.4] : has('lift') ? [79,4,48] :
        has('walk') ? [47,0,11] : has('stairs') ? [46.8,0,10.9] : has('greeting') ? counter :
        has('manifest') ? [45.96,0,.24] : morning.stage === 'place' ? hall : counter;
      spawn('elias', 'elias', spot, -1.55);
      spawn('crew_quarters', 'crew', [53,4,10], 0, 'sung');
      spawn('watch', 'security', [55,4,8.7], 0, 'guard1');
      spawn('drill_guard', 'security', [57,4,7.4], 0, 'guard1');
      spawn('drill_crew', 'crew', [57.2,4,6.2], Math.PI, 'ruiz');
      spawn('ops', 'crew', [74,4,4.9], 0, 'bram');
    } else {
      spawn('elias', 'elias', has('door') ? [-3.6,32,-71.12] : has('phone') ? [-3,32,-74.7] : [-4.84,32,-10.25]);
      spawn('guard', 'security', [-4.6,32,-73.1], -1.57, 'guard1');
      spawn('operator', 'crew', [-4.6,32,-77.46], Math.PI, 'office3', 'sit_typing');
      spawn('holm', 'crew', waiting.holm[1], waiting.holm[2], waiting.holm[0]);
      if (has('list')) arrivals();
      if (has('bridge')) {
        spawn('hale', 'hale', [-1.2,32,-76], 1.57);
        beginCrossing(morning.stage === 'wait');
      }
    }
  }
  // Walk to successive clear spaces. Each follower passes the same two office doors
  // before spreading out along the rails. No path goes through the glass on a corner.
  const routes = new Map<string, { points: Point[]; delay: number; elapsed: number; speed: number; crossing: boolean }>();
  function route(id: string, points: Point[], delay = 0, speed = 1.6, crossing = false) {
    routes.set(id, { points, delay, elapsed: 0, speed, crossing });
  }
  function beginCrossing(restore = false) {
    travellers.forEach((id, i) => {
      const lane = i % 2 ? -1 : 1;
      const end: Point = i === 0 ? [4,32,-96.92] : [4 + lane * 1.15,32,-95.4 + Math.floor((i - 1) / 2) * 1.42];
      if (restore) { place(id, end, Math.PI); return; }
      const path: Point[] = [];
      const start = actor(id)?.position;
      if (!start) return;
      if (start.x < -6) path.push([-7,32,-72], [-5.1,32,-72]);
      // Round the corner before aiming for the office. On a bridge reload
      // Hale is already at the office door and should keep moving forward.
      if (start.z > -75) {
        if (start.x < -4.8) path.push([-3.38,32,-72.12]);
        path.push([-3.38,32,-75.95]);
      }
      if (start.x < -.85) path.push([-.85,32,-76]);
      path.push([3.96,32,-76.7], [4 + lane * .45,32,-79.2], [4 + lane * .6,32,-86], end);
      route(id, path, i * .82, id === 'hale' ? 2.1 : 1.85, true);
    });
  }
  function update(dt: number) {
    for (const [id, walk] of routes) {
      const a = actor(id);
      const dest = walk.points[0];
      if (!a || !dest || (walk.delay -= dt) > 0) continue;
      const [x,y,z] = dest;
      const d = Math.hypot(x - a.position.x, y - a.position.y, z - a.position.z);
      // Follow the lane through the two narrow bends. The normal motor can
      // steer around Mina instead of cancelling every time she crosses it.
      const proceed = () => {
        if ((walk.crossing && a.position.x >= -7.6) || (y === 4 && a.position.z >= 48)) {
          const goal = { x,y,z };
          void a.moveTo(goal, { speed: walk.speed, track: [goal] });
        } else move(id, dest, walk.speed);
      };
      if (!walk.elapsed || !a.moving) proceed();
      walk.elapsed += dt;
      const last = walk.points.length === 1;
      const waiting = last && z < -89 && a.position.z < -89 &&
        (d < .65 || (walk.elapsed > 8 && d < (id === 'hale' ? 2.5 : 1.6)));
      if (d > .57 && !waiting) {
        if (walk.elapsed < 2.8 + d / walk.speed) continue;
        // A congested threshold can stall a motor. Recover on the next hidden mark only.
        if (visible(a.position) || visible(new THREE.Vector3(x,y,z)) ||
            Math.hypot(x - s.player.body.x,z - s.player.body.z) < 1.25) {
          continue;
        }
        place(id, dest);
      }
      walk.points.shift();
      walk.elapsed = 0;
      if (!walk.points.length) {
        routes.delete(id);
        if (morning.has('bridge') || id === 'hale') {
          a.stopMove();
          face(id);
        }
      }
    }
  }
  function clear() {
    routes.clear();
    for (const id of cast) remove(id);
  }
  const feet = new THREE.Vector3();
  const follow = () => {
    routes.delete('elias');
    actor('elias')?.followTarget(() => feet.copy(s.player.body), 1.45);
  };
  // The player can sprint up two flights or outrun a walking colleague on the
  // rail. Rejoin at the previous doorway only while both positions are hidden.
  const thresholds: Record<string,Point> = {
    U06: [45.1,4,12], U04: [55.25,4,2], U03: [56.7,4,12],
    U16: [67.35,4,6], U17: [79.7,4,4], U18: [80,4,41], MCAR: [80,4,46.5],
    B01_entry: [4,32,-67], E01_signals_hall: [4,32,-70],
  };
  function catchUp(room: string | null) {
    const a = actor('elias');
    if (!a || !room || a.position.distanceToSquared(s.camera.position) < 100) return;
    if (morning.has('phone')) {
      // The exit ramp seals behind Mina. A delayed follower must be inside
      // the Exchange before its hall door locks for the rescue.
      if (a.position.z > -69) recover('elias',[-3.6,32,-71.12]);
      return;
    }
    if (!thresholds[room]) return;
    const dest: Point = room === 'U17' && s.player.body.z > 9
      ? [80,4,s.player.body.z - 3.6] : thresholds[room];
    if (!recover('elias',dest)) return;
    if (morning.stage === 'ride') route('elias',[[80,4,49],[80.85,4,52.45]]);
    else if (morning.stage === 'lift') route('elias',[[79,4,48]]);
    else follow();
  }
  return {
    spawn, remove, move, face, place, actor, route, update, clear, rebuild, welcome, arrivals, beginCrossing,
    walking: (id: string) => routes.has(id),
    gathered: () => travellers.every(id => (actor(id)?.position.z ?? 0) < -89 && !routes.has(id)),
    follow, catchUp,
    recover,
    halt: (id: string) => { routes.delete(id); actor(id)?.stopMove(); },
    leave: () => { for (const id of ['visitor','jay','visit_giles','visit_okafor','hale']) remove(id); },
  };
}
