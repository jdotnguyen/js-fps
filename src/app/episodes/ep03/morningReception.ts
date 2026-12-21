import * as THREE from 'three';
import type { SessionServices } from '../../episodeSession.ts';
import type { Morning } from '../../../game/minaMorning.ts';
import { handContacts } from './morningHands.ts';
import { fingerPose, receptionGrip } from './minaFingers.ts';
import { receiverCord } from './morningPhone.ts';

type Counter = {
  cup: THREE.Object3D;
  own: THREE.Object3D;
  pour: (tilt: number, drunk: number) => void;
  badge: THREE.Object3D;
  forms: THREE.Object3D;
  receiver: THREE.Object3D;
  lamp: THREE.MeshStandardMaterial;
};

const { smoothstep: ease, lerp } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0), across = new THREE.Vector3(1, 0, 0);
const nearEdge = new THREE.Vector3(36.43, .823, 11.18);
const placed = new THREE.Vector3(36.758, .823, 11.18);
const placedRotation = new THREE.Quaternion().setFromAxisAngle(up,-Math.PI / 2);
const other = new THREE.Vector3(36.21, .823, 10.63);
const badgeLook = new THREE.Vector3(36.16, 1.23, 10.35);
const dial = new THREE.Vector3(36.56, .896, 11.542);
const formsLook = new THREE.Vector3(36.72, .84, 10.63);
const cradle = new THREE.Quaternion().setFromAxisAngle(up, Math.PI / 2);
const handsetCenter = new THREE.Vector3(.048, .121, 0);

