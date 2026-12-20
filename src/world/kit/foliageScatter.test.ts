import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { readLevel } from '../../data/levels/readLevel.ts';
import { Rng } from '../../core/rng.ts';
import { DOME_RADIUS, WALKWAY_INNER_RADIUS } from './conservatory.ts';
import { matureTrees, matureTrunk, rootTriangles, spreadTriangles, trunkLeaves, TRUNK_LEAF_TRIS } from './conservatoryCanopy.ts';
import {
  applyNearDissolve,
  applyRootShade,
  bakeGroundShade,
  clearance,
  disposeScatter,
  NEAR_DISSOLVE,
  scatterMaterial,
  FOLIAGE_SCATTER_PIECES,
  modelBytes,
  SCATTER_BUDGET,
  SCATTER_LAYERS,
  scatterCost,
  scatterPlacements,
  scatterSpec,
  scatterTrunks,
  thinCards,
  treeReach,
  TRUNK_GAP,
  zoneDistance,
  type ScatterPlacement,
  type ScatterSpec,
} from './foliageScatter.ts';
import type { Materials } from '../../render/materials.ts';
import type { PieceParams } from './types.ts';
import type { LevelData } from '../../data/types/level.ts';

const level = readLevel('stairwell') as LevelData;
const dome = level.rooms.find((r) => r.id === 'C01_conservatory')!;
const scatters = (dome.props ?? []).filter((p) => p.kit === 'foliage_scatter');
const specs = scatters.map((p) => ({ prop: p, spec: scatterSpec((p.params ?? {}) as PieceParams) }));
const canopy = specs.find((s) => s.spec.layer === 'canopy')!;

/** The walkable gap between two axis-aligned boxes in the xz plane. */
const gap = (a: { min: number[]; max: number[] }, b: { min: number[]; max: number[] }): number =>
  Math.hypot(Math.max(0, a.min[0]! - b.max[0]!, b.min[0]! - a.max[0]!), Math.max(0, a.min[2]! - b.max[2]!, b.min[2]! - a.max[2]!));

test('the Conservatory forest has a canopy, a mid storey and undergrowth', () => {
  assert.deepEqual(new Set(specs.map((s) => s.spec.layer)), new Set(['canopy', 'mid', 'undergrowth']));
});

// D5: the placements are deterministic from the seed, and a different seed plants a different forest.
test('placements are deterministic from the seed', () => {
  for (const { spec } of specs) {
    const a = scatterPlacements(spec);
    const b = scatterPlacements({ ...spec, zones: [...spec.zones], fixed: [...spec.fixed] });
    assert.deepEqual(a, b, `${spec.layer} placements repeat`);
    const c = scatterPlacements({ ...spec, seed: spec.seed + 1 });
    assert.notDeepEqual(
      a.filter((p) => !p.fixed).map((p) => [p.x, p.z]),
      c.filter((p) => !p.fixed).map((p) => [p.x, p.z]),
      `${spec.layer} changes with the seed`,
    );
  }
});

// D5: room to walk between trees: every pair of trunk colliders keeps at least TRUNK_GAP between them.
test('trunk colliders keep a walkable gap between them', () => {
  const synthetic: ScatterSpec = { layer: 'canopy', seed: 4, count: 200, rMin: 0, rMax: 30, spacing: 0.1, zones: [], fixed: [], rail: Infinity, rim: Infinity };
  for (const spec of [canopy.spec, synthetic]) {
    const trunks = scatterTrunks(spec, scatterPlacements(spec));
    assert.ok(trunks.length > 20, `${trunks.length} trunks`);
    for (let i = 0; i < trunks.length; i++) {
      for (let j = i + 1; j < trunks.length; j++) {
        const g = gap(trunks[i]!, trunks[j]!);
        assert.ok(g >= TRUNK_GAP - 1e-9, `trunks ${i} and ${j} are ${g.toFixed(2)} m apart`);
      }
    }
  }
});

