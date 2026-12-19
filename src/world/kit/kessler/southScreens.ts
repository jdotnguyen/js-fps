/**
 * Painted displays for the South Line plant and Docking Control. The two round ones lay over the
 * `kd_docks` console's berth screen (a square canvas shown as its inscribed disc); the feed is
 * the wall monitor above it. Colours follow the console's own teal and brass, and the batch
 * page echoes the Episode 2 synthesiser (dark slate, amber frame turning mint when done).
 */

type Ctx = CanvasRenderingContext2D;

const TEAL = '#77d9c7';
const DIM = '#245d5b';
const IVORY = '#eee8c9';
const AMBER = '#e5a642';
const RED = '#ff5a3c';
const MINT = '#4cffb8';
const ICE = '#8fd4ff';

function write(c: Ctx, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', max = 340) {
  c.font = `bold ${size}px Consolas, "Courier New", monospace`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, x, y, max);
}

function ring(c: Ctx, x: number, y: number, r: number, color: string, width: number, from = 0, to = Math.PI * 2) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, from, to);
  c.stroke();
}

/** The round face shared by both console pages: bezel ticks and faint range rings. */
function dial(c: Ctx, w: number, frame: string) {
  c.fillStyle = '#04191c';
  c.fillRect(0, 0, w, w);
  const m = w / 2;
  for (const r of [96, 170]) ring(c, m, m, r, '#123634', 1);
  c.strokeStyle = DIM;
  c.lineWidth = 2;
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30;
    const r = i % 5 ? 236 : 226;
    c.beginPath();
    c.moveTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
    c.lineTo(m + Math.cos(a) * 246, m + Math.sin(a) * 246);
    c.stroke();
  }
  ring(c, m, m, 218, frame, 4);
}

/** A gauge arc from lower left round to lower right, filled to `f`. */
function gauge(c: Ctx, m: number, r: number, f: number, color: string) {
  const from = Math.PI * 0.75;
  const span = Math.PI * 1.5;
  ring(c, m, m, r, '#163c3a', 18, from, from + span);
  if (f > 0) ring(c, m, m, r, color, 18, from, from + span * Math.min(1, f));
}

/** A faint glow behind lettering and marks, as a phosphor face has. */
function phosphor(c: Ctx, color: string) {
  c.shadowColor = color;
  c.shadowBlur = 8;
}

export const FREIGHT_STOPS = ['DECK 1', 'DECK 2', 'TRANSIT', 'KD UPPER', 'KD PLANT', 'K14'] as const;

export type PlantPage =
  | { kind: 'freight'; stop: number; blink: boolean }
  | { kind: 'breached'; blink: boolean }
  | { kind: 'cradle'; temp: number; cooling: boolean }
  | { kind: 'batch'; progress: number; breath: number }
  | { kind: 'lock'; flood: number; open: boolean; depth: number; settled: boolean };

