import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EXAMINE_OBJECTS } from '../../data/examine/index.ts';
import { validateExamineObject, type ExamineObjectDef } from '../../data/types/examine.ts';
import { ExamineLogic, examineFlagKey, reachableTakes, saidFlagKey, unreachableTakes } from './logic.ts';

const holder = EXAMINE_OBJECTS['id_holder'] as ExamineObjectDef;
const capsule = EXAMINE_OBJECTS['release_capsule'] as ExamineObjectDef;
const padlock = EXAMINE_OBJECTS['padlock3'] as ExamineObjectDef;

describe('every listed object', () => {
  it('has every take part reachable from its start state', () => {
    for (const def of Object.values(EXAMINE_OBJECTS)) {
      const takes = def.parts.filter((p) => p.kind === 'take').map((p) => p.id);
      assert.deepEqual(reachableTakes(def), takes, def.id);
      assert.deepEqual(unreachableTakes(def), [], def.id);
    }
  });

  it('is solved by following nextAction until it is taken', () => {
    for (const def of Object.values(EXAMINE_OBJECTS)) {
      const logic = new ExamineLogic(def);
      if (def.keepsake) {
        assert.equal(logic.nextPart(), null);
        assert.equal(ExamineLogic.fromFlags(def, logic.toFlags()).solved(), false);
        continue;
      }
      let steps = 0;
      while (!logic.solved()) {
        const next = logic.nextAction();
        assert.ok(next, `${def.id}: no next action after ${steps} steps`);
        assert.notEqual(logic.act(next.part, next.dir).kind, 'blocked');
        assert.ok(++steps < 100, `${def.id} does not finish`);
      }
      assert.equal(logic.nextPart(), null);
    }
  });
});

describe('ExamineLogic.act', () => {
  it('changes nothing on a blocked part and reports blocked', () => {
    const logic = new ExamineLogic(capsule);
    const before = logic.toFlags();
    assert.equal(logic.canAct('catch'), false);
    assert.deepEqual(logic.act('catch'), { kind: 'blocked', part: 'catch' });
    assert.equal(logic.canAct('handle'), false);
    assert.equal(logic.act('handle').kind, 'blocked');
    assert.equal(logic.act('cap_wear').kind, 'blocked');
    assert.equal(logic.act('release').kind, 'blocked');
    assert.deepEqual(logic.toFlags(), before);
  });

  it('works the capsule in order: twist to the mark, press, slide, take', () => {
    const logic = new ExamineLogic(capsule);
    assert.equal(logic.state('cap'), 2);
    assert.equal(logic.visible('release'), false);
    for (let i = 0; i < 3; i++) assert.equal(logic.act('cap').kind, 'notched');
    assert.equal(logic.state('cap'), 5);
    assert.deepEqual(logic.act('catch'), { kind: 'latched', part: 'catch' });
    assert.equal(logic.canAct('catch'), false, 'a latched catch is down');
    assert.equal(logic.act('catch').kind, 'blocked');
    assert.deepEqual(logic.act('handle'), { kind: 'slid', part: 'handle' });
    assert.equal(logic.visible('release'), true);
    assert.equal(logic.solved(), false);
    assert.deepEqual(logic.act('release'), { kind: 'taken', part: 'release', item: 'ops_release' });
    assert.equal(logic.solved(), true);
    assert.equal(logic.visible('release'), false, 'a taken part leaves the object');
  });

  it('turns a twist either way and wraps', () => {
    const logic = new ExamineLogic(padlock);
    assert.deepEqual(logic.act('dial_c', -1), { kind: 'notched', part: 'dial_c', from: 5, to: 4 });
    const wrap = ExamineLogic.fromFlags(padlock, { [examineFlagKey('padlock3', 'dial_a')]: 9 });
    assert.deepEqual(wrap.act('dial_a', 1), { kind: 'notched', part: 'dial_a', from: 9, to: 0 });
    assert.deepEqual(wrap.act('dial_a', -1), { kind: 'notched', part: 'dial_a', from: 0, to: 9 });
  });

  it('leaves the dials as set on a wrong combination, and the shackle shut', () => {
    const logic = new ExamineLogic(padlock);
    assert.equal(logic.canAct('shackle'), false);
    assert.equal(logic.act('shackle').kind, 'blocked');
    logic.act('dial_a', -1);
    const before = logic.states();
    assert.equal(logic.act('shackle').kind, 'blocked');
    assert.deepEqual(logic.states(), before);
    assert.equal(logic.solved(), false);
    // The dials still turn after a wrong try.
    assert.equal(logic.act('dial_b').kind, 'notched');
  });

  it('opens the padlock at 3-7-1 and gives the flag', () => {
    const logic = new ExamineLogic(padlock);
    const set = (part: string, to: number): void => {
      while (logic.state(part) !== to) logic.act(part);
    };
    set('dial_a', 3);
    set('dial_b', 7);
    assert.equal(logic.canAct('shackle'), false, 'two of three dials are not enough');
    set('dial_c', 1);
    assert.deepEqual(logic.act('shackle'), { kind: 'taken', part: 'shackle', flag: 'examine_padlock3_open' });
    assert.equal(logic.solved(), true);
  });

  it('presses the holder stud, opens the back, and hides the key until then', () => {
    const logic = new ExamineLogic(holder);
    assert.equal(logic.visible('key'), false);
    assert.equal(logic.canAct('back'), false);
    assert.equal(logic.act('stud').kind, 'latched');
    assert.equal(logic.act('back').kind, 'opened');
    assert.equal(logic.visible('key'), true);
    assert.deepEqual(logic.act('key'), { kind: 'taken', part: 'key', item: 'locker_key' });
  });

  it('a spring press reports pressed and keeps its state', () => {
    const def = validateExamineObject({ id: 'bell', name: 'Bell', parts: [{ id: 'b', kind: 'press' }, { id: 't', kind: 'take', result: { flag: 'x' } }] }, 'test');
    const logic = new ExamineLogic(def);
    assert.deepEqual(logic.act('b'), { kind: 'pressed', part: 'b' });
    assert.equal(logic.state('b'), 0);
    assert.equal(logic.canAct('b'), true);
  });

  it('throws on a part the object does not have', () => {
    assert.throws(() => new ExamineLogic(holder).act('ghost'), /id_holder.*ghost/);
  });
});

