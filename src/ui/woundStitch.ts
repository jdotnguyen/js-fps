import { BLEED, KNOT, STITCH_COUNT, WoundStitch, stitchMarks, type Point, type StitchEvent } from '../game/woundStitch.ts';
import { h } from './dom.ts';
import { PIC_H, PIC_SCALE, PIC_W, WoundPicture } from './woundPicture.ts';
import { nextDevice, stitchPanel, type StitchDevice } from './woundStitchPanel.ts';

/**
 * The stitching scene's picture and hand (wound-stitching spec; openspec ep03-left-outside D5): black all round one lit
 * wound, drawn on a 2D canvas from the painted layers with the gauze, forceps, needle and thread over them. It does not
 * pause the game: whoever owns it locks the player's controls and calls `update` each step of play, so a paused game
 * holds the scene where it is. The rules are `game/woundStitch.ts`.
 */

export interface StitchControls {
  /** Mouse movement since the last step, in pixels. */
  lookX: number;
  lookY: number;
  /** Keys or stick, -1..1 each way (+y is down). */
  moveX: number;
  moveY: number;
  held: boolean;
  pressed: boolean;
}

export interface WoundStitchOptions {
  reducedGore: boolean;
  reducedMotion?: boolean;
  /** The controller was the last input used, so the panel names its stick and button and not the mouse. */
  usingController?: () => boolean;
  onEvent?: (event: StitchEvent) => void;
}

/** Wound units per mouse pixel, and per second at full key or stick. */
const MOUSE_SPEED = 0.0021;
const KEY_SPEED = 0.95;
/** With keys or a stick, the hand is drawn to a mark this near once they are let go. */
const MAGNET_RANGE = 0.34;
const MAGNET_RATE = 7;
const REACH_X = 1.02;
const REACH_Y = 0.56;
const OPEN_SECONDS = 0.7;
const CLOSE_SECONDS = 0.6;
/** How long a success glows. */
const GLOW_SECONDS = 0.7;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

function layer(w = PIC_W, hh = PIC_H): { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = hh;
  return { canvas, g: canvas.getContext('2d')! };
}

const px = (p: Point): Point => ({ x: PIC_W / 2 + p.x * PIC_SCALE, y: PIC_H / 2 + p.y * PIC_SCALE });

export class WoundStitchScreen {
  readonly root: HTMLElement;
  readonly rules = new WoundStitch();
  private readonly o: WoundStitchOptions;
  private readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly panel: HTMLElement;
  private readonly panelTitle: HTMLElement;
  private readonly panelText: HTMLElement;
  private readonly breathBar: HTMLElement;
  private readonly breathFill: HTMLElement;
  private readonly breathLabel: HTMLElement;
  private readonly wound = layer();
  private readonly blood = layer();
  private readonly gauze = layer(170, 150);
  private readonly brush = layer(190, 190);
  private readonly picture: WoundPicture;
  private woundPixels: ImageData | null = null;
  private readonly closure = new Array<number>(STITCH_COUNT).fill(0);
  private readonly hand = { x: 0.75, y: 0.42 };
  private held = false;
  private time = 0;
  /** 0 closed, 1 open: the iris of black. */
  private iris = 0;
  private closing = false;
  private bleed = 0;
  private bloodFade = 1;
  private shake = 0;
  private lastBrush: Point | null = null;
  private pulledAt = -1;
  private tied = 0;
  private gauzeRed = 0;
  private device: StitchDevice = 'mouse';
  /** She flinched at the stitch being placed, and it has not been placed again: the panel says why until it is. */
  private flinchNote = false;
  /** The last success: a short glow where it happened (wound space). */
  private readonly glows: Array<{ at: Point; age: number; size: number }> = [];
  private lastTitle = '';
  private lastText = '';
  /** Resolves when the picture is ready to be shown. */
  private ready = false;

  constructor(options: WoundStitchOptions) {
    this.o = options;
    this.picture = new WoundPicture({ reduced: options.reducedGore });
    this.canvas = h('canvas', { class: 'stitch-canvas', 'aria-hidden': 'true' });
    this.g = this.canvas.getContext('2d')!;
    this.panelTitle = h('div', { class: 'stitch-panel-title' });
    this.panelText = h('div', { class: 'stitch-panel-text', role: 'status' });
    this.breathFill = h('div', { class: 'stitch-breath-fill' });
    this.breathLabel = h('div', { class: 'stitch-breath-label' });
    this.breathBar = h('div', { class: 'stitch-breath', 'data-on': 'false', 'aria-hidden': 'true' }, h('div', { class: 'stitch-breath-track' }, this.breathFill), this.breathLabel);
    this.panel = h('div', { class: 'stitch-panel', hidden: true }, this.panelTitle, this.panelText, this.breathBar);
    this.root = h('div', { class: 'stitch-screen', hidden: true }, this.canvas, this.panel);
  }

