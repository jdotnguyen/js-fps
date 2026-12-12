import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ControlState } from '../../actors/control.ts';
import type { ExamineSound } from '../../audio/examineSounds.ts';
import {
  EXAMINE_ACT_KEYS,
  EXAMINE_EXIT_KEYS,
  EXAMINE_IGNORED_KEYS,
  ExamineController,
  NOTICE_SECONDS,
  SOLVED_PUT_AWAY,
  hintSeconds,
  routeExamineInput,
  type ExamineKey,
  type ExamineStage,
  type ExamineStepInput,
} from './controller.ts';
import { examineFlagKey, saidFlagKey, type ExamineFlags } from './logic.ts';

// openspec examine-objects task 5.2: exit rules, ignored actions, the hint timer per difficulty, notice once per save.

/** A stage with no renderer: the test says which part is under the dot and which notice faces face the camera. */
class FakeStage implements ExamineStage {
  under: string | null = null;
  /** Parts within the screen tolerance of the dot (`game/examine/pick.ts`), nearest first. */
  near: string[] = [];
  facingParts = new Set<string>();
  up = 1;
  opened: string | null = null;
  closed: boolean[] = [];
  turned = { x: 0, y: 0 };
  lit: { target: string | null; glint: string | null } = { target: null, glint: null };
  open(object: string): void {
    this.opened = object;
  }
  close(instant: boolean): void {
    this.closed.push(instant);
    this.opened = null;
  }
  raised(): number {
    return this.opened !== null ? this.up : 0;
  }
  turn(dx: number, dy: number): void {
    this.turned.x += dx;
    this.turned.y += dy;
  }
  update(): void {}
  pick(actable?: (part: string) => boolean): string | null {
    if (actable === undefined || (this.under !== null && actable(this.under))) return this.under;
    return this.near.find(actable) ?? this.under;
  }
  facing(part: string): boolean {
    return this.facingParts.has(part);
  }
  highlight(target: string | null, glint: string | null): void {
    this.lit = { target, glint };
  }
  pulse(): void {}
}

function rig(opts: { difficulty?: string; flags?: ExamineFlags } = {}) {
  const stage = new FakeStage();
  const flags: ExamineFlags = opts.flags ?? {};
  const said: string[] = [];
  const given: string[] = [];
  const sounds: ExamineSound[] = [];
  const layers: Array<Partial<ControlState>> = [];
  let verb: string | null = null;
  const ctl = new ExamineController({
    stage,
    flags: () => flags,
    difficulty: () => opts.difficulty ?? 'standard',
    say: (line) => {
      said.push(line);
      return true;
    },
    give: (item) => given.push(item),
    sound: (s) => sounds.push(s),
    control: {
      push: (over) => {
        layers.push(over);
        return () => {
          const i = layers.indexOf(over);
          if (i >= 0) layers.splice(i, 1);
        };
      },
    },
    setVerb: (v) => {
      verb = v;
    },
  });
  return { ctl, stage, flags, said, given, sounds, layers, verb: () => verb };
}

const press = (...keys: ExamineKey[]): ExamineStepInput => ({ pressed: new Set(keys), wheel: 0 });
const wheel = (n: number): ExamineStepInput => ({ pressed: new Set(), wheel: n });
const still = { x: 0, y: 0 };

test('routeExamineInput: every exit key exits, fire/RT/A act, the ignored keys do nothing, wheel and LB/RB twist', () => {
  for (const key of EXAMINE_EXIT_KEYS) assert.equal(routeExamineInput(press(key)).exit, true, `${key} exits`);
  for (const key of EXAMINE_ACT_KEYS) {
    const r = routeExamineInput(press(key));
    assert.deepEqual([r.exit, r.act], [false, true], `${key} acts and does not exit`);
  }
  for (const key of EXAMINE_IGNORED_KEYS) assert.deepEqual(routeExamineInput(press(key)), { exit: false, act: false, twist: 0 }, `${key} is ignored`);
  assert.equal(routeExamineInput(wheel(-1)).twist, 1, 'wheel up: one notch forward');
  assert.equal(routeExamineInput(wheel(1)).twist, -1, 'wheel down: one notch back');
  assert.equal(routeExamineInput(press('padRB')).twist, 1);
  assert.equal(routeExamineInput(press('padLB')).twist, -1);
  assert.deepEqual(routeExamineInput(press('fire', 'aim')), { exit: true, act: false, twist: 0 }, 'an exit wins in the same step');
});

