import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DEFAULT_MOTOR, moveBody } from '../actors/motor.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { loadLevel } from './headlessSlice.ts';

const data = readLevel('research_wing') as LevelData;
const spine = data.rooms.find(r => r.id === 'W2')!;
const door = (id: string) => data.doors.find(d => d.id === id)!;

test('the transfer door leads down one continuous four metre run with opposed vault openings', () => {
  const x = door('D_W2_W9').cell[0];
  const vault = door('D_W2_W5a');
  const opposing = door('D_W2_W5b');
  assert.deepEqual(vault.cell, opposing.cell);
  assert.equal(Math.abs(vault.rot - opposing.rot), 180);
  const branches = new Set([door('D_W1_W2').cell[2], door('D_W2_freight').cell[2]]);
  for (let z = door('D_W2_W5c').cell[2]; z <= door('D_W2_W9').cell[2]; z++) {
    const row = spine.layout!.cells.filter(c => c[1] === z);
    assert.ok(row.some(c => c[0] === x), 'unbroken corridor at ' + z);
    if (!branches.has(z)) assert.equal(row.length, 1, 'one grid column at ' + z);
  }
});

test('the motor can traverse the full spine in both directions and enter both west branches', () => {
  const { level } = loadLevel('research_wing');
  const body = { x: 88, y: 0, z: 85, vy: 0, grounded: true };
  const world = level.playerWorld;
  const eye = new THREE.Vector3();
  for (const [x, z] of [[88, 52], [83, 52], [88, 52], [88, 72], [83, 72], [88, 72], [88, 85]] as const) {
    const distance = () => Math.hypot(x - body.x, z - body.z);
    for (let i = 0; i < 850 && distance() > 0.12; i++) {
      const k = 3.2 / 60 / distance();
      moveBody(body, k * (x - body.x), k * (z - body.z), 1 / 60, DEFAULT_MOTOR, world.playerColliders ?? world.colliders);
    }
    assert.ok(distance() <= 0.12, 'blocked at ' + JSON.stringify(body));
    assert.equal(level.roomAt(eye.set(body.x, body.y + 1.65, body.z))?.data.id, 'W2');
  }
});
