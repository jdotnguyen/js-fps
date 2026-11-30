import * as THREE from 'three';
import '../ui/styles/base.css';
import { TopsideCall } from '../cinematic/topsideCall.ts';
import type { TopsideCallStage } from '../cinematic/topsideCallStage.ts';
import sceneJson from '../data/episodes/ep01/cinematic/topside_call.json' with { type: 'json' };

/**
 * The topside call drawn at any moment, without playing the slice to its end (openspec fix-topside-body D1). Open
 * /sandbox/topside-call.html on a dev server: it loads the real scene, as the credits would, but never starts its clock.
 * From the console (or scripts/topside-call-frames.mjs):
 *
 * - `topsideCall.seek(t)` draws scene time `t` (seconds from the card), stepping the body forward from where it is, with
 *   every cut and line on the way. Times must rise: reload the page to go back.
 * - `topsideCall.probe()` measures the masked man as he is drawn: where his mask points against the lens, how far each
 *   hand sits above what is under it, and any of his skin inside the phone, the tablet or the table's top.
 * - `topsideCall.shots` lists the shots with their start times; `topsideCall.ready` is true once loaded.
 *
 * `?shot=<id>` (or `?t=<seconds>`) draws that moment on load; `?at=` is the time into the shot (default its middle).
 */

interface SceneInternals {
  stage: TopsideCallStage | null;
  picture: { render(focus: { distance: number; range: number; bokeh: number }, dt: number): void } | null;
  assets: { bodies: { get(id: string): { handBones: ReadonlyArray<{ name: string; side: 'L' | 'R'; kind: string }> } | undefined } } | null;
  overlay: unknown;
  draw(t: number): unknown;
}

const readout = document.querySelector<HTMLDivElement>('#readout')!;

/** Each mesh of a prop, with the box its geometry fills, to find skin inside it. */
interface Solid {
  name: string;
  mesh: THREE.Mesh;
  box: THREE.Box3;
}

/** A vertex of his skin, by which part of him it moves with. */
type Part = 'hand_L' | 'hand_R' | 'arm_L' | 'arm_R' | 'leg' | 'body' | 'head';

