import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadWithoutTextures, makeLib } from '../../../actors/castModelTestKit.ts';
import { prepareBodyModel, type PreparedBodyModel } from '../../../actors/bodyModel.ts';
import { prepareOptionsFor, validateBodyModelTable } from '../../../actors/bodyModelLibrary.ts';
import { castSpec } from '../../../actors/castLooks.ts';
import { Humanoid, RISE_CLIPS, RISE_CLIP_DEFAULT } from '../../../actors/humanoid.ts';
import { ctx } from '../../../ai/enemyTestKit.ts';
import { bodyModelsJson } from '../../../data/bodyModelFiles.ts';
import { buildHeadlessLevel, type HeadlessLevel } from '../../headlessSlice.ts';
import { readLevel } from '../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../data/types/level.ts';
import { SIGNALS_STAFF } from '../signalsWing.ts';
import { UNREACHABLE } from '../../../ai/enemyDirector.ts';
import { operatorStandPoint } from '../../../app/episodes/ep03/signalsWiring.ts';
import { CALL_LINES } from './steps.ts';

// openspec ep03-left-outside D4, D8 revised: the Signals wing in the built `stairwell` level, not a stub. The set piece
// looks up the operator's seat and the waiting-room door as it attaches; the level once attached its set pieces before
// it had read its anchors, so in the game the operator never turned to the board, no knock came, and at the hall breaker
// he stood up into his desk, off the walkable floor, where the director culled him as unreachable 10 s later.

const P = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

test('the built Signals wing', async (t) => {
  const data = readLevel('stairwell') as LevelData;
  const { level, events } = buildHeadlessLevel('stairwell', data);
  t.after(() => level.dispose());
  await t.test('resting poses clear the scenery and match walkable starts', () => checkStaff(level, data));
  await t.test('the knock comes from the glass and the operator can stand', () => checkOperator(level, events));
});

function checkOperator(level: HeadlessLevel, events: ReturnType<typeof buildHeadlessLevel>['events']): void {
  const knocks: Array<{ x: number; z: number }> = [];
  const operator: number[] = [];
  const steps: string[] = [];
  events.on('signals:knock', ({ at }) => void knocks.push({ x: at.x, z: at.z }));
  events.on('signals:operator', ({ changes }) => void operator.push(changes));
  events.on('signals:step', ({ step }) => void steps.push(step));
  // In the airlock, away from the wing's triggers; no camera, so the operator is never on screen.
  const eye = P(4, 33.6, -72);
  let time = 0;
  const run = (seconds: number): void => {
    for (let s = 0; s < seconds; s += 0.05) level.update((time += 0.05), 0.05, eye, false);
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
}

// A walkable origin at the boots once left an entire torso inside a filing cabinet.
async function checkStaff(level: HeadlessLevel, data: LevelData): Promise<void> {
  const nav = level.navGraph();
  const board = level.anchor('signals_board_spot')!;
  const models = validateBodyModelTable(bodyModelsJson, 'body models');
  const loaded: Record<string, PreparedBodyModel> = {};
  const spawns = data.rooms.flatMap(r => r.spawns ?? []);
  const bodies = data.rooms.flatMap(r => r.npcs ?? []);
  for (const id of [...SIGNALS_STAFF, 'signals_guard']) {
    const body = bodies.find(n => n.id === id)!;
    const model = body.model!;
    const def = models[model]!;
    const url = new URL('../../../../public/' + def.url, import.meta.url);
    loaded[model] ??= prepareBodyModel(await loadWithoutTextures(url), prepareOptionsFor(def));
    const actor = new Humanoid({ ...castSpec(body.look, id), model, role: 'corpse', pose: body.pose! },
      { ...ctx(), bodyModels: makeLib(loaded) });
    if (typeof body.at === 'string') actor.group.position.copy(level.anchor(body.at)!.pos);
    else actor.group.position.fromArray(body.at);
    actor.setHeading(THREE.MathUtils.degToRad(body.yaw ?? 0));
    actor.update(0);
    actor.group.updateMatrixWorld(true);
    const { x, y, z } = actor.group.position;
    // Ignore floor coverings and allow a centimetre of contact at a solid surface.
    const solids = level.collision.query(x - 3, z - 3, x + 3, z + 3, [])
      .filter(b => b.max[1] > y + 0.05)
      .map(b => new THREE.Box3(P(...b.min), P(...b.max)).expandByScalar(-0.01));
    const vertex = new THREE.Vector3();
    actor.group.traverseVisible(mesh => {
      if (!(mesh instanceof THREE.Mesh)) return;
      for (let i = 0; i < mesh.geometry.attributes.position!.count; i++) {
        mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld);
        if (solids.some(box => box.containsPoint(vertex))) assert.fail(`${id} inside scenery at ${vertex.toArray()}`);
      }
    });
    actor.dispose();
    if (!SIGNALS_STAFF.includes(id)) continue;
    const group = spawns.filter(s => s.group === id);
    assert.equal(group.length, 1, id);
    const spawn = group[0]!;
    assert.deepEqual([spawn.pos, spawn.yaw, spawn.pose, spawn.look, spawn.model],
      [[x, y, z], body.yaw, body.pose, body.look, body.model], id);
    // A new face-up variant would otherwise silently start the face-down capture.
    const facing = P(0, 0, -1).applyQuaternion(ctx().poses.get(body.pose!).rootRot);
    const rise = facing.y > 0.5 ? 'supine' : facing.y < -0.5 ? 'prone' : 'side';
    assert.equal(RISE_CLIPS[body.pose!] ?? RISE_CLIP_DEFAULT, 'infected_rise_' + rise, id);
    const start = new THREE.Vector3(...spawn.pos);
    const end = nav.findPath(board.pos, start, { radius: 0.4 })?.at(-1);
    assert.ok(end && Math.hypot(end.x - start.x, end.z - start.z) < 0.1, id + ' can join the crossing');
  }
}
