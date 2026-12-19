import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { Interactions } from '../../actors/interaction.ts';
import { GrowHall } from '../../game/growHall.ts';
import { readLevel } from '../../data/levels/readLevel.ts';
import type { LevelData } from '../../data/types/level.ts';
import type { Materials } from '../../render/materials.ts';
import { evaluateMisterCycle, MISTER_BURST_DUR } from './misterCycle.ts';
import type { PropSoundEvent } from './types.ts';

const noop = (): void => undefined;
const stubCtx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 10 }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => stubCtx, style: {} }) };

const { SLICE_PROPS } = await import('./slice.ts');
const { catchScreen } = await import('./catchScreen.ts');

function fakeMaterials(): Materials {
  const mat = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial();
  return new Proxy({} as Materials, { get: () => mat() });
}

function sink() {
  const room = (readLevel('slice01') as LevelData).rooms.find(r => r.id === 'R12b')!;
  const prop = room.props!.find(p => p.kit === catchScreen.id)!;
  const log = room.triggers!.find(t => t.emit === 'round:hydro_log')!;
  const out = catchScreen.generate({}, new Rng(1), fakeMaterials());
  out.object.position.set(...prop.pos);
  out.object.rotation.y = THREE.MathUtils.degToRad(prop.rot ?? 0);
  out.object.updateMatrixWorld(true);
  const spec = out.interactions![0]!;
  const bounds = new THREE.Box3(new THREE.Vector3(...spec.box.min), new THREE.Vector3(...spec.box.max))
    .applyMatrix4(out.object.matrixWorld);
  const controls = new Interactions();
  const events: string[] = [];
  let focus: () => THREE.Vector3 | null = () => null;
  controls.add({
    id: log.id, prompt: log.prompt!, box: { min: log.box[0], max: log.box[1] },
    enabled: () => log.once === false || !events.includes(log.emit), use: () => events.push(log.emit),
  });
  controls.add({
    id: spec.id, prompt: String(spec.prompt), enabled: spec.enabled!,
    box: { min: bounds.min.toArray(), max: bounds.max.toArray() },
    use: () => spec.use((event, payload) => {
      events.push(event);
      focus = (payload as { focus: () => THREE.Vector3 | null }).focus;
    }),
  });
  const eye = new THREE.Vector3(44.35, 1.6, 16.08);
  const press = (target: THREE.Vector3) =>
    controls.update(0.016, eye, target.sub(eye).normalize(), true, true, true)?.id;
  const sign = () => press(new THREE.Vector3(...room.anchors!.find(a => a.id === 'hydro_log')!.pos));
  const tilt = () => press(bounds.getCenter(new THREE.Vector3()));
  return { eye, out, events, tilt, sign, focus: () => focus(), spec, log };
}

test('from the same stance only the log signs, directly or in the middle of a repeat inspection', () => {
  for (const inspect of [true, false]) {
    const s = sink();
    if (inspect) {
      assert.equal(s.tilt(), s.spec.id);
      assert.equal(s.tilt(), undefined);
      s.out.tick!(4, 4, s.eye);
      assert.equal(s.tilt(), s.spec.id);
      s.out.tick!(5, 1, s.eye);
      assert.ok(s.focus());
      assert.deepEqual(s.events, ['hydro:inspect', 'hydro:inspect']);
    }
    assert.equal(s.sign(), s.log.id);
    assert.equal(s.sign(), undefined);
    assert.deepEqual(s.events.filter(e => e.startsWith('round:')), ['round:hydro_log']);
  }
});

test('walking away or loading clears the screen and Wen, repeated use cannot hold her at the sink', () => {
  const s = sink();
  const hall = new GrowHall();
  type Gaze = (() => THREE.Vector3 | null) | null;
  let gaze: Gaze = null;
  const wen = {
    position: new THREE.Vector3(46, 0, 16), talkLook: (() => s.eye) as Gaze,
    lookAt: (get: Gaze) => { gaze = get; },
  };
  const looking = () => gaze?.();
  s.tilt();
  hall.inspect(wen, s.focus);
  s.out.tick!(1, 1, s.eye);
  assert.ok(s.focus());
  assert.equal(looking(), null);
  wen.talkLook = null;
  assert.ok(looking());
  s.out.tick!(1.1, 0.1, s.eye.clone().addScalar(4));
  hall.update(0.1, true, false);
  assert.equal(s.focus(), null);
  assert.equal(gaze, null);
  assert.equal(s.tilt(), s.spec.id);
  hall.inspect(wen, s.focus);
  assert.equal(gaze, null);
  s.out.tick!(2.1, 1, s.eye);
  s.out.listeners!.find(l => l.event === 'level:reset')!.fn(undefined);
  hall.reset();
  assert.equal(s.focus(), null);
  assert.equal(s.tilt(), s.spec.id);
  hall.inspect(wen, s.focus);
  hall.update(0.1, true, true);
  assert.equal(hall.gathered, false);
  assert.equal(gaze, null);
});

test('Wen waits for the visit, then resumes work even if Jay ignores both prompts', () => {
  const hall = new GrowHall();
  hall.update(60, false, false);
  assert.ok(hall.gathered);
  hall.update(45, true, false);
  assert.equal(hall.gathered, false);
  hall.reset();
  hall.update(1, true, false);
  hall.update(1, false, false);
  assert.equal(hall.gathered, false);
});

