import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera } from 'three';
import { SettingsStore } from '../../../core/settings.ts';
import { EventBus } from '../../../core/events.ts';
import { DeskReview } from './morningReview.ts';
import { readingScene } from './morningReading.ts';
import { papers } from './morningDetails.ts';
import { Morning, appointments, jumpState } from '../../../game/minaMorning.ts';
import { registerRows, duvalNote } from './morningForms.ts';

test('the original manifest and an interrupted turn cannot count as seeing the revision', () => {
  const review = new DeskReview('manifest');
  const sound = () => {};
  review.step(5,sound);
  assert.equal(review.sawRevision,false);
  review.turn();
  review.step(.05,sound);
  review.turn();
  review.step(2,sound);
  assert.equal(review.sawRevision,false);
  review.turn();
  review.step(2,sound);
  assert.equal(review.sawRevision,true);
  review.turn();
  review.step(2,sound);
  assert.equal(review.sawRevision,true);
});

test('automatic handoffs finish without a button press while a carried list or pass waits for input', () => {
  const sound = () => {};
  for (const id of ['entry','place','sign','list'] as const) {
    const review = new DeskReview(id);
    assert.equal(review.step(10,sound),true);
    assert.equal(review.turn(),false);
  }
  for (const id of ['card','clipboard'] as const) {
    const review = new DeskReview(id);
    assert.equal(review.step(10,sound),false);
    assert.equal(review.turn(),false);
    review.closing = true;
    assert.equal(review.step(10,sound),true);
  }
});

test('the carried form uses the signed sheet’s fixed rows without revealing pending arrivals', () => {
  const flags = jumpState('register');
  const m = new Morning(() => flags);
  m.interview('duval');
  m.interview('holm');
  assert.deepEqual(registerRows(m),[appointments[0],'','',appointments[3],'','']);
  assert.ok(duvalNote(m));
  flags.mina_rows = 63;
  flags.mina_reported = flags.mina_medbay = true;
  assert.deepEqual(registerRows(m),appointments);
  assert.equal(duvalNote(m),'');
});

test('callback navigation wraps both ways and always refers to an entry on the pad', () => {
  const review = new DeskReview('callbacks');
  assert.equal(review.turn(),false);
  review.step(5,() => {});
  assert.equal(review.count,papers.callbacks.length-1);
  for (const delta of [-1,1]) {
    const visited = new Set<number>();
    for (let i = 0; i < review.count; i++) {
      assert.ok(review.turn(delta));
      review.step(1,() => {});
      assert.equal(review.spread,review.index);
      assert.ok(papers.callbacks[review.index+1]);
      visited.add(review.index);
    }
    assert.equal(visited.size,review.count);
    assert.equal(review.index,0);
  }
});

test('only the drawer plays its slide sound and every inspection releases control after an interrupted turn', () => {
  for (const id of ['photo','drawer','callbacks','diary'] as const) {
    const review = new DeskReview(id);
    const sounds: string[] = [];
    const play = (name: string) => sounds.push(name);
    review.step(3,play);
    assert.ok(review.turn());
    review.step(.18,play);
    review.closing = true;
    assert.equal(review.turn(),false);
    let done = false;
    for (let i = 0; i < 100 && !done; i++) done = review.step(1/30,play);
    assert.ok(done);
    assert.equal(sounds.includes('signalsDrawer'),id === 'drawer');
    assert.equal(review.time,0);
    if (id !== 'callbacks') assert.equal(review.spread,0);
  }
});

test('reset restores the original desk transforms and closes both diary hinges without an animated return', () => {
  const desk = new Group(), cover = new Group(), leaf = new Group();
  const objects = { photo: new Group(), callbacks: new Group(), diary: new Group() };
  desk.add(objects.photo,objects.callbacks,objects.diary);
  objects.diary.add(cover,leaf);
  for (const item of Object.values(objects)) {
    item.position.set(.3,.15,-.05);
    item.rotation.set(.1,.2,-.1);
  }
  const initial = objects.photo.quaternion.clone();
  const scene = readingScene({ camera: new PerspectiveCamera(), playerBody: null, settings: new SettingsStore(new EventBus()) },
    { view() {}, reset() {}, restoreHeading() {} },objects,cover,leaf,
    { view() {}, reset() {}, restoreHeading() {} });
  for (const id of ['diary','photo','callbacks'] as const) {
    const review = new DeskReview(id);
    review.step(5,() => {});
    review.turn();
    review.step(.2,() => {});
    scene.view(review);
    assert.notDeepEqual(objects[id].position.toArray(),[.3,.15,-.05]);
    scene.reset();
    for (const item of Object.values(objects)) {
      assert.deepEqual(item.position.toArray(),[.3,.15,-.05]);
      assert.ok(item.quaternion.equals(initial));
    }
    assert.equal(cover.rotation.y,0);
    assert.equal(leaf.rotation.y,0);
  }
});