  /** Paint the layers, a little at a time. Run it before the scene (the approach to the chair) so opening costs nothing. */
  *prepare(): Generator<void, void, void> {
    if (this.ready) return;
    yield* this.picture.prepare();
    const pixels = this.wound.g.createImageData(PIC_W, PIC_H);
    for (let y = 0; y < PIC_H; y += 30) {
      this.picture.paint(pixels, this.closure, { x: 0, y, w: PIC_W, h: 30 });
      yield;
    }
    this.woundPixels = pixels;
    this.wound.g.putImageData(pixels, 0, 0);
    const blood = this.blood.g.createImageData(PIC_W, PIC_H);
    yield* this.picture.paintBlood(blood);
    this.blood.g.putImageData(blood, 0, 0);
    this.paintGauze();
    this.paintBrush();
    this.ready = true;
  }

  get isReady(): boolean {
    return this.ready;
  }

  open(parent: HTMLElement): void {
    if (!this.ready) for (const step = this.prepare(); !step.next().done; );
    parent.append(this.root);
    this.root.hidden = false;
    this.closing = false;
  }

  /** The black closes over the wound; `closed` is true once the picture is gone. */
  close(): void {
    this.closing = true;
  }

  get closed(): boolean {
    return this.closing && this.iris <= 0;
  }

  /** One step of play. Not called while paused. */
  update(dt: number, c: StitchControls): void {
    this.time += dt;
    this.iris = clamp(this.iris + (this.closing ? -dt / CLOSE_SECONDS : dt / OPEN_SECONDS), 0, 1);
    this.moveHand(dt, c);
    this.held = c.held;
    const usable = !this.closing && this.iris >= 1;
    if (usable) {
      for (const e of this.rules.update(dt, { x: this.hand.x, y: this.hand.y, held: c.held, pressed: c.pressed })) this.react(e);
    }
    this.animate(dt, usable && c.held);
  }

  private moveHand(dt: number, c: StitchControls): void {
    const hand = this.hand;
    this.device = nextDevice(this.device, this.o.usingController?.() ?? false, { mouse: c.lookX !== 0 || c.lookY !== 0, keys: c.moveX !== 0 || c.moveY !== 0 });
    hand.x += c.lookX * MOUSE_SPEED + c.moveX * KEY_SPEED * dt;
    hand.y += c.lookY * MOUSE_SPEED + c.moveY * KEY_SPEED * dt;
    const steering = c.moveX !== 0 || c.moveY !== 0;
    const byMouse = c.lookX !== 0 || c.lookY !== 0;
    if (!steering && !byMouse && !this.mouseLast) {
      const goal = this.rules.target;
      if (goal && Math.hypot(goal.x - hand.x, goal.y - hand.y) < MAGNET_RANGE) {
        const k = Math.min(1, dt * MAGNET_RATE);
        hand.x += (goal.x - hand.x) * k;
        hand.y += (goal.y - hand.y) * k;
      }
    }
    if (byMouse) this.mouseLast = true;
    else if (steering) this.mouseLast = false;
    hand.x = clamp(hand.x, -REACH_X, REACH_X);
    hand.y = clamp(hand.y, -REACH_Y, REACH_Y);
  }

  private mouseLast = false;

  private react(e: StitchEvent): void {
    if (e.kind === 'flinch') {
      this.shake = 1;
      this.flinchNote = true;
    } else if (e.kind === 'pulled') {
      this.pulledAt = e.stitch;
      this.flinchNote = false;
    } else if (e.kind === 'pierce') this.flinchNote = false;
    else if (e.kind === 'wiped') this.lastBrush = null;
    this.glow(e);
    this.o.onEvent?.(e);
  }

  /** A short glow where something went right (D16): a mark reached, a stitch pulled tight, a step done. */
  private glow(e: StitchEvent): void {
    const at = (p: Point, size = 1): void => void this.glows.push({ at: p, age: 0, size });
    if (e.kind === 'pierce') at(stitchMarks(e.stitch).in);
    else if (e.kind === 'through') at(stitchMarks(e.stitch).out);
    else if (e.kind === 'pulled') {
      const m = stitchMarks(e.stitch);
      at(m.in, 1.2);
      at(m.out, 1.2);
      at({ x: (m.in.x + m.out.x) / 2, y: (m.in.y + m.out.y) / 2 }, 1.7);
    } else if (e.kind === 'pinched') at(BLEED, 1.6);
    else if (e.kind === 'tied') at(KNOT, 1.8);
    else if (e.kind === 'wiped') at({ x: 0, y: 0 }, 2.2);
  }

