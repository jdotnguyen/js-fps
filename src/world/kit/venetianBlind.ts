import * as THREE from 'three';
import { at, pipe, rounded } from './geom.ts';
import { lathe } from './shapes.ts';
import { boolParam, numParam, PieceBuilder, type PieceDef } from './types.ts';
import { brass, displayFinish, gasket } from './wallDisplay.ts';

// Broad satin highlights keep a whole bank of parallel blades from flaring at grazing angles.
const bronze = displayFinish(0x83593e, 0.78, 0.17);
const tape = displayFinish(0x675445, 0.89, 0);
const grip = displayFinish(0x6c3820, 0.37, 0.07);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Rolled aluminium section. A shallow crown and folded hems pick up narrow bands of light. */
export function blindBlade(width: number, depth: number) {
  const shape = new THREE.Shape();
  const r = depth * 0.5;
  shape.moveTo(-r, -0.004);
  shape.lineTo(-r, 0);
  shape.quadraticCurveTo(0, 0.011, r, 0);
  shape.lineTo(r, -0.004);
  shape.lineTo(r - 0.004, -0.004);
  shape.quadraticCurveTo(0, 0.007, -r + 0.004, -0.004);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 4 })
    .translate(0, 0, -width / 2).rotateY(Math.PI / 2);
}

/** The origin is the centre of the drop, with +Z facing the pull. All hardware is static. */
export function venetianBlind(b: PieceBuilder, f: THREE.Matrix4, width: number, height: number, pull: boolean) {
  const place = (...args: Parameters<typeof at>) => f.clone().multiply(at(...args));
  const head = height / 2, bottom = -head;
  const rows = Math.max(2, Math.round((height - 0.074) / 0.061));
  const pitch = (height - 0.074) / rows;
  const tilt = 0.34;
  const blade = blindBlade(width - 0.012, 0.073);
  const straps = Math.max(2, Math.ceil(width / 1.05));
  for (let i = 0; i < rows; i++) {
    const y = bottom + 0.027 + (i + 0.5) * pitch;
    b.add(blade, bronze, place(0, y, 0, tilt + 0.012 * Math.sin(1.23 * i)));
  }
  // The paired tapes carry each blade on a short transverse thread.
  for (let j = 0; j < straps; j++) {
    const x = width * (j / (straps - 1) - 0.5) * 0.87;
    for (const side of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.014, height - 0.05, 0.003), tape, place(x, 0, side * 0.038));
    }
    for (let i = 0; i < rows; i++) {
      const y = bottom + 0.023 + (i + 0.5) * pitch;
      b.add(new THREE.BoxGeometry(0.006, 0.0025, 0.083), tape, place(x, y, 0, tilt));
    }
    b.add(rounded(0.036, 0.029, 0.088, 0.004, 1), brass, place(x, bottom + 0.014, 0));
  }
  b.add(rounded(width, 0.026, 0.082, 0.006, 1), bronze, place(0, bottom + 0.013, 0));
  b.add(rounded(width, 0.047, 0.087, 0.009, 1), gasket, place(0, head - 0.0235, 0));
  for (const side of [-1, 1]) {
    b.add(new THREE.BoxGeometry(width, 0.006, 0.004), brass, place(0, head - 0.032, side * 0.044));
    b.add(rounded(0.062, 0.052, 0.095, 0.006, 1), bronze, place(side * (width / 2 - 0.031), head - 0.024, 0));
  }
  if (!pull) return;
  const x = width / 2 - 0.032;
  const knot = bottom + height * 0.21;
  for (const s of [-1, 1]) {
    const u = x + s * 0.012;
    b.add(new THREE.TorusGeometry(0.009, 0.0028, 5, 12), brass, place(u, head - 0.042, 0.05, Math.PI / 2));
    b.add(pipe([V(u, head - 0.039, 0.05), V(u + 0.006 * s, knot * 0.25, 0.057), V(x, knot, 0.06)], 0.0034, 1, 6), tape, f);
  }
  b.add(lathe([[0, 0], [0.018, 0], [0.022, 0.007], [0.021, 0.019], [0.012, 0.055],
    [0.014, 0.066], [0.011, 0.075], [0, 0.075]], 16), grip, place(x, knot - 0.075, 0.06));
  for (const [r, dy] of [[0.022, 0.014], [0.014, 0.064]] as const) {
    b.add(new THREE.CylinderGeometry(r, r, 0.007, 16), brass, place(x, knot - 0.075 + dy, 0.06));
  }
}

export const venetianBlindProp: PieceDef = {
  id: 'venetian_blind', family: 'prop', footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    venetianBlind(b, at(0, numParam(p, 'y', 1.96), -0.05, 0, Math.PI),
      numParam(p, 'width', 1.8), numParam(p, 'height', 1.5), boolParam(p, 'pull', true));
    return b.build();
  },
};