// D5: exclusion zones (paths, clearing, ramps, machinery, benches, anchors) stay clear of every plant's footprint.
test('every plant keeps out of its exclusion zones and inside its ring', () => {
  for (const { spec } of specs) {
    const layer = SCATTER_LAYERS[spec.layer];
    for (const pl of scatterPlacements(spec)) {
      const clear = clearance(layer, pl);
      if (!pl.fixed) assert.ok(Math.hypot(pl.x, pl.z) + clear <= spec.rMax + 1e-9, `${spec.layer} plant past rMax`);
      for (const z of spec.zones) {
        assert.ok(zoneDistance(z, pl.x, pl.z) >= clearance(layer, pl, z) - 1e-9, `${spec.layer} plant at (${pl.x.toFixed(2)}, ${pl.z.toFixed(2)}) in zone ${JSON.stringify(z)}`);
      }
    }
  }
});

// D15: the trees that stood in the walkway, and the roots over the paths. Every tree, hand-placed ones too, keeps its
// root flare off the paths, ramps and pads, its low limbs inside the rail and its crown inside the glass.
test('no tree reaches onto a path, over the walkway rail or through the glass', () => {
  const layer = SCATTER_LAYERS.canopy;
  assert.ok(canopy.spec.zones.some((z) => z.clear), 'the dome marks its paths, ramps and pads clear');
  assert.ok(canopy.spec.rail <= WALKWAY_INNER_RADIUS && canopy.spec.rim < DOME_RADIUS, 'the forest is bounded by the rail and the glass');
  for (const pl of scatterPlacements(canopy.spec)) {
    const at = `${layer.kinds[pl.kind]!.id} at (${pl.x.toFixed(2)}, ${pl.z.toFixed(2)})`;
    for (const z of canopy.spec.zones) if (z.clear) assert.ok(zoneDistance(z, pl.x, pl.z) >= layer.kinds[pl.kind]!.trunk!.roots * pl.scale - 1e-9, `${at} roots reach ${JSON.stringify(z)}`);
    const reach = treeReach(layer, pl);
    assert.ok(reach.limbs <= canopy.spec.rail, `${at} limbs reach ${reach.limbs.toFixed(2)} m, past the rail`);
    assert.ok(reach.crown <= canopy.spec.rim, `${at} crown reaches ${reach.crown.toFixed(2)} m, into the glass`);
  }
});

const spreading = scatterPlacements(canopy.spec).filter(p => p.spread)
  .map(p => ({ ...p, id: SCATTER_LAYERS.canopy.kinds[p.kind]!.id }));

test('the exposed roots and their forks keep off the paths and fit the scatter estimate', () => {
  const clear = canopy.spec.zones.filter(z => z.clear);
  let triangles = 0;
  for (const g of matureTrees(spreading, 'roots')) {
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      assert.ok(clear.every(zone => zoneDistance(zone, x, z) > 0), `root on path at (${x}, ${z})`);
    }
    triangles += g.index!.count / 3;
    assert.ok(g.userData.scatterOwned);
    g.dispose();
  }
  assert.equal(triangles, spreading.reduce((n, p) => n + rootTriangles(p), 0));
});

test('spreading boughs stay over head height, inside the dome and within the scatter estimate', () => {
  let triangles = 0;
  for (const g of matureTrees(spreading, 'boughs')) {
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      assert.ok(pos.getY(i) >= 2.2, 'room below the branches for a standing player');
      assert.ok(Math.hypot(pos.getX(i), pos.getZ(i)) < canopy.spec.rim);
    }
    triangles += g.index!.count / 3;
    assert.ok(g.userData.scatterOwned);
    g.dispose();
  }
  assert.equal(triangles, spreading.reduce((n, p) => n + spreadTriangles(p.id), 0));
});

