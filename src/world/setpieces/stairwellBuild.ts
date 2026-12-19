import * as THREE from 'three';
import type { Stalker } from '../../render/fx/stalker.ts';

const smooth = THREE.MathUtils.smoothstep;

// The skull and the separate snarl share the head joint as their origin.
export const STAIRWELL_HEAD_SCALE = 0.84;

/**
 * Fit one constant body shape before the stairwell's warm-up draw. Skinning
 * still uses the original joint lengths, bind matrices and vertex weights.
 */
export function fitStairwellBuild(stalker: Stalker): void {
  stalker.root.traverse(mesh => {
    if (!(mesh instanceof THREE.SkinnedMesh)) return;
    const { geometry, skeleton } = mesh;
    const { position, normal, skinIndex, skinWeight } = geometry.attributes;
    if (!position || !normal || !skinIndex || !skinWeight) return;

    // The exported pose is mid-stride. Recover each limb's own axis in the
    // mesh's bind space, even though the live rig is already standing.
    const toMesh = mesh.bindMatrix.clone().invert();
    const bindSpace = (bone: THREE.Object3D) => {
      const i = skeleton.bones.indexOf(bone as THREE.Bone);
      return skeleton.boneInverses[i]!.clone().invert().premultiply(toMesh);
    };
    const pivot = (bone: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(bindSpace(bone));
    const head = stalker.rig.lookAt.head.bone;
    const skullOrigin = pivot(head);
    // Each phalanx follows local +X. Thicken the finger pads around this axis,
    // tapering into the original pointed tips without changing reach.
    const digits = [...stalker.rig.chain('fingers.R'), ...stalker.rig.chain('fingers.L')];
    const fingers = new Map(digits.map(({ bone }) => {
      const bind = bindSpace(bone);
      const origin = new THREE.Vector3().setFromMatrixPosition(bind);
      const axis = new THREE.Vector3(1, 0, 0).transformDirection(bind);
      const proximal = !digits.some(j => j.bone === bone.parent);
      return [bone, { origin, axis, proximal }];
    }));
    const chest = new Set(stalker.rig.chain('spine').slice(1).map(j => j.bone));
    const arms = (['arm.L', 'arm.R'] as const).map(side => {
      const chain = stalker.rig.chain(side);
      const shoulder = chain[1]!.bone;
      const elbow = chain[2]!.bone;
      const wrist = chain[3]!.bone;
      const clavicle = chain[0]!.bone;
      chest.add(clavicle);
      for (const helper of clavicle.children) if (helper !== shoulder) chest.add(helper);
      // The skin lives on roll bones and helpers below the IK guides.
      const upper = new Set([shoulder, ...shoulder.children.filter(b => b !== elbow)]);
      const lower = new Set([elbow, ...elbow.children.filter(b => b !== wrist)]);
      return {
        upper, lower, biceps: new THREE.Line3(pivot(shoulder), pivot(elbow)),
        forearm: new THREE.Line3(pivot(elbow), pivot(wrist)),
        left: side === 'arm.L',
      };
    });
    // This Stalker owns its geometry. Bake the change once, without adding
    // another morph target or modifying the shared source asset.
    const surface = new THREE.BufferGeometry();
    surface.setIndex(geometry.index);
    surface.setAttribute('position', position);
    surface.computeVertexNormals();
    const before = surface.getAttribute('normal').clone();
    const p = new THREE.Vector3();
    const delta = new THREE.Vector3();
    const radial = new THREE.Vector3();
    const pad = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      pad.setScalar(0);
      const arm = arms[p.x > 0 ? 0 : 1]!;
      let torso = 0, upper = 0, lower = 0, headWeight = 0;
      for (let k = 0; k < 4; k++) {
        const bone = skeleton.bones[skinIndex.getComponent(i, k)]!;
        const w = skinWeight.getComponent(i, k);
        if (bone === head) headWeight += w;
        else if (arm.upper.has(bone)) upper += w;
        else if (arm.lower.has(bone)) lower += w;
        else if (chest.has(bone)) torso += w;
        else {
          const finger = fingers.get(bone);
          if (finger) {
            radial.subVectors(p, finger.origin);
            const along = radial.dot(finger.axis);
            radial.addScaledVector(finger.axis, -along);
            const web = finger.proximal ? smooth(along, 4, 12) : 1;
            pad.addScaledVector(radial, w * 0.32 * web * (1 - smooth(along, 11, 22)));
          }
        }
      }

      // Rusher bind units. Flare from the ribs to the clavicles, lift the
      // traps and push two pectoral masses forward either side of the sternum.
      const ribs = smooth(p.y, 113, 146);
      const pec = Math.exp(-(((Math.abs(p.x) - 14) / 13) ** 2 + ((p.y - 140) / 14) ** 2));
      delta.set(
        p.x * 0.23 * ribs,
        9 * smooth(p.y, 143, 173),
        (p.z - 6) * ribs * 0.14 + 7 * pec * smooth(p.z, 6, 23),
      ).multiplyScalar(torso);

      // Broaden the cap and upper arm perpendicular to the bone. The shorter
      // left arm needs more girth to balance the oversized gripping arm.
      if (upper > 0) {
        const t = arm.biceps.closestPointToPointParameter(p, false);
        arm.biceps.at(Math.max(0, t), radial);
        radial.subVectors(p, radial);
        const cap = 1 - smooth(t, 0.06, 0.85);
        const muscle = Math.exp(-(((t - 0.54) / 0.24) ** 2));
        const width = (arm.left ? 0.47 : 0.39) * (0.66 + cap + 0.72 * muscle);
        delta.addScaledVector(radial, upper * width * (1 - smooth(radial.length(), 17, 27)));
        delta.x += upper * cap * (arm.left ? 4 : -4);
      }
      if (lower > 0) {
        const t = arm.forearm.closestPointToPointParameter(p, false);
        arm.forearm.at(t, radial);
        radial.subVectors(p, radial);
        const width = (arm.left ? 0.65 : 0.32) * (1 - smooth(t, 0.38, 0.92));
        delta.addScaledVector(radial, lower * width);
      }
      // Leave room for the arm folds and the tucked jaw in the bind pose.
      // The back of the right shoulder also needs to rest flush on Flight 4B.
      const underarm = arm.left
        ? Math.hypot((p.x - 26) / 9, (p.y - 140) / 12, (p.z - 1) / 14)
        : Math.hypot((p.x + 30) / 10, (p.y - 131) / 10, (p.z - 5) / 14);
      const throat = Math.hypot((p.x + 1) / 25, (p.y - 150) / 24, (p.z - 46) / 18);
      const contact = Math.hypot((p.x + 25) / 29, (p.y - 158) / 19, (p.z - 6) / 22);
      const blend = smooth(torso + upper + lower, 0.19, 0.68) * smooth(underarm, 0.35, 1.55)
        * smooth(throat, 0.94, 1.65) * smooth(contact, 0.78, 1.55);
      // Blend into the neck once it carries most of the weight. Recess the
      // original chin behind the snarl's palate even when the neck bends.
      const skull = smooth(headWeight, 0, 0.55);
      const chin = (1 - smooth(throat, 0.65, 1.18)) * (1 - smooth(p.y, 139, 155));
      p.addScaledVector(delta, blend).add(pad);
      p.lerp(skullOrigin, (1 - STAIRWELL_HEAD_SCALE) * (skull + 0.8 * chin));
      position.setXYZ(i, p.x, p.y, p.z);
    }

    // Rotate the authored normals with the surface so UV seams keep their
    // original smoothing and the wet highlights follow the new silhouette.
    surface.computeVertexNormals();
    const after = surface.getAttribute('normal');
    const turn = new THREE.Quaternion();
    for (let i = 0; i < position.count; i++) {
      const from = radial.fromBufferAttribute(before, i);
      const to = delta.fromBufferAttribute(after, i);
      if (from.equals(to)) continue;
      turn.setFromUnitVectors(from, to);
      p.fromBufferAttribute(normal, i).applyQuaternion(turn);
      normal.setXYZ(i, p.x, p.y, p.z);
    }
    position.needsUpdate = normal.needsUpdate = true;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  });
}
