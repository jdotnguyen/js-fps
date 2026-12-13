import * as THREE from 'three';
import type { Humanoid } from '../../../actors/humanoid.ts';
import type { Interactions } from '../../../actors/interaction.ts';
import type { Player } from '../../../actors/player.ts';
import type { NpcActor } from '../../../ai/npcActor.ts';
import { Release } from '../../../game/upperDeck.ts';

type Hands = Pick<Humanoid, 'handTargets' | 'handTargetNormals' | 'handTargetWeights'>;

/** Two independent spring levers. A common bolt can only move with both people at the door. */
export function buildRelease(
  room: THREE.Group,
  interactions: Interactions,
  jay: Player,
  operator: () => Hands | undefined,
  katie: () => NpcActor | null,
  available: () => boolean,
) {
  const rig = new THREE.Group();
  room.add(rig);
  const steel = new THREE.MeshStandardMaterial({ color: 0x55646b, metalness: 0.6, roughness: 0.42 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xe39d2c, metalness: 0.36, roughness: 0.35 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x252727 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xff9a30 });
  const unit = new THREE.BoxGeometry();
  function bar(parent: THREE.Group, material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const m = new THREE.Mesh(unit, material);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const bolt = bar(rig, brass, 20, 6.46, -1.74, 0.65, 0.12, 0.12);
  const mechanism = new Release();
  let side = 1;
  let ready = false;
  const handles = [18.54, 21.46].map((x, i) => {
    const id = 'ud_pull_' + i;
    const lever = new THREE.Group();
    lever.position.set(x, 5.36, -1.63);
    rig.add(lever);
    bar(rig, steel, x, 5.26, -1.79, 0.43, 0.86, 0.13);
    bar(rig, grip, x, 5.24, -1.71, 0.24, 0.65, 0.035);
    bar(rig, lamp, x, 5.61, -1.7, 0.28, 0.046, 0.045);
    for (const offset of [-0.14, 0.14]) bar(lever, brass, offset, 0, -0.03, 0.04, 0.06, 0.25);
    bar(lever, brass, 0, 0, 0.09, 0.4, 0.07, 0.07);
    bar(lever, grip, 0, 0, 0.09, 0.21, 0.077, 0.077);
    const rod = bar(rig, brass, x, 5.93, -1.67, 0.04, 1.14, 0.04);
    bar(rig, steel, (x + 20) / 2, 6.46, -1.8, 1.52, 0.065, 0.08);
    const contact = new THREE.Vector3();
    const off = interactions.add({
      id,
      box: { min: [x - 0.32, 4.8, -1.85], max: [x + 0.32, 5.83, -1.44] },
      get prompt() {
        return ready && side !== i ? 'Pull together' : 'Hold for Katie';
      },
      // The shared travel drives completion. Holding early must never consume a press.
      hold: Infinity,
      use() {},
      enabled: () => available() && Math.hypot(jay.body.x - x, jay.body.z + 1.54) < 0.89,
    });
    return { id, x, lever, rod, contact, off };
  });
  function hand(body: Hands | undefined, target: THREE.Vector3 | null) {
    if (!body) return;
    if (!target && !handles.some((h) => body.handTargets.R === h.contact)) return;
    body.handTargets.R = target;
    body.handTargetWeights.R = 1;
    body.handTargetNormals.R = null;
  }
  function pose(latched: boolean, held: number) {
    const travel = latched ? 1 : mechanism.travel;
    bolt.position.x = 20 + travel * 0.45;
    lamp.color.set(latched ? 0x5ae6af : ready ? 0xffda6e : 0xff8721);
    handles.forEach((h, i) => {
      const pull = (held === i || (ready && side === i) || latched ? 0.06 : 0) + travel * 0.28;
      h.lever.position.y = 5.36 - pull;
      h.rod.position.y = 5.93 - pull;
      h.contact.set(h.x, h.lever.position.y, -1.54);
    });
    hand(operator(), held < 0 ? null : handles[held]!.contact);
    hand(katie()?.body, ready ? handles[side]!.contact : null);
  }
  return {
    mark() {
      const occupied = handles.findIndex((h) => Math.hypot(jay.body.x - h.x, jay.body.z + 1.1) < 1.05);
      if (occupied >= 0) side = 1 - occupied;
      // The west jamb meets the end wall. Keep both marks on the walkable strip.
      return { x: side === 0 ? 18.65 : 21.28, y: 4, z: -0.96 };
    },
    update(dt: number) {
      const actor = katie();
      const mark = this.mark();
      ready = !!actor && !actor.moving && Math.hypot(actor.position.x - mark.x, actor.position.z - mark.z) < 0.19;
      const focus = interactions.focus;
      const held = handles.findIndex((h) => interactions.isHolding(h.id));
      const latched = mechanism.step(dt, held >= 0 && held !== side, ready, false);
      if (focus && held >= 0) focus.progress = mechanism.travel;
      pose(latched, held);
      return latched;
    },
    reset(latched: boolean) {
      ready = false;
      mechanism.step(0, false, false, latched);
      pose(latched, -1);
    },
    dispose() {
      this.reset(false);
      for (const h of handles) h.off();
      rig.removeFromParent();
      for (const resource of [unit, steel, grip, brass, lamp]) resource.dispose();
    },
  };
}
