import * as THREE from 'three';
import type { Humanoid } from '../actors/humanoid.ts';
import { solveTwoBone } from '../actors/ik.ts';

/** The two short steps between the end of the turn and Giles's bent-knee stance.
 * Keep one sole down while the other steps back. Reverse the order on leaving. */
export class BenchStep {
  private readonly start: Record<'L' | 'R', THREE.Vector3>;
  private readonly back: boolean;
  private readonly ankle = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion();
  private readonly parent = new THREE.Quaternion();

  constructor(body: Humanoid, back: boolean) {
    this.back = back;
    this.start = { L: body.jointWorld('foot_L'), R: body.jointWorld('foot_R') };
  }

  update(body: Humanoid): boolean {
    const t = body.poseBlend;
    if (t >= 1 || body.poseName !== (this.back ? 'sit_giles_brace' : 'idle')) return false;
    const { ankle, pole, rotation, parent } = this;
    for (const side of ['L', 'R'] as const) {
      const left = side === 'L';
      const thigh = body.bones[`thigh_${side}`];
      const shin = body.bones[`shin_${side}`];
      const foot = body.bones[`foot_${side}`];
      // The ankle marks in sit_giles_brace. On the way out, match the live idle capture.
      if (this.back) {
        if (left) ankle.set(-0.178, 0.101, 0.352);
        else ankle.set(0.193, 0.097, 0.277);
        body.group.localToWorld(ankle);
      } else foot.getWorldPosition(ankle);
      const start = left === this.back ? 0 : 0.5;
      const u = THREE.MathUtils.smoothstep(t, start, start + 0.5);
      ankle.lerp(this.start[side], 1 - u);
      ankle.y += 0.047 * Math.sin(Math.PI * u);
      body.group.localToWorld(pole.set(left ? -0.27 : 0.27, 0.5, -0.4));
      foot.getWorldQuaternion(rotation);
      solveTwoBone(thigh, shin, foot, ankle, pole);
      foot.quaternion.copy(shin.getWorldQuaternion(parent).invert().multiply(rotation));
      foot.updateMatrixWorld(true);
    }
    return true;
  }
}