function partOf(bone: string, rightFingers: ReadonlySet<string>, leftFingers: ReadonlySet<string>, twists: ReadonlyMap<string, 'L' | 'R'>): Part {
  if (bone === 'hand_R' || rightFingers.has(bone)) return 'hand_R';
  if (bone === 'hand_L' || leftFingers.has(bone)) return 'hand_L';
  if (/^(upperArm|foreArm|shoulder)_R$/.test(bone) || twists.get(bone) === 'R') return 'arm_R';
  if (/^(upperArm|foreArm|shoulder)_L$/.test(bone) || twists.get(bone) === 'L') return 'arm_L';
  if (/^(thigh|shin|foot)_/.test(bone)) return 'leg';
  if (bone === 'head' || bone === 'neck' || bone === 'jaw') return 'head';
  return 'body';
}

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  const ctx = new AudioContext();
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(ctx.destination);
  const call = new TopsideCall({
    canvas: () => Promise.resolve(canvas),
    audio: { ctx, out, volumes: { voice: 0, music: 0, sfx: 0 } },
    quality: (new URLSearchParams(location.search).get('quality') as 'low' | 'medium' | 'high' | null) ?? 'high',
    reducedMotion: () => false,
    subtitles: () => false,
  });
  await call.prepare();
  const inner = call as unknown as SceneInternals;
  // The overlay (card, black, subtitles) belongs to play(); a frame here is the picture alone.
  inner.overlay = { root: document.createElement('div'), show: () => undefined, say: () => undefined };
  const stage = inner.stage!;
  const body = stage.topside;

  const rightFingers = new Set<string>();
  const leftFingers = new Set<string>();
  const twists = new Map<string, 'L' | 'R'>();
  for (const def of inner.assets!.bodies.get('topside')!.handBones) {
    if (def.kind === 'finger') (def.side === 'R' ? rightFingers : leftFingers).add(def.name);
    else twists.set(def.name, def.side);
  }
  const skinned: THREE.SkinnedMesh[] = [];
  body.group.traverse((o) => void ((o as THREE.SkinnedMesh).isSkinnedMesh && o.visible && skinned.push(o as THREE.SkinnedMesh)));

  const solids: Solid[] = [];
  const addSolid = (name: string, root: THREE.Object3D): void =>
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || (mesh.material as THREE.Material).transparent) return;
      mesh.geometry.computeBoundingBox();
      solids.push({ name, mesh, box: mesh.geometry.boundingBox!.clone() });
    });
  addSolid('phone', stage.phone.group);
  addSolid('tablet', stage.tablet.group);
  // What his hands may rest on or above: the room (couch, table) and the props, not himself.
  const surfaces: THREE.Object3D[] = [];
  stage.scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh) surfaces.push(o);
  });
  const ray = new THREE.Raycaster();

  function probe(): Record<string, unknown> {
    stage.scene.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    const local = new THREE.Vector3();
    const inv = solids.map((s) => s.mesh.matrixWorld.clone().invert());
    const inside: Record<string, { count: number; deepest: number; parts: Record<string, number> }> = {};
    const tableTop = 0.4215;
    const lowest: Record<string, THREE.Vector3> = {};
    const handPoints: Record<string, THREE.Vector3[]> = {};
    const underTable: Record<string, number> = {};
    for (const mesh of skinned) {
      const pos = mesh.geometry.getAttribute('position');
      const si = mesh.geometry.getAttribute('skinIndex');
      const sw = mesh.geometry.getAttribute('skinWeight');
      const bones = mesh.skeleton.bones;
      for (let i = 0; i < pos.count; i++) {
        let best = 0;
        let bone = '';
        for (let k = 0; k < 4; k++) {
          const w = sw.getComponent(i, k);
          if (w > best) {
            best = w;
            bone = bones[si.getComponent(i, k)]?.name ?? '';
          }
        }
        const part = partOf(bone, rightFingers, leftFingers, twists);
        mesh.getVertexPosition(i, v);
        v.applyMatrix4(mesh.matrixWorld);
        if (part === 'hand_L' || part === 'hand_R') {
          const low = lowest[part];
          if (!low || v.y < low.y) lowest[part] = v.clone();
          (handPoints[part] ??= []).push(v.clone());
        }
        // The table's top slab, after the stage moved it (TABLE in topsideCallStage.ts): x -1.10..0.21, z -1.58..-0.15+.
        if (v.y < tableTop - 0.002 && v.y > tableTop - 0.06 && v.x > -1.1 && v.x < 0.21 && v.z > -1.59 && v.z < 0.3) {
          underTable[part] = (underTable[part] ?? 0) + 1;
        }
        solids.forEach((s, k) => {
          local.copy(v).applyMatrix4(inv[k]!);
          if (!s.box.containsPoint(local)) return;
          const depth = Math.min(local.x - s.box.min.x, s.box.max.x - local.x, local.y - s.box.min.y, s.box.max.y - local.y, local.z - s.box.min.z, s.box.max.z - local.z);
          const hit = (inside[s.name] ??= { count: 0, deepest: 0, parts: {} });
          hit.count++;
          hit.deepest = Math.max(hit.deepest, depth);
          hit.parts[part] = (hit.parts[part] ?? 0) + 1;
        });
      }
    }
    // Each hand's clearance: the least height of any of its points (every fourth) over what is straight under it. Under 0,
    // that point is inside it.
    const gaps: Record<string, { at: number[]; gap: number | null; on: string }> = {};
    const down = new THREE.Vector3(0, -1, 0);
    for (const [part, points] of Object.entries(handPoints)) {
      let best: { at: THREE.Vector3; gap: number; on: string } | null = null;
      for (let k = 0; k < points.length; k += 4) {
        const p = points[k]!;
        ray.set(new THREE.Vector3(p.x, p.y + 0.3, p.z), down);
        const hit = ray.intersectObjects(surfaces, false)[0];
        if (!hit) continue;
        const gap = p.y - hit.point.y;
        if (!best || gap < best.gap) best = { at: p, gap, on: hit.object.name || ((hit.object as THREE.Mesh).material as THREE.Material).name };
      }
      gaps[part] = best ? { at: best.at.toArray().map((n) => +n.toFixed(3)), gap: +best.gap.toFixed(3), on: best.on } : { at: lowest[part]!.toArray(), gap: null, on: '' };
    }
    // The mask's facing: the head bone's -Z (a body faces -Z at rest, and its bones rest unturned in its frame).
    const head = body.bones.head;
    const q = head.getWorldQuaternion(new THREE.Quaternion());
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    const headAt = head.getWorldPosition(new THREE.Vector3());
    const toLens = stage.camera.position.clone().sub(headAt).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    return {
      head: {
        at: headAt.toArray().map((n) => +n.toFixed(3)),
        pitchDown: +THREE.MathUtils.radToDeg(Math.asin(-fwd.y)).toFixed(1),
        roll: +THREE.MathUtils.radToDeg(Math.atan2(up.clone().cross(fwd).y, up.y)).toFixed(1),
        offLens: +THREE.MathUtils.radToDeg(fwd.angleTo(toLens)).toFixed(1),
      },
      inside,
      underTable,
      hands: gaps,
      // The right index fingertip: its last joint, carried on along that phalanx by most of its length again.
      indexTip: (() => {
        const p2 = body.group.getObjectByName('finger_R_index_2')?.getWorldPosition(new THREE.Vector3());
        const p3 = body.group.getObjectByName('finger_R_index_3')?.getWorldPosition(new THREE.Vector3());
        return p2 && p3 ? p3.clone().addScaledVector(p3.clone().sub(p2), 0.9).toArray().map((n) => +n.toFixed(3)) : null;
      })(),
      fingers: Object.fromEntries(
        (['hand_L', 'hand_R'] as const).map((j) => [j, new THREE.Vector3(0, -1, 0).applyQuaternion(body.bones[j].getWorldQuaternion(new THREE.Quaternion())).toArray().map((n) => +n.toFixed(2))]),
      ),
      joints: Object.fromEntries(
        (['upperArm_L', 'foreArm_L', 'hand_L', 'upperArm_R', 'foreArm_R', 'hand_R', 'shin_L', 'shin_R', 'foot_L', 'foot_R', 'chest'] as const).map((j) => [
          j,
          body.bones[j].getWorldPosition(new THREE.Vector3()).toArray().map((n) => +n.toFixed(3)),
        ]),
      ),
    };
  }

  let shown = -1;
  const api = {
    ready: true,
    shots: sceneJson.shots.map((s, i) => ({ id: s.id, start: s.start, end: sceneJson.shots[i + 1]?.start ?? sceneJson.bassHit.at })),
    seek(t: number): void {
      if (t < shown) throw new Error(`topside call sandbox: times must rise (${t} after ${shown}); reload to go back`);
      shown = t;
      inner.draw(t);
      const shot = [...api.shots].reverse().find((s) => s.start <= t);
      readout.textContent = `t ${t.toFixed(2)}  shot ${shot?.id ?? '-'}`;
    },
    probe,
    /**
     * Draw the moment last sought from another camera: at `position`, aimed at `target`, with a `lens` (35 mm equivalent),
     * sharp from the target out to `range` metres either side. Seek again to go back to the scene's own camera.
     */
    view(position: [number, number, number], target: [number, number, number], lens = 50, range = 1): void {
      stage.camera.position.fromArray(position);
      stage.camera.lookAt(...target);
      stage.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(12 / lens));
      stage.camera.updateProjectionMatrix();
      inner.picture!.render({ distance: stage.camera.position.distanceTo(new THREE.Vector3(...target)), range, bokeh: 0 }, 0);
    },
    /** The highest surface (room or prop, not him) under (x, z) below `from` metres, or null. */
    heightAt(x: number, z: number, from = 2): number | null {
      ray.set(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObjects(surfaces, false)[0];
      return hit ? +hit.point.y.toFixed(3) : null;
    },
    stage,
  };
  (window as unknown as { topsideCall: typeof api }).topsideCall = api;

  const params = new URLSearchParams(location.search);
  const shotId = params.get('shot');
  const shot = shotId ? api.shots.find((s) => s.id === shotId) : null;
  const t = shot ? shot.start + Number(params.get('at') ?? (shot.end - shot.start) / 2) : Number(params.get('t') ?? sceneJson.shots[0]!.start + 2);
  api.seek(t);
}

boot().catch((err: unknown) => {
  readout.textContent = `failed: ${String(err)}`;
  console.error(err);
});
