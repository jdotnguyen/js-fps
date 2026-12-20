import * as THREE from 'three';
import type { Animator } from './animator.ts';
import type { Look } from './bodyGeometry.ts';
import { JOINT_INDEX, type JointName } from './skeleton.ts';
import { drapeUniform } from './workwearDrape.ts';

const smooth = THREE.MathUtils.smoothstep;
const clamp = (v: number) => THREE.MathUtils.clamp(v, 0, 1);
const bell = (x: number) => Math.exp(-x * x);
type Bones = Readonly<Record<JointName, THREE.Bone>>;

/** The assistant scan has no finger joints. The left fingers wrap the
 * injured right sleeve and the right fingers relax over the knee. Arc
 * length stays fixed, with a gentler bend at the index finger. */
function braceHands(
  g: THREE.BufferGeometry, joints: ReadonlyMap<JointName, THREE.Vector3>, unit: number, delta: THREE.BufferAttribute,
): void {
  const pos = g.getAttribute('position'), skin = g.getAttribute('skinIndex'), uv = g.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    const joint = skin.getX(i);
    const left = joint === JOINT_INDEX.hand_L || joint === JOINT_INDEX.foreArm_L;
    if (!left && joint !== JOINT_INDEX.hand_R) continue;
    // The wrist and the cuff have the same bones but separate UV islands.
    if (uv.getY(i) < 0.7) continue;
    const sign = left ? 1 : -1;
    const wrist = joints.get(left ? 'hand_L' : 'hand_R')!;
    const x = sign * (pos.getX(i) - wrist.x) / unit;
    const length = (wrist.y - pos.getY(i)) / unit;
    const z = (pos.getZ(i) - wrist.z) / unit;
    if (left && length < 12) {
      // The cross-body wrist twist exposes the scan through the cuff.
      const inset = 0.36 * smooth(-length, -12, 22) * (1 - smooth(-length, 60, 90));
      delta.setXYZ(i, -x * inset * unit, 0, -z * inset * unit);
      continue;
    }
    if (length <= 52) continue;
    const thumb = (1 - smooth(z, -56, -39)) * (1 - smooth(length, 133, 149));
    const knuckle = left ? 106 : 116;
    const radius = (left ? 60 : 123) - (left ? 13 : 34) * smooth(z, -32, 51);
    const arc = Math.max(0, length - knuckle) / radius;
    const offset = radius - (x - 6);
    const fold = smooth(length, 53, 118);
    const inward = (1 - thumb) * offset * (1 - Math.cos(arc)) + thumb * fold * 7;
    const shorten = (1 - thumb) * (radius * arc - offset * Math.sin(arc));
    const gather = -(z - 6) * (0.22 * smooth(length, 87, 183) + 0.16 * thumb * fold);
    delta.setXYZ(i, sign * inward * unit, shorten * unit, gather * unit);
  }
}

/** Subtract the same triangulation at rest to keep the artist's split normals. */
function normalDeltas(g: THREE.BufferGeometry, targets: THREE.BufferAttribute[]): THREE.BufferAttribute[] {
  const pos = g.getAttribute('position');
  const temp = new THREE.BufferGeometry();
  const moved = new THREE.BufferAttribute(new Float32Array(pos.array), 3);
  temp.setIndex(g.index);
  temp.setAttribute('position', moved);
  temp.computeVertexNormals();
  const base = temp.getAttribute('normal').array.slice();
  const result = targets.map(target => {
    for (let i = 0; i < moved.array.length; i++) moved.array[i] = pos.array[i]! + target.array[i]!;
    temp.computeVertexNormals();
    const normals = temp.getAttribute('normal');
    const delta = new Float32Array(base.length);
    for (let i = 0; i < delta.length; i++) delta[i] = normals.array[i]! - base[i]!;
    return new THREE.BufferAttribute(delta, 3);
  });
  temp.dispose();
  return result;
}

/** Correctives on the two imported uniforms. Express the sculpt in millimetres
 * from the bind joints, before the live skeleton turns the head or bends the legs. */
export class WorkwearMotion {
  private readonly trench: boolean;
  private face?: number[];
  private mouth?: number[];
  private brace?: { weights: number[]; index: number };
  private lastTime = 0;
  private cloth?: { weights: number[]; sit: number; left: number; right: number };

  constructor(style: NonNullable<Look['workwear']>) {
    this.trench = style === 'trench';
  }

