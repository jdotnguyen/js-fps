import * as THREE from 'three';
import type { SessionServices } from '../../episodeSession.ts';
import { reviewPose, type DeskReview } from './morningReview.ts';
import { registerLayout, type appointmentSheet } from './morningForms.ts';
import { writingHands } from './writingHands.ts';

type Documents = {
  envelope: THREE.Object3D;
  card: THREE.Object3D;
  manifest: THREE.Group;
  original: THREE.Object3D;
  list: THREE.Group;
  pencil: THREE.Group;
  mask: THREE.Object3D;
  register: ReturnType<typeof appointmentSheet>;
  signed: THREE.Group;
};

const { smoothstep: ease, lerp } = THREE.MathUtils;
const upright = Math.PI/2;
const up = new THREE.Vector3(0,1,0);
const writer = new THREE.Quaternion().setFromEuler(new THREE.Euler(upright,0,0))
  .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(upright,.48,.96,'YZX')));
// Same pencil grip as the relay notebook, expressed relative to the
// surface of the paper (+Z toward the reader).
const penGrip = { wrist: writer, position: new THREE.Vector3(-.131,.1,-.075).applyQuaternion(writer.clone().invert()) };
const inverseGrip = writer.clone().invert();

function rest(item: THREE.Object3D) {
  const parent = item.parent!, position = item.position.clone(), rotation = item.quaternion.clone();
  const at = parent.localToWorld(position.clone());
  function reset() {
    if (item.parent !== parent) parent.add(item);
    item.position.copy(position);
    item.quaternion.copy(rotation);
  }
  return { at, rotation, reset };
}

