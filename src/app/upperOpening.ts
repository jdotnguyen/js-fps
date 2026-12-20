import * as THREE from 'three';
import type { SetPieceEnemy } from '../world/setpieces/types.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';
import { wireUpperDeparture } from './upperDeparture.ts';
import { watchWardrobe } from './upperWatch.ts';

const position = (x: number, z: number) => new THREE.Vector3(x, 4, z);
const hall = 'D_U03_U04';
const exit = 'D_U04_U06';
const channel = 'ud_opening';
const watchPost = position(62.04, 19.27);
const officePost = position(52.96, 6.87);
export const quartersPost = position(49.7, -0.4);

interface Guard {
  id: string;
  at: THREE.Vector3;
  pose: string;
  delay: number;
  /** Imported body: each watch member is a different person, the same one dead and risen (ep04-the-window-seat D2). */
  model: string;
  actor?: SetPieceEnemy;
  /** Wearing the watch kit (ep04 only, src/app/upperWatch.ts). */
  dressed?: boolean;
}

function guard(id: string, x: number, z: number, pose: string, delay: number, model: string): Guard {
  return { id: 'ud_' + id, at: position(x, z), pose, delay, model };
}

/** Bodies the watch and Novak wear; the session preloads these with the level. */
export const WATCH_MODELS = ['jay'] as const;

/** Muster beats: Katie calls ahead, kneels by Ellis, counts the dead, then the power dips and the watch rises. */
type Beat = 'roll' | 'check' | 'count' | 'rise';
const BEAT_MIN: Record<Beat, number> = { roll: 0, check: 1, count: 0.6, rise: 0 };
// Missed or unloaded lines never stall the scene.
const BEAT_MAX: Record<Beat, number> = { roll: 9, check: 6, count: 4.5, rise: 0 };
const RECOVER_MIN = 1.6;
const RECOVER_MAX = 7;

