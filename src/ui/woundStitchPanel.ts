import { STITCH_COUNT, type NeedlePhase, type StitchStep } from '../game/woundStitch.ts';

/**
 * What the stitching's panel says (wound-stitching spec, "The screen says what to do now"; openspec ep03-left-outside D16),
 * as plain data so it can be checked without a page: the step and its count, one plain sentence of what to do now worded
 * for the input in use, and, while a stitch waits to be pulled, the breath bar's word.
 */

/** Which hand the player is using: the mouse, the keys, or the controller. */
export type StitchDevice = 'mouse' | 'keyboard' | 'controller';

export interface PanelState {
  step: StitchStep;
  phase: NeedlePhase;
  /** Stitches finished. */
  stitches: number;
  /** She is breathing out: the moment to pull. */
  breathingOut: boolean;
  /** How full her chest is, 0..1. */
  breath: number;
  /** Some blood has been wiped, so the hand has already been moved to the wound. */
  started: boolean;
  /** She flinched at this stitch and it has not been placed again yet. */
  flinched: boolean;
  reducedGore: boolean;
}

export interface PanelView {
  /** "Stitch 2 of 5", or the name of the step. */
  title: string;
  /** One plain sentence. */
  text: string;
  /** The breath bar, shown only while a stitch waits to be pulled. */
  breath: { out: boolean; label: 'Pull now' | 'Wait'; level: number } | null;
}

/**
 * How each hand is named, the way the rest of the game names it: the mouse by its movement and its button, the keys as
 * "E" and "W, A, S, D", the controller as its stick and "RT" (`core/gamepad.ts`, `ui/tutorials.ts`).
 */
interface HandWords {
  /** Move the hand to somewhere: "Move the mouse to the circle". */
  move: (to: string) => string;
  /** The one action held, to follow "then", "and" or "to": "hold the mouse button". */
  hold: string;
  /** The same, going on: "holding the mouse button". */
  holding: string;
  /** The one action pressed once with the hand already on the mark: "click", "press E". */
  press: string;
  /** The same, said of the mark it is pressed on: "click the circle", "press E on the circle". */
  tap: (mark: string) => string;
}

const WORDS: Record<StitchDevice, HandWords> = {
  mouse: { move: (to) => `Move the mouse to ${to}`, hold: 'hold the mouse button', holding: 'holding the mouse button', press: 'click', tap: (mark) => `click ${mark}` },
  keyboard: { move: (to) => `Press W, A, S, D to move to ${to}`, hold: 'hold E', holding: 'holding E', press: 'press E', tap: (mark) => `press E on ${mark}` },
  controller: { move: (to) => `Tilt the left stick to move to ${to}`, hold: 'hold RT', holding: 'holding RT', press: 'press RT', tap: (mark) => `press RT on ${mark}` },
};

const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export function stitchPanel(s: PanelState, device: StitchDevice): PanelView {
  const w = WORDS[device];
  const n = s.stitches + 1;
  switch (s.step) {
    case 'wipe':
      return {
        title: 'Clean the wound',
        text: s.started
          ? `Keep ${w.holding} and rub over the ${s.reducedGore ? 'wound' : 'blood'}.`
          : `${w.move('the circle')}, then ${w.hold} and ${s.reducedGore ? 'wipe the wound clean' : 'wipe the blood away'}.`,
        breath: null,
      };
    case 'pinch':
      return { title: s.reducedGore ? 'Close the cut' : 'Pinch the bleed', text: `${w.move('the circle')} and ${w.hold} to ${s.reducedGore ? 'pinch it closed' : 'pinch the bleed shut'}.`, breath: null };
    case 'tie':
      return { title: 'Tie it off', text: `${w.move('the circle')} and ${w.hold} to tie the knot.`, breath: null };
    case 'done':
      return { title: 'Tied off', text: 'The wound is closed.', breath: null };
    default:
      break;
  }
  const title = `Stitch ${Math.min(n, STITCH_COUNT)} of ${STITCH_COUNT}`;
  if (s.phase === 'pull') {
    const out = s.breathingOut;
    return {
      title,
      text: out ? `${cap(w.hold)} to pull the thread tight.` : `Wait for her breath out, then ${w.hold}.`,
      breath: { out, label: out ? 'Pull now' : 'Wait', level: Math.min(1, Math.max(0, s.breath)) },
    };
  }
  if (s.flinched) {
    return { title, text: `She flinched because the pull came as she breathed in. Place the stitch again: ${w.tap('the circle')}.`, breath: null };
  }
  if (s.phase === 'out') return { title, text: `Needle out: move to the second circle and ${w.press}.`, breath: null };
  if (s.stitches === 0) return { title, text: `${w.move('the circle')} and ${w.press}: needle in.`, breath: null };
  return { title, text: `Needle in: move to the circle and ${w.press}.`, breath: null };
}

/** Which hand the player is using now: the controller if it is, else the keys once they steer, else the mouse. */
export function nextDevice(prev: StitchDevice, controller: boolean, moved: { mouse: boolean; keys: boolean }): StitchDevice {
  if (controller) return 'controller';
  if (moved.mouse) return 'mouse';
  if (moved.keys) return 'keyboard';
  return prev === 'controller' ? 'mouse' : prev;
}
