import type { Humanoid } from '../../../actors/humanoid.ts';
import type { FingerName } from '../../../actors/handPhysics.ts';
import { fingerPose } from './minaFingers.ts';

// The index guides the pencil while the shorter fingers fold under the palm.
const writing: Record<FingerName, [number, number, number]> = {
  thumb: [-.18, .285, .145],
  index: [.44, 1.075, .4],
  middle: [.8, .89, .37],
  ring: [.82, 1.15, .55],
  pinky: [.87, 1.22, .66],
};

export function writingHands(body: Humanoid) {
  const rest = fingerPose(body, 'L', bone => -.55 * bone.restCurl);
  const pinch = fingerPose(body, 'R', bone => writing[bone.finger][bone.phalanx - 1]!, { splay: { thumb: -.48 } });
  return (weight: number, pickup: number) => {
    rest(weight);
    pinch(pickup);
  };
}
