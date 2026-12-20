import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { SHARED_PIECES } from './shared.ts';
import type { PieceParams } from './types.ts';

function printAt(id: string, x: number, y: number, params: PieceParams = {}) {
  const def = SHARED_PIECES.find(d => d.id === id);
  assert.ok(def, id + ' must be available across episodes');
  const { object } = def.generate(params, new Rng(7), {} as never);
  object.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, -1), new THREE.Vector3(0, 0, 1));
  const front = ray.intersectObject(object, true)[0]?.object;
  assert.ok(front instanceof THREE.Mesh, id);
  const mat = front.material;
  assert.ok(mat instanceof THREE.MeshStandardMaterial);
  assert.ok(!mat.transparent && mat.depthWrite && mat.userData.keepUvs, id + ' must retain its print in static room batches');
  return mat;
}

test('the printed faces are in front of the backings when viewed from the room', () => {
  assert.match(printAt('whiteboard', 0, 1.55).name, /^dry-erase:/);
  assert.match(printAt('notice_board', -0.32, 1.55).name, /^bulletin:/);
  assert.match(printAt('tag_poster', 0, 1.6).name, /^station-poster:/);
  assert.match(printAt('station_directory', 0, 1.75).name, /^directory:/);
});

test('notice copies share a print only if the authored detail matches', () => {
  const notice = (detail: string) => printAt('notice_board', -0.32, 1.55, { text: 'HOURS', detail });
  assert.equal(notice('09:00'), notice('09:00'));
  assert.notEqual(notice('09:00'), notice('10:00'));
});
