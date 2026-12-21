import * as THREE from 'three';
import type { drawerScene } from './morningDrawer.ts';
import { callbackPad } from './morningDetails.ts';
import { reviewPose, type DeskItem, type DeskReview, type ReviewServices } from './morningReview.ts';
import type { documentScene } from './morningDocuments.ts';

type Objects = Record<Exclude<DeskItem,'drawer'>, THREE.Object3D>;
const { smoothstep: ease, lerp } = THREE.MathUtils;

function home(item: THREE.Object3D) {
  return { position: item.position.clone(), rotation: item.quaternion.clone() };
}

export function readingScene(s: ReviewServices, drawer: ReturnType<typeof drawerScene>, objects: Objects,
  cover: THREE.Group, leaf: THREE.Group, documents: ReturnType<typeof documentScene>) {
  const rests = { photo: home(objects.photo), callbacks: home(objects.callbacks), diary: home(objects.diary) };
  const hinge = leaf.position.z;
  const pose = reviewPose();
  const eye = new THREE.Vector3(), start = new THREE.Vector3(), point = new THREE.Vector3();
  const aim = new THREE.Quaternion(), wrist = new THREE.Quaternion(), turn = new THREE.Quaternion();
  const angles = new THREE.Euler();
  const restoreHeading = () => {
    pose.restoreHeading();
    drawer.restoreHeading();
    documents.restoreHeading();
  };
  function reset() {
    drawer.reset();
    documents.reset();
    pose.restoreHeading();
    cover.rotation.y = leaf.rotation.y = 0;
    leaf.position.z = hinge;
    for (const id of ['photo','callbacks','diary'] as const) {
      objects[id].position.copy(rests[id].position);
      objects[id].quaternion.copy(rests[id].rotation);
    }
  }
  function view(review: DeskReview) {
    const id = review.item;
    if (id === 'drawer') return drawer.view(review);
    if (id !== 'photo' && id !== 'diary' && id !== 'callbacks') return documents.view(review);
    const item = objects[id], rest = rests[id];
    const photo = id === 'photo', book = id === 'diary';
    const camera = s.camera, t = review.time;
    const bend = ease(t,0,.5), lift = ease(t,.48,1.24);
    const open = book ? ease(t,.97,review.duration) : 0;
    const page = ease(review.spread,0,1);
    const arc = id === 'callbacks' ? 0 : Math.sin(Math.PI * page);
    const reduced = s.settings.get().reducedMotion;
    const width = photo ? .08 : book ? .09 : .111;
    const yaw = Math.PI/2;
    const pitch = lerp(photo ? -.81 : -.91,-.49,lift);
    const desk = item.parent!;
    desk.localToWorld(start.copy(rest.position));
    eye.set(lerp(start.x+(photo ? .375 : .45),37.12,lift),lerp(1.29,1.56,lift),start.z);
    aim.setFromEuler(angles.set(pitch,yaw,0,'YXZ'));
    camera.position.lerp(eye,bend);
    camera.quaternion.slerp(aim,bend);

    // The book needs room for both facing pages and for a leaf to turn
    // towards the eye. Preserve the player's lens throughout the lean.
    const halfHeight = photo ? .157 : book ? Math.max(.206,.225/camera.aspect) : .226;
    const distance = THREE.MathUtils.clamp(halfHeight/Math.tan(camera.fov*Math.PI/360),photo ? .18 : .246,.42);
    const clearance = book ? .15*(Math.sin(Math.PI*open) + arc) : .036*arc;
    point.set(.085*open,0,-distance-clearance).applyQuaternion(aim).add(eye);
    desk.worldToLocal(point);
    item.position.lerpVectors(rest.position,point,lift);
    item.quaternion.slerpQuaternions(rest.rotation,aim,lift);
    if (photo) {
      // The loose print comes off its stand before it turns in her hands.
      item.position.x += .072*Math.sin(Math.PI*lift);
      turn.copy(item.quaternion);
      item.rotateX(Math.PI*page);
    } else if (book) {
      cover.rotation.y = -(Math.PI-.14)*open;
      leaf.rotation.y = -(Math.PI-.18)*page;
      // Allow for the leather pocket on the inside of the front cover.
      leaf.position.z = hinge + .006*page;
    } else {
      item.rotateZ(reduced ? 0 : -.035*lift);
    }
    const body = s.playerBody?.humanoid;
    if (!body?.group.visible || body.bones.upperArm_R.scale.x < .1) return;
    const back = lerp(photo ? .10 : .154,.09,lift);
    const fingers = pose.place(body,point.set(eye.x+back,eye.y-1.65-.103*(1-lift),eye.z),yaw,bend);
    for (const side of ['R','L'] as const) {
      const right = side === 'R', sign = right ? 1 : -1;
      const reach = ease(t,right ? .02 : .09,right ? .46 : .57);
      if (!reach) continue;
      const scoop = photo ? 0 : 1 - ease(lift,0,.24);
      const trace = !right ? 0 : book ? ease(arc,0,.74) : id === 'callbacks' ? ease(t,.92,review.duration) : 0;
      const grip = photo ? .025*(1-arc) : .049;
      point.set((width+.042*scoop+(photo ? .012*arc : 0))*sign - (right ? 0 : .164*open),-grip,-.043+.065*scoop);
      wrist.setFromEuler(angles.set(Math.PI,-.57*sign*scoop,.85*sign,'YZX'));
      if (photo) {
        // Keep the pinch axis level as the two faces exchange places.
        point.applyQuaternion(turn);
        point.add(item.position);
        desk.localToWorld(point);
        wrist.premultiply(turn);
      } else {
        if (book && !right) {
          // The left cover rests slightly proud of the spine. Match its
          // angle so the index stays behind the lining and the notes page.
          point.z += .026*open;
          wrist.premultiply(turn.setFromEuler(angles.set(0,.14*open,0)));
        }
        if (trace) {
          if (book) {
            // Follow the moving lower corner across the spine.
            start.set(.157,-.098,.008).applyQuaternion(leaf.quaternion).add(leaf.position);
          } else {
            const base = Math.floor(review.spread);
            const row = base + ease(review.spread-base,0,1);
            const y = callbackPad.firstRow + 44 + callbackPad.spacing*row;
            start.set(.084,(.5-y/callbackPad.height)*callbackPad.paperHeight,.012);
          }
          // Offset the palm contact to the end of the extended index.
          turn.setFromEuler(angles.set(0,-Math.PI/2,-2.13,'ZYX'));
          wrist.slerp(turn,trace);
          start.add(eye.set(-.012,.084,.026).applyQuaternion(turn));
          point.lerp(start,trace);
          point.z += .068*Math.sin(trace*Math.PI);
        }
        item.localToWorld(point);
        wrist.premultiply(item.quaternion);
      }
      fingers[side](reach);
      if (trace) fingers.trace(trace);
      pose.hands.touch(body,side,point,angles.setFromQuaternion(wrist),reach);
    }
  }
  return { view, reset, restoreHeading };
}