describe('flags', () => {
  it('round-trip every state and said line', () => {
    const logic = new ExamineLogic(capsule);
    logic.act('cap');
    logic.act('cap');
    logic.act('cap');
    logic.act('catch');
    assert.equal(logic.markSaid('cap_wear'), true);
    assert.equal(logic.markSaid('cap_wear'), false);
    const flags = logic.toFlags();
    assert.equal(flags[examineFlagKey('release_capsule', 'cap')], 5);
    assert.equal(flags[examineFlagKey('release_capsule', 'catch')], 1);
    assert.equal(flags[saidFlagKey('release_capsule', 'cap_wear')], true);
    const back = ExamineLogic.fromFlags(capsule, flags);
    assert.deepEqual(back.states(), logic.states());
    assert.equal(back.hasSaid('cap_wear'), true);
    assert.deepEqual(back.toFlags(), flags);
  });

  it('restore the start state when absent, and ignore a value out of range', () => {
    const start = ExamineLogic.fromFlags(capsule, {});
    assert.equal(start.state('cap'), 2);
    const bad = ExamineLogic.fromFlags(capsule, { [examineFlagKey('release_capsule', 'cap')]: 99, [examineFlagKey('release_capsule', 'catch')]: 'x' });
    assert.equal(bad.state('cap'), 2);
    assert.equal(bad.state('catch'), 0);
  });

  it('reset returns to the start', () => {
    const logic = new ExamineLogic(padlock);
    logic.act('dial_a');
    logic.markSaid('digits_wear');
    logic.reset();
    assert.deepEqual(logic.toFlags(), new ExamineLogic(padlock).toFlags());
  });
});

describe('nextPart and solvePath', () => {
  it('lies on a shortest path: each step shortens the path by one', () => {
    for (const def of Object.values(EXAMINE_OBJECTS)) {
      const logic = new ExamineLogic(def);
      if (def.keepsake) {
        assert.equal(logic.solvePath(), null);
        assert.equal(logic.nextPart(), null);
        continue;
      }
      // Scatter the state by a few acts that are not on the solving path, then walk it.
      for (const part of def.parts) if (part.kind === 'twist') logic.act(part.id, -1);
      let guard = 0;
      while (!logic.solved()) {
        const path = logic.solvePath();
        assert.ok(path && path.length > 0, def.id);
        const first = logic.nextAction();
        assert.deepEqual(first, path[0]);
        assert.equal(logic.nextPart(), path[0]?.part);
        const length = path.length;
        logic.act(first!.part, first!.dir);
        const after = logic.solved() ? [] : logic.solvePath();
        if (!logic.solved()) assert.equal(after?.length, length - 1, `${def.id}: step ${first!.part} is not on a shortest path`);
        assert.ok(++guard < 100);
      }
    }
  });

  it('has the right length: the padlock needs the fewest turns, then the take', () => {
    // Starts 8-2-5 against 3-7-1: five, five, four turns (either way round) and the shackle.
    assert.equal(new ExamineLogic(padlock).solvePath()?.length, 5 + 5 + 4 + 1);
  });

  it('points at the dial that is off, not the shackle, until the combination is set', () => {
    const logic = new ExamineLogic(padlock);
    assert.match(logic.nextPart() as string, /^dial_/);
  });

  it('picks the take part when it can act', () => {
    const logic = new ExamineLogic(holder);
    logic.act('stud');
    logic.act('back');
    assert.equal(logic.nextPart(), 'key');
  });

  it('is null once every take is taken', () => {
    const logic = new ExamineLogic(holder);
    logic.act('stud');
    logic.act('back');
    logic.act('key');
    assert.equal(logic.nextPart(), null);
    assert.equal(logic.solvePath(), null);
  });
});

describe('reachableTakes', () => {
  it('finds a take that nothing can unlock', () => {
    const def = validateExamineObject(
      {
        id: 'stuck',
        name: 'Stuck',
        parts: [
          { id: 'd', kind: 'twist', notches: 6 },
          { id: 'ok', kind: 'take', result: { flag: 'a' } },
          { id: 'never', kind: 'take', result: { flag: 'b' }, requires: [{ part: 'd', state: 3 }], hiddenUntil: [{ part: 'd', state: 4 }] },
        ],
      },
      'test',
    );
    assert.deepEqual(reachableTakes(def), ['ok']);
    assert.deepEqual(unreachableTakes(def), ['never']);
  });
});
