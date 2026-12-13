import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ActLoadout, type LoadoutAct } from './actLoadout.ts';
import type { Loadout } from './loadout.ts';

// openspec ep03-left-outside D7: Okafor's pistol is his own, and what the player carried comes back untouched.

const pistol = (mag: number, reserve: number): Loadout => ({ weapons: ['pistol'], ammo: { pistol: { mag, reserve } } });
const JAY: Loadout = { weapons: ['pistol', 'shotgun'], ammo: { pistol: { mag: 5, reserve: 31 }, shotgun: { mag: 2, reserve: 9 } } };
const OKAFOR: LoadoutAct = { id: 'okafor' };
const ARMED: LoadoutAct = { id: 'okafor_armed', loadout: pistol(12, 0) };

function setup() {
  const s = { hand: structuredClone(JAY), act: OKAFOR as LoadoutAct | null };
  const acts = new ActLoadout({ capture: () => structuredClone(s.hand), apply: (l) => void (s.hand = structuredClone(l)) }, () => s.act);
  return { s, acts };
}

test('an act with a loadout runs on it, and the carried one comes back as it was', () => {
  const { s, acts } = setup();
  acts.sync();
  assert.deepEqual(s.hand, JAY);
  s.act = ARMED;
  acts.sync();
  assert.deepEqual(s.hand, pistol(12, 0));
  s.hand = pistol(0, 0);
  s.act = { id: 'okafor_disarmed' };
  acts.sync();
  assert.deepEqual(s.hand, JAY);
});

test('a save inside the act holds both, and the act’s table is never written to', () => {
  const { s, acts } = setup();
  s.act = ARMED;
  assert.deepEqual(acts.capture(), JAY, 'the carried one, though no frame has passed since the flag');
  s.hand.ammo.pistol!.mag = 4;
  assert.deepEqual(acts.captureAct(), { act: 'okafor_armed', loadout: pistol(4, 0) });
  assert.deepEqual(acts.capture(), JAY);
  assert.deepEqual(ARMED.loadout, pistol(12, 0));
  s.act = OKAFOR;
  assert.equal(acts.captureAct(), null);
});

test('a load inside the act brings back its rounds; leaving it then still gives the carried ones', () => {
  const { s, acts } = setup();
  s.act = ARMED;
  acts.apply(structuredClone(JAY));
  acts.restoreAct({ act: 'okafor_armed', loadout: pistol(4, 0) });
  assert.deepEqual(s.hand, pistol(4, 0));
  s.act = OKAFOR;
  acts.sync();
  assert.deepEqual(s.hand, JAY);
});

test('a death restart inside the act gives back the rounds of its checkpoint, and one before it takes the pistol away', () => {
  const { s, acts } = setup();
  s.act = ARMED;
  acts.sync();
  s.hand = pistol(0, 0);
  acts.restoreAct({ act: 'okafor_armed', loadout: pistol(9, 0) });
  assert.deepEqual(s.hand, pistol(9, 0));
  s.act = OKAFOR;
  acts.restoreAct(null);
  assert.deepEqual(s.hand, JAY);
});