/** K14 console: the plant's own account of each step, from freight shaft to open sea. */
export function paintPlant(c: Ctx, w: number, page: PlantPage) {
  const m = w / 2;
  const batch = page.kind === 'batch';
  const frame = page.kind === 'breached' ? (page.blink ? RED : '#5a1d14')
    : batch ? (page.progress >= 1 ? MINT : '#d9852c') : DIM;
  dial(c, w, frame);
  phosphor(c, TEAL);
  if (page.kind === 'freight') {
    write(c, 'FREIGHT 02', m, 120, 34, IVORY);
    write(c, 'CAR POSITION', m, 156, 18, TEAL);
    FREIGHT_STOPS.forEach((name, i) => {
      const y = 196 + i * 33;
      const here = i === page.stop;
      const lit = here && (i < 5 || page.blink);
      c.fillStyle = lit ? AMBER : here ? '#6b4614' : '#173a38';
      c.beginPath();
      c.arc(m - 92, y, 10, 0, Math.PI * 2);
      c.fill();
      write(c, name, m - 68, y, 20, here ? IVORY : '#5e8f88', 'left');
    });
    const arrived = page.stop >= FREIGHT_STOPS.length - 1;
    write(c, arrived ? 'CAR AT K14 · NOT CALLED' : 'DESCENDING · NOT CALLED', m, 410, 19,
      arrived && !page.blink ? '#6b4614' : AMBER);
  } else if (page.kind === 'breached') {
    write(c, 'FREIGHT 02', m, 140, 30, IVORY);
    phosphor(c, RED);
    write(c, 'DOORS', m, 232, 50, page.blink ? RED : '#a4321f');
    write(c, 'BREACHED', m, 288, 50, page.blink ? RED : '#a4321f');
    write(c, 'SHAFT OUT OF SERVICE', m, 372, 20, AMBER);
  } else if (page.kind === 'cradle') {
    const hot = page.temp > 24;
    const color = hot ? RED : page.temp > 15 ? AMBER : ICE;
    write(c, 'PRC-7 CRADLE', m, 124, 28, IVORY);
    gauge(c, m, 132, (page.temp - 4) / 32, color);
    write(c, 'CORE', m, 214, 20, TEAL);
    phosphor(c, color);
    write(c, page.temp.toFixed(1) + ' °C', m, 262, 52, color);
    write(c, page.cooling ? 'CONDITIONING · COOLANT IN' : 'THERMAL DISTRESS', m, 400, 19, page.cooling ? ICE : RED);
    if (!page.cooling) write(c, 'CONDITIONING STANDBY', m, 428, 16, '#5e8f88');
  } else if (page.kind === 'batch') {
    const done = page.progress >= 1;
    c.shadowColor = done ? MINT : '#d9852c';
    write(c, 'BATCH 47', m, 118, 36, '#f2f7f9');
    write(c, 'PREPARED BY J. BURRILL', m, 156, 19, '#8cb4c2');
    gauge(c, m, 112, page.progress, done ? MINT : '#ffc970');
    write(c, Math.round(page.progress * 100) + '%', m, 262, 46, done ? MINT : '#ffc970');
    write(c, done ? 'DELIVERED · RESPIRATION SETTLING' : 'DELIVERING · KEEP COLD', m, 384, 17, done ? '#52ffb0' : '#ffc970');
    // respiration trace, slowing as the batch takes
    c.strokeStyle = done ? '#52ffb0' : '#d9852c';
    c.lineWidth = 3;
    c.beginPath();
    for (let x = 0; x <= 220; x += 4) {
      const y = 428 + Math.sin(x * page.breath * 0.11 + page.progress * 9) * (done ? 6 : 12);
      if (x) c.lineTo(m - 110 + x, y);
      else c.moveTo(m - 110 + x, y);
    }
    c.stroke();
  } else {
    write(c, 'TRANSFER LOCK', m, 124, 30, IVORY);
    if (page.settled) {
      write(c, 'CRADLE EMPTY', m, 250, 40, ICE);
      write(c, 'SPECIMEN RETURNED TO SEA', m, 400, 18, MINT);
    } else {
      gauge(c, m, 132, page.flood, page.open ? MINT : ICE);
      phosphor(c, ICE);
      write(c, page.open ? 'OUTER DOOR' : 'FLOOD', m, 222, 22, TEAL);
      write(c, page.open ? 'OPEN' : Math.round(page.flood * 100) + '%', m, 268, 48, page.open ? MINT : ICE);
      write(c, page.open ? (page.depth > 0 ? 'B-47 · DEPTH ' + page.depth + ' m' : 'TRANSFER COMPLETE') : 'INNER DOOR SEALED', m, 400, 19,
        page.open ? MINT : AMBER);
    }
  }
  c.shadowBlur = 0;
}

export interface BerthPage {
  /** 0 to 1 across the twelve Ring 02 clamps, each pulling clear in turn. */
  release: number;
  armed: boolean;
  /** 0 to 1 as the recovery vessel comes up its lane. */
  arrive: number;
  blink: boolean;
}

