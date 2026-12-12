/**
 * How big an examined object is in every state it can reach (change `examine-objects` D1): the farthest vertex from the
 * object's centre with each part at rest and with each part fully out (slides run, hinges open, takes lifted, latches
 * down). The held view sizes the object by the first and keeps the second in frame, so turning the object or pulling
 * its parts never leaves the screen (the release capsule's handle slides 6 cm out of its foot, the ID holder's back
 * swings open 110 degrees).
 */
import * as THREE from 'three';
import type { ExaminePart } from '../../data/types/examine.ts';
import type { ExamineModel, ExamineView } from './build.ts';

/** A view with every part at rest (twists at their start) or every part fully out, all shown. */
function extremeView(parts: readonly ExaminePart[], out: boolean): ExamineView {
  const states = new Map<string, number>();
  for (const p of parts) states.set(p.id, p.kind === 'twist' ? (p.start ?? 0) : out ? 1 : 0);
  return { state: (part) => states.get(part) ?? 0, visible: () => true };
}

const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _v = new THREE.Vector3();

/** The farthest vertex of the object from its centre, in the object's own space (metres). */
function farthest(object: THREE.Object3D): number {
  object.updateWorldMatrix(true, true);
  _inv.copy(object.matrixWorld).invert();
  let r2 = 0;
  object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const pos = (o.geometry as THREE.BufferGeometry).getAttribute('position');
    if (pos === undefined) return;
    _m.multiplyMatrices(_inv, o.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(_m);
      r2 = Math.max(r2, _v.lengthSq());
    }
  });
  return Math.sqrt(r2);
}

/** How far an object reaches from its centre (metres): at rest, and at most in any state. */
export interface ExamineFit {
  rest: number;
  reach: number;
}

/**
 * What the held view fits: the farthest vertex at rest (its size on screen) and over the rest and fully-out poses (what
 * must stay in frame). Leaves the model at rest; the caller snaps it to the live state afterwards.
 */
export function examineFit(model: ExamineModel): ExamineFit {
  const parts = model.def.parts;
  model.snap(extremeView(parts, true));
  const out = farthest(model.object);
  model.snap(extremeView(parts, false));
  const rest = Math.max(farthest(model.object), 1e-3);
  return { rest, reach: Math.max(out, rest) };
}