export function documentScene(s: SessionServices, props: Documents) {
  const { card, envelope, manifest, original, list, pencil, mask, register, signed } = props;
  const homes = { card: rest(card), envelope: rest(envelope), manifest: rest(manifest), list: rest(list) };
  const table = signed.getWorldPosition(new THREE.Vector3());
  table.y += .012;
  const pose = reviewPose();
  const eye = new THREE.Vector3(), point = new THREE.Vector3(), target = new THREE.Vector3();
  const aim = new THREE.Quaternion(), wrist = new THREE.Quaternion(), flat = new THREE.Quaternion();
  const angles = new THREE.Euler();
  let writing: ReturnType<typeof writingHands> | undefined;
  let writerBody: Parameters<typeof writingHands>[0] | undefined;

  function reset() {
    pose.restoreHeading();
    for (const home of Object.values(homes)) home.reset();
    original.position.set(0,-.006,.0008);
    original.rotation.z = 0;
    card.visible = pencil.visible = mask.visible = false;
    register.refresh(false);
  }
  reset();

  function write(row: number, progress: number, weight: number) {
    const initials = row < 0;
    const y = initials ? registerLayout.initials : registerLayout.first+registerLayout.spacing*row+45;
    const start = initials ? 500 : 37, end = initials ? 645 : 731;
    const x = lerp(start,end,progress);
    const baseline = -.006 + (.5-y/1060)*.281;
    mask.visible = progress < 1;
    mask.position.set(((x+end)/1536-.5)*.203,baseline,.00045);
    mask.scale.x = (end-x)/768*.203/.19;
    const stroke = Math.sin(progress*(initials ? 21 : 71));
    pencil.position.set((x/768-.5)*.203,baseline+.005*stroke,.001+.045*(1-weight));
    pencil.rotation.set(upright+.38,0,-.55+.035*stroke,'XYZ');
    pencil.visible = weight > 0;
  }

  function view(review: DeskReview) {
    const { item, time: t } = review;
    const take = item === 'card', place = item === 'place', pages = item === 'manifest';
    const pickup = item === 'list', entry = item === 'entry', signing = item === 'sign';
    const portable = entry || item === 'clipboard';
    const camera = s.camera;
    const home = take ? homes.envelope : place ? homes.card : pages ? homes.manifest : homes.list;
    const desk = signing ? table : home.at;
    const yaw = portable ? s.player.yaw : take ? upright : place || pickup ? -upright : 0;
    const lower = ease(review.stow,0,1);
    const put = place ? ease(t,.32,.98) : signing ? ease(t,1.38,2.08) : 0;
    const lift = portable || place || signing ? 1-put : ease(t,.42,1.13);
    const out = pickup ? ease(t,1.31,1.74) : entry ? ease(t,1.13,1.45) : lower;
    const rise = portable || place || signing ? ease(t,0,.41) : 1;
    const lean = ease(t,0,.43)*(1-out)*(place ? 1-ease(t,.97,1.28) : signing ? 1-ease(t,2.05,2.48) : 1);
    const turn = ease(review.spread,0,1);
    const split = take ? ease(t,.91,1.52) : 0;

    if (portable) eye.copy(camera.position);
    else {
      const depth = lerp(.46,.69,lift);
      eye.set(Math.sin(yaw)*depth,lerp(.51,.8,lift),Math.cos(yaw)*depth).add(desk);
      camera.position.lerp(eye,lean);
    }
    const pitch = lerp(-.89,-.49,lift);
    aim.setFromEuler(angles.set(pitch,yaw,0,'YXZ'));
    camera.quaternion.slerp(aim,lean);
    const half = take ? lerp(.17,.12,split) : place ? .155 :
      pages ? Math.max(.226,.253*turn/camera.aspect) : .215;
    const distance = THREE.MathUtils.clamp(half/Math.tan(camera.fov*Math.PI/360),take || place ? .156 : .24,.4);
    const low = 1-rise+out;
    point.set(.112*turn,-.47*low,-distance-.08*low).applyQuaternion(aim).add(eye);
    const root = take ? envelope : place ? card : pages ? manifest : list;
    // A carried object must remain visible when its room of origin is culled.
    if (root.parent !== s.level.group) s.level.group.add(root);
    root.visible = true;
    root.position.lerpVectors(desk,point,lift);
    flat.copy(home.rotation);
    if (signing) flat.setFromEuler(angles.set(-upright,0,0,'YXZ'));
    root.quaternion.slerpQuaternions(flat,aim,lift);
    if (take) {
      if (card.parent !== s.level.group) s.level.group.add(card);
      card.visible = split > 0;
      card.quaternion.copy(root.quaternion);
      card.position.copy(root.position);
      // Keep the pass behind the envelope until its left edge clears.
      const clear = ease(split,.74,1);
      card.translateZ(-.008*(1-clear));
      card.translateX(.065*Math.sin(split*Math.PI));
      root.translateX(-.183*split);
      root.translateY(-.067*split);
      root.translateZ(-.057*clear);
      root.rotateZ(.14*split);
    } else if (pages) {
      // Free the original from the spring and hold both versions side by side.
      original.position.set(-.226*turn,-.006-.005*turn-.03*Math.sin(turn*Math.PI),
        .0008+.012*turn+.038*Math.sin(turn*Math.PI));
      original.rotation.z = .065*turn;
    } else if (!place) register.refresh(signing);

    const writeWeight = entry ? ease(t,.1,.37)*(1-ease(t,1.04,1.29)) :
      signing ? ease(t,.23,.59)*(1-ease(t,1.22,1.6)) : 0;
    if (entry || signing) write(review.row,entry ? ease(t,.39,1.05) : ease(t,.62,1.23),writeWeight);
    const body = s.playerBody?.humanoid;
    if (!body?.group.visible || body.bones.upperArm_R.scale.x < .1) return;
    target.set(0,-1.68,.105).applyAxisAngle(up,yaw).add(eye);
    const fingers = pose.place(body,target,yaw,lean);
    const reach = ease(t,0,portable || place || signing ? .28 : .44) * (place || signing ? lean : 1);
    for (const side of ['L','R'] as const) {
      const right = side === 'R', sign = right ? 1 : -1;
      if (place && !right) continue;
      if (right && (entry || signing)) {
        if (body !== writerBody) {
          writerBody = body;
          writing = writingHands(body);
        }
        writing?.(0,writeWeight);
        pose.hands.rotation.copy(root.quaternion);
        root.localToWorld(target.copy(pencil.position));
        const contact = pose.hands.carry(body,'R',target,penGrip,reach*writeWeight);
        // While the arm is blending in or out, the paper target and
        // the actual grip diverge. Keep the pencil with the fingers.
        if (writeWeight < 1 && pencil.visible) {
          pencil.position.copy(root.worldToLocal(contact));
          body.bones.hand_R.getWorldQuaternion(wrist);
          wrist.premultiply(flat.copy(root.quaternion).invert()).multiply(inverseGrip);
          pencil.quaternion.premultiply(wrist);
        }
        continue;
      }
      const grip = pages && !right ? original : root;
      const width = take ? .094 : place ? .066 : pages ? .112 : .122;
      const scoop = 1-ease(lift,0,.22);
      point.set((width+.04*scoop)*sign,place ? -.008 : take ? -.015 : -.052,-.043+.069*scoop);
      grip.localToWorld(point);
      if (take && right) point.lerp(card.localToWorld(target.set(.071,-.012,-.043)),ease(split,0,.27));
      grip.getWorldQuaternion(wrist);
      wrist.multiply(flat.setFromEuler(angles.set(Math.PI,-.58*sign*scoop,.85*sign,'YZX')));
      fingers[side](reach);
      pose.hands.touch(body,side,point,angles.setFromQuaternion(wrist),reach);
    }
  }
  return { view, reset, restoreHeading: pose.restoreHeading };
}
