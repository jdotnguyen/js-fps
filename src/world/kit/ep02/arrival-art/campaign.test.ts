import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Mesh, MeshStandardMaterial } from 'three';
import { Rng } from '../../../../core/rng.ts';
import { readLevel } from '../../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../../data/types/level.ts';
import { createMaterials, disposeMaterials } from '../../../../render/materials.ts';
import { CharredMaterials, charPiece } from '../../charred.ts';
import { SLICE_STRUCTURE } from '../../slice.ts';
import { pieces } from './campaign.ts';

test('the six cut floor pieces leave a single guarded well and a continuous dry deck', () => {
  const m = createMaterials(8, 1);
  const level = readLevel('research_wing') as LevelData;
  const room = level.rooms.find(r => r.id === 'W8')!;
  const layout = room.layout!;
  const patches: { minX: number; minZ: number; maxX: number; maxZ: number; kind: string }[] = [];
  try {
    for (const [cx, cz] of layout.cells) {
      const key = [cx, cz].join();
      const floor = layout.floorOverride?.[key] ?? layout.floor;
      const piece = pieces.find(p => p.id === floor)!.generate(layout.floorParams?.[key] ?? {}, new Rng(1), m);
      for (const { box, material } of piece.surfaces) {
        const kind = box.max[1] > 0 ? 'guard' : material;
        if (kind === 'guard') assert.ok(box.min[1] === 0 && box.max[1] >= 1.75);
        if (kind === 'water') assert.ok(box.max[1] <= -3);
        patches.push({ minX: 4 * cx + box.min[0], minZ: 4 * cz + box.min[2],
          maxX: 4 * cx + box.max[0], maxZ: 4 * cz + box.max[2], kind });
      }
      piece.object.traverse(o => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
    }
    const location = room.props!.find(p => p.kit === 'arrival_pool')!.pos;
    const wet = patches.filter(p => p.kind === 'water');
    const x0 = Math.min(...wet.map(p => p.minX));
    const x1 = Math.max(...wet.map(p => p.maxX));
    const z0 = Math.min(...wet.map(p => p.minZ));
    const z1 = Math.max(...wet.map(p => p.maxZ));
    assert.equal((x0 + x1) / 2, location[0]);
    assert.equal((z0 + z1) / 2, location[2]);
    const has = (kind: string, x: number, z: number) =>
      patches.some(p => p.kind === kind && x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ);
    for (let x = x0 - 0.95; x < x1 + 0.95; x += 0.1) for (let z = z0 - 0.95; z < z1 + 0.95; z += 0.1) {
      const inset = Math.min(x - x0, x1 - x, z - z0, z1 - z);
      assert.equal(has('guard', x, z), inset >= 0 && inset < 0.2, `guard at ${x},${z}`);
      assert.equal(has('water', x, z), inset >= 0, `well at ${x},${z}`);
      assert.equal(has('metal', x, z), inset < 0, `deck at ${x},${z}`);
    }
  } finally {
    disposeMaterials(m);
  }
});

test('bulbs stay independently switchable when the static room material merge runs', () => {
  const m = createMaterials(8, 1);
  try {
    for (const id of ['ceiling_berth', 'arrival_sconce']) {
      const def = pieces.find(p => p.id === id)!;
      const slots = [1, 2].map(seed => {
        const lamp = def.generate({}, new Rng(seed), m);
        const bulb = lamp.lightSlots[0]!.emissive;
        assert.ok(bulb instanceof MeshStandardMaterial);
        let connected = false;
        for (const part of lamp.object.children) part.traverse(o => {
          if (!(o instanceof Mesh)) return;
          if (part.userData.dynamic && o.material === bulb) connected = true;
          o.geometry.dispose();
        });
        assert.ok(connected, id + ' emissive must survive the AO merge');
        bulb.dispose();
        return bulb;
      });
      assert.notEqual(slots[0], slots[1]);
    }
  } finally {
    disposeMaterials(m);
  }
});

test('the deck topcoat keeps the original collision, footsteps and navigation and leaves shared finishes unchanged', () => {
  const m = createMaterials(8, 1);
  const roughness = m.concretePainted.roughness;
  const params = { area: 'dock', material: 'concretePainted' };
  const base = SLICE_STRUCTURE.find(p => p.id === 'floor_tiles')!.generate(params, new Rng(1), m);
  const finish = pieces.find(p => p.id === 'arrival_deck')!.generate(params, new Rng(1), m);
  try {
    for (const key of ['colliders', 'surfaces', 'navNodes', 'sockets'] as const) {
      assert.deepEqual(finish[key], base[key], key);
    }
    assert.equal(m.concretePainted.roughness, roughness);
  } finally {
    for (const piece of [base, finish]) piece.object.traverse(obj => {
      if (obj instanceof Mesh) obj.geometry.dispose();
    });
    disposeMaterials(m);
  }
});

test('the gated security fittings use one mesh per material and charring one state leaves the other intact', () => {
  const m = createMaterials(8, 1);
  const soot = new CharredMaterials();
  const desk = pieces.find(p => p.id === 'arrival_desk_fittings')!;
  const intact = desk.generate({}, new Rng(1), m);
  const burnt = desk.generate({}, new Rng(1), m);
  try {
    const meshes = intact.object.children.filter((child): child is Mesh => child instanceof Mesh);
    assert.ok(meshes.length > 0);
    assert.equal(meshes.length, new Set(meshes.map(mesh => mesh.material)).size);
    charPiece(burnt, soot);
    assert.ok(meshes.every(mesh => !Array.isArray(mesh.material) && !mesh.material.userData.charred));
    for (const [i, part] of burnt.object.children.entries()) {
      assert.ok(part instanceof Mesh && part.material !== meshes[i]?.material);
      assert.equal(part.geometry.getAttribute('position').count, meshes[i]!.geometry.getAttribute('position').count);
    }
  } finally {
    for (const piece of [intact, burnt]) piece.object.traverse(obj => {
      if (obj instanceof Mesh) obj.geometry.dispose();
    });
    soot.dispose();
    disposeMaterials(m);
  }
});