  bind(mesh: THREE.SkinnedMesh, key: string, joints: ReadonlyMap<JointName, THREE.Vector3>, scale: number): void {
    const face = key === (this.trench ? 'PackedMaterial001' : 'Base_M_D');
    const mouth = !this.trench && key === 'base_mouth';
    const cloth = key === (this.trench ? 'PackedMaterial001' : 'model_body');
    if (!face && !mouth && !cloth) return;
    const g = mesh.geometry, pos = g.getAttribute('position'), normal = g.getAttribute('normal');
    const head = joints.get('head')!;
    const unit = scale / 1000;
    const targets: THREE.BufferAttribute[] = [];
    const add = (name: string) => {
      const a = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
      a.name = name;
      targets.push(a);
      return a;
    };
    const open = face || mouth ? add('articulate') : null;
    const close = face ? add('blink') : null;
    const worry = face ? add('concern') : null;
    const smile = face ? add('smile') : null;
    const eye = this.trench ? 73 : 63;
    for (let i = 0; i < pos.count; i++) {
      const x = (pos.getX(i) - head.x) / unit, a = Math.abs(x), side = Math.sign(x);
      const y = (pos.getY(i) - head.y) / unit, z = (pos.getZ(i) - head.z) / unit;
      if (open && a < 87 && y > -80 && y < 150 && z < -48) {
        const front = smooth(-z, 48, 122) * (1 - smooth(a, 50, 87));
        // Neither scan weights its lower lip to the jaw. The lip seam dips
        // towards the corners. Keep the top teeth still as the chin rolls back.
        const seam = this.trench ? 9 + 1.4 * smooth(a, 2, 10) : -9.5 - 5 * smooth(a, 4, 26);
        // Mina's two lip rims overlap in height. The lower rim faces up,
        // the upper rim down. Splitting by height alone stretches the lip.
        const rim = this.trench ? 3.6 * normal.getY(i) * (1 - smooth(Math.abs(y - seam), 2, 5)) : 0;
        const chin = (1 - smooth(y - seam - rim, -1.4, 0.5)) * front;
        const lip = bell(a / 22) * bell((y - seam) / 9);
        const pull = chin * (1 - smooth(a, 9, this.trench ? 24 : 34) * smooth(y - seam, -24, -2));
        open.setXYZ(i, -side * 1.3 * lip * unit, (1.2 * lip - 13 * pull) * unit, (4.6 * pull - 1.6 * lip) * unit);
        if (!close || !worry || !smile) continue;
        // Slide both lid rims to the same curved line, just in front of the eyeball.
        const dx = a - 32, dy = y - eye;
        const lid = (1 - smooth(Math.abs(dx), 11, 19)) * (1 - smooth(Math.abs(dy), 5, 14)) * front;
        close.setXYZ(i, 0, (-2.1 + dx * 0.04 - dy) * lid * unit, -2.4 * lid * unit);
        const brow = bell((y - eye - 22) / 12) * front;
        const inner = bell((a - 16) / 18) * brow;
        const outer = bell((a - 47) / 19) * brow;
        const corner = bell((a - 24) / 13) * bell((y - seam) / 11) * front;
        const cheek = bell((a - 40) / 21) * bell((dy + 23) / 15) * front;
        worry.setXYZ(i, -side * 2 * inner * unit, (4 * inner - 2 * outer - 2 * corner + cheek) * unit, -2 * inner * unit);
        smile.setXYZ(i, side * 3.5 * corner * unit, (7 * corner + 3 * cheek - 2 * inner) * unit, (3 * corner - 2 * cheek) * unit);
      }
    }
    if (cloth) drapeUniform(g, joints, unit, this.trench, add);
    if (cloth && this.trench) braceHands(g, joints, unit, add('brace'));
    g.morphTargetsRelative = true;
    g.morphAttributes.position = targets;
    g.morphAttributes.normal = normalDeltas(g, targets);
    mesh.updateMorphTargets();
    if (face) this.face = mesh.morphTargetInfluences!;
    if (mouth) this.mouth = mesh.morphTargetInfluences!;
    if (cloth) {
      const ids = mesh.morphTargetDictionary!;
      this.cloth = { weights: mesh.morphTargetInfluences!, sit: ids.sit!, left: ids.sleeve_L!, right: ids.sleeve_R! };
      if (this.trench) this.brace = { weights: mesh.morphTargetInfluences!, index: ids.brace! };
    }
  }

  update(time: number, bones: Bones, animator: Animator, living: boolean): void {
    if (this.brace) {
      const holding = living && (animator.poseName === 'sit_mina_hurt' || animator.poseName === 'sit_mina_still');
      const { weights, index } = this.brace;
      weights[index] = THREE.MathUtils.damp(weights[index]!, holding ? 1 : 0, 14, time - this.lastTime);
      this.lastTime = time;
    }
    if (this.cloth) {
      // Both hips flex when sitting. A single stride should leave the coat loose.
      const bend = Math.min(Math.abs(bones.thigh_L.rotation.x), Math.abs(bones.thigh_R.rotation.x));
      const { weights, sit, left, right } = this.cloth;
      weights[sit] = smooth(bend, 0.48, 1.22);
      weights[left] = smooth(Math.abs(bones.foreArm_L.rotation.x), 0.035, 0.69);
      weights[right] = smooth(Math.abs(bones.foreArm_R.rotation.x), 0.035, 0.69);
    }
    if (!this.face) return;
    const jaw = clamp(-bones.jaw.rotation.x / 0.27);
    this.face[0] = jaw;
    if (this.mouth) this.mouth[0] = jaw;
    const t = time + (this.trench ? 0 : 1.87);
    const cycle = t % 11.9;
    const phase = cycle - (cycle < 4 ? 1.79 : cycle < 8 ? 5.15 : 9.87);
    const blink = smooth(phase, -0.085, 0) * (1 - smooth(phase, 0.032, 0.178));
    const emphasis = animator.speechWeight;
    const accent = animator.speechPulse * emphasis;
    const warm = animator.speechEmote === 'laugh' || animator.speechEmote === 'relieved';
    const distress = animator.speechEmote === 'pained' || animator.speechEmote === 'alarmed';
    const breath = 0.5 + 0.5 * Math.sin(t * 1.89 + Math.sin(t * 0.81));
    this.face[1] = living ? Math.max(blink, 0.02 + 0.065 * breath + (distress ? 0.2 * emphasis : 0)) : 0;
    this.face[2] = living ? clamp(0.12 + 0.24 * breath + 0.5 * accent + (distress ? 0.2 * emphasis : 0)) : 0;
    this.face[3] = living && warm ? 0.54 * emphasis + 0.46 * accent : 0;
  }
}
