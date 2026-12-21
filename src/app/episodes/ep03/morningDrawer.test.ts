import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry } from 'three';
import { SettingsStore } from '../../../core/settings.ts';
import { EventBus } from '../../../core/events.ts';
import { drawerScene } from './morningDrawer.ts';
import { DeskReview } from './morningReview.ts';

test('the papers clear the drawer front at narrow and wide fields of view', () => {
  const camera = new PerspectiveCamera();
  const drawer = new Group();
  drawer.position.set(36.745,.595,10.35);
  const geometry = new PlaneGeometry(.194,.25);
  const material = new MeshBasicMaterial();
  const pages = [new Mesh(geometry,material),new Mesh(geometry,material)] as const;
  drawer.add(...pages);
  const scene = drawerScene({ camera, playerBody: null, settings: new SettingsStore(new EventBus()) },drawer,...pages);
  const bounds = new Box3();
  for (const fov of [50,65,80,100,115]) {
    camera.fov = fov;
    const review = new DeskReview('drawer');
    while (!review.ready) {
      review.step(1/120,() => {});
      scene.view(review);
      for (const page of pages) {
        bounds.setFromObject(page);
        if (bounds.min.y < drawer.position.y + .0675) {
          assert.ok(bounds.max.x < drawer.position.x + .144,'paper crosses the front before clearing its top');
        }
      }
    }
    scene.reset();
  }
  geometry.dispose();
  material.dispose();
});

test('a drawer review waits for input and puts both sheets back before releasing control', () => {
  const review = new DeskReview('drawer');
  const sound = () => {};
  assert.equal(review.turn(),false);
  assert.equal(review.step(10,sound),false);
  assert.equal(review.turn(),true);
  assert.equal(review.step(10,sound),false);
  assert.equal(review.spread,1);
  const lifted = review.time;
  review.closing = true;
  assert.equal(review.turn(),false);
  assert.equal(review.step(.05,sound),false);
  assert.equal(review.time,lifted);
  assert.ok(review.spread < 1);
  assert.equal(review.step(10,sound),false);
  assert.equal(review.spread,0);
  assert.equal(review.step(10,sound),true);
  assert.equal(review.time,0);
});

test('an interrupted reach or page turn can always be unwound', () => {
  for (let i = 0; i < 90; i++) {
    const review = new DeskReview('drawer');
    const sound = () => {};
    for (let frame = 0; frame < i; frame++) {
      review.step(1/30,sound);
      if (!review.index) review.turn();
    }
    review.closing = true;
    let complete = false;
    for (let j = 0; j < 300 && !complete; j++) {
      const before = review.time;
      complete = review.step(1/30,sound);
      assert.ok(review.time <= before);
      if (review.time < before) assert.equal(review.spread,0);
    }
    assert.ok(complete);
    assert.equal(review.time,0);
  }
});
