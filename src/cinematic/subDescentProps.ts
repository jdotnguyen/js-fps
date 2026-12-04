import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTexture, caseShell, tagDecal, tamperSeal, TEXTURE_SMALL } from './subDescentTextures.ts';

/**
 * Josh's props in the Sub Descent cabin (openspec ep02-sub-descent-cinematic D6, D7; sub-descent-scene "The phone's
 * screen shows the call, not the caller", "The case stays a mystery", "The setting and staging inside"): the phone lying
 * face-up on the console, lit on its in-call screen for the whole call; the wireless earbud in his right ear, which he
 * takes the call on; and the sealed TAG case on the seat beside him.
 *
 * The Topside call's phone (topsideCallProps.ts) names its caller, so this one is its own, in its local frame (screen to
 * +z, top to +y), with a screen that shows a call timer, signal bars and the call buttons and nothing that says who is
 * calling.
 */

/** The phone: 72 x 150 x 8 mm, screen to local +z, its top to +y. */
export const HELD_PHONE = { width: 0.072, length: 0.15, thickness: 0.008, bezel: 0.003 } as const;
/** The screen's glow on the console and the hands near it: short range and dim (D7). */
export const SCREEN_LIGHT = { colour: 0xcfe6ff, candela: 0.08, distance: 0.6 } as const;

/** The call as the screen shows it: how long it has run, and how many signal bars (0-4). */
export interface CallScreen {
  seconds: number;
  bars: number;
}

/**
 * His own phone's screen (the user's notes, 2026-12-03): `dark` asleep; `texts` the lock screen with the older messages,
 * and the new one sliding in by `fresh` (0..1); `call` the incoming call; `low` the screen flashing red with 1% left,
 * `blink` its on-beat; `off` dead.
 */
export interface PersonalScreen {
  mode: 'dark' | 'texts' | 'call' | 'low' | 'off';
  fresh: number;
  blink: boolean;
}

/** The 2D calls the screen makes (a canvas's context, or a recorder in tests). */
export type ScreenContext = Pick<
  CanvasRenderingContext2D,
  'fillRect' | 'fillText' | 'beginPath' | 'arc' | 'fill' | 'stroke' | 'moveTo' | 'lineTo' | 'roundRect' | 'save' | 'restore' | 'translate' | 'rotate' | 'strokeRect' | 'createLinearGradient'
> & { fillStyle: CanvasRenderingContext2D['fillStyle']; strokeStyle: CanvasRenderingContext2D['strokeStyle']; lineWidth: number; lineCap: CanvasLineCap; font: string; textAlign: CanvasTextAlign; textBaseline: CanvasTextBaseline };

export const callClock = (seconds: number): string => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
};

/**
 * Draw the in-call screen on a `w` x `h` canvas: the signal bars and a battery up top, the running timer, and the round
 * call buttons (mute, keypad, speaker, and the red end-call button) as glyphs. The only text is the timer: no caller's
 * name, number, photo or label (spec "The phone's screen shows the call, not the caller").
 */
