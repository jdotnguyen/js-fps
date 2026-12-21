import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assembleLevel } from './assembleLevel.ts';
import { catalogue } from './resolveLocation.ts';

const file = 'locations/thalassa/arrival-concourse.json';
const layout = { cells: [[0, 0]], wallOverride: { '0,0,n': 'wall_window' } };
const chair = { key: 'chair', group: 'desk', kit: 'seat', pos: [1, 0, 0] };
const mount = { source: 'ceiling@0,0/0', emitter: 0, kind: 'ceiling' };
const definition = { name: 'Hall', layout, props: [chair], lights: [{ id: 'lamp', mount, pattern: 'steady' }] };
const ref = { id: 'R16b', location: 'thalassa/arrival-concourse' };
const change = { target: 'chair', state: 'missing', reason: 'Removed after evacuation' };
function build(visit = {}, base = {}, other = {}, files = {}) {
  const rooms = { R16b: { ...ref, ...visit }, ...other };
  return assembleLevel({ level: { id: 'station', rooms: Object.keys(rooms) }, doors: {}, rooms,
    getDefinition: catalogue({ [file]: { ...definition, ...base }, ...files }) });
}

test('visits share edits, preserve order and have separate member state', () => {
  const next = { B: { ...ref, id: 'B', offset: [1, 2], bind: { lamp: 'other' } } };
  const [a, b] = build({}, {}, next).rooms;
  assert.deepEqual(a!.props![0]!.pos, [1, 0, 0]);
  assert.deepEqual(b!.props![0]!.pos, [5, 0, 8]);
  assert.equal(b!.layout!.wallOverride!['1,2,n'], 'wall_window');
  assert.equal(b!.lights![0]!.id, 'other');
  a!.props![0]!.pos[0] = 99;
  assert.equal(b!.props![0]!.pos[0], 5);
  assert.equal(chair.pos[0], 1);
  const edit = { props: [{ ...chair, pos: [0, 0, 1] }] };
  assert.deepEqual(build({}, edit, next).rooms.map(r => r.props![0]!.pos), [[0, 0, 1], [4, 0, 9]]);
  assert.equal(build({}, edit).rooms[0]!.props![0]!.pos[2], 1);
  assert.equal(build({ changes: [{ ...change, target: 'desk' }] }).rooms[0]!.props!.length, 0);
});

test('bad references and conflicting changes fail at the authoring site', () => {
  for (const visit of [{ location: '../bad' }, { location: 'other/missing' }, { offset: [1.5, 1] },
    { layout }, { props: [] }, { lights: [] }, { changes: [{ ...change, reason: '' }] },
    { changes: [change, { ...change, target: 'desk' }] }, { changes: [{ ...change, target: 'old' }] },
    { bind: { unknown: 'foo' } }, { add: { reason: 'late', props: [chair] } }]) {
    assert.throws(() => build(visit), /R16b.json/);
  }
  assert.throws(() => build({}, { props: [chair, chair] }), /duplicate/);
  assert.throws(() => build({ bind: { lamp: 'other' } }, { lights: [...definition.lights, { id: 'other', mount }] }), /duplicate/);
  assert.throws(() => build({}, { lights: [{ id: 'old', slot: 0 }] }), /mount.*R16b.json/);
  assert.throws(() => build({}, {}, { B: { ...ref, id: 'B' } }), /overlapping/);
  assert.throws(() => catalogue({ [file]: {}, ['../' + file]: {} }), /duplicate/);
});

test('a listener follows the bound owner without creating a duplicate id', () => {
  const owner = { ...chair, params: { id: 'primary' } };
  const receiver = { ...chair, key: 'receiver', params: { listenTo: 'chair' } };
  const props = build({ bind: { chair: 'local' } }, { props: [owner, receiver] }).rooms[0]!.props!;
  assert.deepEqual(props.map(p => p.params?.id), ['local', 'local']);
  assert.throws(() => build({}, { props: [receiver] }), /invalid channel/);
  assert.throws(() => build({}, { props: [owner, { ...receiver, params: owner.params }] }), /duplicate/);
});

test('prefab rotation moves its sockets and parts together and nesting is forbidden', () => {
  const item = { prefab: 'table', key: 'work', pos: [1, 0, 0], rot: 90 };
  const base = { props: [item] };
  const parts = { props: [chair], anchors: [{ id: 'use', pos: [1, 0, 0], yaw: 90 }] };
  const room = build({}, base, {}, { 'prefabs/table.json': parts }).rooms[0]!;
  assert.deepEqual(room.props![0]!.pos, [1, 0, -1]);
  assert.deepEqual(room.anchors![0]!.pos, [1, 0, -1]);
  assert.equal(room.anchors![0]!.yaw, 180);
  const pair = build({}, { props: [item, { ...item, key: 'other' }] }, {}, { 'prefabs/table.json': parts }).rooms[0]!;
  assert.deepEqual(pair.anchors!.map(a => a.id), ['R16b_work_use', 'R16b_other_use']);
  assert.equal(pair.props![0]!.visualKey, pair.props![1]!.visualKey);
  assert.throws(() => build({}, base, {}, { 'prefabs/table.json': base }), /cyclic/);
});

test('only a connected boundary can open the room', () => {
  const threshold = { kit: 'stairs', cell: [0, 0, 0] };
  const base = { boundaries: [{ key: 'stairs', kind: 'seam', edge: '0,0,s', connectedPieces: [threshold] }] };
  const visit = { changes: [{ target: 'stairs', state: 'connected', reason: 'Landing built' }] };
  assert.throws(() => build(visit, base), /unmatched seam/);
  const adjacent = { B: { id: 'B', name: 'Landing', layout: { cells: [[0, 1]], open: ['0,1,n'] } } };
  assert.deepEqual(build(visit, base, adjacent).rooms[0]!.layout!.open, ['0,0,s']);
  assert.equal(build({}, base).rooms[0]!.layout!.open, undefined);
  assert.ok(build(visit, base, adjacent).rooms[0]!.pieces.some(p => p.kit === 'stairs'));
  assert.ok(!build({}, base).rooms[0]!.pieces.some(p => p.kit === 'stairs'));
});
