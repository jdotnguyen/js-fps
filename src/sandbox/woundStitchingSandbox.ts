import { EventBus } from '../core/events.ts';
import { GamepadInput, startGamepadPolling } from '../core/gamepad.ts';
import { Input } from '../core/input.ts';
import keymap from '../data/keymap.json' with { type: 'json' };
import type { Keymap } from '../data/types/keymap.ts';
import type { StitchCue, StitchEvent } from '../game/woundStitch.ts';
import { WoundStitchScreen } from '../ui/woundStitch.ts';
import '../ui/styles/woundStitch.css';

/**
 * The stitching scene on its own (openspec ep03-left-outside task 1.2): `/sandbox/wound-stitching.html` on the dev server.
 * It reads the game's own keyboard, mouse and controller code, so what works here works in the level. Click the picture to
 * lock the pointer; without the lock the mouse still moves the hand. `?reduced` starts with reduced gore. The captions
 * stand in for the voices and sounds each cue plays in the room. `window.stitch` drives it from a script.
 */

const CUE_CAPTIONS: Record<StitchCue, string> = {
  wipe: "Elias (behind you): I'm fine. See to her first.",
  pinch: '[a wet cough behind you]',
  stitch1: '[breathing that catches]',
  stitch2: '[breathing that rattles]',
  stitch3: '[the rattle, slower]',
  stitch4: '[a long breath out]',
  stitch5: '[a chair creaks]',
};

const events = new EventBus();
const pad = new GamepadInput();
startGamepadPolling(pad);
const input = new Input(document.body, keymap as Keymap, events, pad);
pad.onFrame((frame) => input.setGamepad(frame, true));

const params = new URLSearchParams(location.search);
let reduced = params.has('reduced');
let screen: WoundStitchScreen;
const log: string[] = [];
const caption = document.querySelector<HTMLElement>('#caption')!;
const state = document.querySelector<HTMLElement>('#state')!;
const gore = document.querySelector<HTMLButtonElement>('#gore')!;

let mouseX = 0;
let mouseY = 0;
addEventListener('mousemove', (e) => {
  if (input.locked) return;
  mouseX += e.movementX;
  mouseY += e.movementY;
});
document.body.addEventListener('mousedown', (e) => {
  if (!(e.target as HTMLElement).closest('#bar')) input.requestLock();
});

/** The success sounds the level plays on the same events (signalsWiring.ts), here as plain audio. */
const TICK = '/assets/audio/ambience/oneshot-signals-stitch-tick.mp3';
const PULL = '/assets/audio/ambience/oneshot-signals-stitch-pull.mp3';
const heard: string[] = [];
function chime(src: string): void {
  heard.push(src === PULL ? 'pull' : 'tick');
  const a = new Audio(src);
  a.volume = 0.8;
  void a.play().catch(() => undefined);
}

function react(e: StitchEvent): void {
  log.push(e.kind === 'cue' ? `cue:${e.cue}` : e.kind);
  if (e.kind === 'pulled' || e.kind === 'tied') chime(PULL);
  else if (e.kind === 'pierce' || e.kind === 'through' || e.kind === 'wiped' || e.kind === 'pinched') chime(TICK);
  if (e.kind === 'cue') caption.textContent = CUE_CAPTIONS[e.cue];
  else if (e.kind === 'flinch') caption.textContent = 'Mina: [a sharp breath in]';
  else if (e.kind === 'done') {
    caption.textContent = '';
    screen.close();
  }
}

function start(): void {
  screen?.dispose();
  log.length = 0;
  caption.textContent = '';
  gore.setAttribute('aria-pressed', String(reduced));
  screen = new WoundStitchScreen({
    reducedGore: reduced,
    usingController: () => pad.active,
    onEvent: react,
  });
  const t0 = performance.now();
  screen.open(document.body);
  console.info(`[wound-stitching] painted in ${(performance.now() - t0).toFixed(0)} ms`);
}

gore.addEventListener('click', () => {
  reduced = !reduced;
  start();
});
document.querySelector('#restart')!.addEventListener('click', start);
document.querySelector('#skip')!.addEventListener('click', () => {
  screen.rules.skip();
  screen.close();
});

let last = performance.now();
const STEP = 1 / 60;
let owed = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  owed += dt;
  let look = input.consumeLook(dt);
  look = { x: look.x + mouseX, y: look.y + mouseY };
  mouseX = 0;
  mouseY = 0;
  while (owed >= STEP) {
    owed -= STEP;
    screen.update(STEP, {
      lookX: look.x,
      lookY: look.y,
      moveX: input.axis('moveLeft', 'moveRight'),
      moveY: -input.axis('moveBack', 'moveForward'),
      held: input.isDown('fire') || input.isDown('interact'),
      pressed: input.wasPressed('fire') || input.wasPressed('interact'),
    });
    look = { x: 0, y: 0 };
    input.endStep();
  }
  screen.render();
  const r = screen.rules;
  state.textContent = `${r.step}${r.step === 'stitch' ? ` ${r.stitches + 1} ${r.phase}` : ''}\n${r.breathingOut ? 'breathing out' : 'breathing in'}`;
}

start();
requestAnimationFrame(frame);
(window as unknown as { stitch: unknown }).stitch = { get screen() { return screen; }, log, heard, start };