/** K15 console: Ring 02 with the Halcyon in its clamps, and the separate recovery berth. */
export function paintBerth(c: Ctx, w: number, page: BerthPage) {
  const m = w / 2;
  const free = page.release >= 1;
  dial(c, w, free ? '#2e7a55' : DIM);
  phosphor(c, TEAL);
  write(c, 'BERTH PLAN · KESSLER DEEP', m, 104, 17, TEAL);
  // Ring 02
  const [rx, ry, rr] = [194, 262, 86];
  ring(c, rx, ry, rr, free ? '#69e08f' : TEAL, 3);
  write(c, 'RING 02', rx, ry - rr - 22, 18, IVORY);
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6 + 0.26;
    const out = Math.min(1, Math.max(0, page.release * 12 - k));
    const inner = rr - 24 * (1 - out);
    c.strokeStyle = out >= 1 ? '#69e08f' : out > 0 ? IVORY : AMBER;
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(rx + Math.cos(a) * inner, ry + Math.sin(a) * inner);
    c.lineTo(rx + Math.cos(a) * (inner + 20), ry + Math.sin(a) * (inner + 20));
    c.stroke();
  }
  // the Halcyon, plan view
  c.strokeStyle = free ? '#e9f6ee' : '#cfa95c';
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(rx, ry, 54, 19, 0, 0, Math.PI * 2);
  c.stroke();
  c.strokeRect(rx + 6, ry - 7, 18, 14);
  write(c, 'HALCYON', rx, ry + 38, 13, free ? '#e9f6ee' : '#cfa95c');
  // recovery berth, dark until a vessel is inbound
  const [bx, by, br] = [362, 334, 54];
  const lit = page.arrive > 0;
  ring(c, bx, by, br, lit ? (page.blink ? '#ffffff' : AMBER) : '#1d4644', lit ? 4 : 2);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 + 0.39;
    c.strokeStyle = lit ? AMBER : '#1d4644';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(bx + Math.cos(a) * br, by + Math.sin(a) * br);
    c.lineTo(bx + Math.cos(a) * (br + 12), by + Math.sin(a) * (br + 12));
    c.stroke();
  }
  write(c, 'RECOVERY', bx, by + br + 24, 15, lit ? IVORY : '#3f6a66');
  if (lit) {
    c.setLineDash([8, 8]);
    c.strokeStyle = '#a7c9c2';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(452, 176);
    c.lineTo(bx, by);
    c.stroke();
    c.setLineDash([]);
    const k = Math.min(1, page.arrive);
    const vx = 452 + (bx - 452) * k;
    const vy = 176 + (by - 176) * k;
    c.fillStyle = page.blink ? '#ffffff' : AMBER;
    c.beginPath();
    c.arc(vx, vy, 9, 0, Math.PI * 2);
    c.fill();
  }
  const status = lit ? ['INCOMING · PRIORITY BERTHING', page.blink ? '#ffffff' : AMBER]
    : free ? ['DEPARTURE AUTHORISED', '#69e08f']
      : page.release > 0 ? ['RELEASING CLAMPS', IVORY]
        : page.armed ? ['MANUAL RELEASE ARMED', page.blink ? AMBER : '#6b4614']
          : ['RESTRAINED · REMOTE INTERLOCK', AMBER];
  write(c, status[0]!, m, 424, 18, status[1]!);
  c.shadowBlur = 0;
}

export interface FeedPage {
  cam: 'ring' | 'recovery';
  release: number;
  arrive: number;
  /** Repaint counter, for the grain. */
  frame: number;
  /** 0 to 1 while the picture tears on a camera change. */
  glitch: number;
  blink: boolean;
}