/** Katie's watch and the office from the train cutaway. Only committed outcomes survive a reload. */
export function wireUpperOpening(o: UpperSession, advance: () => void) {
  const { level, game, npcs, speech, player, interactions } = o;
  const f = game.flags;
  const watch = [
    // Ellis, the colleague Katie checks, rises first at her side.
    guard('watch_a', 61.45, 19.64, 'corpseProne', 0, 'jay'),
    guard('watch_b', 69.6, 14.4, 'corpseSide', 0.65, 'jay'),
    guard('watch_c', 62, 11.25, 'corpseSupine', 1.75, 'jay'),
    guard('watch_d', 65.9, 9, 'corpseProne', 2.5, 'jay'),
  ];
  const ellis = watch[0]!;
  const novak = guard('novak', 49.6, 7.96, 'corpseSide', 0, 'jay');
  const katie = () => npcs.actor('heins', false);
  const p = player.body;
  let disposed = false;
  let handedOff = false;
  let musterTime = -1;
  let beat: Beat = 'roll';
  let beatTime = 0;
  let kneeling = false;
  let attackStarted = false;
  let warned = false;
  // After the watch falls Katie stays with them through her line before heading for the office (this visit only).
  let recoverTime = -1;
  let officeTime = f.ud_safe ? 0 : -1;
  let lastLine: Promise<unknown> | undefined;
  let speaking = false;
  let destination: THREE.Vector3 | undefined;
  let aimTime = 0;
  let aiming = false;
  let recovery = 0;
  let black = false;
  const darkened = new Map<THREE.MeshStandardMaterial, number>();
  function outage(off: boolean) {
    if (black === off) return;
    black = off;
    for (const id of ['ud_muster_a', 'ud_muster_b', 'ud_threshold', 'ud_north', 'ud_west']) {
      level.setLight(id, off ? 'off' : id === 'ud_muster_a' ? 'flicker' : 'steady');
    }
    if (off) {
      level.roomGroup?.('U03')?.traverse(obj => {
        if (!(obj instanceof THREE.Mesh)) return;
        for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
          if (!(mat instanceof THREE.MeshStandardMaterial) || darkened.has(mat) || mat.emissive.getHex() === 0) continue;
          darkened.set(mat, mat.emissiveIntensity);
          mat.emissiveIntensity *= 0.025;
        }
      });
    } else {
      for (const [mat, intensity] of darkened) mat.emissiveIntensity = intensity;
      darkened.clear();
    }
  }
  const wardrobe = watchWardrobe();
  const detail = [...watch, novak];
  const stage = () => f.ud_equipped ? 'quarters' : f.ud_novak_down ? 'locker' : f.ud_muster_clear ? 'security'
    : attackStarted ? 'stand' : musterTime < 0 ? 'muster' : 'check';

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
      npc: g.id, kind: 'security', model: g.model, dead: true, blood: true, pose: g.pose, at: g.at.toArray(),
      ...(g === novak ? { missingLimbs: ['foreArm_R'] } : {}),
    });
  }

  function rise(g: Guard) {
    if (g.actor) return;
    // Session forwards these standard EnemyDirector spawn options. Wait for a streamed model before replacing the body.
    const old = npcs.actor(g.id, false)?.body;
    const actor = o.enemies.spawn('shambler', g.at, old?.heading ?? 0, {
      id: g.id, look: 'security', model: g.model, start: 'rise', pose: g.pose, blood: 'heavy', whiteEyes: true,
      ...(g === novak ? { missingLimbs: ['foreArm_R'] as const } : {}),
    });
    if (!actor) return;
    g.actor = actor;
    if (old && actor.body) actor.body.inheritPose(old);
    if (g !== ellis && g !== novak) o.sound('ribCrush', g.at, 0.8, 0.78 + g.delay * 0.18);
    // The same kit on the risen body as on the dead one.
    wardrobe.dress(g.id, o.guardBones(g.id));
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
      a.lookAt(null);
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
      a.lookAt(() => a.body.aimTarget);
      a.resetPose('aim_pistol');
      aimTime = 1.15;
    }
    a.turnTo(Math.atan2(a.position.x - feet.x, a.position.z - feet.z));
    a.body.aimTarget = new THREE.Vector3(feet.x, feet.y + 1.28, feet.z);
    aimTime -= dt;
    if (threat === novak) {
      a.body.aimTarget.y -= THREE.MathUtils.smoothstep(-aimTime, 0, 1.2);
      return;
    }
    if (aimTime > 0) return;
    aimTime = 1.5;
    a.body.kickSlide();
    o.sound('squadPistolShot', a.position);
    o.assistGuard(threat.id, 24);
  }

  function kneel(down: boolean) {
    const a = katie();
    if (!a || kneeling === down) return;
    kneeling = down;
    if (down) {
      const chest = npcs.actor(ellis.id, false)?.body?.bones?.chest;
      const touch = chest?.getWorldPosition(new THREE.Vector3()) ?? ellis.at.clone();
      touch.y += 0.11;
      a.turnTo(Math.atan2(a.position.x - touch.x, a.position.z - touch.z));
      a.lookAt(() => touch);
      if (a.body.handTargets) a.body.handTargets.R = touch;
      a.resetPose('kneel_revive');
    } else {
      if (a.body.handTargets) a.body.handTargets.R = null;
      a.lookAt(null);
      a.resetPose();
    }
  }

  /** The approach, the check and the count, each held for its line (or a cap). True once the power dips. */
  function recognize(dt: number): boolean {
    if (beat === 'rise') return true;
    beatTime += dt;
    const a = katie();
    const ready = !speaking && beatTime >= BEAT_MIN[beat] && (beat !== 'roll' || (!!a && !a.moving));
    if (!ready && beatTime < BEAT_MAX[beat]) return false;
    beatTime = 0;
    if (beat === 'roll') {
      beat = 'check';
      kneel(true);
      say('check');
      o.score('watch');
    } else if (beat === 'check') {
      beat = 'count';
      say('watch');
    } else {
      beat = 'rise';
      o.sound('conservatoryBreakerTrip', position(64, 17), 2.1, 0.84);
      o.sound('powerDown', position(62, 19), 1.55);
      outage(true);
      return true;
    }
    return false;
  }

  function muster(room: string | null, dt: number) {
    if (musterTime < 0) {
      if (!f.ud_access_line && room === 'U01') {
        f.ud_access_line = true;
        say('access');
      }
      if (!f.ud_stair_call && (room === 'U02' || room === 'U03')) {
        f.ud_stair_call = true;
        say('roll');
      }
      if (room !== 'U03') return;
      musterTime = 0;
      o.signal('check');
    }
    if (!recognize(dt)) return;
    const before = musterTime;
    musterTime += dt;
    const crossed = (time: number) => before < time && musterTime >= time;
    const body = npcs.actor(ellis.id, false)?.body;
    if (crossed(0.42)) {
      body?.convulse?.('hand_L', 0.5);
      o.sound('jointSnap', ellis.at, 0.94, 1.16);
    }
    if (crossed(0.92)) {
      body?.convulse?.('shoulder_R', 1.1);
      o.sound('ribCrush', ellis.at, 1.55);
    }
    if (crossed(1.52)) {
      body?.convulse?.('chest', 0.93);
      o.sound('tissueShift', ellis.at, 1.4);
    }
    if (crossed(2.1)) {
      body?.convulse?.('spine', 1.3);
      o.sound('jointSnap', ellis.at, 1.5, 0.72);
    }
    if (crossed(2.55)) {
      o.sound('chokedBreath', ellis.at, 1.3);
      outage(false);
      o.score('rise');
    }
    for (const g of watch) if (musterTime >= 2.85 + g.delay) rise(g);
    // A delayed model can leave even Ellis motionless after the blackout.
    if (!attackStarted && watch.some(g => g.actor)) {
      attackStarted = true;
      o.signal('stand');
    }
    // Ellis comes up beside her. Jay's warning breaks the kneel.
    if (ellis.actor && !warned) {
      warned = true;
      kneel(false);
      say('up', true);
    }
    cover(dt, watch);
    if (!watch.every(g => g.actor && !g.actor.alive)) return;
    lower();
    level.setLight('ud_muster_a', 'steady');
    f.ud_muster_clear = true;
    level.setDoor(hall, 'open');
    say('watch_clear');
    o.score('aftermath');
    recoverTime = 0;
    o.signal('security');
    o.checkpoint('cp_ud_security', 'Security Hall');
  }

  function office(room: string | null, dt: number) {
    if (f.ud_equipped) {
      walk(quartersPost, Math.PI / 2);
      if (!speaking && ((room === 'U04' && p.z <= 3.8) || p.z <= 2)) {
        handedOff = true;
        advance();
      }
      return;
    }
    if (recoverTime >= 0) {
      recoverTime += dt;
      if ((speaking || recoverTime < RECOVER_MIN) && recoverTime < RECOVER_MAX) return;
      recoverTime = -1;
    }
    walk(officePost, Math.PI / 2);
    if (!f.ud_danny && !f.ud_safe && room === 'U05') {
      f.ud_danny = true;
      say('danny');
    }
    if (officeTime < 0 || f.ud_novak_down) return;
    officeTime += dt;
    if (officeTime < 3.7) return;
    if (!novak.actor) {
      rise(novak);
      if (!novak.actor) return;
      o.ensureAmmo?.('pistol', 12);
      o.sound('propCartKnock', novak.at, 1.25, 0.72);
      o.sound('stalkerSnarl', novak.at, 1.4, 0.9);
      o.score('danny');
      say('freeze');
    }
    cover(dt, [novak]);
    if (!novak.actor || novak.actor.alive) return;
    lower();
    recovery += dt;
    if (recovery < 1.45) return;
    f.ud_novak_down = true;
    o.score('aftermath');
    say('steel');
    o.signal('locker');
  }

  const atSafe = () => !disposed && player.alive && level.currentRoomId() === 'U05' && !!f.ud_muster_clear && !f.ud_safe;
  const atLocker = () => !disposed && player.alive && level.currentRoomId() === 'U05' && !!f.ud_novak_down && !f.ud_equipped;
  const inspect = {
    prompt: 'Inspect the empty safe',
    enabled: atSafe,
    use() {
      if (!atSafe()) return;
      f.ud_safe = true;
      say('empty', true);
      say('hand');
      officeTime = 0;
    },
  };
  const removeSafe = interactions.add({
    ...inspect, id: 'ud_inspect_safe',
    box: { min: [49.6, 4.62, 9.04], max: [51.34, 6.34, 9.65] },
  });
  // From the hall the first thing in reach is the boltwork on the swung-out leaf.
  const removeLeaf = interactions.add({
    ...inspect, id: 'ud_inspect_leaf',
    box: { min: [51.03, 4.83, 8.04], max: [51.68, 5.94, 9.14] },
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
      // The dead watch spawn asynchronously: dress each body once it is there.
      for (const g of detail) {
        if (!g.dressed && !g.actor && !(g === novak ? f.ud_novak_down : f.ud_muster_clear)) g.dressed = wardrobe.dress(g.id, npcs.actor(g.id, false)?.body?.bones);
      }
      if (departure) {
        if (!departure.update(dt)) {
          if (!f.ud_access_line && katie()?.moving) {
            f.ud_access_line = true;
            say('access');
          }
          if (departure.authorized) walk(watchPost, 0);
          return;
        }
        departure.dispose();
        departure = null;
        o.signal('muster');
        o.checkpoint('cp_ud_start', 'Upper Deck Access');
      }
      const room = level.currentRoomId();
      if (!f.ud_muster_clear) {
        walk(watchPost, 0);
        muster(room, dt);
      } else office(room, dt);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      outage(false);
      kneel(false);
      departure?.dispose();
      lower();
      removeSafe();
      removeLeaf();
      removeLocker();
      speech.stopChannel(channel);
      for (const g of detail) {
        if (g.actor?.alive) g.actor.remove();
        if (!g.actor) void npcs.command('despawn', { npc: g.id });
      }
      if (!handedOff) void npcs.command('despawn', { npc: 'heins' });
      // Shared buffers only: kit meshes leave with their bodies.
      wardrobe.dispose();
    },
  };
}
