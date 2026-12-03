import * as THREE from 'three';
import { prepareBodyModel, type PreparedBodyModel } from './bodyModel.ts';
import { prepareOptionsFor, validateBodyModelTable, type BodyModelLibrary } from './bodyModelLibrary.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { loadWithoutTextures } from './castModelTestKit.ts';
import { Humanoid } from './humanoid.ts';
import { JOINT_NAMES } from './skeleton.ts';
import { ctx as enemyCtx } from '../ai/enemyTestKit.ts';

/**
 * Test helpers for the infected crowd bodies (infected-floor-mocap D6): build a humanoid on `necromorph_crowd.glb` or
 * `gamechar.glb` headless, and measure its skin (edge stretch against the bind shape, the lowest vertex) as posed.
 */

export const CROWD_MODELS = { necromorphCrowd: 'necromorph_crowd.glb', gameChar: 'gamechar.glb' } as const;
export type CrowdModel = keyof typeof CROWD_MODELS;

const cache = new Map<CrowdModel, PreparedBodyModel>();

export async function crowdModel(id: CrowdModel): Promise<PreparedBodyModel> {
  let m = cache.get(id);
  if (!m) {
    // Prepared as the game prepares it (its body-models.json options).
    const def = validateBodyModelTable(bodyModelsJson, 'data/bodyModelFiles.ts')[id];
    m = prepareBodyModel(await loadWithoutTextures(new URL(`../../public/assets/models/infected/${CROWD_MODELS[id]}`, import.meta.url)), def ? prepareOptionsFor(def) : {});
    cache.set(id, m);
  }
  return m;
}

/** A body-model library holding both crowd models. */
export async function crowdLibrary(): Promise<BodyModelLibrary> {
  const a = await crowdModel('necromorphCrowd');
  const b = await crowdModel('gameChar');
  return { get: (id: string) => (id === 'necromorphCrowd' ? a : id === 'gameChar' ? b : undefined) } as unknown as BodyModelLibrary;
}

/** An infected crowd enemy body (1.78 m) on `model`. */
export async function crowdBody(model: CrowdModel, seed = `skin-${model}`): Promise<Humanoid> {
  return new Humanoid({ seed, outfit: 'crew', role: 'enemy', infection: 2, model, height: 1.78 }, { ...enemyCtx(), bodyModels: await crowdLibrary() });
}

export interface StretchReport {
  /** Worst ratio of posed to bind length over every edge of 3 mm or longer. */
  worst: number;
  /** The worst ratio per joint (the heaviest joint of the edge's first vertex). */
  byJoint: Map<string, number>;
}

const MIN_EDGE = 0.003;
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpC = new THREE.Vector3();
const tmpD = new THREE.Vector3();

/** The skinned meshes of a body (one per surface, plus the wet layer). */
export function skinnedMeshes(h: Humanoid): THREE.SkinnedMesh[] {
  return h.group.children.filter((c): c is THREE.SkinnedMesh => (c as THREE.SkinnedMesh).isSkinnedMesh);
}

/** Edge stretch of the body as posed now (bones already updated), against the bind shape. */
export function edgeStretch(h: Humanoid): StretchReport {
  h.group.updateMatrixWorld(true);
  const byJoint = new Map<string, number>();
  let worst = 0;
  for (const m of skinnedMeshes(h)) {
    m.skeleton.update();
    const g = m.geometry;
    const pos = g.getAttribute('position');
    const si = g.getAttribute('skinIndex');
    const sw = g.getAttribute('skinWeight');
    const posed: number[] = new Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      m.getVertexPosition(i, tmpA);
      posed[i * 3] = tmpA.x;
      posed[i * 3 + 1] = tmpA.y;
      posed[i * 3 + 2] = tmpA.z;
    }
    const heaviest = (i: number): string => {
      let best = 0;
      let k0 = 0;
      for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > best) (best = sw.getComponent(i, k)), (k0 = k);
      const bone = m.skeleton.bones[si.getComponent(i, k0)];
      const name = bone?.name ?? '';
      return JOINT_NAMES.includes(name as never) ? name : name || '?';
    };
    const index = g.getIndex();
    const tri = index ? (t: number): number => index.getX(t) : (t: number): number => t;
    const n = index ? index.count : pos.count;
    for (let t = 0; t + 2 < n; t += 3) {
      for (let k = 0; k < 3; k++) {
        const a = tri(t + k);
        const b = tri(t + ((k + 1) % 3));
        const rest = tmpA.fromBufferAttribute(pos, a).distanceTo(tmpB.fromBufferAttribute(pos, b));
        if (rest < MIN_EDGE) continue;
        tmpC.set(posed[a * 3]!, posed[a * 3 + 1]!, posed[a * 3 + 2]!);
        tmpD.set(posed[b * 3]!, posed[b * 3 + 1]!, posed[b * 3 + 2]!);
        const r = tmpC.distanceTo(tmpD) / rest;
        if (r > worst) worst = r;
        const j = heaviest(a);
        if (r > (byJoint.get(j) ?? 0)) byJoint.set(j, r);
      }
    }
  }
  return { worst, byJoint };
}

/** The lowest skinned vertex of the body in world space (m), skipping the wet layer (stump caps). */
export function lowestVertex(h: Humanoid, filter?: (joint: string) => boolean): number {
  h.group.updateMatrixWorld(true);
  let low = Infinity;
  for (const m of skinnedMeshes(h)) {
    if (/wet/i.test(m.name)) continue;
    m.skeleton.update();
    const pos = m.geometry.getAttribute('position');
    const si = m.geometry.getAttribute('skinIndex');
    const sw = m.geometry.getAttribute('skinWeight');
    for (let i = 0; i < pos.count; i++) {
      if (filter) {
        let best = 0;
        let k0 = 0;
        for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > best) (best = sw.getComponent(i, k)), (k0 = k);
        if (!filter(m.skeleton.bones[si.getComponent(i, k0)]?.name ?? '')) continue;
      }
      m.getVertexPosition(i, tmpA);
      m.localToWorld(tmpA);
      if (tmpA.y < low) low = tmpA.y;
    }
  }
  return low;
}

/** A one-line per-joint summary of the worst few joints (for test messages and the D6 record). */
export function stretchSummary(r: StretchReport, top = 4): string {
  return [...r.byJoint].sort((a, b) => b[1] - a[1]).slice(0, top).map(([j, v]) => `${j} ${v.toFixed(2)}`).join(', ');
}
