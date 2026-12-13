import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadLevel } from '../../headlessSlice.ts';
import { UNREACHABLE } from '../../../ai/enemyDirector.ts';
import { operatorStandPoint } from '../../../app/signalsWiring.ts';
import { CALL_LINES } from './steps.ts';

// openspec ep03-left-outside D4, D8 revised: the Signals wing in the built `stairwell` level, not a stub. The set piece
// looks up the operator's seat and the waiting-room door as it attaches; the level once attached its set pieces before
// it had read its anchors, so in the game the operator never turned to the board, no knock came, and at the hall breaker
// he stood up into his desk, off the walkable floor, where the director culled him as unreachable 10 s later.

const P = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

test('in the built level the wing has its anchors: the knocks come from Mina at the glass, and the operator faces the board, standing up on the floor', () => {
  const { level, events } = loadLevel('stairwell');
  const knocks: Array<{ x: number; z: number }> = [];
  const operator: number[] = [];
  const steps: string[] = [];
  events.on('signals:knock', ({ at }) => void knocks.push({ x: at.x, z: at.z }));
  events.on('signals:operator', ({ changes }) => void operator.push(changes));
  events.on('signals:step', ({ step }) => void steps.push(step));
  // In the airlock, away from the wing's triggers; no camera, so the operator is never on screen.
  const eye = P(4, 33.6, -72);
  let t = 0;
  const run = (seconds: number): void => {
    for (let s = 0; s < seconds; s += 0.05) level.update((t += 0.05), 0.05, eye, false);
  };

  events.emit('signals:restore', { step: 'calls', hale: 'shut' });
  operator.length = 0;
  for (const line of CALL_LINES) {
    events.emit('signals:use', { what: 'line', id: line });
    events.emit('signals:call_done', { line });
  }
  assert.equal(steps.at(-1), 'knocking');
  run(2);
  // ep03-rootworks-to-relay D5, plate 07: from her hand on the waiting room glass, across the aisle from the board.
  const glass = level.anchor('signals_mina_glass');
  assert.ok(glass && knocks.length > 0, 'the knocks come');
  assert.ok(Math.hypot(knocks[0]!.x - glass.pos.x, knocks[0]!.z - glass.pos.z) < 0.01, 'from Mina at the glass');
  assert.equal(level.roomAt(P(glass.pos.x, glass.pos.y + 1, glass.pos.z))?.data.id, 'E04_waiting_room', 'Mina must stand on the patient side of the partition');
  const board = level.anchor('signals_board_spot')!;
  assert.ok(Math.hypot(glass.pos.x - board.pos.x, glass.pos.z - board.pos.z) < 5, 'beside the board');

  events.emit('signals:patient_seen', {});
  run(0.2);
  assert.equal(steps.at(-1), 'patient');
  assert.equal(operator.at(-1), 4, 'unseen, he has made all four changes and faces the board');

  // Where the wiring stands him up from that chair is on the walkable floor, by the director's own rule; from the chair
  // still facing the desk it is not (the bug).
  const nav = level.navGraph();
  const onFloor = (p: { x: number; y: number; z: number }): boolean =>
    nav.nodes.some((n) => Math.abs(n.y - p.y) <= UNREACHABLE.nodeDy && Math.abs(n.x - p.x) <= UNREACHABLE.nodeAcross && Math.abs(n.z - p.z) <= UNREACHABLE.nodeAcross);
  const facingBoard = level.anchor('signals_op_seat_board')!;
  const desk = level.anchor('signals_op_seat')!;
  assert.ok(onFloor(operatorStandPoint(facingBoard)), 'up from the board-facing chair, on the floor');
  assert.ok(!onFloor(operatorStandPoint(desk)), 'up from the desk-facing chair, in the desk');
});