/** K15 wall monitor: the exterior cameras, first on Ring 02, then the recovery berth. */
export function paintFeed(c: Ctx, w: number, h: number, page: FeedPage) {
  let seed = page.frame * 7919 + 13;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const water = c.createLinearGradient(0, 0, 0, h);
  water.addColorStop(0, '#0b3038');
  water.addColorStop(1, '#020b0e');
  c.fillStyle = water;
  c.fillRect(0, 0, w, h);
  if (page.cam === 'ring') {
    // the Halcyon side on in her cradle, clamp arms opening
    c.fillStyle = '#0f2a30';
    c.fillRect(30, 96, w - 60, 16);
    c.fillStyle = '#163e45';
    c.beginPath();
    c.ellipse(w / 2, 212, 230, 48, 0, 0, Math.PI * 2);
    c.fill();
    c.fillRect(w / 2 + 30, 140, 70, 34);
    c.strokeStyle = '#2f6b70';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(w / 2, 206, 226, 40, 0, Math.PI * 1.05, Math.PI * 1.95);
    c.stroke();
    for (const x of [150, 250, 390, 490]) {
      const open = page.release * 1.05;
      c.save();
      c.translate(x, 112);
      c.rotate(x < w / 2 ? open : -open);
      c.fillStyle = page.release >= 1 ? '#4e7a46' : '#8a6a2a';
      c.fillRect(-9, 0, 18, 62);
      c.fillRect(x < w / 2 ? -9 : -27, 54, 36, 14);
      c.restore();
    }
    write(c, 'CAM 03 · RING 02 · EXT', 18, 26, 18, '#bfe9e0', 'left', 400);
    write(c, page.release >= 1 ? 'HALCYON · RESTRAINTS CLEAR' : page.release > 0 ? 'HALCYON · RELEASING' : 'HALCYON · RESTRAINED',
      w / 2, h - 30, 22, page.release >= 1 ? '#7fe0a0' : AMBER, 'center', w - 40);
  } else {
    // the recovery berth: lit guides converge on dark water, a vessel's lamps come up the lane
    c.strokeStyle = '#1f4a50';
    c.lineWidth = 2;
    for (const [x0, x1] of [[40, 250], [w - 40, w - 250]] as const) {
      c.beginPath();
      c.moveTo(x0, h - 40);
      c.lineTo(x1, 170);
      c.stroke();
      for (let i = 0; i < 5; i++) {
        const k = i / 5;
        c.fillStyle = i % 2 ? '#c88a2a' : '#5f4317';
        c.fillRect(x0 + (x1 - x0) * k - 3, h - 40 + (170 - (h - 40)) * k - 3, 6, 6);
      }
    }
    const k = Math.min(1, page.arrive);
    const spread = 18 + 150 * k * k;
    const size = 3 + 24 * k * k;
    const cy = 176 + 60 * k;
    c.fillStyle = `rgba(20,60,66,${0.25 + 0.5 * k})`;
    c.beginPath();
    c.ellipse(w / 2, cy + size * 0.6, spread * 1.3, size * 1.6 + 6, 0, 0, Math.PI * 2);
    c.fill();
    for (const s of [-1, 1]) {
      const x = w / 2 + (s * spread) / 2;
      const glow = c.createRadialGradient(x, cy, 0, x, cy, size * 3);
      glow.addColorStop(0, 'rgba(255,250,230,1)');
      glow.addColorStop(0.25, 'rgba(255,236,190,.55)');
      glow.addColorStop(1, 'rgba(255,236,190,0)');
      c.fillStyle = glow;
      c.fillRect(x - size * 3, cy - size * 3, size * 6, size * 6);
    }
    write(c, 'CAM 07 · RECOVERY BERTH', 18, 26, 18, '#bfe9e0', 'left', 400);
    if (page.blink) write(c, 'INCOMING VESSEL · PRIORITY BERTHING', w / 2, h - 30, 22, '#fff4d6', 'center', w - 40);
  }
  if (page.blink) {
    c.fillStyle = '#ff3b2f';
    c.beginPath();
    c.arc(w - 96, 26, 7, 0, Math.PI * 2);
    c.fill();
  }
  write(c, 'REC', w - 52, 26, 18, '#ffb4a8');
  // marine snow, grain, scanlines and the tear between cameras
  for (let i = 0; i < 140; i++) {
    c.fillStyle = rnd() < 0.7 ? 'rgba(170,220,230,.35)' : 'rgba(0,0,0,.4)';
    c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  c.fillStyle = 'rgba(0,0,0,.22)';
  for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
  if (page.glitch > 0) {
    for (let i = 0; i < 12; i++) {
      const y = rnd() * h;
      const band = 4 + rnd() * 26;
      c.drawImage(c.canvas, 0, y, w, band, (rnd() - 0.5) * 120 * page.glitch, y, w, band);
      c.fillStyle = `rgba(200,240,235,${0.25 * page.glitch * rnd()})`;
      c.fillRect(0, y, w, band * 0.3);
    }
  }
  const edge = c.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,.6)');
  c.fillStyle = edge;
  c.fillRect(0, 0, w, h);
}
