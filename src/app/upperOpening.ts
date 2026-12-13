import * as THREE from 'three';
import type { SetPieceEnemy } from '../world/setpieces/types.ts';
import type { UpperSession } from './upperDeck.ts';
import { wireUpperDeparture } from './upperDeparture.ts';

const position = (x: number, z: number) => new THREE.Vector3(x, 4, z);
const hall = 'D_U03_U04';
const exit = 'D_U04_U06';
const channel = 'ud_opening';

interface Guard {
  id: string;
  at: THREE.Vector3;
  pose: string;
  delay: number;
  actor?: SetPieceEnemy;
}

function guard(id: string, x: number, z: number, pose: string, delay: number): Guard {
  return { id: 'ud_' + id, at: position(x, z), pose, delay };
}

/** Katie's watch and the office from the train cutaway. Only committed outcomes survive a reload. */
export function wireUpperOpening(o: UpperSession, advance: () => void) {
  const { level, game, npcs, speech, player, interactions } = o;
  const f = game.flags;
  const watch = [
    guard('watch_a', 61.45, 19.64, 'corpseProne', 0),
    guard('watch_b', 69.6, 14.4, 'corpseSide', 0.65),
    guard('watch_c', 62, 11.25, 'corpseSupine', 1.75),
    guard('watch_d', 65.9, 9, 'corpseProne', 2.5),
  ];
  const novak = guard('novak', 49.6, 7.96, 'corpseSide', 0);
  const katie = () => npcs.actor('heins', false);
  const p = player.body;
  let disposed = false;
  let handedOff = false;
  let musterTime = -1;
  let officeTime = f.ud_safe ? 0 : -1;
  let lastLine: Promise<unknown> | undefined;
  let speaking = false;
  let destination: THREE.Vector3 | undefined;
  let aimTime = 0;
  let aiming = false;
  const stage = () => f.ud_equipped ? 'quarters' : f.ud_novak_down ? 'locker' : f.ud_muster_clear ? 'security' : musterTime < 0 ? 'muster' : 'stand';

  function say(id: string, jay = false) {
    const { done } = speech.say('ud_' + id, { channel, at: jay ? () => p : () => katie()?.position ?? null });
    speaking = true;
    lastLine = done;
    void done.then(() => {
      if (!disposed && lastLine === done) speaking = false;
    });
  }

  function lay(g: Guard) {
    void npcs.command('spawn', {
      npc: g.id, kind: 'security', model: 'guard1', dead: true, blood: true, pose: g.pose, at: g.at.toArray(),
      ...(g === novak ? { missingLimbs: ['foreArm_R'] } : {}),
    });
  }

  function rise(g: Guard) {
    if (g.actor) return;
    // Session forwards these standard EnemyDirector spawn options. Wait for a streamed model before replacing the body.
    const actor = o.enemies.spawn('shambler', g.at, 0, {
      id: g.id, look: 'security', model: 'guard1', start: 'rise', pose: g.pose, blood: 'heavy', whiteEyes: true,
      ...(g === novak ? { missingLimbs: ['foreArm_R'] as const } : {}),
    });
    if (!actor) return;
    g.actor = actor;
    void npcs.command('despawn', { npc: g.id });
    actor.hunt();
  }

  function walk(to: THREE.Vector3, yaw: number) {
    const a = katie();
    if (!a || (destination?.equals(to) && (a.moving || a.position.distanceTo(to) < 0.5))) return;
    destination = to;
    void a.moveTo(to, { yaw, speed: 3.4 });
  }

  function lower() {
    const a = katie();
    if (aiming && a) {
      a.body.aimTarget = null;
      a.resetPose();
      a.turnTo(null);
    }
    aiming = false;
    aimTime = 0;
  }

  function cover(dt: number, guards: Guard[]) {
    const a = katie();
    if (!a || a.moving) return;
    const threat = guards.find(g => g.actor?.alive && level.navGraph().direct(a.position, g.actor.feet(), 0));
    if (!threat?.actor) {
      lower();
      return;
    }
    const feet = threat.actor.feet();
    if (!aiming) {
      aiming = true;
      a.resetPose('aim_pistol');
      aimTime = 1.15;
    }
    a.turnTo(Math.atan2(a.position.x - feet.x, a.position.z - feet.z));
    a.body.aimTarget = new THREE.Vector3(feet.x, feet.y + 1.28, feet.z);
    aimTime -= dt;
    if (aimTime > 0) return;
    aimTime = threat === novak ? 0.46 : 1.5;
    a.body.kickSlide();
    o.sound('squadPistolShot', a.position);
    o.assistGuard(threat.id, threat === novak ? 65 : 24);
  }

  function muster(room: string | null, dt: number) {
    if (musterTime < 0) {
      if (room === 'U02' || room === 'U01') {
        walk(position(63.3, 23.25), 0);
        if (!f.ud_access_line && room === 'U02') {
          f.ud_access_line = true;
          say('access');
        }
      }
      if (room !== 'U03') return;
      musterTime = 0;
      say('watch');
      o.signal('stand');
    }
    walk(position(62.45, 18.55), 0);
    const before = musterTime;
    musterTime += dt;
    if (before < 2.9 && musterTime >= 2.9) {
      o.sound('metalKnock', position(66, 14));
      level.setLight('ud_muster_a', 'off');
      level.setLight('ud_muster_b', 'off');
    }
    if (before < 3.65 && musterTime >= 3.65) {
      level.setLight('ud_muster_a', 'flicker');
      level.setLight('ud_muster_b', 'steady');
      say('up', true);
    }
    for (const g of watch) if (musterTime >= 3.25 + g.delay) rise(g);
    cover(dt, watch);
    if (!watch.every(g => g.actor && !g.actor.alive)) return;
    lower();
    level.setLight('ud_muster_a', 'steady');
    f.ud_muster_clear = true;
    level.setDoor(hall, 'open');
    say('watch_clear');
    o.signal('security');
    o.checkpoint('cp_ud_security', 'Security Hall');
  }

  function office(room: string | null, dt: number) {
    if (f.ud_equipped) {
      walk(position(56.56, 3.05), 0);
      if (!speaking && ((room === 'U04' && p.z <= 3.8) || p.z <= 2)) {
        handedOff = true;
        advance();
      }
      return;
    }
    walk(position(52.4, 7.39), Math.PI / 2);
    if (!f.ud_danny && !f.ud_safe && room === 'U05') {
      f.ud_danny = true;
      say('danny');
    }
    if (officeTime < 0 || f.ud_novak_down) return;
    officeTime += dt;
    if (officeTime < 3.7) return;
    rise(novak);
    cover(dt, [novak]);
    if (!novak.actor || novak.actor.alive) return;
    lower();
    f.ud_novak_down = true;
    say('steel');
    o.signal('locker');
  }

  const atSafe = () => !disposed && player.alive && level.currentRoomId() === 'U05' && !!f.ud_muster_clear && !f.ud_safe;
  const atLocker = () => !disposed && player.alive && level.currentRoomId() === 'U05' && !!f.ud_novak_down && !f.ud_equipped;
  const removeSafe = interactions.add({
    id: 'ud_inspect_safe', prompt: 'Inspect the empty safe',
    box: { min: [49.6, 4.62, 9.04], max: [51.34, 6.34, 9.65] },
    enabled: atSafe,
    use() {
      if (!atSafe()) return;
      f.ud_safe = true;
      say('empty', true);
      say('hand');
      officeTime = 0;
    },
  });
  const removeLocker = interactions.add({
    id: 'ud_draw_rifles', prompt: 'Take the two rifles', hold: 0.55,
    box: { min: [46.31, 4, 6.43], max: [47, 6.03, 7.78] },
    enabled: atLocker,
    use() {
      if (!atLocker()) return;
      f.ud_equipped = true;
      o.sound('metalKnock', position(46.9, 7.1));
      o.equipRifles();
      say('trace');
      o.signal('quarters');
      level.setDoor(exit, 'open');
    },
  });

  level.setDoor(hall, f.ud_muster_clear ? 'open' : 'locked');
  level.setDoor(exit, f.ud_equipped ? 'open' : 'locked');
  // Older saves can already be on the stairs without a departure flag.
  const boarding = !f.ud_muster_clear && !f.ud_departed && o.visit === 'ud_start' &&
    (level.currentRoomId() === 'UR15a' || p.z > 30);
  const at = boarding ? 'anchor:ud_departure_katie' : f.ud_muster_clear ? [56.8, 4, 9] : [52.92, 0, 27.7];
  void npcs.command('spawn', { npc: 'heins', kind: 'heins', at });
  let departure = boarding ? wireUpperDeparture(o) : null;
  if (!f.ud_muster_clear) watch.forEach(lay);
  if (!f.ud_novak_down) lay(novak);
  o.signal(departure ? 'departure' : stage());
  if (!f.ud_opening_started) {
    f.ud_opening_started = true;
    if (departure) o.checkpoint('cp_ud_departure', 'Car B at Departure');
    else if (f.ud_muster_clear) o.checkpoint('cp_ud_security', 'Security Hall');
    else o.checkpoint('cp_ud_start', 'Upper Deck Access');
  }

  return {
    stage: () => departure ? 'departure' : stage(),
    update(dt: number) {
      if (disposed || handedOff || !player.alive) return;
      if (departure) {
        if (!departure.update(dt)) return;
        departure.dispose();
        departure = null;
        o.signal('muster');
        o.checkpoint('cp_ud_start', 'Upper Deck Access');
      }
      const room = level.currentRoomId();
      if (!f.ud_muster_clear) muster(room, dt);
      else office(room, dt);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      departure?.dispose();
      lower();
      removeSafe();
      removeLocker();
      speech.stopChannel(channel);
      for (const g of [...watch, novak]) {
        if (g.actor?.alive) g.actor.remove();
        if (!g.actor) void npcs.command('despawn', { npc: g.id });
      }
      void npcs.command('despawn', { npc: 'heins' });
    },
  };
}
