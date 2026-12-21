import * as THREE from 'three';
import { reviewPose, type DeskReview, type ReviewServices } from './morningReview.ts';

const { smoothstep: ease, lerp } = THREE.MathUtils;

export function drawerScene(s: ReviewServices, drawer: THREE.Group, slip: THREE.Mesh, figures: THREE.Mesh) {
  const rest = drawer.position.x;
  const { hands, place, restoreHeading } = reviewPose();
  const target = new THREE.Vector3(), point = new THREE.Vector3(), aim = new THREE.Quaternion();
  const angles = new THREE.Euler(0,0,0,'YXZ'), palm = new THREE.Quaternion();
  function reset() {
    restoreHeading();
    drawer.position.x = rest;
    for (const page of [slip,figures]) {
      page.position.set(0,page === slip ? -.032 : -.034,0);
      page.rotation.set(-Math.PI/2,Math.PI/2,0,'YXZ');
    }
  }
  reset();
  function view(review: DeskReview) {
    const t = review.time;
    const bend = ease(t,0,.54), pull = ease(t,.5,1.1), lift = ease(t,1.36,review.duration);
    const turn = ease(review.spread,0,1);
    const camera = s.camera;
    // Lean around the chair back on the open side of the pedestal.
    const pitch = lerp(-.93 - .18 * pull,-.69,lift);
    const yaw = lerp(1.95 + .18 * pull,Math.PI / 2,lift);
    const eye = target.set(37.31 + .045 * pull,1.2 + .075 * lift,10.16);
    camera.position.lerp(eye,bend);
    camera.quaternion.slerp(aim.setFromEuler(angles.set(pitch,yaw,0)),bend);
    drawer.position.x = rest + .32 * pull;
    // Both sheets start in the folder. Keep their apparent size stable
    // across player FOV settings without changing the gameplay lens.
    const distance = THREE.MathUtils.clamp(.204 / Math.tan(camera.fov * Math.PI / 360),.21,.38);
    point.set(0,-.012,-distance).applyQuaternion(aim).add(eye);
    drawer.worldToLocal(point);
    const arc = s.settings.get().reducedMotion ? 0 : Math.sin(turn * Math.PI);
    for (const page of [slip,figures]) {
      const front = page === slip;
      const aside = front ? turn : 1 - turn;
      page.position.set(0,front ? -.032 : -.034,0).lerp(point,lift);
      // Lift vertically inside the tray before crossing its front lip.
      page.position.x *= ease(lift,.34,.74);
      page.rotation.set(lerp(-Math.PI/2,pitch,lift),Math.PI/2,
        (front ? .105 : -.07) * aside * lift,'YXZ');
      page.translateX((front ? -.212 : .016) * aside * lift);
      page.translateY((front ? -.048 : -.017) * aside * lift);
      page.translateZ((front ? .007 + .023 * arc : -.005) * lift);
    }
    const body = s.playerBody?.humanoid;
    if (!body?.group.visible || body.bones.upperArm_R.scale.x < .1) return;
    const follow = ease(pull,.1,.82);
    const bound = place(body,target.set(37.46 + .205 * follow - .17 * lift,-.65 + .265 * lift,10.21 - .1 * follow + .05 * lift),yaw,bend);
    for (const side of ['R','L'] as const) {
      const right = side === 'R', sign = right ? 1 : -1;
      const contact = right ? ease(t,1.07,1.39) : 1;
      const reach = right ? ease(t,.06,.5) : ease(t,.88,1.36);
      if (!reach) continue;
      const page = right ? figures : slip;
      // Scoop the two outer edges first, then roll the wrists flat under
      // the pages once they clear the sides of the drawer.
      const scoop = 1 - ease(lift,0,.29);
      page.localToWorld(point.set((.096 + .057 * scoop) * sign,-.04,-.043 + .064 * scoop));
      palm.setFromEuler(angles.set(Math.PI,-.6 * sign * scoop,.85 * sign,'YZX')).premultiply(page.quaternion);
      drawer.localToWorld(target.set(.217,.009,-.018));
      target.lerp(point,contact);
      target.y += .133 * Math.sin(contact * Math.PI);
      aim.setFromEuler(angles.set(0,Math.PI,1.46,'YXZ')).slerp(palm,contact);
      angles.setFromQuaternion(aim);
      bound[side](reach);
      if (right) bound.hook(ease(t,.34,.56) * (1 - ease(t,1.04,1.19)));
      hands.touch(body,side,target,angles,reach);
    }
  }
  return { view, reset, restoreHeading };
}
