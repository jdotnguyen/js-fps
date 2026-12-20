import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { createMaterials, disposeMaterials } from '../../render/materials.ts';
import { lampPieces } from './lamps.ts';
import { UPPER_OFFICE_PIECES } from './upperOffice.ts';
import { SIGNALS_WING_PIECES } from './signalsWing.ts';

test('embedded lamp lenses survive room merging and each light controller has its own material', (t) => {
  const m = createMaterials(8, 1);
  t.after(() => disposeMaterials(m));
  const pieces = [...lampPieces, ...UPPER_OFFICE_PIECES, ...SIGNALS_WING_PIECES];
  for (const id of ['wall_sconce', 'inspection_light', 'ud_office_lamp', 'signals_phone']) {
    const lamp = pieces.find(p => p.id === id)!;
    const lenses = [1, 2].map(seed => {
      const out = lamp.generate({}, new Rng(seed), m);
      const slot = out.lightSlots.find(s => s.emissive);
      assert.ok(slot?.embedded && slot.emissive, id);
      let connected = false;
      for (const root of out.object.children) root.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        if (root.userData.dynamic && node.material === slot.emissive) connected = true;
        node.geometry.dispose();
      });
      assert.ok(connected, id + ' lens must stay connected to its slot');
      slot.emissive.dispose();
      return slot.emissive;
    });
    assert.notEqual(lenses[0], lenses[1], id);
  }
});
