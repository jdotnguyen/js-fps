import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Morning, appointments, extensions, jumpState, morningJumps, saves, stages, visitors } from './minaMorning.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { sessionModules } from '../world/episodes/ep03.ts';
import type { Flags } from '../script/types.ts';
import objectives from '../data/episodes/ep03/objectives.json' with { type: 'json' };

test('every safe entry has one physical checkpoint, objective and scalar prerequisite state', () => {
  const level = readLevel('mina_morning') as LevelData;
  for (const stage of stages) assert.ok('obj_mina_' + stage in objectives);
  for (const stage of saves) {
    const jump = morningJumps.jumps['mina_' + stage]!;
    assert.equal(level.checkpoints?.filter(c => c.id === jump.checkpoint && c.scripted).length,1);
    const flags = JSON.parse(JSON.stringify(jump.flags));
    const m = new Morning(() => flags);
    assert.equal(m.stage,stage);
    assert.equal(flags.mina_bag,m.has('garden'));
    assert.equal(m.directorReady,m.has('list'));
    assert.equal(m.mask,m.has('bridge') ? 63 : m.has('door') ? 31 : 0);
  }
});

test('shared Signals rooms never select the other visit’s gameplay hooks', () => {
  const active = (level: string) => {
    const source = readLevel(level) as LevelData;
    return sessionModules.filter(module => module.applies({ source }, {} as Parameters<typeof module.applies>[1]));
  };
  const morning = active('mina_morning');
  assert.deepEqual(morning.map(module => module.id), ['ep03.morning']);
  assert.equal(morning[0]?.squad,'hidden');
  const later = active('stairwell');
  assert.equal(later.some(module => module.id === 'ep03.morning'),false);
  assert.ok(later.some(module => module.id === 'ep03.signals'));
  assert.ok(later.some(module => module.id === 'ep03.stairwell'));
});

test('calls in either order survive a hang-up, bad digits and reload, with no effect on held traffic', () => {
  for (const first of ['operations','security'] as const) {
    let flags: Flags = { ...jumpState('dial'), packets: 7 };
    const m = new Morning(() => flags);
    const second = first === 'operations' ? 'security' : 'operations';
    assert.equal(m.contact('0000'),null);
    assert.equal(m.contact(extensions.director),null);
    assert.equal(m.contact(extensions.medbay),null);
    assert.ok(m.connect(first));
    assert.equal(m.contact(extensions[second]),second);
    flags = structuredClone(flags);
    assert.equal(m.connect('director'),false);
    assert.ok(m.connect(first));
    assert.ok(m.connect(second));
    assert.ok(m.connect('director'));
    assert.equal(m.connect('director'),false);
    assert.equal(m.stage,'list');
    assert.equal(flags.packets,7);
  }
});

test('six present visitors map to fixed rows regardless of order, with one rescue and optional Medbay', () => {
  assert.equal(appointments.length,visitors.length);
  visitors.forEach((who,i) => assert.ok(appointments[i]!.toLowerCase().includes(who)));
  for (let start = 0; start < 5; start++) {
    let flags = jumpState('register');
    const m = new Morning(() => flags);
    for (let i = 0; i < 5; i++) {
      const who = visitors[(i + start) % 5]!;
      assert.equal(m.interview('abara'),false);
      assert.equal(m.advance('register'),false);
      assert.ok(m.interview(who));
      flags = structuredClone(flags);
      assert.equal(m.interview(who),false);
      assert.ok(m.listed(who));
      if (who === 'duval' && start % 2 === 0) {
        assert.ok(m.connect('medbay'));
        assert.equal(m.connect('medbay'),false);
        assert.ok(m.canReport);
      }
    }
    assert.equal(m.stage,'door');
    assert.equal(m.advance('door'),false);
    assert.ok(m.interview('abara'));
    assert.equal(m.interview('abara'),false);
    flags = structuredClone(flags);
    assert.equal(m.stage,'sign');
    assert.equal(m.mask,63);
    assert.ok(m.advance('sign'));
    assert.equal(m.canReport,false);
    assert.equal(m.canCallMedbay,false);
    assert.equal(visitors.filter(id => m.listed(id)).length + 3,9);
  }
});

test('Duval’s optional callback survives the rescue and clears after reporting or signing', () => {
  let flags = jumpState('register');
  const m = new Morning(() => flags);
  for (const who of ['holm','ferreira','brandt','oyelaran'] as const) assert.ok(m.interview(who));
  assert.equal(m.canCallMedbay, false);
  assert.ok(m.interview('duval'));
  assert.equal(m.stage, 'door');
  assert.ok(m.canCallMedbay);
  flags = structuredClone(flags);
  assert.ok(m.interview('abara'));
  assert.equal(m.stage, 'sign');
  assert.ok(m.canCallMedbay);
  const signed = structuredClone(flags);
  assert.ok(m.connect('medbay'));
  flags = structuredClone(flags);
  assert.equal(m.canCallMedbay, false);
  assert.ok(m.canReport);
  flags.mina_reported = true;
  assert.equal(m.canReport, false);
  flags = signed;
  assert.ok(m.advance('sign'), 'signing does not require a call');
  assert.equal(m.canCallMedbay || m.canReport, false);
});

test('the pass, announcement, bag and final acknowledgement cannot double-advance', () => {
  const flags = jumpState('desk');
  const m = new Morning(() => flags);
  for (const from of stages.slice(0,stages.indexOf('dial'))) {
    assert.ok(m.advance(from));
    assert.equal(m.advance(from),false);
    assert.equal(flags.mina_bag,m.has('garden'));
  }
  assert.equal(m.advance('dial'),false);
  flags.mina_stage = 'wait';
  assert.equal(m.advance('wait'),false);
});