test('opening locks movement, look, weapons and use; aim puts it away and control comes back the next step', () => {
  const r = rig();
  assert.equal(r.ctl.open('padlock3'), true);
  assert.equal(r.stage.opened, 'padlock3');
  assert.deepEqual(r.layers, [{ move: 'locked', look: 'locked', weapons: false, interact: false }]);
  assert.equal(r.ctl.open('id_holder'), false, 'one object at a time');
  r.ctl.step(press('aim'));
  assert.equal(r.ctl.active, false);
  assert.deepEqual(r.stage.closed, [false], 'put away, not dropped');
  assert.equal(r.layers.length, 1, 'the exit press is spent under the lock');
  r.ctl.step(press());
  assert.equal(r.layers.length, 0);
  assert.ok(r.sounds.includes('raise') && r.sounds.includes('lower'));
});

test('each exit input ends examining; fire does not', () => {
  for (const key of ['aim', 'interact', 'pause', 'move', 'padB', 'padMenu', 'padMove'] as const) {
    const r = rig();
    r.ctl.open('padlock3');
    r.ctl.frame(0.016, still);
    r.ctl.step(press(key));
    assert.equal(r.ctl.active, false, `${key} ends it`);
  }
  const r = rig();
  r.ctl.open('padlock3');
  r.ctl.frame(0.016, still);
  r.ctl.step(press('fire'));
  r.ctl.step(press('padRT'));
  r.ctl.step(press('padA'));
  assert.equal(r.ctl.active, true, 'fire, RT and A keep it held');
});

test('a hit taken while examining puts the object away as a startle, keeping the part states', () => {
  const r = rig();
  r.ctl.open('padlock3');
  r.stage.under = 'dial_b';
  r.ctl.frame(0.016, still);
  r.ctl.step(wheel(-1));
  const turned = r.ctl.logic!.state('dial_b');
  r.ctl.hurt();
  assert.equal(r.ctl.active, false);
  assert.deepEqual(r.stage.closed, [false], 'lowered, so the weapon is drawn back up, not dropped');
  assert.ok(r.sounds.includes('lower'));
  assert.equal(r.flags[examineFlagKey('padlock3', 'dial_b')], turned, 'the turned dial is saved');
  r.ctl.step(press());
  assert.equal(r.layers.length, 0, 'control comes back');
  r.ctl.hurt();
  assert.deepEqual(r.stage.closed, [false], 'a hit with nothing held does nothing');
});

test('jump, crouch, sprint, reload, weapon switch and shove change nothing', () => {
  const r = rig();
  r.ctl.open('padlock3');
  r.stage.under = 'dial_a';
  r.ctl.frame(0.016, still);
  const before = JSON.stringify(r.ctl.logic?.states());
  for (const key of ['jump', 'crouch', 'sprint', 'reload', 'weapon', 'shove', 'padX'] as const) r.ctl.step(press(key));
  assert.equal(r.ctl.active, true);
  assert.equal(JSON.stringify(r.ctl.logic?.states()), before);
  assert.deepEqual(r.sounds, ['raise']);
});