test('evaluateMisterCycle ramps spray smoothly, lingers cloud after shutoff, and sputters every 3rd cycle', () => {
  const start = evaluateMisterCycle(0.2, 10, 0, false);
  assert.equal(start.active, true);
  assert.ok(start.spray > 0.5 && start.cloud > 0, 'spray and cloud active during burst');

  // 1.0 s after shutoff: spray is off, but vapor cloud still lingers smoothly.
  const linger = evaluateMisterCycle(MISTER_BURST_DUR + 1.0, 10, 0, false);
  assert.equal(linger.active, false);
  assert.equal(linger.spray, 0);
  assert.ok(linger.cloud > 0.2 && linger.cloud < 0.9, `cloud lingers smoothly after shutoff (got ${linger.cloud})`);

  // Fully dissipated well after shutoff.
  const quiet = evaluateMisterCycle(MISTER_BURST_DUR + 2.5, 10, 0, false);
  assert.equal(quiet.cloud, 0);

  // Sputter rail produces double-puff sputter on cycle % 3 === 1.
  const sput1 = evaluateMisterCycle(11.1, 11, 0, true);
  assert.equal(sput1.kind, 'sputter');
  assert.equal(sput1.active, true);
  const sputGap = evaluateMisterCycle(11.7, 11, 0, true);
  assert.equal(sputGap.active, false, 'brief choke between the two sputter puffs');
  const sput2 = evaluateMisterCycle(12.2, 11, 0, true);
  assert.equal(sput2.active, true, 'second sputter puff fires');
});

test('mister piece builds two GPU shader layers with zero CPU uploads and emits synchronized burst sounds', () => {
  const kit = SLICE_PROPS.find((d) => d.id === 'mister')!;
  const out = kit.generate({ length: 8, ceiling: 4.5, period: 10, offset: 0, sputter: true }, new Rng('mister-test'), fakeMaterials());

  const points: THREE.Points[] = [];
  out.object.traverse((o) => {
    if (o instanceof THREE.Points) points.push(o);
  });
  assert.equal(points.length, 2, 'two GPU particle layers (spray cones + vapor cloud)');
  for (const p of points) {
    assert.ok(p.material instanceof THREE.ShaderMaterial, `${p.name} uses GPU ShaderMaterial`);
    assert.equal(p.userData['skipGtao'], true, `${p.name} skips GTAO`);
  }

  const posVersions = points.map((p) => (p.geometry.getAttribute('position') as THREE.BufferAttribute).version);
  const sounds: PropSoundEvent[] = [];
  out.onSound?.((ev) => sounds.push(ev));

  // Cycle 0 (normal burst) starts at t = 0.05.
  out.tick?.(0.05, 0.016);
  assert.deepEqual(
    sounds.map((s) => s.sound),
    ['misterValve', 'misterSpray'],
    'normal burst emits valve + spray',
  );
  // Zero CPU vertex buffer uploads after ticking.
  const afterVersions = points.map((p) => (p.geometry.getAttribute('position') as THREE.BufferAttribute).version);
  assert.deepEqual(afterVersions, posVersions, 'no CPU vertex buffer uploads on tick');

  // Cycle 1 (sputter burst) starts at t = 10.05.
  sounds.length = 0;
  out.tick?.(10.05, 0.016);
  assert.deepEqual(
    sounds.map((s) => s.sound),
    ['misterValve', 'misterSputter'],
    'sputter cycle emits valve + sputter',
  );
});

test('hvac_dehumidifier emits dehumidifierHum loop and reactive humidityAlarm until round:hydro_alarm clears it', () => {
  const kit = SLICE_PROPS.find((d) => d.id === 'hvac_dehumidifier')!;
  const out = kit.generate({ ceiling: 3.2 }, new Rng('dehum-test'), fakeMaterials());

  assert.ok(out.soundLoops?.some((l) => l.sound === 'dehumidifierHum'), 'declares dehumidifierHum loop');

  const sounds: PropSoundEvent[] = [];
  out.onSound?.((ev) => sounds.push(ev));

  // Tick through first chirp and second chirp.
  out.tick?.(0.1, 0.1);
  out.tick?.(1.0, 0.1);
  assert.equal(sounds.filter((s) => s.sound === 'humidityAlarm').length, 1, 'chirps while alarm is active');

  // Clear alarm via round:hydro_alarm listener -> no more chirps.
  const clearFn = out.listeners?.find((l) => l.event === 'round:hydro_alarm')?.fn;
  const resetFn = out.listeners?.find((l) => l.event === 'level:reset')?.fn;
  assert.ok(clearFn && resetFn, 'registers round:hydro_alarm and level:reset listeners');
  clearFn!(undefined);
  sounds.length = 0;
  for (let t = 2; t <= 12; t += 0.5) out.tick?.(t, 0.5);
  assert.equal(sounds.length, 0, 'silent after round:hydro_alarm');

  // Reset level -> alarm chirping resumes.
  resetFn!(undefined);
  out.tick?.(13.0, 0.1);
  out.tick?.(14.0, 0.1);
  assert.equal(sounds.filter((s) => s.sound === 'humidityAlarm').length, 1, 'resumes after level:reset');
});

test('hydroponics equipment props declare their positional ElevenLabs loops', () => {
  const defs = new Map(SLICE_PROPS.map((d) => [d.id, d]));
  const mats = fakeMaterials();
  const hasLoop = (kitId: string, sound: string): boolean => {
    const out = defs.get(kitId)!.generate({}, new Rng(`loop:${kitId}`), mats);
    return (out.soundLoops ?? []).some((l) => l.sound === sound);
  };
  assert.ok(hasLoop('hydro_trough', 'hydroTrickle'));
  assert.ok(hasLoop('plant_rack', 'hydroTrickle'));
  assert.ok(hasLoop('fertigation_tank', 'fertigationPump'));
  assert.ok(hasLoop('kettle_set', 'kettleSimmer'));
});
