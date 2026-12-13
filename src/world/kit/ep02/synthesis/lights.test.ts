import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../../../../core/rng.ts';
import { readLevel } from '../../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../../data/types/level.ts';
import { createMaterials, disposeMaterials } from '../../../../render/materials.ts';
import type { LightSlot } from '../../types.ts';
import '../../../headlessSlice.ts';

const { KitRegistry } = await import('../../../registry.ts');

// A luminous but unbound work light stays white in the breach and casts no light.
test('each synthesis fixture has a room light to drive it through the alarm', () => {
  const room = (readLevel('research_wing') as LevelData).rooms.find(r => r.id === 'W3')!;
  const kit = new KitRegistry({ glb: {} });
  const materials = createMaterials(32, 1);
  const rng = new Rng('lab lighting');
  const slots: LightSlot[] = [];
  try {
    for (const piece of room.pieces) {
      for (const _cell of piece.cells ?? (piece.cell ? [piece.cell] : [])) {
        slots.push(...kit.create(piece.kit, { height: room.height ?? 3.6, ...piece.params }, rng, materials).lightSlots);
      }
    }
    for (const prop of room.props ?? []) {
      slots.push(...kit.create(prop.kit, prop.params ?? {}, rng, materials).lightSlots);
    }
    const free = new Set(slots.keys());
    for (const light of room.lights ?? []) {
      const index = typeof light.slot === 'number' ? light.slot
        : slots.findIndex((slot, i) => free.has(i) && (light.slot === 'auto' || slot.kind === light.slot));
      assert.ok(free.delete(index), `no unused fixture for ${light.id ?? light.slot}`);
    }
    for (const i of free) assert.ok(!slots[i]!.embedded, `fixture at slot ${i} stays on during a power cut`);
  } finally {
    disposeMaterials(materials);
  }
});
