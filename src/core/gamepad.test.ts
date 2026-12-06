import { test } from 'node:test';
import assert from 'node:assert/strict';
import bindings from '../data/keymap.json' with { type: 'json' };
import { EventBus } from './events.ts';
import { EMPTY_GAMEPAD, GamepadInput, type GamepadFrame } from './gamepad.ts';
import { Input } from './input.ts';

function controller(buttonIndex = -1, axes = [0, 0, 0, 0]) {
  return {
    index: 0,
    connected: true,
    mapping: 'standard' as const,
    axes,
    buttons: Array.from({ length: 16 }, (_, i) => ({
      pressed: i === buttonIndex, touched: i === buttonIndex, value: Number(i === buttonIndex),
    })),
  };
}

function samplePad() {
  const pad = new GamepadInput();
  let frame = EMPTY_GAMEPAD;
  pad.onFrame((next) => { frame = next; });
  return { pad, frame: () => frame };
}

test('disconnect and blur clear buttons and sticks until the controls return to neutral', () => {
  const { pad, frame } = samplePad();
  const held = controller(7, [0.6, 0, 0.8, 0]);
  pad.sample([held]);
  assert.ok(frame().pressed.has('RT'));
  for (const interrupt of [() => pad.sample([null]), () => pad.interrupt()]) {
    interrupt();
    assert.equal(frame(), EMPTY_GAMEPAD);
    pad.sample([held]);
    assert.equal(frame().down.size, 0);
    assert.equal(frame().move.x, 0);
    assert.equal(frame().look.x, 0);
    pad.sample([controller()]);
    pad.sample([held]);
    assert.ok(frame().pressed.has('RT'));
    assert.ok(frame().move.x > 0);
  }
});

test('a held confirmation is quarantined until a fresh press', () => {
  const { pad, frame } = samplePad();
  const confirm = controller(0);
  pad.sample([confirm]);
  assert.ok(frame().pressed.has('A'));
  pad.quarantine();
  pad.sample([confirm]);
  assert.equal(frame().down.has('A'), false);
  pad.sample([controller()]);
  pad.sample([confirm]);
  assert.ok(frame().pressed.has('A'));
});

test('controller edges survive render-only frames and merge with keyboard holds', (t) => {
  const page = new EventTarget();
  const globals = { window: globalThis.window, document: globalThis.document };
  Object.assign(globalThis, { window: page, document: page });
  const input = new Input({} as HTMLElement, bindings, new EventBus());
  t.after(() => {
    input.dispose();
    Object.assign(globalThis, globals);
  });
  const { pad } = samplePad();
  pad.onFrame((frame: GamepadFrame) => input.setGamepad(frame));
  const key = (type: string) => page.dispatchEvent(Object.assign(new Event(type), { code: 'KeyE', repeat: false }));

  pad.sample([controller(5)]);
  pad.sample([controller()]);
  assert.ok(input.wasPressed('interact'), 'the edge survives without a simulation step');
  input.endStep();
  assert.equal(input.wasPressed('interact'), false, 'the next catch-up step sees no repeated press');

  key('keydown');
  pad.sample([controller(5)]);
  input.endStep();
  key('keyup');
  assert.ok(input.isDown('interact'));
  assert.equal(input.wasReleased('interact'), false);
  key('keydown');
  input.endStep();
  pad.sample([controller()]);
  assert.ok(input.isDown('interact'));
  assert.equal(input.wasReleased('interact'), false);
  key('keyup');
  assert.ok(input.wasReleased('interact'));
});
