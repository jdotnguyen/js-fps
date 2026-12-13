import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { carriedHand, makeCarriedProp, setHandedItem, type CarryingBody, type Hand } from './carriedProps.ts';

/** A body with two empty hands that records what it is given, freeing geometry as `Humanoid.setCarried` does. */
function body(): CarryingBody & { hands: Record<Hand, THREE.Object3D | null>; freed: number } {
  const b = {
    handBones: undefined,
    hands: { L: null, R: null } as Record<Hand, THREE.Object3D | null>,
    freed: 0,
    setCarried(object: THREE.Object3D | null, side: Hand = 'R') {
      const old = b.hands[side];
      if (old && old !== object) b.freed++;
      b.hands[side] = object;
    },
    carrying(side: Hand = 'R') {
      return b.hands[side];
    },
  };
  return b;
}

// ep03-left-outside D10: Okafor's notebook, handed to Mina at the end of Episode 3.
test('the notebook has a model and is held in the left hand once handed over', () => {
  assert.equal(carriedHand('notebook', true), 'L');
  const nb = makeCarriedProp('notebook', undefined, 'L');
  assert.ok(nb);
  assert.equal(nb.name, 'carried_notebook');
});

test('setHandedItem puts an item in its hand once, and takes back only that item', () => {
  const b = body();
  setHandedItem(b, 'notebook', true);
  const first = b.hands.L;
  assert.equal(first?.name, 'carried_notebook');
  assert.equal(first?.userData['item'], 'notebook');
  setHandedItem(b, 'notebook', true);
  assert.equal(b.hands.L, first, 'a second hand-over changes nothing');

  setHandedItem(b, 'notebook', false);
  assert.equal(b.hands.L, null);
  assert.equal(b.freed, 1, 'its geometry is freed');

  // Something else in that hand is not the notebook's to take away.
  const caseObj = new THREE.Object3D();
  caseObj.userData['item'] = 'tag_case';
  b.setCarried(caseObj, 'L');
  setHandedItem(b, 'notebook', false);
  assert.equal(b.hands.L, caseObj);

  setHandedItem(b, 'no_such_item', true);
  assert.equal(b.hands.R, null, 'an item with no model puts nothing in a hand');
});
