import * as THREE from 'three';
import { solveTwoBone } from '../../actors/ik.ts';
import type { NpcDirector } from '../../ai/npcs.ts';
import type { EventBus } from '../../core/events.ts';
import type { Flags } from '../../script/types.ts';
import type { Level } from '../level.ts';
import { buildTagDeskProps } from './tagDeskProps.ts';

const ease = THREE.MathUtils.smoothstep;
const V = THREE.Vector3;

/** Running scenes take precedence over once flags, which are set at the start of a scene. */
export function deskProgress(flags: Readonly<Flags>, reception: number | null, office: number | null) {
  const returned = flags['seq:admin_moment'] || flags.heard_overheard_reception_1;
  const called = flags['seq:admin_hale'] || flags.round_admin_done;
  return {
    reception: reception ?? (returned ? Infinity : 0),
    office: office ?? (called ? Infinity : 0),
  };
}

/** Both desks use the world hand targets on the actual cast. No held items or separate scene actors survive a reset. */
export function wireTagDesks(level: Pick<Level, 'anchor' | 'roomGroup'>, npcs: Pick<NpcDirector, 'actor' | 'command'>, events: EventBus) {
  const desk = (room: string, id: string) => {
    const group = new THREE.Group();
    group.name = id;
    group.position.copy(level.anchor(id)!.pos);
    level.roomGroup(room)!.add(group);
    return group;
  };
  const reception = desk('R14a', 'reception_counter');
  const office = desk('R14c', 'hale_desk');
  const props = buildTagDeskProps(reception, office);
  let visit: number | null = null, call: number | null = null;
  let answer: number | null = null;
  let directions = false;
  let staged = false;
  const reset = () => {
    staged = false;
    visit = call = answer = null;
    directions = false;
  };
  const off = [
    events.on('game:restarted', reset),
    events.on('level:reset', reset),
    events.on('sequence:started', ({ id }) => {
      if (id === 'admin_moment') visit = 0;
      if (id === 'admin_hale') call = 0;
    }),
    events.on('speech:started', ({ id }) => {
      if (id === 'overheard_reception_1_02') answer = 0;
      if (id === 'admin_assistant_01') directions = true;
    }),
    events.on('sequence:ended', ({ id }) => {
      if (id === 'admin_moment') {
        visit = answer = null;
        directions = false;
        for (const npc of ['assistant', 'admin_visitor', 'exec_1']) npcs.actor(npc, false)?.lookAt(null);
      }
      if (id === 'admin_hale') {
        call = null;
        npcs.actor('hale', false)?.lookAt(null);
      }
    }),
  ];

  const ear = new V(), grip = new V();
  const formsLook = new V(0.1, 0.08, -0.24).add(reception.position);
  const analystLook = new V(0.65, 0.73, 0.58).add(reception.position);
  const assistantLook = new V(0.55, 0.48, -0.24).add(reception.position);
  const visitorLook = new V(-0.74, 0.76, -0.83).add(reception.position);
  const cradle = new V(0.139, 0.149, 0.54);
  const down = new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), -Math.PI / 2);

  function reach(npc: string, side: 'L' | 'R', origin: THREE.Vector3, x: number, y: number, z: number, weight = 1) {
    const body = npcs.actor(npc, false)?.body;
    if (!body) return;
    body.handTargetWeights[side] = weight > 0 ? weight : 1;
    if (weight <= 0) body.handTargets[side] = null;
    else (body.handTargets[side] ??= new V()).set(x, y, z).add(origin);
  }

  function counter(t: number, eye: THREE.Vector3) {
    const active = visit !== null;
    const showing = ease(t, 0, 0.77);
    const lower = ease(t, 6.6, 7.45);
    const setDown = ease(t, 0.74, 2.15);
    const release = ease(t, 2.2, 3.06);
    const square = t === Infinity ? 1 : ease(answer ?? 0, 0.15, 1.18);
    const { forms, badge, mug } = props;
    forms.rotation.y = (1 - square) * 0.2;
    forms.position.x = 0.025 * (1 - square);
    forms.position.z = 0.021 * (1 - square);
    for (const side of ['L', 'R'] as const) {
      const sign = side === 'L' ? 1 : -1;
      reach('assistant', side, reception.position, 0.29 + forms.position.x,
        0.097, -0.24 + forms.position.z + sign * (0.15 - 0.03 * square));
    }

    // The badge hangs below the visitor's thumb. His left hand is on the north side of the approach.
    badge.position.set(-0.49 + 0.22 * showing, THREE.MathUtils.lerp(0.32 + 0.115 * showing, 0.007, lower), -0.82 + 0.256 * showing);
    badge.rotation.set(-Math.PI / 2 * lower, -1.12 * (1 - lower), -0.11);
    const b = badge.position;
    reach('admin_visitor', 'L', reception.position, b.x - 0.068, b.y + 0.067, b.z - 0.082, 1 - ease(t, 7.3, 7.88));
    mug.position.set(0.314 - 0.056 * setDown, 0.048 + 0.29 * (1 - setDown), 0.378 - 0.068 * setDown);
    const analyst = npcs.actor('exec_1', false);
    const carrying = t < 2.15;
    if (analyst && carrying !== analyst.body.holdingMug) {
      analyst.body.setHeldItem(carrying ? 'mug' : undefined);
      if (carrying) analyst.resetPose('lean_coffee');
      else if (analyst.basePose === 'lean_coffee') analyst.resetPose('idle');
    }
    mug.visible = !carrying;
    const m = mug.position;
    reach('exec_1', 'R', reception.position, m.x + 0.085, m.y + 0.027, m.z + 0.016, 1 - release);
    if (active) {
      const glance = t > 2 && t < 2.9;
      npcs.actor('assistant', false)?.lookAt(() => directions ? eye : glance ? analystLook : square > 0 && square < 1 ? formsLook : visitorLook);
      npcs.actor('admin_visitor', false)?.lookAt(() => assistantLook);
      npcs.actor('exec_1', false)?.lookAt(() => t < 1.4 ? formsLook : assistantLook);
    }
  }

  function director(t: number) {
    const { folder, phone } = props;
    const slide = ease(t, 0.57, 1.79);
    const hangUp = ease(t, 3.0, 4.14);
    folder.position.z = -0.319 + 0.306 * slide;
    folder.rotation.y = -0.092 + 0.125 * slide;
    reach('hale', 'R', office.position, 0.295, 0.074, folder.position.z - 0.052);

    // Follow the ear through speech and gaze, then turn the earpiece down onto the two cradle hooks.
    const hale = npcs.actor('hale', false);
    if (hale && hangUp < 1) {
      hale.head(ear).sub(office.position);
      phone.position.copy(ear).add(grip.set(-0.049, -0.073, 0.143)).lerp(cradle, hangUp);
      phone.position.x -= Math.sin(Math.PI * hangUp) * 0.11;
      phone.rotation.set(0, 0, -0.52);
      phone.quaternion.slerp(down, hangUp);
    } else {
      phone.position.copy(cradle);
      phone.quaternion.copy(down);
    }
    props.cord();
    const p = phone.position;
    const rest = ease(t, 4.14, 4.72);
    reach('hale', 'L', office.position, THREE.MathUtils.lerp(p.x + 0.059, 0.316, rest),
      THREE.MathUtils.lerp(p.y - 0.065 * (1 - hangUp) + 0.04 * hangUp, 0.075, rest), THREE.MathUtils.lerp(p.z + 0.039, 0.29, rest));
  }

  const elbow = new V().set(0.29, -0.13, 0.26).add(office.position);
  const fingerAxis = new V(), palm = new V();
  const worldQ = new THREE.Quaternion(), rotation = new THREE.Quaternion();
  const coffeeElbow = new V(0.77, 0.16, 0.13).add(reception.position);
  const wrist = new V();
  // The rig supplies the finger wrap and the local grip. Solve backwards from the
  // tabletop mug so the handle stays on the same side throughout the transfer.
  function levelCoffee() {
    const body = npcs.actor('exec_1', false)?.body;
    if (!body?.holdingMug) return;
    const { upperArm_R, foreArm_R, hand_R } = body.bones;
    const mug = hand_R.getObjectByName('held_mug');
    if (!mug) return;
    worldQ.copy(props.mug.quaternion).multiply(rotation.copy(mug.quaternion).invert());
    wrist.copy(mug.position).applyQuaternion(worldQ).negate().add(props.mug.position).add(reception.position);
    solveTwoBone(upperArm_R, foreArm_R, hand_R, wrist, coffeeElbow);
    hand_R.quaternion.copy(worldQ.premultiply(foreArm_R.getWorldQuaternion(rotation).invert()));
    hand_R.updateMatrixWorld(true);
  }
  let serving = false;
  let phoneWeight = 0;
  return {
    update(dt: number, flags: Readonly<Flags>, eye: THREE.Vector3) {
      if (visit !== null) visit += dt;
      if (call !== null) call += dt;
      if (answer !== null) answer += dt;
      const time = deskProgress(flags, visit, call);
      if (!staged) {
        staged = true;
        // The same staff member belongs to admin_hall. Its proximity and availability checks
        // prevent speech while he is absent or on his way back from the desk.
        if (time.reception !== Infinity) void npcs.command('npcMoveTo', { npc: 'exec_1', to: 'anchor:admin_coffee', instant: true });
      }
      counter(time.reception, eye);
      director(time.office);
      serving = !props.mug.visible && eye.distanceToSquared(reception.position) < 81;
      phoneWeight = eye.distanceToSquared(office.position) < 81 ? 1 - ease(time.office, 3, 4.14) : 0;
    },
    // The ordinary console reach bends elbows back. On a call the elbow rests on the desk,
    // and the fingers follow the upright receiver. Run after the speech and gaze layers.
    afterActors() {
      if (serving) levelCoffee();
      if (!phoneWeight) return;
      const body = npcs.actor('hale', false)?.body;
      if (!body?.handTargets.L) return;
      const { upperArm_L, foreArm_L, hand_L } = body.bones;
      solveTwoBone(upperArm_L, foreArm_L, hand_L, body.handTargets.L, elbow, phoneWeight);
      hand_L.getWorldQuaternion(worldQ);
      fingerAxis.set(0, -1, 0).applyQuaternion(worldQ);
      palm.set(-0.58, 0.8, -0.18).normalize();
      worldQ.premultiply(rotation.setFromUnitVectors(fingerAxis, palm));
      hand_L.quaternion.slerp(worldQ.premultiply(foreArm_L.getWorldQuaternion(rotation).invert()), phoneWeight);
      hand_L.updateMatrixWorld(true);
    },
    dispose() {
      for (const fn of off) fn();
      props.dispose();
    },
  };
}
