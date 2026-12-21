import * as THREE from 'three';
import type { Humanoid } from '../../../actors/humanoid.ts';
import { solveTwoBone } from '../../../actors/ik.ts';
import type { WatchNotebook } from '../../../world/kit/watchNotebook.ts';
import type { SessionHooks, SessionServices } from '../../episodeSession.ts';
import { MINA_WRITE_POSE, NOTEBOOK_ITEM } from './relayClimaxWiring.ts';
import { writingHands } from './writingHands.ts';

const left = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, -0.52, -Math.PI / 2, 'YZX'));
const right = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0.48, 0.96, 'YZX'));

/** Run after the cast director, so the seated idle and head movement can continue over planted hands. */
export function watchWriter(desk: WatchNotebook, mina: () => Humanoid | null) {
  const target = new THREE.Vector3(), pole = new THREE.Vector3();
  const orientation = new THREE.Quaternion(), parent = new THREE.Quaternion();
  let held: THREE.Object3D | null = null;
  let poseHands: ReturnType<typeof writingHands> | undefined;
  let elapsed = 0;

  function reset() {
    if (!held) return;
    held.visible = true;
    held = null;
    poseHands = undefined;
    desk.reset();
    elapsed = 0;
  }

  function update(dt: number) {
    const body = mina();
    const book = body?.carrying('L');
    if (!body || !book || book.userData.item !== NOTEBOOK_ITEM || body.poseName !== MINA_WRITE_POSE) return reset();
    // Avoid reaching from the aisle while the director is still settling her at the mark.
    desk.worldToLocal(body.group.getWorldPosition(target));
    if (Math.abs(target.x) > 0.24 || Math.abs(target.z - 0.48) > 0.2) return reset();
    if (book !== held) {
      reset();
      held = book;
      poseHands = writingHands(body);
    }
    elapsed += dt;
    // Reach while settling into the chair, then open the cover and take up
    // the pencil. Only one copy of Okafor's book is ever visible.
    const weight = THREE.MathUtils.smoothstep(elapsed, 0, 0.36);
    const opening = THREE.MathUtils.smoothstep(elapsed, 0.36, 0.7);
    const pickup = THREE.MathUtils.smoothstep(elapsed, 0.4, 0.75);
    desk.write((elapsed - 0.75) / 1.55, opening, pickup);
    held.visible = !desk.book.visible;
    poseHands?.(weight, pickup);
    for (const side of ['L', 'R'] as const) {
      const writing = side === 'R';
      const hand = body.bones[`hand_${side}`], arm = body.bones[`foreArm_${side}`];
      if (writing) {
        target.set(0.131, 0.075, 0.1).add(desk.pencil.position);
        target.x -= 0.034 * (1 - pickup);
      } else {
        const lift = Math.sin(opening * Math.PI);
        target.set(-0.035 - 0.121 * opening, 0.042 - 0.012 * opening + 0.092 * lift, 0.108 + 0.03 * opening);
      }
      pole.set(writing ? 0.37 : -0.32, -0.12, 0.38);
      desk.localToWorld(target);
      desk.localToWorld(pole);
      solveTwoBone(body.bones[`upperArm_${side}`], arm, hand, target, pole, weight);
      desk.getWorldQuaternion(orientation).multiply(writing ? right : left);
      arm.getWorldQuaternion(parent);
      hand.quaternion.slerp(orientation.premultiply(parent.invert()), weight);
      hand.updateMatrixWorld(true);
    }
  }
  return { update, reset };
}

export function wire({ level, events, npcBody }: SessionServices): SessionHooks {
  const desk = level.roomGroup('H01_relay_gallery')?.getObjectByName('relay:notebook') as WatchNotebook | undefined;
  if (!desk) return {};
  const writer = watchWriter(desk, () => npcBody('mina'));
  const off = [events.on('level:reset', writer.reset), events.on('relay:clear', writer.reset)];
  return {
    update: writer.update,
    dispose() {
      off.forEach(remove => remove());
      writer.reset();
    },
  };
}