test('the look turns the object, the dot targets an actable part with its verb, and the wheel twists it one notch', () => {
  const r = rig();
  r.ctl.open('padlock3');
  r.ctl.frame(0.016, { x: 12, y: -4 });
  assert.deepEqual(r.stage.turned, { x: 12, y: -4 });
  r.stage.under = 'dial_b';
  r.ctl.frame(0.016, still);
  assert.equal(r.ctl.targeted, 'dial_b');
  assert.equal(r.verb(), 'Twist');
  assert.equal(r.stage.lit.target, 'dial_b');
  const start = r.ctl.logic!.state('dial_b');
  r.ctl.step(wheel(-1));
  assert.equal(r.ctl.logic!.state('dial_b'), (start + 1) % 10);
  assert.equal(r.flags[examineFlagKey('padlock3', 'dial_b')], (start + 1) % 10, 'saved as it turns');
  r.ctl.step(press('padLB'));
  assert.equal(r.ctl.logic!.state('dial_b'), start);
  r.ctl.step(press('fire'));
  assert.equal(r.ctl.logic!.state('dial_b'), (start + 1) % 10, 'fire turns one notch forward');
  assert.deepEqual(r.sounds.filter((s) => s === 'tick').length, 3);
});

test('a part near the dot that can act is targeted when the dot is on none that can (the pick tolerance)', () => {
  const r = rig();
  r.ctl.open('padlock3');
  r.stage.under = null;
  r.stage.near = ['shackle', 'dial_c'];
  r.ctl.frame(0.016, still);
  assert.equal(r.ctl.targeted, 'dial_c', 'the shackle cannot act yet, so the dial beside it is the target');
  assert.equal(r.verb(), 'Twist');
  r.stage.under = 'dial_a';
  r.ctl.frame(0.016, still);
  assert.equal(r.ctl.targeted, 'dial_a', 'a part that can act under the dot wins over a near one');
});

test('a part that cannot act yet gets no rim or verb, and trying it clunks without changing anything', () => {
  const r = rig();
  r.ctl.open('padlock3');
  r.stage.under = 'shackle';
  r.ctl.frame(0.016, still);
  assert.equal(r.ctl.targeted, null);
  assert.equal(r.verb(), null);
  assert.equal(r.stage.lit.target, null);
  r.ctl.step(press('fire'));
  assert.equal(r.sounds.at(-1), 'clunk');
  assert.equal(r.ctl.logic!.state('shackle'), 0);
});

for (const [difficulty, seconds] of [['story', 10], ['standard', 20], ['survival', 20]] as const) {
  test(`the glint comes after ${seconds} s without progress on ${difficulty}, and progress puts it out`, () => {
    assert.equal(hintSeconds(difficulty), seconds);
    const r = rig({ difficulty });
    r.ctl.open('release_capsule');
    const tick = (s: number): void => {
      for (let t = 0; t < s - 1e-9; t += 0.1) r.ctl.frame(0.1, still);
    };
    tick(seconds - 0.5);
    assert.equal(r.ctl.glinting, null, 'not yet');
    tick(1);
    assert.equal(r.ctl.glinting, 'cap', 'the cap is next');
    assert.equal(r.stage.lit.glint, 'cap');
    // Twisting the cap toward its mark (5, from 2) is progress: the glint goes out and the timer starts again.
    r.stage.under = 'cap';
    r.ctl.frame(0.1, still);
    r.ctl.step(wheel(-1));
    r.ctl.frame(0.1, still);
    assert.equal(r.ctl.glinting, null);
    tick(seconds - 1);
    assert.equal(r.ctl.glinting, null);
  });
}

test('a hint does not count while the object is still rising', () => {
  const r = rig({ difficulty: 'story' });
  r.ctl.open('release_capsule');
  r.stage.up = 0.5;
  for (let t = 0; t < 30; t += 0.1) r.ctl.frame(0.1, still);
  assert.equal(r.ctl.glinting, null);
});