// The dense forest of the brief (60-80 canopy trees, a shrub midstorey, hundreds of undergrowth plants) within budget.
test('the forest is dense and stays within the scatter budget', () => {
  let triangles = 0;
  const models = new Set<string>();
  const counts: Record<string, number> = {};
  for (const { spec } of specs) {
    const placed = scatterPlacements(spec);
    counts[spec.layer] = placed.length;
    const cost = scatterCost(spec, placed);
    triangles += cost.triangles;
    for (const m of cost.models) models.add(m);
  }
  assert.ok(counts['canopy']! >= 50 && counts['canopy']! <= 80, `canopy ${counts['canopy']}`);
  assert.ok(counts['mid']! >= 50, `mid ${counts['mid']}`);
  assert.ok(counts['undergrowth']! >= 200, `undergrowth ${counts['undergrowth']}`);
  assert.ok(triangles <= SCATTER_BUDGET.triangles, `${triangles} triangles at full detail, over ${SCATTER_BUDGET.triangles}`);
  const bytes = modelBytes(models);
  assert.ok(bytes <= SCATTER_BUDGET.bytes, `${bytes} model bytes, over ${SCATTER_BUDGET.bytes}`);
});

// Room data: the authored anchors stay usable among the trunks (ep03-conservatory-overhaul 4.3).
test('the dome anchors stand clear of trunks', () => {
  const at = canopy.prop.pos;
  const trunks = scatterTrunks(canopy.spec, scatterPlacements(canopy.spec)).map((t) => ({
    min: [t.min[0] + at[0], t.min[1] + at[1], t.min[2] + at[2]],
    max: [t.max[0] + at[0], t.max[1] + at[1], t.max[2] + at[2]],
  }));
  const body = 0.4;
  const box = (p: readonly number[]): { min: number[]; max: number[] } => ({ min: [p[0]! - body, 0, p[2]! - body], max: [p[0]! + body, 0, p[2]! + body] });
  for (const a of dome.anchors ?? []) {
    for (const t of trunks) assert.ok(gap(box(a.pos), t) > 0.05, `anchor ${a.id} is inside a trunk`);
  }
  // One clear sightline from the entry, through the clearing, to the north exit: no trunk or shrub on the axis.
  const axisX = 4;
  for (const t of trunks) assert.ok(t.min[0]! > axisX + 1.5 || t.max[0]! < axisX - 1.5, 'a trunk stands on the entry-exit sightline');
  const mid = specs.find((s) => s.spec.layer === 'mid')!;
  for (const pl of scatterPlacements(mid.spec)) assert.ok(Math.abs(pl.x + mid.prop.pos[0] - axisX) > 1.5, 'a shrub stands on the entry-exit sightline');
});

/** A plant model like the imported trees: trunk, branches and blended leaf cards. */
function fakeTree(): THREE.Group {
  const g = new THREE.Group();
  const mat = (name: string, transparent = false): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ name, transparent });
  const leaves = new THREE.BufferGeometry();
  const rng = new Rng('cards');
  const pos: number[] = [];
  const idx: number[] = [];
  for (let c = 0; c < 40; c++) {
    const x = rng.range(-2, 2);
    const y = rng.range(2, 5);
    const z = rng.range(-2, 2);
    const v = pos.length / 3;
    pos.push(x, y, z, x + 0.3, y, z, x + 0.3, y + 0.3, z, x, y + 0.3, z);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  leaves.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  leaves.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  leaves.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  leaves.setIndex(idx);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 3).translate(0, 1.5, 0), mat('tree')));
  g.add(new THREE.Mesh(leaves, mat('tree_leaves', true)));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(3, 1, 3).translate(0, 3.5, 0), mat('tree_branches')));
  return g;
}

test('the far copy thins leaf cards and shares normals and UVs with the source', () => {
  const src = (fakeTree().children[1] as THREE.Mesh).geometry;
  const far = thinCards(src, 0.4, 1);
  const kept = far.index!.count / 6;
  assert.ok(kept > 6 && kept < 30, `${kept} of 40 cards kept`);
  assert.equal(far.getAttribute('normal'), src.getAttribute('normal'));
  assert.equal(far.getAttribute('uv'), src.getAttribute('uv'));
});

