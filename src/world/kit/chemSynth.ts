import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import { getChemPuzzle } from '../../game/chemPuzzle.ts';
import { createChemMaterialKit } from '../../sandbox/chem/materials.ts';
import { BioSynthesizer3D } from '../../sandbox/chem/synthesizerModel.ts';
import { resolvePalette } from './palettes.ts';
import { PieceBuilder, boolParam, numParam, strParam, type PieceDef } from './types.ts';

/** Bench top height (m) the machine stands on, and the bench's size (the machine is about 1.1 x 1.0 m at its base). */
export const SYNTH_BENCH_TOP = 0.92;
const BENCH_W = 1.9;
const BENCH_D = 1.15;

/**
 * The TAG Bio-Synthesizer BS-03 (spec chem-synthesizer), the hero model the chem puzzle sandbox built, standing on its
 * own white bench (`bench: false` leaves the bench out). Front faces -Z, as every kit prop. It idles: liquid sloshes,
 * bubbles rise, the target line and readouts glow. Playing the puzzle in the level is not wired yet (the
 * `ep02_josh_synth` pool's `variant` 0-2 is only what it shows). Its meshes stay unmerged (they animate) and its own
 * point lights are left out: the room's lights claim the slots. In Node without a canvas it builds the bench alone.
 */
function chemSynthesizer(p: Record<string, string | number | boolean>, m: Materials, pb: PieceBuilder): void {
  const top = boolParam(p, 'bench', true) ? SYNTH_BENCH_TOP : numParam(p, 'y', SYNTH_BENCH_TOP);
  if (boolParam(p, 'bench', true)) {
    const pal = resolvePalette(p, m);
    const body = pal.metal ?? m.cleanWall;
    pb.add(new THREE.BoxGeometry(BENCH_W, 0.04, BENCH_D), m.steelBrushed, new THREE.Matrix4().makeTranslation(0, top - 0.02, 0));
    pb.add(new THREE.BoxGeometry(BENCH_W - 0.06, top - 0.12, BENCH_D - 0.08), body, new THREE.Matrix4().makeTranslation(0, (top - 0.12) / 2 + 0.08, 0.02));
    pb.add(new THREE.BoxGeometry(BENCH_W - 0.1, 0.08, BENCH_D - 0.2), m.black, new THREE.Matrix4().makeTranslation(0, 0.04, 0.04));
    pb.solid(-BENCH_W / 2, 0, -BENCH_D / 2, BENCH_W / 2, top, BENCH_D / 2, 'metal');
  }
  pb.solid(-0.62, top, -0.5, 0.62, top + 1.05, 0.5, 'metal');
  if (typeof document === 'undefined') return;
  let synth: BioSynthesizer3D;
  try {
    synth = new BioSynthesizer3D({
      materials: createChemMaterialKit(),
      initialDef: getChemPuzzle(strParam(p, 'pool', 'ep02_josh_synth'), numParam(p, 'variant', 0)),
      onSound: () => {},
      onSolved: () => {},
      onExitRequested: () => {},
    });
  } catch {
    return; // A stubbed canvas (tests): the bench and its boxes stand alone.
  }
  const lights: THREE.Object3D[] = [];
  synth.root.traverse((o) => {
    if ((o as THREE.Light).isLight) lights.push(o);
    o.userData.dynamic = true;
  });
  for (const l of lights) l.removeFromParent();
  synth.root.rotation.y = Math.PI;
  synth.root.position.set(0, top, 0);
  pb.object.add(synth.root);
  pb.tick((t, dt) => synth.update(dt, t));
}

export const CHEM_SYNTH_PIECES: PieceDef[] = [
  {
    id: 'chem_synthesizer',
    family: 'prop',
    footprint: [0, 0],
    generate(params, _rng, m) {
      const pb = new PieceBuilder();
      chemSynthesizer(params, m, pb);
      return pb.build();
    },
  },
];