export function receptionActing(s: SessionServices, morning: Morning, desk: THREE.Group, items: Counter) {
  const { cup, own, badge, forms, receiver } = items;
  const hands = handContacts();
  const target = new THREE.Vector3(), temp = new THREE.Vector3(), angles = new THREE.Euler(0,0,0,'YXZ');
  const from = new THREE.Vector3(), fromQ = new THREE.Quaternion(), ear = new THREE.Quaternion();
  const cord = receiverCord();
  desk.add(cord.mesh);
  const actor = (id: string) => s.npcs?.actor(id, false);
  let time = 0, offer = 0, placing = 0, visit = 0, withdraw = 0, wave = 0;
  let phone = 0, sip = 0, square = 0;
  let first = true, onHook = false;
  let fingers: ReturnType<typeof bind> | undefined;
  function bind(body: NonNullable<SessionServices['playerBody']>['humanoid']) {
    const cup = receptionGrip(body, 'cup');
    const phone = receptionGrip(body, 'phone');
    const paper = fingerPose(body, 'R', b => b.finger === 'thumb' ? .09 : -.5 * b.restCurl);
    const coat = body.group.children.find((m): m is THREE.SkinnedMesh =>
      m instanceof THREE.SkinnedMesh && m.geometry.hasAttribute('aSleeve'));
    // WorkwearMotion ran on the idle pose. After the reach, compress the
    // fabric for the actual elbow bend, ignoring twist about the forearm.
    function sleeve(side: 'L' | 'R', weight: number) {
      const index = coat?.morphTargetDictionary?.[`sleeve_${side}`];
      if (index === undefined || !coat?.morphTargetInfluences) return;
      const { x,z } = body.bones[`foreArm_${side}`].quaternion;
      const bend = 2 * Math.asin(Math.min(1,Math.hypot(x,z)));
      const weights = coat.morphTargetInfluences;
      weights[index] = lerp(weights[index]!,ease(bend,.14,1.4),weight);
    }
    return { body, cup, phone, paper, sleeve };
  }
  const camera = () => s.camera.position;
  const lookAtBadge = () => badgeLook;
  const lookAtDesk = () => formsLook;
  const lookAtVisitor = () => s.npcs?.head('visitor') ?? null;
  const lookAtJay = () => s.npcs?.head('jay') ?? null;
  const actions = {
    answering: false, drinking: false,
    sipTarget(): [number,number,number] {
      return cup.getWorldPosition(temp).toArray();
    },
    reset() {
      fingers = undefined;
      first = true;
      onHook = false;
      badge.visible = false;
      cup.position.copy(placed).sub(desk.position);
      own.position.copy(other).sub(desk.position);
      time = offer = placing = visit = withdraw = wave = phone = sip = square = 0;
      actions.answering = actions.drinking = false;
    },
    update(dt: number, line: string) {
      if (morning.has('staff')) {
        phone = sip = 0;
        return;
      }
      const stage = morning.stage;
      const visiting = line.startsWith('byl_visitor_');
      const elias = actor('elias');
      const tidy = s.game.flags.mina_forms || morning.has('officer');
      if (first) {
        if (stage === 'card') offer = 1;
        if (morning.has('officer') && !visiting) placing = 3;
        if (tidy) square = 1;
        first = false;
      }
      time += dt;
      const offering = stage === 'card' || line.startsWith('byl_coffee_');
      offer = THREE.MathUtils.clamp(offer + dt * (offering ? 1.45 : -2), 0, 1);
      if (visiting) {
        visit += dt;
        if (line === 'byl_visitor_04') withdraw += dt;
        actor('visitor')?.lookAt(visit < .65 || (withdraw > 0 && withdraw < .8) ? lookAtBadge : camera);
        actor('jay')?.lookAt(visit < 3 ? lookAtBadge : withdraw > 0 ? camera : lookAtVisitor);
        actor('visit_giles')?.lookAt(visit < 4 ? lookAtJay : camera);
        actor('visit_okafor')?.lookAt(visit < 5 ? lookAtVisitor : lookAtJay);
      }
      if (line === 'byl_squad_01' || (wave > 0 && wave < 1.45)) wave += dt;
      if (stage === 'desk' || stage === 'card') {
        const glance = !offering || line === 'byl_coffee_03' || actions.drinking;
        elias?.lookAt(glance ? lookAtDesk : camera);
      }
      // The return walk can finish after Mina. Start the lean only once
      // Elias reaches the counter, never pull his hands across the room.
      if (stage === 'officer' && placing < 3 && elias) {
        const close = Math.hypot(elias.position.x - 35.82, elias.position.z - 11.19) < .57;
        if (placing || close) {
          if (!placing) {
            elias.resetPose('lean_coffee');
            elias.turnTo(-Math.PI / 2);
            elias.lookAt(lookAtDesk);
          }
          placing += dt;
          if (placing >= 3) {
            elias.resetPose();
            elias.lookAt(lookAtVisitor);
          }
        }
      }
      phone = THREE.MathUtils.clamp(phone + dt * (actions.answering ? 1.65 : -1.95), 0, 1);
      const ringing = stage === 'desk' || stage === 'greeting';
      const pulse = s.settings.get().reducedFlashing ? 0 : .42 * Math.cos(time * 4);
      items.lamp.emissiveIntensity = phone > 0 ? .48 : ringing ? 1.25 + pulse : 0;
      sip = actions.drinking ? sip + dt : 0;
      if (tidy) square = Math.min(1, square + dt * 1.25);
      const skew = 1 - ease(square,.22,.78);
      forms.rotation.y = -.18 * skew;
      forms.position.set(.016 * skew, .049, .012 * skew);
    },
    pose() {
      if (morning.has('staff')) return;
      const stage = morning.stage;
      const elias = s.npcBody('elias');
      const carried = placing < 3 && !morning.has('manifest');
      const subtle = s.settings.get().reducedMotion ? 0 : 1;
      if (elias && carried) {
        const body = elias.group;
        const show = ease(offer,0,1);
        const lower = ease(placing,.56,1.78);
        const second = ease(placing,.42,1.45);
        const sway = subtle * Math.sin(time * 2.3);
        target.set(-.185,1.13 + .008 * sway,-.29).applyQuaternion(body.quaternion).add(body.position);
        target.lerp(other,second);
        const left = hands.hold(elias,'L',target,elias.heading,0,1 - ease(placing,1.48,2.28));
        own.position.copy(left).lerp(other,ease(second,.83,1)).sub(desk.position);
        own.quaternion.copy(hands.rotation);
        target.set(.177 - .07 * show,1.12 + .07 * show - .008 * sway,-.32 - .235 * show)
          .applyQuaternion(body.quaternion).add(body.position).lerp(nearEdge,lower);
        const right = hands.hold(elias,'R',target,elias.heading + Math.PI,0,1 - ease(placing,2,2.88));
        from.copy(right).lerp(nearEdge,ease(lower,.78,1)).lerp(placed,ease(placing,1.78,2.47));
        // Turn the handle toward the free side as Elias slides it across.
        // Mina can pick up the parked cup without spinning it through her palm.
        fromQ.slerpQuaternions(hands.rotation,placedRotation,ease(placing,1.78,2.47));
      } else {
        from.copy(placed);
        fromQ.copy(placedRotation);
        own.position.copy(other).sub(desk.position);
        own.rotation.set(0,-Math.PI / 2,0);
      }
      cup.position.copy(from).sub(desk.position);
      cup.quaternion.copy(fromQ);
      const visitor = s.npcBody('visitor');
      badge.visible = !!visitor && stage === 'officer' && visit > 0 && withdraw < 1.1;
      if (visitor && badge.visible) {
        const give = ease(visit,0,.78) * (1 - ease(withdraw,.04,1.1));
        target.set(35.94 + .32 * give,1.06 + .23 * give + subtle * .009 * Math.sin(visit * 3),10.14 + .24 * give);
        angles.set(1.46,-1.92,-.22,'YXZ');
        const clip = hands.touch(visitor,'L',target,angles,give);
        badge.position.copy(clip).sub(desk.position);
        badge.rotation.set(.11,1.31,subtle * .06 * Math.sin(visit * 4) - .08,'YXZ');
      }
      const giles = s.npcBody('visit_giles');
      if (giles && wave > 0 && wave < 1.45) {
        const weight = ease(wave,0,.42) * (1 - ease(wave,.91,1.45));
        const swing = subtle * Math.sin(wave * 11);
        target.set(-.32 + .045 * swing,1.69,-.25).applyQuaternion(giles.group.quaternion).add(giles.group.position);
        angles.set(0,giles.heading + Math.PI / 2,Math.PI + .22 * swing,'YXZ');
        hands.touch(giles,'L',target,angles,weight);
      }
    },
    // PlayerBody animates after the NPCs. Solve Mina's hands in the view
    // hook so a walk, seated idle or head turn can't overwrite the grip.
    view() {
      if (morning.has('staff') && onHook) return;
      const body = s.playerBody?.humanoid;
      const yaw = s.player.yaw;
      const eye = s.camera.position;
      const visible = body?.group.visible && body.bones.upperArm_R.scale.x > .1;
      if (body && fingers?.body !== body) fingers = bind(body);
      if (sip > 0) {
        const lift = ease(sip,.18,.71) * (1 - ease(sip,1.07,1.63));
        const tilt = ease(sip,.65,.98) * (1 - ease(sip,1,1.32));
        target.set(.047 - .019 * tilt,-.174 + .018 * tilt,-.215 + .048 * tilt).applyAxisAngle(up,yaw).add(eye);
        target.lerpVectors(from,target,lift);
        if (visible) {
          const reach = ease(sip,0,.2) * (1 - ease(sip,1.58,1.85));
          const squeeze = ease(sip,.075,.35) * (1 - ease(sip,1.46,1.78));
          fingers?.cup?.close(squeeze);
          hands.rotation.setFromAxisAngle(up, yaw - Math.PI + .54 * lift);
          hands.rotation.multiply(ear.setFromAxisAngle(across,-.45 * tilt));
          const actual = hands.carry(body,'R',target,fingers?.cup ?? null,reach);
          fingers?.sleeve('R',reach);
          target.lerp(actual,ease(lift,0,.23));
          // Exchange the handle while the fingers are open, then keep the
          // cup locked to the wrist through the lift and the return.
          cup.quaternion.slerpQuaternions(fromQ,hands.rotation,ease(reach,.12,1));
        }
        cup.position.copy(target).sub(desk.position);
        items.pour(visible ? -.45 * tilt : 0, ease(sip,.92,1.26));
      } else if (square > 0 && square < 1 && visible && eye.distanceToSquared(formsLook) < 3) {
        angles.set(Math.PI / 2,yaw,Math.PI / 2,'YZX');
        const weight = ease(square,0,.32) * (1 - ease(square,.69,1));
        target.set(36.79,.798,10.69).addScaledVector(forms.position,.7);
        if (!s.player.control.state.seated) hands.lean(body,target,weight);
        fingers?.paper(weight);
        hands.touch(body,'R',target,angles,weight);
        fingers?.sleeve('R',weight);
      }
      if (!sip) items.pour(0,s.game.flags.mina_sip ? 1 : 0);
      if (!phone && onHook) return;
      onHook = !phone;
      const lift = ease(phone,.32,1);
      target.set(-.156,-.115,.015).applyAxisAngle(up,yaw).add(eye);
      target.lerpVectors(dial,target,lift);
      ear.setFromEuler(angles.set(-1.22,yaw + Math.PI / 2,0,'YXZ'));
      receiver.quaternion.slerpQuaternions(cradle,ear,lift);
      if (phone > 0 && visible) {
        fingers?.phone?.close(ease(phone,.06,.36));
        hands.rotation.copy(receiver.quaternion);
        const reach = ease(phone,0,.28);
        const contact = hands.carry(body,'L',target,fingers?.phone ?? null,reach);
        fingers?.sleeve('L',reach);
        target.lerp(contact,ease(lift,0,.25));
      }
      receiver.position.copy(target).sub(desk.position).sub(temp.copy(handsetCenter).applyQuaternion(receiver.quaternion));
      cord.follow(receiver);
    },
    dispose() {
      fingers = undefined;
      cord.mesh.geometry.dispose();
    },
  };
  return actions;
}