test('a notice face turned to the camera for 0.6 s speaks once per save', () => {
  const r = rig();
  r.ctl.open('release_capsule');
  r.stage.facingParts.add('cap_wear');
  r.ctl.frame(NOTICE_SECONDS / 2, still);
  r.stage.facingParts.clear();
  r.ctl.frame(0.1, still);
  r.stage.facingParts.add('cap_wear');
  r.ctl.frame(NOTICE_SECONDS / 2, still);
  assert.deepEqual(r.said, [], 'facing must be continuous');
  r.ctl.frame(NOTICE_SECONDS / 2 + 0.01, still);
  assert.deepEqual(r.said, ['exam_test_capsule_cap']);
  assert.equal(r.flags[saidFlagKey('release_capsule', 'cap_wear')], true);
  // Away and back, and a second hold from the same save: never again.
  r.stage.facingParts.clear();
  r.ctl.frame(0.2, still);
  r.stage.facingParts.add('cap_wear');
  r.ctl.frame(2, still);
  r.ctl.step(press('interact'));
  r.ctl.step(press());
  r.ctl.open('release_capsule');
  r.ctl.frame(2, still);
  assert.deepEqual(r.said, ['exam_test_capsule_cap']);
  // A save without the flag (a restore from before it) hears it again.
  const fresh = rig({ flags: {} });
  fresh.ctl.open('release_capsule');
  fresh.stage.facingParts.add('cap_wear');
  fresh.ctl.frame(1, still);
  assert.deepEqual(fresh.said, ['exam_test_capsule_cap']);
});

test('taking the key gives the item, and the object goes down by itself and is no longer usable', () => {
  const r = rig();
  const closed: boolean[] = [];
  r.ctl.open('id_holder', { onClose: (solved) => closed.push(solved) });
  const act = (part: string): void => {
    r.stage.under = part;
    r.ctl.frame(0.016, still);
    r.ctl.step(press('fire'));
  };
  act('stud');
  act('back');
  act('key');
  assert.deepEqual(r.given, ['locker_key']);
  assert.equal(r.ctl.active, true, 'the take reads first');
  for (let t = 0; t < SOLVED_PUT_AWAY + 0.1; t += 0.05) r.ctl.frame(0.05, still);
  assert.equal(r.ctl.active, false);
  assert.deepEqual(closed, [true]);
  assert.equal(r.ctl.finished('id_holder'), true);
  r.ctl.step(press());
  assert.equal(r.ctl.open('id_holder'), false, 'a finished object does not open');
});

test('the padlock shackle sets its flag; part states come back from the flags on the next hold', () => {
  const r = rig();
  r.ctl.open('padlock3');
  const setDial = (part: string, to: number): void => {
    r.stage.under = part;
    r.ctl.frame(0.016, still);
    while (r.ctl.logic!.state(part) !== to) r.ctl.step(wheel(-1));
  };
  setDial('dial_a', 3);
  setDial('dial_b', 7);
  r.ctl.step(press('aim'));
  r.ctl.step(press());
  assert.equal(r.ctl.open('padlock3'), true);
  assert.equal(r.ctl.logic!.state('dial_a'), 3);
  assert.equal(r.ctl.logic!.state('dial_b'), 7);
  setDial('dial_c', 1);
  r.stage.under = 'shackle';
  r.ctl.frame(0.016, still);
  r.ctl.step(press('padA'));
  assert.equal(r.flags['examine_padlock3_open'], true);
});

test('a restore drops the object without writing its older part states over the restored flags', () => {
  const r = rig();
  r.ctl.open('padlock3');
  const key = examineFlagKey('padlock3', 'dial_a');
  r.ctl.logic!.act('dial_a', 1);
  const live = r.ctl.logic!.state('dial_a');
  const restored = (live + 3) % 10;
  r.flags[key] = restored; // the restore sets what the checkpoint had
  r.ctl.close({ instant: true, silent: true, discard: true });
  assert.equal(r.flags[key], restored);
  // A plain close (put away, death) still saves what is in hand.
  r.ctl.open('padlock3');
  assert.equal(r.ctl.logic!.state('dial_a'), restored);
  r.ctl.logic!.act('dial_a', 1);
  r.ctl.close({ instant: true });
  assert.equal(r.flags[key], (restored + 1) % 10);
});

test('a death drops the object at once and frees control', () => {
  const r = rig();
  r.ctl.open('padlock3');
  r.ctl.close({ instant: true });
  assert.deepEqual(r.stage.closed, [true]);
  assert.equal(r.layers.length, 0);
  assert.equal(r.sounds.includes('lower'), false);
});
