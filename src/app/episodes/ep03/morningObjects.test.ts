import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { MUG_SHAPE } from '../../../actors/heldProps.ts';
import { chinaGeometry, coffeeSurface } from './morningCoffee.ts';
import { receiverCord } from './morningPhone.ts';

test('the close-up cup fits the grip and its contents stay level inside the rim through a sip', () => {
  const china = chinaGeometry();
  const { geometry, pour } = coffeeSurface();
  try {
    const p = new Vector3();
    const wall = china.getAttribute('position');
    for (let i = 0; i < wall.count; i++) {
      p.fromBufferAttribute(wall,i);
      assert.ok(p.y >= MUG_SHAPE.yBottom - .0001 && p.y <= MUG_SHAPE.yTop + .0001);
      const r = MUG_SHAPE.rBottom + (p.y - MUG_SHAPE.yBottom) * .003 / .095;
      assert.ok(Math.hypot(p.x,p.z) <= r + .0002 || MUG_SHAPE.handleBox.distanceToPoint(p) < .001);
    }
    const liquid = geometry.getAttribute('position');
    const initial = liquid.getY(0);
    for (const [tilt, consumed] of [[-.22,0],[-.45,0],[-.45,.5],[-.18,1],[0,1]] as const) {
      pour(tilt,consumed);
      const level = liquid.getY(0)*Math.cos(tilt);
      for (let i = 0; i < liquid.count; i++) {
        p.fromBufferAttribute(liquid,i);
        assert.ok(Math.hypot(p.x,p.z) < MUG_SHAPE.rBottom && p.y < MUG_SHAPE.yTop);
        const worldY = p.y*Math.cos(tilt) - p.z*Math.sin(tilt);
        assert.ok(Math.abs(worldY-level) < .0015, 'only the meniscus should rise above the surface');
      }
    }
    assert.ok(liquid.getY(0) < initial);
    pour(0,0);
    assert.equal(liquid.getY(0), initial);
  } finally {
    china.dispose();
    geometry.dispose();
  }
});

test('the cord follows the receiver, stays above the desk and returns to the same coil on reset', () => {
  const { mesh, follow } = receiverCord();
  const receiver = new Group();
  const pos = mesh.geometry.getAttribute('position');
  const normals = mesh.geometry.getAttribute('normal');
  const p = new Vector3();
  try {
    receiver.position.set(.06,0,.72);
    receiver.rotation.y = Math.PI/2;
    follow(receiver);
    const rest = pos.array.slice();
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      receiver.position.set(.06 + .69*t,.44*t,.72 - .22*t);
      receiver.rotation.set(-1.22*t,Math.PI/2 + 1.4*t,0,'YXZ');
      follow(receiver);
      for (let k = 0; k < pos.count; k++) {
        assert.ok(pos.getY(k) > 0);
        assert.ok(Math.abs(p.fromBufferAttribute(normals,k).length()-1) < .0001);
      }
      const moving = new Vector3(.048,.101,.105).applyQuaternion(receiver.quaternion).add(receiver.position);
      assert.ok(p.fromBufferAttribute(pos,0).distanceTo(moving) < .002, 'receiver strain relief');
      assert.ok(p.fromBufferAttribute(pos,pos.count-1).distanceTo(new Vector3(.128,.03,.626)) < .002, 'base socket');
    }
    receiver.position.set(.06,0,.72);
    receiver.rotation.set(0,Math.PI/2,0);
    follow(receiver);
    assert.deepEqual(pos.array, rest);
  } finally {
    mesh.geometry.dispose();
  }
});