export function drawCallScreen(g: ScreenContext, w: number, h: number, call: CallScreen): void {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#16222c');
  sky.addColorStop(1, '#070b0f');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // Signal bars, top left; with none, hollow bars.
  for (let i = 0; i < 4; i++) {
    const bh = h * (0.012 + i * 0.006);
    const x = w * 0.08 + i * w * 0.04;
    const y = h * 0.05 - bh;
    if (i < call.bars) {
      g.fillStyle = '#e9f1f7';
      g.fillRect(x, y, w * 0.025, bh);
    } else {
      g.strokeStyle = 'rgba(233,241,247,0.35)';
      g.lineWidth = 1.5;
      g.strokeRect(x, y, w * 0.025, bh);
    }
  }
  // Battery, top right.
  g.strokeStyle = '#e9f1f7';
  g.lineWidth = 2;
  g.strokeRect(w * 0.78, h * 0.026, w * 0.12, h * 0.024);
  g.fillStyle = '#e9f1f7';
  g.fillRect(w * 0.79, h * 0.03, w * 0.07, h * 0.016);
  // The timer.
  g.fillStyle = call.bars > 0 ? '#ffffff' : '#9aa6b0';
  g.font = `300 ${Math.round(h * 0.085)}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(callClock(call.seconds), w / 2, h * 0.3);
  // A waveform of the call's audio under it, flat with no signal.
  g.strokeStyle = 'rgba(120,200,255,0.7)';
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i <= 24; i++) {
    const x = w * (0.2 + (0.6 * i) / 24);
    const amp = call.bars > 0 ? Math.sin(i * 1.7 + call.seconds * 3) * Math.sin(i * 0.5) * h * 0.02 : 0;
    if (i === 0) g.moveTo(x, h * 0.4 + amp);
    else g.lineTo(x, h * 0.4 + amp);
  }
  g.stroke();
  // Three grey buttons with their glyphs, then the end-call button.
  const r = w * 0.1;
  const grey = (x: number, y: number, glyph: () => void): void => {
    g.fillStyle = '#2b3640';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.translate(x, y);
    g.strokeStyle = '#dfe7ee';
    g.fillStyle = '#dfe7ee';
    g.lineWidth = 3;
    glyph();
    g.restore();
  };
  const row = h * 0.6;
  grey(w * 0.25, row, () => {
    // A microphone.
    g.beginPath();
    g.roundRect(-r * 0.2, -r * 0.5, r * 0.4, r * 0.7, r * 0.2);
    g.fill();
    g.beginPath();
    g.arc(0, 0, r * 0.38, 0, Math.PI);
    g.stroke();
  });
  grey(w * 0.5, row, () => {
    // A keypad.
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.arc(((i % 3) - 1) * r * 0.32, (Math.floor(i / 3) - 1) * r * 0.32, r * 0.08, 0, Math.PI * 2);
      g.fill();
    }
  });
  grey(w * 0.75, row, () => {
    // A speaker.
    g.fillRect(-r * 0.45, -r * 0.18, r * 0.25, r * 0.36);
    g.beginPath();
    g.moveTo(-r * 0.2, -r * 0.18);
    g.lineTo(r * 0.1, -r * 0.45);
    g.lineTo(r * 0.1, r * 0.45);
    g.lineTo(-r * 0.2, r * 0.18);
    g.fill();
    g.beginPath();
    g.arc(r * 0.15, 0, r * 0.35, -0.8, 0.8);
    g.stroke();
  });
  g.fillStyle = '#d93a2f';
  g.beginPath();
  g.arc(w / 2, h * 0.82, r * 1.1, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.translate(w / 2, h * 0.82);
  g.rotate(Math.PI * 0.75);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 7;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(0, 4, r * 0.45, Math.PI * 1.1, Math.PI * 1.9);
  g.stroke();
  g.restore();
}

/** A canvas in the browser; none headless, where the screen keeps a blank texture. */
function makeCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export class CallPhone {
  readonly group = new THREE.Group();
  /** The screen's own short-range light (D7). */
  readonly light: THREE.PointLight;
  private readonly body: THREE.Mesh;
  private readonly screen: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly texture: THREE.Texture;
  private readonly canvas: HTMLCanvasElement | null;
  private drawn = '';

  constructor(canvas: (w: number, h: number) => HTMLCanvasElement | null = makeCanvas) {
    ({ body: this.body, screen: this.screen, texture: this.texture, canvas: this.canvas, light: this.light } = handset(this.group, canvas(256, 512)));
    this.group.name = 'call-phone';
  }

  /** The call at this moment: redraws the screen when its timer's second or its bars change. */
  update(call: CallScreen): void {
    const key = `${callClock(call.seconds)}|${call.bars}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const g = this.canvas?.getContext('2d');
    if (g && this.canvas) {
      drawCallScreen(g, this.canvas.width, this.canvas.height, call);
      this.texture.needsUpdate = true;
    }
  }

  dispose(): void {
    this.body.geometry.dispose();
    (this.body.material as THREE.Material).dispose();
    this.screen.geometry.dispose();
    this.screen.material.dispose();
    this.texture.dispose();
    this.light.dispose();
    this.group.removeFromParent();
  }
}

interface Handset {
  body: THREE.Mesh;
  screen: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  texture: THREE.Texture;
  canvas: HTMLCanvasElement | null;
  light: THREE.PointLight;
}