  private animate(dt: number, working: boolean): void {
    const r = this.rules;
    for (const g of this.glows) g.age += dt;
    while (this.glows.length > 0 && this.glows[0]!.age >= GLOW_SECONDS) this.glows.shift();
    this.shake = Math.max(0, this.shake - dt * 1.6);
    if (r.step === 'wipe') {
      if (working) this.rub();
      else this.lastBrush = null;
    } else if (this.bloodFade > 0) {
      // The last smears go by themselves once enough is wiped.
      this.bloodFade = Math.max(0, this.bloodFade - dt * 1.4);
    }
    if (r.step === 'pinch') this.bleed = Math.min(1, this.bleed + dt / 2.2) * (1 - 0.35 * r.hold);
    else if (r.step !== 'wipe') this.bleed = Math.max(0, this.bleed - dt * 1.2);
    // The cut closes while the thread is pulled, and settles fully once the stitch holds.
    for (let i = 0; i < STITCH_COUNT; i++) {
      const pulling = r.step === 'stitch' && r.stitches === i && r.phase === 'pull' ? r.hold : 0;
      const want = i < r.stitches ? 1 : pulling * 0.92;
      const now = this.closure[i]!;
      const next = now + clamp(want - now, -dt * 3, dt * 2.2);
      if (Math.abs(next - now) < 0.004 && next !== want) continue;
      if (next === now) continue;
      this.closure[i] = next;
      if (this.woundPixels) {
        const rect = WoundPicture.stitchRect(i);
        this.picture.paint(this.woundPixels, this.closure, rect);
        this.wound.g.putImageData(this.woundPixels, 0, 0, Math.floor(rect.x), Math.floor(rect.y), Math.ceil(rect.w) + 1, Math.ceil(rect.h) + 1);
      }
    }
    if (r.step === 'tie') this.tied = Math.max(this.tied, r.hold);
    else if (r.step === 'done') this.tied = 1;
  }

  /** Rub blood off along the hand's stroke. */
  private rub(): void {
    const g = this.blood.g;
    const to = px(this.hand);
    const from = this.lastBrush ?? to;
    const d = Math.hypot(to.x - from.x, to.y - from.y);
    const n = Math.max(1, Math.ceil(d / 10));
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.globalAlpha = this.lastBrush ? 0.55 : 0.3;
    for (let i = 1; i <= n; i++) {
      const x = mix(from.x, to.x, i / n);
      const y = mix(from.y, to.y, i / n);
      g.drawImage(this.brush.canvas, x - 95, y - 95);
    }
    g.restore();
    this.gauzeRed = Math.min(1, this.gauzeRed + d / 2600);
    this.lastBrush = to;
  }

