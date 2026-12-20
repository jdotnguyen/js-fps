import * as THREE from 'three';
import { DEFAULT_MOTOR } from '../actors/motor.ts';
import { clearWalk } from '../ai/nav.ts';
import type { NpcActor } from '../ai/npcActor.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';

declare module '../core/events.ts' {
  interface EventMap {
    'transit:train_door': { carId: string; open: boolean; instant?: boolean };
  }
}

const door = 'D_UR15a_U01';
const carId = 'ud_car_b';

/** The opening owns Heins throughout. This controller only directs her until Jay crosses into Access. */
export function wireUpperDeparture(o: UpperSession) {
  const { level, events, npcs, player } = o;
  const f = o.game.flags;
  const cabin = level.anchor('ud_departure_katie')!.pos;
  const platform = level.anchor('ud_departure_platform')!.pos;
  const crossing = level.anchor('ud_departure_crossing')!.pos;
  const reader = level.anchor('ud_departure_reader')!;
  const device = level.panelDevice(door, reader.pos)!;
  const normal = new THREE.Vector3().copy(device.normal);
  const touch = new THREE.Vector3().copy(device.pos).addScaledVector(normal, 0.025);
  let disposed = false;
  let phase: 'docking' | 'opening' | 'walk' | 'scan' | 'wait' = 'docking';
  let elapsed = 0;
  let directing: NpcActor | null = null;

  // The shared shell resets with the boarding gap open. Rebuild the release only at the cabin start.
  if (!f.ud_departed) {
    level.setDoor(door, 'locked');
    if (player.body.x >= cabin.x) events.emit('transit:train_door', { carId, open: false, instant: true });
    else phase = 'opening';
  }

  function releaseReader(a: NpcActor) {
    a.body.handTargets.R = null;
    a.body.handTargetNormals.R = null;
    a.body.handTargetWeights.R = 1;
    a.resetPose();
    a.turnTo(null);
  }

  function update(dt: number): boolean {
    if (disposed || f.ud_departed || !player.alive || dt <= 0) return !!f.ud_departed;
    if (phase === 'wait') {
      if (level.currentRoomId() !== 'U01') return false;
      f.ud_departed = true;
      return true;
    }
    if (phase === 'docking') {
      // The pressure clamp seats before the boarding leaf moves. Both samples are warm with this room.
      if (elapsed === 0) o.sound('doorPressureClose', cabin);
      elapsed += dt;
      if (elapsed < 0.84) return false;
      events.emit('transit:train_door', { carId, open: true });
      o.sound('doorPressureOpen', cabin);
      phase = 'opening';
    }
    const a = npcs.actor('heins', false);
    if (!a) return false;
    if (phase === 'opening') {
      if (!clearWalk(level.collision, cabin, platform, DEFAULT_MOTOR.radius)) return false;
      phase = 'walk';
      directing = a;
      void a.moveTo(reader.pos, { track: [platform, crossing, reader.pos], speed: 1.52, yaw: reader.yaw });
      return false;
    }
    if (phase === 'walk') {
      if (a.moving) return false;
      // A blocked move also resolves. Replan from the current spot without walking back to the coach.
      if (a.position.distanceTo(reader.pos) > 0.36) {
        void a.moveTo(reader.pos, { speed: 1.52, yaw: reader.yaw });
        return false;
      }
      a.turnTo(reader.yaw);
      a.resetPose('biometric_scan');
      a.body.handTargets.R = touch;
      a.body.handTargetNormals.R = normal;
      a.body.handTargetWeights.R = 0;
      phase = 'scan';
      elapsed = 0;
      return false;
    }
    elapsed += dt;
    a.body.handTargetWeights.R = THREE.MathUtils.smoothstep(elapsed, 0.18, 0.69);
    if (elapsed >= 1.05) {
      releaseReader(a);
      level.setDoor(door, 'open');
      o.sound('doorUnlocked', touch);
      phase = 'wait';
      directing = null;
    }
    return false;
  }

  return {
    update,
    get authorized() { return phase === 'wait'; },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (directing && phase === 'walk') directing.stopMove();
      if (directing && phase === 'scan') releaseReader(directing);
      directing = null;
    },
  };
}