// D5: instances draw per material from the shared model, and free what they own on dispose (runtime-memory).
test('scatter instances draw the shared model and free their own buffers and geometry on dispose', () => {
  const piece = FOLIAGE_SCATTER_PIECES[0]!;
  const tree = fakeTree();
  const shared = new Set<THREE.BufferGeometry>();
  tree.traverse((o) => {
    if (o instanceof THREE.Mesh) shared.add(o.geometry);
  });
  const params: PieceParams = { layer: 'canopy', seed: 2, count: 30, rMin: 0, rMax: 22 };
  const out = piece.generate(params, new Rng('x'), {} as Materials, (id) => (id.startsWith('island_tree') ? tree : null));
  const ims: THREE.InstancedMesh[] = [];
  out.object.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) ims.push(o);
  });
  assert.ok(ims.length >= 3 * 3, `${ims.length} instanced meshes (3 kinds, trunk/branches/leaves, near and far)`);
  for (const im of ims) {
    if (!im.name.endsWith(':far:0') && !im.name.includes(':far:')) assert.ok(shared.has(im.geometry), `${im.name} shares the model's geometry`);
    assert.ok(!(im.material as THREE.Material).transparent, `${im.name} draws alpha-tested, not blended`);
  }
  // Colliders: trunks only, one per tree.
  const placed = scatterPlacements(scatterSpec(params));
  assert.equal(out.colliders.length, placed.length);
  // The view moving far away switches trees to their far copy.
  out.tick?.(0, 0.016, new THREE.Vector3(200, 0, 0));
  const nearCount = ims.filter((im) => !im.name.includes(':far:')).reduce((n, im) => n + im.count, 0);
  const farCount = ims.filter((im) => im.name.includes(':far:')).reduce((n, im) => n + im.count, 0);
  assert.equal(nearCount, 0);
  assert.ok(farCount > 0);

  const freed = new Set<unknown>();
  for (const im of ims) {
    im.addEventListener('dispose', () => freed.add(im));
    if (!shared.has(im.geometry)) im.geometry.addEventListener('dispose', () => freed.add(im.geometry));
  }
  let sharedFreed = 0;
  for (const g of shared) g.addEventListener('dispose', () => sharedFreed++);
  disposeScatter(out.object);
  for (const im of ims) {
    assert.ok(freed.has(im), `${im.name} freed its instance buffers`);
    if (!shared.has(im.geometry)) assert.ok(freed.has(im.geometry), `${im.name} freed its own geometry`);
  }
  assert.equal(sharedFreed, 0, 'the shared model geometry stays with the registry');
});

test('mature trees leave the template intact and keep their upper branch sockets and UV seams together', () => {
  const trunk = new THREE.CylinderGeometry(.3, .4, 3, 12, 12).translate(0, 1.5, 0);
  const original = trunk.clone();
  const wood = matureTrunk(trunk, new THREE.Matrix4(), .7, 'island_tree_01');
  const src = original.getAttribute('position');
  const dst = wood.getAttribute('position');
  const joined = new Map<string, THREE.Vector3>();
  for (let i = 0; i < src.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(src, i);
    const q = new THREE.Vector3().fromBufferAttribute(dst, i);
    if (p.y === 3) assert.deepEqual(q, p);
    if (p.y === 0) assert.ok(Math.hypot(q.x, q.z) <= .701);
    const key = p.toArray().map(v => Math.round(v * 10000)).join(',');
    const prev = joined.get(key);
    if (prev) assert.ok(prev.distanceTo(q) < .0001);
    joined.set(key, q);
  }
  assert.deepEqual(trunk.getAttribute('position').array, src.array);
  assert.deepEqual(wood.getAttribute('uv').array, original.getAttribute('uv').array);
  const leaves = trunkLeaves(wood, new THREE.Matrix4(), 'island_tree_01', true);
  assert.ok(leaves.index!.count > 0 && leaves.index!.count <= TRUNK_LEAF_TRIS * 3);
  const uv = leaves.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1 && uv.getY(i) >= 0 && uv.getY(i) <= .5,
      'folded leaves stay in the individual blade half of the atlas');
  }
  leaves.dispose();
  wood.dispose();
  original.dispose();
  trunk.dispose();
});