/** A phone's shell, its screen showing `canvas` (blank without one) and the screen's own light, added to `group`. */
function handset(group: THREE.Group, canvas: HTMLCanvasElement | null): Handset {
  const { width, length, thickness, bezel } = HELD_PHONE;
  const shell = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.35, metalness: 0.6 });
  const body = new THREE.Mesh(
    mergeGeometries([
      new RoundedBoxGeometry(width, length, thickness, 3, 0.006),
      // The camera bump on the back.
      new RoundedBoxGeometry(0.026, 0.03, 0.003, 2, 0.001).translate(-0.016, 0.052, -thickness / 2 - 0.001),
    ])!,
    shell,
  );
  const texture = canvas ? new THREE.CanvasTexture(canvas) : new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({ color: 0x020203, roughness: 0.15, metalness: 0, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.9 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(width - 2 * bezel, length - 2 * bezel), material);
  screen.position.z = thickness / 2 + 0.0003;
  body.castShadow = true;
  body.receiveShadow = true;
  screen.receiveShadow = false;
  const light = new THREE.PointLight(SCREEN_LIGHT.colour, SCREEN_LIGHT.candela, SCREEN_LIGHT.distance, 2);
  // Far enough off the glass that its own highlight is not a hot spot on the screen.
  light.position.z = thickness / 2 + 0.09;
  group.add(body, screen, light);
  return { body, screen, texture, canvas, light };
}

/** What his own phone shows: the scene's `personal` data (data/types/cinematic.ts). */
export interface PersonalContent {
  contact: string;
  clock: string;
  older: ReadonlyArray<{ time: string; text?: string; missed?: number }>;
  message: { text: string };
}

/** His screen's 2D calls: the call screen's, and text measuring and fading for the notifications. */
export type PersonalContext = ScreenContext & Pick<CanvasRenderingContext2D, 'measureText'> & { globalAlpha: number };

/** His phone's battery colour, and the low-battery red: the screen's flash and its light. */
const LOW_RED = '#ff3b30';
const PERSONAL_LIGHT = { low: 0xff2a1a };
const SANS = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

