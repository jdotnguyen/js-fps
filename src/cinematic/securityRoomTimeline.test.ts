import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OFFICE_RADIO_BARS } from './securityRoomAudio.ts';
import { loadSecurityRoom, midRollSeconds, roomAt, shotSeconds } from './securityRoomData.ts';
import { fitMidRoll, fitPrelude, headingToward, preludeSeconds, sampleMidRoll, samplePrelude, type ShotSample } from './securityRoomTimeline.ts';

// ep02-ending-and-credits D8: the prelude and the mid-roll shot, beat by beat.

const d = loadSecurityRoom();
const hall = roomAt(d, d.feed.from)!;
const steps = (length: number, dt = 0.05): number[] => Array.from({ length: Math.floor(length / dt) }, (_, i) => i * dt);

/** The feed's camera, as the stage sets it. */
function feedCamera(): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(d.feed.fov, 16 / 9, 0.05, 60);
  cam.position.fromArray(d.feed.from);
  cam.lookAt(...d.feed.lookAt);
  cam.updateMatrixWorld();
  return cam;
}

/** Whether Priya's chest is in view of `cam`. */
function inView(cam: THREE.PerspectiveCamera, s: ShotSample): boolean {
  cam.updateProjectionMatrix();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  return frustum.containsPoint(new THREE.Vector3(s.priya.at[0], 1.3, s.priya.at[2]));
}

const angle = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

const preludeLength = preludeSeconds(d);
const shotStarts = d.prelude.shots.reduce<number[]>((acc, s) => [...acc, acc.at(-1)! + shotSeconds(s)], [0]);

/** Where the move turns from the hand and rises to the monitor: the last shot with keys. */
const riseStart = shotStarts[d.prelude.shots.filter((s) => s.keys).length - 1]!;

test('prelude: Priya walks the hallway on the feed toward its camera from before the monitor comes into view, however the radio stretches the last shot', () => {
  const cam = feedCamera();
  assert.ok(d.prelude.priya.start <= riseStart, 'walking before the move rises to the monitor');
  // The shots, with the last stretched by the most the radio's bars ask (half a bar, fitPrelude).
  const shots = preludeLength - d.prelude.black + OFFICE_RADIO_BARS.bar / 2;
  for (const t of steps(shots)) {
    const s = samplePrelude(d, t, false);
    assert.equal(s.priya.where, 'hall');
    assert.equal(roomAt(d, s.priya.at), hall, `t=${t}: in the hallway set`);
    assert.ok(inView(cam, s), `t=${t}: on the feed`);
    if (t > d.prelude.priya.start) assert.ok(s.priya.speed > 0, `t=${t}: walking`);
    else assert.deepEqual(s.priya.at, [...d.prelude.priya.from], `t=${t}: on her mark`);
    // Coming toward the lens, so the zoom finds her face.
    assert.ok(angle(s.priya.heading, headingToward(s.priya.at, d.feed.from)) < Math.PI / 4, `t=${t}: walking toward the lens`);
    assert.equal(s.priya.look, false);
    assert.equal(s.done, false);
  }
  assert.equal(samplePrelude(d, preludeLength, false).done, true);
});

