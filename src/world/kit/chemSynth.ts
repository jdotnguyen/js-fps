import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import type { SampleName } from '../../audio/sounds.ts';
import { getChemPuzzle } from '../../game/chemPuzzle.ts';
import type { ChemStationState } from '../../game/chemStation.ts';
import { createChemMaterialKit } from '../../sandbox/chem/materials.ts';
import { BioSynthesizer3D, type SynthSoundCue } from '../../sandbox/chem/synthesizerModel.ts';
import { resolvePalette } from './palettes.ts';
import { PieceBuilder, boolParam, numParam, strParam, type PieceDef } from './types.ts';

/** Bench top height (m) the machine stands on, and the bench's size (the machine is about 1.1 x 1.0 m at its base). */
export const SYNTH_BENCH_TOP = 0.92;
const BENCH_W = 1.9;
const BENCH_D = 1.15;

/** Where on a machine's root its handle hangs (`root.userData[CHEM_SYNTH_KEY]`), for the session to find it. */
export const CHEM_SYNTH_KEY = 'chemSynth';

/**
 * A bio-synthesizer in a level, as the session drives it (openspec ep02-synth-lab D2): which story flags make it
 * ready and done, the state and batch it shows, and the hooks the close-up fills in while it is being operated.
 */
export interface ChemSynthHandle {
  readonly id: string;
  readonly pool: string;
  readonly readyFlag: string | null;
  readonly doneFlag: string | null;
  readonly synth: BioSynthesizer3D;
  /** What it shows: no prompt (`idle`), usable (`ready`), or its finished batch (`solved`). */
  readonly state: ChemStationState;
  readonly variant: number;
  /** Being operated: the session keeps the flags from resetting it and hides the prompt. */
  operating: boolean;
  /** Show batch `variant` of the pool, finished or not. A no-op when it already shows that, unless `fresh` (a restore). */
  set(state: ChemStationState, variant: number, fresh?: boolean): void;
  onSolved: ((info: { variantId: string; moves: number }) => void) | null;
  onExit: (() => void) | null;
}

/** The machine's sound cues, as the sandbox plays them, by registered sample (`src/audio/sounds/chemSynth.ts`). */
const CUE_SAMPLE: Readonly<Record<SynthSoundCue, { sound: SampleName; gain: number }>> = {
  hover: { sound: 'chemHover', gain: 0.5 },
  pour: { sound: 'chemPour', gain: 0.95 },
  reset: { sound: 'chemReset', gain: 0.85 },
  equalized: { sound: 'chemEqualized', gain: 0.85 },
  synthesize: { sound: 'chemSynthesize', gain: 0.95 },
  complete: { sound: 'chemComplete', gain: 0.9 },
};

/** Every sample the machine plays, for the session to load when a level has one. */
export const CHEM_SYNTH_SAMPLES: readonly SampleName[] = [...new Set(Object.values(CUE_SAMPLE).map((c) => c.sound))];

/**
 * The TAG Bio-Synthesizer BS-03 (spec chem-synthesizer), the hero model the chem puzzle sandbox built, standing on its
 * own white bench (`bench: false` leaves the bench out). Front faces -Z, as every kit prop. It idles: liquid sloshes,
 * bubbles rise, the target line and readouts glow. Played in the level (openspec ep02-synth-lab D2): `id` names it,
 * `readyFlag` and `doneFlag` are the story flags that make it usable and finished (the session follows them), and
 * `[E]` on it emits `chem:operate {id}` while it is ready. `variant` is the batch it shows before the playthrough's own
 * is chosen. Its meshes stay unmerged (they animate) and its own point lights are left out: the room's lights claim the
 * slots. In Node without a canvas it builds the bench alone, with no handle and no prompt.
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
  const pool = strParam(p, 'pool', 'ep02_josh_synth');
  const shown = numParam(p, 'variant', 0);
  const soundAt: [number, number, number] = [0, top + 0.5, -0.35];
  let handle: ChemSynthHandle | null = null;
  let synth: BioSynthesizer3D;
  try {
    synth = new BioSynthesizer3D({
      materials: createChemMaterialKit(),
      initialDef: getChemPuzzle(pool, shown),
      onSound: (cue) => {
        const s = CUE_SAMPLE[cue];
        pb.soundAt(s.sound, soundAt, { gain: s.gain, maxDist: 14 });
      },
      onSolved: (info) => handle?.onSolved?.(info),
      onExitRequested: () => handle?.onExit?.(),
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

  const readyFlag = strParam(p, 'readyFlag', '') || null;
  const doneFlag = strParam(p, 'doneFlag', '') || null;
  let state: ChemStationState = 'idle';
  let variant = shown;
  const h: ChemSynthHandle = {
    id: strParam(p, 'id', 'bs03'),
    pool,
    readyFlag,
    doneFlag,
    synth,
    get state() {
      return state;
    },
    get variant() {
      return variant;
    },
    operating: false,
    set(next, v, fresh = false) {
      // Idle and ready look the same; a new batch, finishing or unfinishing it, or a restore loads it again.
      const reload = fresh || v !== variant || synth.isSolved() !== (next === 'solved');
      state = next;
      variant = v;
      if (reload) synth.loadVariant(getChemPuzzle(pool, v), next === 'solved');
    },
    onSolved: null,
    onExit: null,
  };
  handle = h;
  synth.root.userData[CHEM_SYNTH_KEY] = h;
  pb.on('level:reset', () => {
    h.operating = false;
    h.set('idle', shown, true);
  });
  pb.interact({
    id: `chem:${h.id}`,
    prompt: 'Operate the bio-synthesizer',
    box: { min: [-0.95, 0, -0.75], max: [0.95, top + 1.1, 0.6] },
    enabled: () => h.state === 'ready' && !h.operating,
    use: (emit) => {
      if (h.state === 'ready' && !h.operating) emit('chem:operate', { id: h.id });
    },
  });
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
