import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JOIN_TOLERANCE, joinOffset, type Socket } from './roomJoin.ts';

function socket(over: Partial<Socket> = {}): Socket {
  return { facing: 'e', at: [0, 0, 0], width: 1.2, height: 2.1, kind: 'door', ...over };
}

function moved(at: [number, number, number], by: [number, number, number]): [number, number, number] {
  return [at[0] + by[0], at[1] + by[1], at[2] + by[2]];
}

test('joinOffset moves the guest so its opening lands on the host opening, vertical offset included', () => {
  const host = socket({ facing: 'e', at: [6, 0.5, -3.5] });
  const guest = socket({ facing: 'w', at: [-2, 1.25, 2.25] });
  const offset = joinOffset(host, guest);
  assert.deepEqual(offset, [8, -0.75, -5.75]);
  assert.deepEqual(moved(guest.at, offset), host.at);
});

test('joinOffset works for every facing pair that opposes, with openings away from the study origins', () => {
  const pairs: [Socket['facing'], Socket['facing']][] = [['n', 's'], ['s', 'n'], ['e', 'w'], ['w', 'e']];
  for (const [h, g] of pairs) {
    const host = socket({ facing: h, at: [3, 2, -7], kind: 'passage' });
    const guest = socket({ facing: g, at: [-1.5, 0.5, 4], kind: 'passage' });
    assert.deepEqual(joinOffset(host, guest), [4.5, 1.5, -11], `${h}/${g}`);
  }
});

test('joinOffset of two openings already in place is zero, with no -0', () => {
  const offset = joinOffset(socket({ at: [2, 0, 1] }), socket({ facing: 'w', at: [2, 0, 1] }));
  assert.deepEqual(offset, [0, 0, 0]);
  assert.ok(offset.every((v) => !Object.is(v, -0)));
});

test('joinOffset accepts sizes within the tolerance and refuses sizes beyond it', () => {
  const host = socket({ kind: 'window', width: 2, height: 1 });
  assert.doesNotThrow(() => joinOffset(host, socket({ facing: 'w', kind: 'window', width: 2 + JOIN_TOLERANCE / 2, height: 1 - JOIN_TOLERANCE / 2 })));
  assert.throws(() => joinOffset(host, socket({ facing: 'w', kind: 'window', width: 2.01, height: 1 })), /widths differ/);
  assert.throws(() => joinOffset(host, socket({ facing: 'w', kind: 'window', width: 2, height: 1.01 })), /heights differ/);
});

test('joinOffset refuses mismatched kinds and openings that do not face each other', () => {
  assert.throws(() => joinOffset(socket({ kind: 'door' }), socket({ facing: 'w', kind: 'window' })), /cannot join a door to a window/);
  assert.throws(() => joinOffset(socket({ facing: 'e' }), socket({ facing: 'e' })), /face each other/);
  assert.throws(() => joinOffset(socket({ facing: 'n' }), socket({ facing: 'e' })), /face each other/);
});

test('joinOffset refuses invalid sizes, non-finite or malformed positions, and unknown facings or kinds', () => {
  const guest = socket({ facing: 'w' });
  for (const width of [0, -1, NaN, Infinity]) assert.throws(() => joinOffset(socket({ width }), guest), /host socket width/);
  for (const height of [0, -2, NaN]) assert.throws(() => joinOffset(socket(), socket({ facing: 'w', height })), /guest socket height/);
  assert.throws(() => joinOffset(socket({ at: [0, NaN, 0] }), guest), /host socket "at"/);
  assert.throws(() => joinOffset(socket(), socket({ facing: 'w', at: [Infinity, 0, 0] })), /guest socket "at"/);
  assert.throws(() => joinOffset(socket({ at: [0, 0] as unknown as Socket['at'] }), guest), /host socket "at"/);
  assert.throws(() => joinOffset(socket({ facing: 'up' as unknown as Socket['facing'] }), guest), /unknown facing/);
  assert.throws(() => joinOffset(socket({ kind: 'vent' as unknown as Socket['kind'] }), guest), /unknown kind/);
});