test('prelude: a slow track along the desk at one fixed angle to the hand, held there, a slow rise to the monitor, then the monitor filling the frame and held; no depth of field', () => {
  const desks = d.prelude.shots.filter((s) => s.keys);
  const screens = d.prelude.shots.filter((s) => s.screen);
  assert.equal(desks.length + screens.length, d.prelude.shots.length);
  assert.deepEqual(d.prelude.shots.map((s) => (s.keys ? 'desk' : 'screen')), [...desks.map(() => 'desk'), ...screens.map(() => 'screen')], 'the desk, then the screen');
  assert.ok(d.prelude.shots.every((s) => s.bokeh === 0), 'everything sharp');
  const [track, hold, rise] = desks;
  assert.equal(desks.length, 3);
  assert.ok(shotSeconds(track!) >= 10, 'a slow track to the hand');
  assert.ok(shotSeconds(hold!) >= 3, 'held about 3 s on the hand');
  assert.ok(shotSeconds(rise!) >= 4, 'a slow rise to the monitor');
  const zoomHold = screens.at(-1)!;
  assert.ok(screens.length >= 2 && zoomHold.screen!.distance[0] === zoomHold.screen!.distance[1] && zoomHold.feed!.fov[0] === zoomHold.feed!.fov[1], 'the zoom on her held');
  assert.ok(zoomHold.screen!.seconds >= 3, 'for about 3 s');
  const desk = d.dressing.find((p) => p.kit === 'security_monitor')!;
  const first = samplePrelude(d, 0, false);
  assert.ok(first.camera.from[1] < 1.2 && first.camera.lookAt[1] < 0.9, 'it starts low, looking down on the desk top');
  assert.equal(first.focus.bokeh, 0);
  assert.ok(Math.hypot(first.camera.from[0] - desk.pos[0], first.camera.from[2] - desk.pos[2]) < 1.5, 'beside the desk');
  // The track: the same angle and field of view on every frame, moving in a straight line, slowly and smoothly.
  const dir = (c: ShotSample['camera']): number[] => {
    const v = [c.lookAt[0] - c.from[0], c.lookAt[1] - c.from[1], c.lookAt[2] - c.from[2]];
    const n = Math.hypot(v[0]!, v[1]!, v[2]!);
    return v.map((x) => x / n);
  };
  const aim = dir(first.camera);
  const line = [0, 1, 2].map((i) => track!.keys!.at(-1)!.from[i]! - track!.keys![0]!.from[i]!);
  let prev = first.camera;
  for (const t of steps(shotStarts[1]!, 1 / 60)) {
    const c = samplePrelude(d, t, false).camera;
    const a = dir(c);
    assert.ok(Math.hypot(a[0]! - aim[0]!, a[1]! - aim[1]!, a[2]! - aim[2]!) < 1e-6 && c.fov === first.camera.fov, `t=${t}: one fixed angle`);
    const off = [0, 1, 2].map((i) => c.from[i]! - first.camera.from[i]!);
    const along = (off[0]! * line[0]! + off[1]! * line[1]! + off[2]! * line[2]!) / Math.hypot(...line) ** 2;
    assert.ok(Math.hypot(...off.map((o, i) => o - along * line[i]!)) < 1e-6, `t=${t}: on a straight line`);
    assert.ok(Math.hypot(c.from[0] - prev.from[0], c.from[1] - prev.from[1], c.from[2] - prev.from[2]) < 0.002, `t=${t}: slow and smooth`);
    prev = c;
  }
  const moved = (p: readonly number[], q: readonly number[]): number => Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!);
  const held = [shotStarts[1]! + 0.01, shotStarts[2]! - 0.01].map((t) => samplePrelude(d, t, false).camera);
  assert.ok(moved(held[0]!.from, held[1]!.from) < 1e-9 && moved(held[0]!.lookAt, held[1]!.lookAt) < 1e-9, 'still on the hand');
  assert.ok(moved(held[0]!.from, samplePrelude(d, shotStarts[1]! - 0.01, false).camera.from) < 1e-4, 'the track ends where the hold is');
  const screenAt = shotStarts[desks.length]!;
  const end = samplePrelude(d, screenAt - 0.01, false);
  assert.ok(end.camera.lookAt[1] > 1.15, 'it ends on the monitor');
  // The cut to the screen: square to it, closing in, the feed zooming as it follows her; then held there.
  const a = samplePrelude(d, screenAt, false);
  const b = samplePrelude(d, shotStarts.at(-2)! - 0.01, false);
  const c = samplePrelude(d, shotStarts.at(-1)! - 0.01, false);
  assert.ok(a.camera.screen !== undefined && b.camera.screen !== undefined && b.camera.screen < a.camera.screen, 'pushing in on the screen');
  assert.ok(a.feed.track && b.feed.fov < a.feed.fov && b.feed.fov < d.feed.fov / 2, 'the feed zooms in on her');
  assert.ok(Math.abs(c.camera.screen! - b.camera.screen!) < 1e-3 && Math.abs(c.feed.fov - b.feed.fov) < 0.05 && c.feed.track, 'and holds on her');
});

test('prelude: a blackout before the first card', () => {
  for (const t of steps(preludeLength)) assert.equal(samplePrelude(d, t, false).black, t >= shotStarts.at(-1)!, `t=${t}`);
  assert.ok(d.prelude.black >= 0.5, 'held long enough to read as a beat');
});

test('prelude: under reduced motion each shot holds its last framing; Priya walks the same', () => {
  shotStarts.slice(0, -1).forEach((start, i) => {
    const held = samplePrelude(d, start, true);
    const last = samplePrelude(d, shotStarts[i + 1]! - 1e-6, false);
    for (const t of steps(shotStarts[i + 1]! - start, 0.25)) assert.deepEqual(samplePrelude(d, start + t, true).camera, held.camera, `shot ${i} t=${t}: still`);
    assert.deepEqual(held.camera.from.map((v) => +v.toFixed(3)), last.camera.from.map((v) => +v.toFixed(3)));
  });
  assert.deepEqual(samplePrelude(d, 3, true).priya, samplePrelude(d, 3, false).priya);
});

test('mid-roll: everything sharp and the feed at rest', () => {
  const s = sampleMidRoll(d, 1);
  assert.equal(s.focus.bokeh, 0);
  assert.deepEqual(s.feed, { fov: d.feed.fov, track: false });
  assert.equal(s.black, false);
});