test('dressing the near canopy preserves the shared template buffers and the triangle limit', () => {
  const tree = fakeTree();
  const leaves = (tree.children[1] as THREE.Mesh).geometry;
  const original = leaves.clone();
  const params = { layer: 'canopy', seed: 2, count: 8, rMin: 0, rMax: 22, dome: true };
  const out = FOLIAGE_SCATTER_PIECES[0]!.generate(params, new Rng('x'), {} as Materials, () => tree);
  let copies = 0;
  out.object.traverse((o) => {
    if (!(o instanceof THREE.InstancedMesh) || !o.material.name.includes('leaves')) return;
    const g = o.geometry as THREE.BufferGeometry;
    if (o.name.includes(':trunk:')) {
      assert.ok(g.index && g.index.count <= TRUNK_LEAF_TRIS * 3);
    } else {
      assert.ok(!g.index && g.getAttribute('position').count <= original.index!.count);
    }
    for (const name of ['position', 'normal', 'uv']) {
      assert.ok(g.getAttribute(name).array.every(Number.isFinite));
      assert.deepEqual(leaves.getAttribute(name).array, original.getAttribute(name).array);
    }
    copies++;
  });
  assert.ok(copies > 0);
  disposeScatter(out.object);
});

test('without models the plants draw as stand-ins with the same colliders', () => {
  const piece = FOLIAGE_SCATTER_PIECES[0]!;
  const params = (canopy.prop.params ?? {}) as PieceParams;
  const withModels = piece.generate(params, new Rng('a'), {} as Materials, (id) => (id.startsWith('island_tree') ? fakeTree() : null));
  const without = piece.generate(params, new Rng('b'), {} as Materials);
  assert.deepEqual(without.colliders, withModels.colliders);
  disposeScatter(withModels.object);
  disposeScatter(without.object);
});

// mac-gpu-performance D8: cut-out leaves dissolve near the camera in their own copy; trunks stay shared and opaque.
test('scatter materials are own copies: cut-outs dissolve near the camera, opaque ones never discard', () => {
  const roots = SCATTER_LAYERS.mid.roots;
  const copies = new Map<THREE.Material, THREE.Material>();
  const blended = new THREE.MeshStandardMaterial({ name: 'leaf', transparent: true });
  const cutout = new THREE.MeshStandardMaterial({ name: 'fern', alphaTest: 0.5 });
  const bark = new THREE.MeshStandardMaterial({ name: 'bark' });
  const leaf = scatterMaterial(blended, copies, roots);
  assert.notEqual(leaf, blended);
  assert.deepEqual([leaf.transparent, leaf.alphaTest, leaf.depthWrite], [false, 0.3, true]);
  assert.equal(scatterMaterial(blended, copies, roots), leaf, 'one copy per source material');
  const fern = scatterMaterial(cutout, copies, roots);
  assert.notEqual(fern, cutout, 'a shared cut-out material is copied, not patched in place');
  assert.equal(fern.alphaTest, 0.5);
  const trunk = scatterMaterial(bark, copies, roots);
  assert.notEqual(trunk, bark, 'the shared bark is not darkened for every other room');
  assert.equal(bark.userData['rootShade'], undefined);
  assert.equal(trunk.userData['nearDissolve'], undefined);
  for (const m of [leaf, fern]) {
    assert.equal(m.userData['nearDissolve'], true);
    assert.match(m.customProgramCacheKey(), /near-dissolve/);
    const shader = { fragmentShader: 'void main() {\n#include <clipping_planes_fragment>\n#include <map_fragment>\n}', vertexShader: '', uniforms: {} };
    m.onBeforeCompile(shader as never, {} as never);
    assert.ok(shader.fragmentShader.indexOf('discard') < shader.fragmentShader.indexOf('#include <map_fragment>'), 'discard before texturing');
    assert.ok(shader.fragmentShader.includes(NEAR_DISSOLVE.end.toFixed(3)) && shader.fragmentShader.includes(NEAR_DISSOLVE.start.toFixed(3)));
  }
  const key = leaf.customProgramCacheKey();
  applyNearDissolve(leaf);
  assert.equal(leaf.customProgramCacheKey(), key, 'applying twice changes nothing');
});