/** `text` broken into lines no wider than `width` in the context's font. */
export function wrapText(g: Pick<CanvasRenderingContext2D, 'measureText'>, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** The status bar: signal bars at the left, and at the right the battery all but empty, "1%" beside it in red. */
function statusBar(g: PersonalContext, w: number, h: number): void {
  for (let i = 0; i < 4; i++) {
    const bh = h * (0.008 + i * 0.004);
    g.fillStyle = '#f2f2f7';
    g.fillRect(w * 0.07 + i * w * 0.028, h * 0.034 - bh, w * 0.018, bh);
  }
  const bx = w * 0.8;
  const by = h * 0.019;
  g.strokeStyle = '#f2f2f7';
  g.lineWidth = 2;
  g.strokeRect(bx, by, w * 0.11, h * 0.018);
  g.fillStyle = '#f2f2f7';
  g.fillRect(bx + w * 0.11, by + h * 0.005, w * 0.01, h * 0.008);
  g.fillStyle = LOW_RED;
  g.fillRect(bx + 3, by + 3, w * 0.01, h * 0.018 - 6);
  g.font = `600 ${Math.round(h * 0.022)}px ${SANS}`;
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  g.fillText('1%', bx - w * 0.02, by + h * 0.009);
}

function wallpaper(g: PersonalContext, w: number, h: number): void {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1d2433');
  sky.addColorStop(1, '#0a0d14');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
}

/** A notification: the app's icon, the contact and the time on one row, the message (or the missed calls) under them. */
function notification(g: PersonalContext, w: number, h: number, y: number, contact: string, time: string, body: string, missed: boolean): number {
  const x = w * 0.04;
  const width = w * 0.92;
  const pad = w * 0.04;
  const size = Math.round(h * 0.024);
  g.font = `400 ${size}px ${SANS}`;
  const lines = wrapText(g, body, width - 2 * pad);
  const height = pad * 2 + size * 1.5 + lines.length * size * 1.3;
  g.fillStyle = 'rgba(52,56,66,0.86)';
  g.beginPath();
  g.roundRect(x, y, width, height, w * 0.045);
  g.fill();
  // The app's icon: green, a speech bubble for a text, a handset for the missed calls.
  const icon = size * 1.2;
  g.fillStyle = '#34c759';
  g.beginPath();
  g.roundRect(x + pad, y + pad, icon, icon, icon * 0.24);
  g.fill();
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#ffffff';
  if (missed) {
    g.lineWidth = icon * 0.16;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(x + pad + icon / 2, y + pad + icon / 2, icon * 0.28, Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();
  } else {
    g.beginPath();
    g.roundRect(x + pad + icon * 0.18, y + pad + icon * 0.22, icon * 0.64, icon * 0.48, icon * 0.2);
    g.fill();
  }
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.font = `600 ${size}px ${SANS}`;
  g.fillText(contact, x + pad + icon + pad * 0.6, y + pad + icon / 2);
  g.textAlign = 'right';
  g.font = `400 ${Math.round(size * 0.85)}px ${SANS}`;
  g.fillStyle = 'rgba(235,235,245,0.6)';
  g.fillText(time, x + width - pad, y + pad + icon / 2);
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.font = `400 ${size}px ${SANS}`;
  g.fillStyle = missed ? '#ff6961' : '#f2f2f7';
  lines.forEach((line, i) => g.fillText(line, x + pad, y + pad + size * 1.5 + i * size * 1.3));
  return height;
}

/** The lock screen: the clock, the older notifications oldest first, and the new one sliding in under them by `fresh`. */
function lockScreen(g: PersonalContext, w: number, h: number, content: PersonalContent, fresh: number): void {
  wallpaper(g, w, h);
  statusBar(g, w, h);
  g.fillStyle = '#f2f2f7';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `300 ${Math.round(h * 0.1)}px ${SANS}`;
  g.fillText(content.clock, w / 2, h * 0.13);
  let y = h * 0.22;
  const gap = h * 0.012;
  for (const o of content.older) {
    const body = o.missed !== undefined ? `${o.missed} missed calls` : o.text!;
    y += notification(g, w, h, y, content.contact, o.time, body, o.missed !== undefined) + gap;
  }
  if (fresh > 0) {
    g.save();
    g.globalAlpha = fresh;
    notification(g, w, h, y + (1 - fresh) * h * 0.04, content.contact, 'now', content.message.text, false);
    g.restore();
  }
}

/** The incoming call: the contact's name and initials, "mobile", and the decline and accept buttons. */
function incomingCall(g: PersonalContext, w: number, h: number, contact: string): void {
  wallpaper(g, w, h);
  statusBar(g, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#f2f2f7';
  g.font = `400 ${Math.round(h * 0.045)}px ${SANS}`;
  g.fillText(contact, w / 2, h * 0.17);
  g.fillStyle = 'rgba(235,235,245,0.6)';
  g.font = `400 ${Math.round(h * 0.024)}px ${SANS}`;
  g.fillText('mobile', w / 2, h * 0.215);
  g.fillStyle = '#5b6170';
  g.beginPath();
  g.arc(w / 2, h * 0.38, w * 0.17, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f2f2f7';
  g.font = `500 ${Math.round(h * 0.055)}px ${SANS}`;
  const initials = contact.split(/\s+/).map((part) => part[0] ?? '').join('').slice(0, 2).toUpperCase();
  g.fillText(initials, w / 2, h * 0.383);
  const r = w * 0.1;
  const button = (x: number, colour: string, label: string, turn: number): void => {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(x, h * 0.82, r, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.translate(x, h * 0.82);
    g.rotate(turn);
    g.strokeStyle = '#ffffff';
    g.lineWidth = r * 0.16;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, r * 0.08, r * 0.45, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
    g.restore();
    g.fillStyle = '#f2f2f7';
    g.font = `400 ${Math.round(h * 0.02)}px ${SANS}`;
    g.fillText(label, x, h * 0.82 + r * 1.5);
  };
  button(w * 0.25, '#ff3b30', 'Decline', Math.PI * 0.75);
  button(w * 0.75, '#34c759', 'Accept', 0);
}

/**
 * Draw his own phone's screen on a `w` x `h` canvas (the user's notes, 2026-12-03): black asleep or dead; the lock screen
 * with the contact's messages; the incoming call; or the call under a red flash, the battery at 1% blinking in the
 * middle, which the last close-up holds on.
 */
export function drawPersonalScreen(g: PersonalContext, w: number, h: number, screen: PersonalScreen, content: PersonalContent): void {
  if (screen.mode === 'dark' || screen.mode === 'off') {
    g.fillStyle = '#000000';
    g.fillRect(0, 0, w, h);
    return;
  }
  if (screen.mode === 'texts') return lockScreen(g, w, h, content, screen.fresh);
  incomingCall(g, w, h, content.contact);
  if (screen.mode !== 'low') return;
  g.fillStyle = screen.blink ? 'rgba(200,20,16,0.82)' : 'rgba(120,10,8,0.7)';
  g.fillRect(0, 0, w, h);
  // The battery, large, all but empty; "1%" under it, on the beat.
  const bw = w * 0.46;
  const bh = h * 0.1;
  const bx = (w - bw) / 2;
  const by = h * 0.44;
  g.strokeStyle = '#ffffff';
  g.lineWidth = w * 0.018;
  g.strokeRect(bx, by, bw, bh);
  g.fillStyle = '#ffffff';
  g.fillRect(bx + bw, by + bh * 0.3, w * 0.03, bh * 0.4);
  g.fillStyle = screen.blink ? '#ffffff' : 'rgba(255,255,255,0.25)';
  g.fillRect(bx + w * 0.025, by + h * 0.012, bw * 0.06, bh - h * 0.024);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `600 ${Math.round(h * 0.1)}px ${SANS}`;
  g.fillStyle = screen.blink ? '#ffffff' : 'rgba(255,255,255,0.2)';
  g.fillText('1%', w / 2, h * 0.64);
}

/** Where on his screen the 1% sits (0..1 across and down), for the close-up that holds on it. */
export const LOW_BATTERY_AT = { u: 0.5, v: 0.57, height: 0.3 } as const;

/**
 * His own phone, face-up on the table behind him (the user's notes, 2026-12-03): lit on the messages he never reads,
 * ringing, flashing red and dying. Its glow is cool on the lock screen and the call, red in the flash.
 */
export class PersonalPhone {
  readonly group = new THREE.Group();
  readonly light: THREE.PointLight;
  private readonly body: THREE.Mesh;
  private readonly screen: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly texture: THREE.Texture;
  private readonly canvas: HTMLCanvasElement | null;
  private readonly content: PersonalContent;
  private drawn = '';

  constructor(content: PersonalContent, canvas: (w: number, h: number) => HTMLCanvasElement | null = makeCanvas) {
    this.content = content;
    ({ body: this.body, screen: this.screen, texture: this.texture, canvas: this.canvas, light: this.light } = handset(this.group, canvas(512, 1024)));
    this.group.name = 'personal-phone';
    this.light.intensity = 0;
    // Its glow lights the table round it from past its top edge: the close-ups look straight down on the glass, and a light
    // over the glass showed in it as a white hot spot.
    this.light.position.set(0, HELD_PHONE.length / 2 + 0.06, HELD_PHONE.thickness / 2 + 0.03);
  }

  /** His screen at this moment, its glow scaled by `level`: redraws only when what it shows changes. */
  update(screen: PersonalScreen, level: number): void {
    const lit = screen.mode !== 'dark' && screen.mode !== 'off';
    const red = screen.mode === 'low';
    this.light.color.setHex(red ? PERSONAL_LIGHT.low : SCREEN_LIGHT.colour);
    this.light.intensity = lit ? SCREEN_LIGHT.candela * level * (red ? (screen.blink ? 1.6 : 0.8) : 1) : 0;
    const key = `${screen.mode}|${screen.fresh.toFixed(2)}|${screen.blink}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const g = this.canvas?.getContext('2d');
    if (g && this.canvas) {
      drawPersonalScreen(g, this.canvas.width, this.canvas.height, screen, this.content);
      this.texture.needsUpdate = true;
    }
  }

  dispose(): void {
    this.body.geometry.dispose();
    (this.body.material as THREE.Material).dispose();
    this.screen.geometry.dispose();
    this.screen.material.dispose();
    this.texture.dispose();
    this.light.dispose();
    this.group.removeFromParent();
  }
}

/**
 * The wireless earbud in his right ear (D6): a stem and a bud, matte graphite, 30 mm long. Local frame: the bud at the
 * origin, its stem down along -y and a little forward (-z); the stage hangs it on his head bone at the ear.
 */
export const EARBUD = { bud: 0.009, stem: 0.022 } as const;

export class Earbud {
  readonly group = new THREE.Group();
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshStandardMaterial;

  constructor() {
    this.geometry = mergeGeometries([
      new THREE.SphereGeometry(EARBUD.bud, 14, 10).scale(1, 1, 0.8),
      new THREE.CapsuleGeometry(0.0032, EARBUD.stem, 3, 8).translate(0, -EARBUD.stem / 2 - 0.004, 0).rotateX(-0.25),
    ])!;
    this.material = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.35, metalness: 0.2 });
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.name = 'earbud';
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.group.name = 'earbud';
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.group.removeFromParent();
  }
}

/** The sealed TAG case: 460 x 160 x 320 mm, lying flat, its front (latches, handle and seal) to local +z, base at y 0. */
export const CASE = { width: 0.46, height: 0.16, depth: 0.32 } as const;

export class SealedCase {
  readonly group = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  constructor() {
    const { width, height, depth } = CASE;
    const shellMap = this.own(canvasTexture(TEXTURE_SMALL, TEXTURE_SMALL, caseShell, 'case-shell'));
    const shell = this.material(new THREE.MeshStandardMaterial({ map: shellMap, roughness: 0.62, metalness: 0.05 }));
    const metal = this.material(new THREE.MeshStandardMaterial({ color: 0x8d9398, roughness: 0.3, metalness: 0.9 }));
    const rubber = this.material(new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9, metalness: 0 }));
    const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string): THREE.Mesh => {
      this.geometries.push(g);
      const mesh = new THREE.Mesh(g, m);
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    };
    // Base and lid, with a dark seam between them.
    const seam = height * 0.42;
    add(new RoundedBoxGeometry(width, seam - 0.004, depth, 3, 0.018).translate(0, (seam - 0.004) / 2, 0), shell, 'case-base');
    add(new RoundedBoxGeometry(width, height - seam - 0.004, depth, 3, 0.022).translate(0, seam + 0.004 + (height - seam - 0.004) / 2, 0), shell, 'case-lid');
    add(new THREE.BoxGeometry(width - 0.02, 0.008, depth - 0.02).translate(0, seam, 0), rubber, 'case-seam');
    // Ribs moulded across the lid, corner guards, two latches and the handle on the front.
    const parts: THREE.BufferGeometry[] = [];
    for (const x of [-0.12, 0.12]) parts.push(new RoundedBoxGeometry(0.03, 0.012, depth - 0.02, 2, 0.004).translate(x, height + 0.002, 0));
    for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push(new RoundedBoxGeometry(0.05, height + 0.006, 0.05, 2, 0.012).translate((x * (width - 0.04)) / 2, height / 2, (z * (depth - 0.04)) / 2));
    add(mergeGeometries(parts)!, shell, 'case-mouldings');
    parts.forEach((g) => g.dispose());
    const latches: THREE.BufferGeometry[] = [];
    for (const x of [-0.15, 0.15]) {
      latches.push(new RoundedBoxGeometry(0.045, 0.05, 0.016, 2, 0.004).translate(x, seam, depth / 2 + 0.006));
      latches.push(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 8).rotateZ(Math.PI / 2).translate(x, seam - 0.018, depth / 2 + 0.014).toNonIndexed());
    }
    add(mergeGeometries(latches)!, metal, 'case-latches');
    latches.forEach((g) => g.dispose());
    // An arch standing out of the front, bulging to +z.
    add(new THREE.TorusGeometry(0.045, 0.009, 8, 20, Math.PI).rotateX(Math.PI / 2).translate(0, height * 0.7, depth / 2 - 0.004), rubber, 'case-handle');
    // The TAG mark on the lid and the seal across the seam on the front.
    const decal = (map: THREE.Texture): THREE.MeshStandardMaterial =>
      this.material(new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.5, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
    const logo = add(new THREE.PlaneGeometry(0.12, 0.12), decal(this.own(canvasTexture(256, 256, tagDecal(null), 'case-tag'))), 'case-tag');
    logo.rotation.x = -Math.PI / 2;
    logo.position.set(0, height + 0.0012, 0);
    logo.castShadow = false;
    const seal = add(new THREE.PlaneGeometry(0.11, 0.028), decal(this.own(canvasTexture(TEXTURE_SMALL, 128, tamperSeal, 'case-seal'))), 'case-seal');
    seal.position.set(0, seam + 0.002, depth / 2 + 0.0012);
    seal.castShadow = false;
    this.group.name = 'sealed-case';
  }

  private own(texture: THREE.Texture): THREE.Texture {
    this.textures.push(texture);
    return texture;
  }

  private material<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.group.removeFromParent();
    this.group.clear();
  }
}