test('mid-roll: the first framing, an empty feed, and Priya in, stopping, turning to the lens', () => {
  const feed = feedCamera();
  const length = midRollSeconds(d.midRoll);
  let stoppedAt: number | null = null;
  for (const t of steps(length)) {
    const s = sampleMidRoll(d, t);
    assert.deepEqual(s.camera, { from: [...d.camera.from], lookAt: [...d.camera.lookAt], fov: d.camera.fov }, `t=${t}: the camera holds`);
    assert.equal(s.priya.where, 'office');
    assert.notEqual(roomAt(d, s.priya.at), hall, `t=${t}: not in the hallway`);
    assert.equal(inView(feed, s), false, `t=${t}: the feed shows no Priya`);
    if (s.priya.speed === 0 && t > d.midRoll.priya.start && stoppedAt === null) stoppedAt = t;
    assert.equal(s.priya.look, t >= d.midRoll.lookAt, `t=${t}: her head turns at ${d.midRoll.lookAt} s`);
    assert.equal(s.done, false);
  }
  assert.ok(stoppedAt !== null && stoppedAt < d.midRoll.lookAt, 'she stops before she looks');
  const office = new THREE.PerspectiveCamera(d.camera.fov, 16 / 9, 0.05, 60);
  office.position.fromArray(d.camera.from);
  office.lookAt(...d.camera.lookAt);
  office.updateMatrixWorld();
  assert.ok(inView(office, sampleMidRoll(d, stoppedAt!)), 'she stops in the shot');
  // Facing the lens once her shoulders have turned, and still facing it until the cut.
  const faced = d.midRoll.turnAt + d.midRoll.turn;
  for (const t of [faced, faced + 0.5, length - 0.01]) {
    const s = sampleMidRoll(d, t);
    assert.ok(angle(s.priya.heading, headingToward(s.priya.at, d.camera.from)) < 0.02, `t=${t}: facing the lens`);
  }
  assert.ok(angle(sampleMidRoll(d, d.midRoll.turnAt - 0.01).priya.heading, headingToward(d.midRoll.priya.from, d.midRoll.priya.to)) < 1e-6, 'shoulders still before the turn');
  assert.ok(length - faced >= 6.75 && length - faced <= 7.25, 'about 7 s held on her face');
  assert.equal(sampleMidRoll(d, length).done, true);
});

test('prelude: fitted to the radio, the cut to black lands on a bar line and the black holds a bar', () => {
  const bars = { first: 0, bar: 2 };
  const last = d.prelude.shots.at(-1)!;
  const authored = shotSeconds(last);
  for (let trackAt = 0; trackAt < 8; trackAt += 0.137) {
    const p = fitPrelude(d.prelude, trackAt, bars);
    const fitted = { ...d, prelude: p };
    const cut = trackAt + preludeSeconds(fitted) - p.black;
    const offBar = Math.abs(cut / bars.bar - Math.round(cut / bars.bar)) * bars.bar;
    assert.ok(offBar < 1e-9, `from ${trackAt.toFixed(3)} s: black at ${cut.toFixed(3)} s of the track`);
    assert.equal(p.black, 2, 'one bar of black, so the first card lands on a downbeat');
    assert.ok(Math.abs(shotSeconds(p.shots.at(-1)!) - authored) <= bars.bar / 2 + 1e-9, 'the last shot moves by half a bar at most');
    assert.deepEqual(p.shots.slice(0, -1), d.prelude.shots.slice(0, -1), 'the earlier shots keep their timing');
    // The black starts exactly there in the samples.
    const blackAt = preludeSeconds(fitted) - p.black;
    assert.equal(samplePrelude(fitted, blackAt - 1e-6, false).black, false);
    assert.equal(samplePrelude(fitted, blackAt + 1e-6, false).black, true);
  }
  // A move's keys spread with it.
  const move = { ...d.prelude, shots: [d.prelude.shots[0]!] };
  const spread = fitPrelude(move, 0.3, bars).shots[0]!;
  const end = 0.3 + shotSeconds(d.prelude.shots[0]!);
  assert.ok(Math.abs(0.3 + shotSeconds(spread) - Math.round(end / 2) * 2) < 1e-9);
  assert.equal(spread.keys![0]!.at, 0);
});

// ep02-security-room-hails D8: the cut back to the roll lands on a downbeat, as the cut to black does.

test('the snap-cut is fitted to the radio: it ends on a bar line, its hold moved by half a bar at most, and nothing else changes', () => {
  const bars = OFFICE_RADIO_BARS;
  for (const trackAt of [0, 0.3, 1.1, 7.77, 13.9, 63.5]) {
    const m = fitMidRoll(d.midRoll, trackAt, bars);
    const end = trackAt + midRollSeconds(m);
    const off = Math.abs((end - bars.first) / bars.bar - Math.round((end - bars.first) / bars.bar)) * bars.bar;
    assert.ok(off < 1e-9, `ends on a bar line (${off.toFixed(4)} s off) from ${trackAt}`);
    assert.ok(Math.abs(m.hold - d.midRoll.hold) <= bars.bar / 2 + 1e-9, 'the hold moves by half a bar at most');
    assert.deepEqual({ ...m, hold: 0 }, { ...d.midRoll, hold: 0 }, 'only the hold changes');
  }
});