// The root shade patches three's own chunks by name, so an upgrade that renames one would drop it without a word.
test('the root shade finds its place in the lit shader', () => {
  const m = new THREE.MeshStandardMaterial();
  applyRootShade(m, { floor: 0.4, height: 0.5 });
  const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: {} };
  m.onBeforeCompile(shader as never, {} as never);
  assert.ok(shader.vertexShader.indexOf('vRootHeight = ( instanceMatrix') > shader.vertexShader.indexOf('#include <begin_vertex>'));
  assert.match(shader.fragmentShader, /diffuseColor\.rgb \*= mix\( 0\.400/);
});

test('the baked ground shade is darkest at a plant\'s foot, keeps some light in a thicket and leaves bare ground alone', () => {
  const at = (x: number, z: number): ScatterPlacement => ({ kind: 0, x, z, rot: 0, scale: 1, pick: 0, fixed: true });
  const shade = bakeGroundShade({ layer: 'undergrowth', rMax: 10 }, [at(4, 6), ...Array.from({ length: 12 }, () => at(-5, -5))]);
  const read = (x: number, z: number): number => {
    const cell = (shade.half * 2) / shade.texels;
    return shade.data[Math.floor((shade.half - z) / cell) * shade.texels + Math.floor((x + shade.half) / cell)]!;
  };
  assert.ok(read(4, 6) > 100, 'dark at the foot');
  assert.ok(read(4.6, 6) < read(4, 6), 'softer away from it');
  assert.equal(read(4, -6), 0, 'mirrored ground is bare: the sheet is not laid the wrong way round');
  assert.equal(read(0, 0), 0);
});

// Regression: the dissolve once tested `-vViewPosition.z`, which is negative for everything in front of the camera
// (three.js sets vViewPosition = -mvPosition), so every leaf fragment was discarded and the dome rendered leafless.
test('the near dissolve discards only fragments within arm\'s reach, never distant leaves', () => {
  const leaf = scatterMaterial(new THREE.MeshStandardMaterial({ name: 'leaf', alphaTest: 0.5 }), new Map(), SCATTER_LAYERS.canopy.roots);
  const shader = { fragmentShader: 'void main() {\n#include <clipping_planes_fragment>\n}', vertexShader: '', uniforms: {} };
  leaf.onBeforeCompile(shader as never, {} as never);
  const cond = /if \( (.+?) < mix\( ([\d.]+), ([\d.]+), nearDissolveNoise \) \) discard;/.exec(shader.fragmentShader);
  assert.ok(cond, 'the dissolve test is in the shader');
  const [, lhs, a, b] = cond;
  // Evaluate the GLSL condition for a fragment `ahead` metres in front of the camera (vViewPosition.z = +ahead).
  const discards = (ahead: number, noise: number): boolean => {
    const left = Function('vViewPosition', `return ${lhs};`)({ z: ahead }) as number;
    return left < Number(a) + (Number(b) - Number(a)) * noise;
  };
  for (const noise of [0, 0.5, 0.999]) {
    assert.equal(discards(10, noise), false, `a leaf 10 m away stays (noise ${noise})`);
    assert.equal(discards(NEAR_DISSOLVE.start + 0.5, noise), false, `a leaf just past the dissolve band stays (noise ${noise})`);
    assert.equal(discards(0.05, noise), true, `a leaf touching the lens dissolves (noise ${noise})`);
  }
});