  /** Per rendered frame. */
  render(): void {
    if (this.root.hidden) return;
    const { canvas, g } = this;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(this.root.clientWidth * dpr);
    const hh = Math.round(this.root.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== hh) {
      canvas.width = w;
      canvas.height = hh;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, hh);
    if (this.iris <= 0) return this.setPanel(false);
    const r = this.rules;
    const breath = r.breath;
    const scale = Math.max(w / PIC_W, hh / PIC_H) * 0.98;
    const still = this.o.reducedMotion ? 0.35 : 1;
    const jolt = this.shake * this.shake * still;
    g.setTransform(scale, 0, 0, scale, w / 2, hh / 2);
    g.translate(Math.sin(this.time * 47) * 9 * jolt, (2 - 7 * breath) * still + Math.cos(this.time * 39) * 7 * jolt);
    g.scale(1 + 0.012 * breath * still, 1 + 0.02 * breath * still);
    g.translate(-PIC_W / 2, -PIC_H / 2);
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.wound.canvas, 0, 0);
    this.drawBleed(g);
    if (this.bloodFade > 0) {
      g.globalAlpha = this.bloodFade;
      g.drawImage(this.blood.canvas, 0, 0);
      g.globalAlpha = 1;
    }
    this.drawStitches(g);
    this.drawHint(g);
    this.drawGlows(g);
    this.drawTool(g);
    // One light on the wound and nothing past it.
    g.setTransform(1, 0, 0, 1, 0, 0);
    const reach = Math.max(w, hh * 1.5) * 0.5 * (0.1 + 0.9 * this.iris * this.iris * (3 - 2 * this.iris));
    g.save();
    g.translate(w / 2, hh / 2);
    g.scale(1, 0.62);
    const v = g.createRadialGradient(0, 0, reach * 0.42, 0, 0, reach);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(0.55, 'rgba(0,0,0,0.5)');
    v.addColorStop(0.85, 'rgba(0,0,0,0.94)');
    v.addColorStop(1, '#000');
    g.fillStyle = v;
    g.fillRect(-w, -hh * 2, w * 2, hh * 4);
    g.restore();
    this.setPanel(!this.closing && this.iris >= 1);
  }

  /** The panel low on the screen: the step, what to do now and, while a stitch waits, the breath bar. */
  private setPanel(show: boolean): void {
    if (this.panel.hidden === show) this.panel.hidden = !show;
    if (!show) return;
    const r = this.rules;
    const view = stitchPanel(
      {
        step: r.step,
        phase: r.phase,
        stitches: r.stitches,
        breathingOut: r.breathingOut,
        breath: r.breath,
        started: r.wiped > 0,
        flinched: this.flinchNote,
        reducedGore: this.o.reducedGore,
      },
      this.device,
    );
    if (view.title !== this.lastTitle) {
      this.lastTitle = view.title;
      this.panelTitle.textContent = view.title;
    }
    if (view.text !== this.lastText) {
      this.lastText = view.text;
      this.panelText.textContent = view.text;
    }
    const bar = view.breath;
    // The bar's row folds away (CSS) while there is no bar, so the panel is only as tall as what it says.
    this.breathBar.dataset.on = bar ? 'true' : 'false';
    this.breathBar.setAttribute('aria-hidden', String(!bar));
    if (!bar) return;
    this.breathBar.dataset.state = bar.out ? 'out' : 'in';
    this.breathFill.style.transform = `scaleX(${bar.level.toFixed(3)})`;
    if (this.breathLabel.textContent !== bar.label) this.breathLabel.textContent = bar.label;
  }

  // ---- drawn over the painted layers

  private drawBleed(g: CanvasRenderingContext2D): void {
    if (this.bleed <= 0.01 || this.o.reducedGore) return;
    const c = px(BLEED);
    const pulse = 1 + 0.06 * Math.sin(this.time * 7.4);
    const r = 26 * Math.sqrt(this.bleed) * pulse;
    g.save();
    const run = this.bleed * 150;
    const body = g.createLinearGradient(0, c.y - r, 0, c.y + run);
    body.addColorStop(0, 'rgba(92,4,5,0.97)');
    body.addColorStop(1, 'rgba(58,2,3,0.9)');
    g.fillStyle = body;
    g.beginPath();
    g.ellipse(c.x, c.y, r * 1.5, r * 0.85, 0.1, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(c.x - 10, c.y + 6);
    g.bezierCurveTo(c.x - 12, c.y + run * 0.5, c.x + 3, c.y + run * 0.6, c.x - 3, c.y + run);
    g.arc(c.x + 2, c.y + run, 6, Math.PI, 0, true);
    g.bezierCurveTo(c.x + 15, c.y + run * 0.55, c.x + 4, c.y + run * 0.4, c.x + 12, c.y + 6);
    g.fill();
    g.fillStyle = 'rgba(255,214,200,0.5)';
    g.beginPath();
    g.ellipse(c.x - r * 0.5, c.y - r * 0.34, r * 0.42, r * 0.1, -0.15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,205,190,0.28)';
    g.fillRect(c.x - 5, c.y + 18, 2.2, Math.max(0, run - 34));
    g.restore();
  }

  /** One length of thread: its shadow, the black strand and the light along its top. */
  private strand(g: CanvasRenderingContext2D, path: (dx: number, dy: number) => void, width = 4): void {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(20,4,4,0.45)';
    g.lineWidth = width + 1.6;
    g.beginPath();
    path(1.6, 3.2);
    g.stroke();
    g.strokeStyle = '#12151c';
    g.lineWidth = width;
    g.beginPath();
    path(0, 0);
    g.stroke();
    g.strokeStyle = 'rgba(150,172,205,0.5)';
    g.lineWidth = width * 0.28;
    g.beginPath();
    path(-0.7, -0.9);
    g.stroke();
    g.restore();
  }

  private hole(g: CanvasRenderingContext2D, p: Point): void {
    const r = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 11);
    r.addColorStop(0, this.o.reducedGore ? 'rgba(60,24,18,0.85)' : 'rgba(48,2,2,0.95)');
    r.addColorStop(0.35, this.o.reducedGore ? 'rgba(96,44,34,0.45)' : 'rgba(110,10,10,0.6)');
    r.addColorStop(1, 'rgba(120,30,24,0)');
    g.fillStyle = r;
    g.beginPath();
    g.arc(p.x, p.y, 11, 0, Math.PI * 2);
    g.fill();
  }

  private drawStitches(g: CanvasRenderingContext2D): void {
    const r = this.rules;
    for (let i = 0; i < r.stitches; i++) {
      const m = stitchMarks(i);
      const a = px(m.in);
      const b = px(m.out);
      // Pulled tight, the marks are drawn in towards the cut.
      const k = 0.2 * this.closure[i]!;
      const cy = (a.y + b.y) / 2;
      const ay = mix(a.y, cy, k);
      const by = mix(b.y, cy, k);
      this.hole(g, { x: a.x, y: ay });
      this.hole(g, { x: b.x, y: by });
      const bow = 4 + (i === this.pulledAt ? 0 : 1);
      this.strand(g, (dx, dy) => {
        g.moveTo(a.x + dx, ay + dy);
        g.quadraticCurveTo((a.x + b.x) / 2 + bow + dx, cy + dy, b.x + dx, by + dy);
      });
      if (i < STITCH_COUNT - 1 || this.tied >= 1) this.knot(g, { x: b.x + 1, y: by + 3 }, i);
    }
    if (this.tied > 0 && this.tied < 1) this.knot(g, px({ x: stitchMarks(STITCH_COUNT - 1).out.x, y: stitchMarks(STITCH_COUNT - 1).out.y }), STITCH_COUNT - 1, this.tied);
  }

  private knot(g: CanvasRenderingContext2D, at: Point, i: number, k = 1): void {
    const a = -0.9 + 0.35 * Math.sin(i * 2.3);
    this.strand(g, (dx, dy) => {
      g.moveTo(at.x + dx, at.y + dy);
      g.quadraticCurveTo(at.x + 9 * k + dx, at.y - 9 * k + dy, at.x + Math.cos(a) * 24 * k + dx, at.y + Math.sin(a) * 24 * k + dy);
      g.moveTo(at.x + dx, at.y + dy);
      g.quadraticCurveTo(at.x - 8 * k + dx, at.y - 8 * k + dy, at.x - 13 * k + dx, at.y - 21 * k + dy);
    }, 3);
    g.save();
    g.fillStyle = '#0d1016';
    g.beginPath();
    g.ellipse(at.x, at.y, 5.4 * (1.5 - 0.5 * k), 4.6 * (1.5 - 0.5 * k), 0.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(160,180,210,0.5)';
    g.beginPath();
    g.ellipse(at.x - 1.4, at.y - 1.6, 1.8, 1.1, 0.4, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /** Where the hand goes next, shown without words: big bright rings (D16); the pull's ring swells and shrinks with her breath, green to pull and grey to wait. */
  private drawHint(g: CanvasRenderingContext2D): void {
    const r = this.rules;
    if (this.closing || r.step === 'done' || r.flinch > 0) return;
    const beat = this.o.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 3.6);
    g.save();
    g.lineCap = 'round';
    const WARM = '255,226,150';
    const ring = (p: Point, radius: number, alpha: number, width = 4, rgb = WARM, dot = false): void => {
      const glow = g.createRadialGradient(p.x, p.y, radius * 0.2, p.x, p.y, radius * 1.5);
      glow.addColorStop(0, `rgba(${rgb},${alpha * 0.34})`);
      glow.addColorStop(0.65, `rgba(${rgb},${alpha * 0.14})`);
      glow.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = glow;
      g.beginPath();
      g.arc(p.x, p.y, radius * 1.5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = `rgba(6,8,10,${alpha * 0.7})`;
      g.lineWidth = width + 3.4;
      g.beginPath();
      g.arc(p.x, p.y, radius, 0, Math.PI * 2);
      g.stroke();
      g.shadowColor = `rgba(${rgb},${alpha})`;
      g.shadowBlur = 16;
      g.strokeStyle = `rgba(${rgb},${Math.min(1, alpha + 0.15)})`;
      g.lineWidth = width;
      g.stroke();
      g.shadowBlur = 0;
      if (dot) {
        g.fillStyle = `rgba(${rgb},${alpha})`;
        g.beginPath();
        g.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        g.fill();
      }
    };
    const arc = (p: Point, radius: number, k: number): void => {
      if (k <= 0) return;
      g.strokeStyle = 'rgba(240,177,75,0.95)';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(p.x, p.y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      g.stroke();
    };
    if (r.step === 'wipe') {
      const left = this.held ? null : r.nearestBlood(this.hand);
      if (left) ring(px(left), 52 + 10 * beat, 0.5 + 0.4 * beat, 4);
    } else if (r.step === 'pinch' || r.step === 'tie') {
      const p = px(r.step === 'pinch' ? BLEED : KNOT);
      // The ring, stroke and all, stays inside the circle the hand counts in (MARK_RADIUS, 52 picture pixels).
      ring(p, 38 + (r.hold > 0 ? 0 : 9 * beat), 0.7 + 0.3 * beat, 4.4, WARM, true);
      arc(p, 38, r.hold);
    } else if (r.phase !== 'pull') {
      const marks = stitchMarks(r.stitches);
      const from = px(marks.in);
      const to = px(marks.out);
      const inNext = r.phase === 'in';
      // Both ends are shown, so the stitch is seen whole; the one to go to now is the bright one.
      ring(inNext ? from : to, 32 + 8 * beat, 0.85 + 0.15 * beat, 5, WARM, true);
      ring(inNext ? to : from, 24, 0.3, 3, WARM);
      // The line the needle takes.
      g.setLineDash([3, 11]);
      g.lineDashOffset = this.o.reducedMotion ? 0 : -this.time * 22;
      g.strokeStyle = 'rgba(255,236,190,0.7)';
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(from.x, from.y - 28);
      g.lineTo(to.x, to.y + 28);
      g.stroke();
    } else {
      const c = px({ x: stitchMarks(r.stitches).out.x, y: stitchMarks(r.stitches).out.y });
      const out = r.breathingOut;
      ring(c, 34 + 46 * r.breath, out ? 1 : 0.55, out ? 5.5 : 3.4, out ? '120,235,150' : '170,184,190');
      arc(c, 34, r.hold);
    }
    g.restore();
  }

  /** Each success glows for a moment where it happened: a ring flaring out and a light that fades. */
  private drawGlows(g: CanvasRenderingContext2D): void {
    if (this.glows.length === 0) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const glow of this.glows) {
      const k = glow.age / GLOW_SECONDS;
      const fade = (1 - k) * (1 - k);
      const p = px(glow.at);
      const reach = (this.o.reducedMotion ? 46 : 30 + 56 * Math.sqrt(k)) * glow.size;
      const light = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, reach);
      light.addColorStop(0, `rgba(200,255,215,${0.95 * fade})`);
      light.addColorStop(0.5, `rgba(110,235,150,${0.5 * fade})`);
      light.addColorStop(1, 'rgba(110,235,150,0)');
      g.fillStyle = light;
      g.beginPath();
      g.arc(p.x, p.y, reach, 0, Math.PI * 2);
      g.fill();
      if (!this.o.reducedMotion) {
        g.strokeStyle = `rgba(170,255,190,${fade})`;
        g.lineWidth = 4.4 * (1 - k) + 1.4;
        g.beginPath();
        g.arc(p.x, p.y, 16 + 70 * k * glow.size, 0, Math.PI * 2);
        g.stroke();
      }
    }
    g.restore();
  }

  private drawTool(g: CanvasRenderingContext2D): void {
    const r = this.rules;
    const p = px(this.hand);
    if (r.step === 'done') return;
    if (r.step === 'wipe') return this.drawGauze(g, p);
    if (r.step === 'pinch') return this.drawForceps(g, p, this.held ? 1 : 0);
    if (r.step === 'tie') return this.drawForceps(g, p, this.held ? 1 : 0, true);
    this.drawNeedle(g, p);
  }

  private drawGauze(g: CanvasRenderingContext2D, p: Point): void {
    const press = this.held ? 1 : 0;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(-0.16 + 0.02 * Math.sin(this.time * 9) * press);
    g.shadowColor = 'rgba(0,0,0,0.6)';
    g.shadowBlur = press ? 8 : 26;
    g.shadowOffsetY = press ? 4 : 20;
    g.scale(1 - 0.04 * press, 1 - 0.06 * press);
    g.drawImage(this.gauze.canvas, -85, -75);
    g.shadowColor = 'transparent';
    g.globalCompositeOperation = 'source-atop';
    g.restore();
    if (this.gauzeRed <= 0) return;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(-0.16);
    const stain = g.createRadialGradient(-8, 12, 4, -8, 12, 34 + 38 * this.gauzeRed);
    const c = this.o.reducedGore ? '70,64,54' : '112,6,8';
    stain.addColorStop(0, `rgba(${c},${0.85 * this.gauzeRed})`);
    stain.addColorStop(0.7, `rgba(${c},${0.55 * this.gauzeRed})`);
    stain.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = stain;
    g.beginPath();
    g.ellipse(-2, 4, 70, 58, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  private steel(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): CanvasGradient {
    const s = g.createLinearGradient(x0, y0, x1, y1);
    s.addColorStop(0, '#5d666c');
    s.addColorStop(0.28, '#e4eaec');
    s.addColorStop(0.5, '#939da2');
    s.addColorStop(0.8, '#434a4f');
    s.addColorStop(1, '#23282b');
    return s;
  }

  /** One tapering arm of a steel instrument along from its tip at the origin. */
  private arm(g: CanvasRenderingContext2D, tipWidth: number, endWidth: number, length: number): void {
    g.fillStyle = this.steel(g, 0, -endWidth / 2, 0, endWidth / 2);
    g.beginPath();
    g.moveTo(0, -tipWidth / 2);
    g.bezierCurveTo(60, -tipWidth / 2 - 1, 120, -endWidth / 2, 200, -endWidth / 2);
    g.lineTo(length, -endWidth / 2);
    g.lineTo(length, endWidth / 2);
    g.lineTo(200, endWidth / 2);
    g.bezierCurveTo(120, endWidth / 2, 60, tipWidth / 2 + 1, 0, tipWidth / 2);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(14,18,20,0.6)';
    g.lineWidth = 1;
    g.stroke();
  }

  private drawForceps(g: CanvasRenderingContext2D, p: Point, shut: number, thread = false): void {
    const gape = mix(0.085, 0.018, shut);
    if (thread) {
      const from = px(stitchMarks(STITCH_COUNT - 1).out);
      this.strand(g, (dx, dy) => {
        g.moveTo(from.x + dx, from.y + dy);
        g.quadraticCurveTo((from.x + p.x) / 2 + dx, (from.y + p.y) / 2 + (shut ? 2 : 22) + dy, p.x + dx, p.y + dy);
      }, 3.6);
    }
    g.save();
    g.translate(p.x, p.y);
    g.rotate(0.72);
    g.shadowColor = 'rgba(0,0,0,0.55)';
    g.shadowBlur = 16;
    g.shadowOffsetY = 14;
    for (const side of [1, -1]) {
      g.save();
      g.rotate(side * gape);
      g.translate(0, side * 2.5);
      this.arm(g, 5, 17, 900);
      g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(20,24,26,0.55)';
      g.lineWidth = 1.2;
      for (let x = 5; x < 58; x += 5) {
        g.beginPath();
        g.moveTo(x, -side * 2.4);
        g.lineTo(x + 1.5, side * 1.6);
        g.stroke();
      }
      g.restore();
    }
    g.restore();
  }

  private drawNeedle(g: CanvasRenderingContext2D, p: Point): void {
    const r = this.rules;
    const marks = stitchMarks(r.stitches);
    const a = px(marks.in);
    const b = px(marks.out);
    const free = r.phase === 'in';
    const through = r.phase === 'pull';
    const pull = through ? r.hold : 0;
    // As the thread tightens, the hand draws up and away with it.
    const hand = through ? { x: mix(b.x + 30, b.x + 92, pull), y: mix(b.y - 34, b.y - 118, pull) } : p;
    if (!free) {
      this.hole(g, a);
      // Thread in at the near mark, across the open cut, out at the far one.
      this.strand(g, (dx, dy) => {
        g.moveTo(a.x - mix(60, 6, pull) + dx, a.y + mix(64, 10, pull) + dy);
        g.quadraticCurveTo(a.x - 8 + dx, a.y + mix(30, 4, pull) + dy, a.x + dx, a.y + dy);
      });
      if (through) {
        this.hole(g, b);
        g.save();
        g.globalAlpha = 0.85;
        this.strand(g, (dx, dy) => {
          g.moveTo(a.x + dx, a.y - 3 + dy);
          g.quadraticCurveTo((a.x + b.x) / 2 + mix(12, 4, pull) + dx, (a.y + b.y) / 2 + mix(16, 0, pull) + dy, b.x + dx, b.y + 3 + dy);
        });
        g.restore();
        this.strand(g, (dx, dy) => {
          g.moveTo(b.x + dx, b.y + dy);
          g.quadraticCurveTo(b.x + mix(46, 30, pull) + dx, b.y + mix(26, -44, pull) + dy, hand.x + dx, hand.y + dy);
        });
      }
    } else {
      // Loose thread trailing out of the light.
      this.strand(g, (dx, dy) => {
        g.moveTo(hand.x + 58 + dx, hand.y + 20 + dy);
        g.bezierCurveTo(hand.x + 60 + dx, hand.y + 130 + dy, hand.x + 160 + dx, hand.y + 60 + 14 * Math.sin(this.time * 1.7) + dy, hand.x + 240 + dx, PIC_H + 60 + dy);
      });
    }
    // The curved needle, tip at the hand, held in the jaws of the driver.
    const lift = through || (this.held && free) ? 0 : 5;
    const turn = through ? -0.9 : free ? 0.35 : -0.55;
    const curveR = 30;
    // Where the jaws hold it: two thirds of the way round from the end at the hand.
    const at = Math.PI * 1.66;
    const jx = curveR + curveR * Math.cos(at);
    const jy = 4 + curveR * Math.sin(at);
    const grip = { x: hand.x + jx * Math.cos(turn) - jy * Math.sin(turn), y: hand.y - lift + jx * Math.sin(turn) + jy * Math.cos(turn) };
    g.save();
    g.translate(hand.x, hand.y - lift);
    g.rotate(turn);
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = 5;
    g.shadowOffsetY = 5 + lift;
    const curve = (): void => {
      g.beginPath();
      g.arc(curveR, 4, curveR, Math.PI * 1.04, Math.PI * 1.96);
    };
    g.lineCap = 'round';
    g.strokeStyle = '#565f65';
    g.lineWidth = 5;
    curve();
    g.stroke();
    g.shadowColor = 'transparent';
    g.strokeStyle = '#eef3f4';
    g.lineWidth = 1.7;
    g.beginPath();
    g.arc(curveR, 4, curveR + 1, Math.PI * 1.1, Math.PI * 1.8);
    g.stroke();
    g.restore();
    g.save();
    const aim = through ? 0.12 : 0.5;
    g.translate(grip.x - 9 * Math.cos(aim), grip.y - 9 * Math.sin(aim));
    g.rotate(aim);
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = 18;
    g.shadowOffsetY = 18;
    this.arm(g, 13, 26, 1000);
    g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(16,20,22,0.75)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(112, 0);
    g.stroke();
    g.fillStyle = this.steel(g, 112, -9, 112, 9);
    g.beginPath();
    g.arc(122, 0, 8, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }

  // ---- small painted sprites

  private paintGauze(): void {
    const { g, canvas } = this.gauze;
    const w = canvas.width;
    const hh = canvas.height;
    const img = g.createImageData(w, hh);
    for (let y = 0; y < hh; y++) {
      for (let x = 0; x < w; x++) {
        const wob = 3 * Math.sin(y * 0.11) + 2 * Math.sin(y * 0.31 + 1);
        const wob2 = 3 * Math.sin(x * 0.09 + 2) + 1.6 * Math.sin(x * 0.27);
        const ex = Math.min(x - 9 - wob, w - 9 + wob - x);
        const ey = Math.min(y - 9 - wob2, hh - 9 + wob2 - y);
        const edge = Math.min(ex, ey);
        if (edge < 0) continue;
        const thread = 0.5 + 0.5 * Math.max(Math.sin(x * 1.5 + 0.25 * Math.sin(y * 0.4)), Math.sin(y * 1.5 + 0.3 * Math.sin(x * 0.35)));
        const fold = 0.09 * Math.sin((x - y * 0.25) * 0.09) + 0.06 * Math.sin((x * 0.4 + y) * 0.07 + 1.4);
        const round = Math.min(1, edge / 12);
        const v = (0.5 + 0.22 * thread + fold) * (0.62 + 0.38 * round);
        const o = (y * w + x) * 4;
        img.data[o] = 255 * Math.min(1, v * 1.16);
        img.data[o + 1] = 255 * Math.min(1, v * 1.13);
        img.data[o + 2] = 255 * Math.min(1, v * 1.03);
        img.data[o + 3] = 255 * Math.min(1, edge / 2) * (0.82 + 0.18 * thread);
      }
    }
    g.putImageData(img, 0, 0);
  }

  /** The rubbed patch: soft, and streaked so wiping leaves smears and not a clean hole. */
  private paintBrush(): void {
    const { g, canvas } = this.brush;
    const n = canvas.width;
    const img = g.createImageData(n, n);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x - n / 2, (y - n / 2) * 1.12) / (n / 2);
        if (d >= 1) continue;
        const streak = 0.62 + 0.38 * Math.sin(y * 0.55 + 1.7 * Math.sin(x * 0.07)) * Math.sin(x * 0.23 + y * 0.08);
        img.data[(y * n + x) * 4 + 3] = 255 * Math.min(1, (1 - d) * 2.4) * streak;
      }
    }
    g.putImageData(img, 0, 0);
  }

  /** Let go of the canvases' memory. */
  dispose(): void {
    this.root.remove();
    this.woundPixels = null;
    for (const c of [this.canvas, this.wound.canvas, this.blood.canvas, this.gauze.canvas, this.brush.canvas]) {
      c.width = 0;
      c.height = 0;
    }
    this.ready = false;
  }
}
