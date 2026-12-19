import { Rng } from '../core/rng.ts';
import { drawCctvFeed } from '../world/kit/kessler/stations.ts';

/**
 * Okafor's camera review at the Arrival relay desk (ep05-south-line task 2.1).
 *
 * A dark, worn copy of the physical CCTV console: one large tube showing the selected feed and
 * four selectable thumbnails, painted with the desk tubes' own drawing (`drawCctvFeed`). The
 * pictures are empty architecture, nothing in them moves or hints at anything (docs/ep05-story.md:
 * "The platform really is safe"). Each `open` is one visit: a feed counts as checked once shown,
 * feeds can be revisited freely, and the seat can be used only after all four were checked.
 *
 * Every style is inline on the overlay's own elements; window listeners exist only while open.
 * Live movement (rolling bar, grain, flicker) is compositor-driven Web Animations, and the canvas
 * is repainted only when the feed changes.
 */
export interface ArrivalCameras {
  /** Shows the console on feed 1. Calling it while open restarts the visit without callbacks. */
  open(onAccept: () => void, onCancel: () => void): void;
  /** Hides the console and removes its listeners without calling either callback. Safe to repeat. */
  close(): void;
  /** Closes, removes the overlay from `ui` and frees its canvases. Later calls do nothing. */
  dispose(): void;
}

type FeedNumber = 1 | 2 | 3 | 4;

/** Names as printed on the desk's tube plates (stations.ts `cctv`). */
const FEEDS: readonly { n: FeedNumber; name: string }[] = [
  { n: 1, name: 'CONCOURSE' },
  { n: 2, name: 'DISPATCH' },
  { n: 3, name: 'PLATFORM' },
  { n: 4, name: 'TUNNEL MOUTH' },
];

/** The desk tubes' canvas: 768 wide at the tube's 0.43 x 0.31 aspect. */
const FEED_W = 768;
const FEED_H = Math.round(768 * 0.31 / 0.43);
const THUMB_W = 256;
const THUMB_H = Math.round(THUMB_W * FEED_H / FEED_W);
/** Ignore a commit this soon after opening, so the press that opened the console can't accept. */
const OPEN_GUARD_MS = 250;

const INK = {
  ivory: ['#cfc3a0', '#1d201d'],
  dark: ['#1c2826', '#eadfbd'],
  ochre: ['#d89c2e', '#17130a'],
  red: ['#7d2a20', '#f3e5c6'],
} as const;
type PlateStyle = keyof typeof INK;

const PHOSPHOR = '#d9f0d2';
const PLATE_FONT = '"Arial Narrow", Arial, sans-serif';
const TUBE_FONT = '"Courier New", monospace';

const LAMP = {
  off: 'radial-gradient(circle at 35% 30%, #8a6a40, #4a2c10 60%, #241200)',
  amber: 'radial-gradient(circle at 35% 30%, #fff0c8, #ff9c36 45%, #8a4a10)',
  green: 'radial-gradient(circle at 35% 30%, #e2ffe9, #56e089 45%, #1d6a3a)',
  red: 'radial-gradient(circle at 35% 30%, #ffd0c0, #e0402a 45%, #5a140c)',
} as const;
const GLOW = {
  off: 'inset 0 -1px 2px rgba(0,0,0,.6)',
  amber: '0 0 .5em rgba(255,156,54,.75), 0 0 1.4em rgba(255,156,54,.25)',
  green: '0 0 .5em rgba(86,224,137,.7), 0 0 1.2em rgba(86,224,137,.2)',
  red: '0 0 .45em rgba(224,64,42,.8)',
} as const;
type LampState = keyof typeof LAMP;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, style: Partial<CSSStyleDeclaration>, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node.style, style);
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Bakes a small canvas into a CSS image once. */
function texture(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (!c) return 'none';
  draw(c, w, h);
  const url = canvas.toDataURL('image/png');
  canvas.width = 0;
  canvas.height = 0;
  return `url("${url}")`;
}

/** Grime and fine scratches for the paint, tiled. */
function grime(c: CanvasRenderingContext2D, w: number, h: number) {
  const rng = new Rng('arrival-console-grime');
  for (let i = 0; i < 40; i++) {
    const x = rng.next() * w;
    const y = rng.next() * h;
    const r = 6 + rng.next() * 26;
    const fade = c.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, 'rgba(12,10,6,.16)');
    fade.addColorStop(1, 'rgba(12,10,6,0)');
    c.fillStyle = fade;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 900; i++) {
    c.fillStyle = rng.next() < 0.65 ? 'rgba(20,14,8,.22)' : 'rgba(230,220,190,.08)';
    c.fillRect(rng.next() * w, rng.next() * h, 0.6 + rng.next() * 1.8, 0.6 + rng.next() * 1.2);
  }
  c.strokeStyle = 'rgba(210,205,185,.06)';
  c.lineWidth = 0.8;
  for (let i = 0; i < 14; i++) {
    const x = rng.next() * w;
    const y = rng.next() * h;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (rng.next() - 0.5) * 60, y + (rng.next() - 0.5) * 14);
    c.stroke();
  }
}

/** Chipped paint at the housing's rim, and the ring a mug left on the deck. Stretched over the housing. */
function chips(c: CanvasRenderingContext2D, w: number, h: number) {
  const rng = new Rng('arrival-console-chips');
  for (let i = 0; i < 260; i++) {
    const edge = i % 4;
    const inset = rng.next() * rng.next() * 30;
    const along = rng.next();
    const x = edge === 0 ? inset : edge === 1 ? w - inset : along * w;
    const y = edge === 2 ? inset : edge === 3 ? h - inset : along * h;
    const r = 0.8 + rng.next() * 3.2;
    c.fillStyle = rng.next() < 0.7 ? 'rgba(52,36,22,.8)' : 'rgba(170,165,150,.55)';
    c.beginPath();
    c.moveTo(x - r, y);
    c.lineTo(x, y - r * 0.6);
    c.lineTo(x + r * 1.2, y + r * 0.2);
    c.lineTo(x - r * 0.2, y + r * 0.8);
    c.closePath();
    c.fill();
  }
  c.strokeStyle = 'rgba(70,44,20,.2)';
  c.lineWidth = 2.5;
  c.beginPath();
  c.ellipse(w * 0.93, h * 0.93, 17, 13, 0.2, 0.3, Math.PI * 1.85);
  c.stroke();
}

/** Grey grain for the tube, shown at a few per cent and stepped about by the compositor. */
function grain(c: CanvasRenderingContext2D, w: number, h: number) {
  const rng = new Rng('arrival-tube-grain');
  const image = c.createImageData(w, h);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = Math.round(rng.next() * 255);
    image.data[i] = v;
    image.data[i + 1] = v;
    image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  c.putImageData(image, 0, 0);
}

/** The desk's tube finish (stations.ts `screen`): scan lines, then dark corners. */
function tubeFinish(c: CanvasRenderingContext2D, w: number, h: number, lines: boolean) {
  if (lines) {
    c.fillStyle = 'rgba(0,0,0,.2)';
    for (let row = 0; row < h; row += 4) c.fillRect(0, row, w, 1.5);
  }
  const shade = c.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.65);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,.65)');
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
}

function plate(text: string, style: PlateStyle, extra: Partial<CSSStyleDeclaration> = {}) {
  const [back, ink] = INK[style];
  return el('div', {
    background: back,
    color: ink,
    font: `bold 1em ${PLATE_FONT}`,
    letterSpacing: '.06em',
    textTransform: 'uppercase',
    textAlign: 'center',
    whiteSpace: 'nowrap',
    padding: '.32em .7em',
    borderRadius: '.18em',
    outline: `1px solid ${ink}`,
    outlineOffset: '-.22em',
    boxShadow: 'inset 0 0 .6em rgba(40,26,12,.35), 0 1px 0 rgba(255,255,255,.06), 0 1px 2px rgba(0,0,0,.6)',
    ...extra,
  }, text);
}

function lamp(size = '.8em') {
  return el('span', {
    display: 'inline-block',
    flex: 'none',
    width: size,
    height: size,
    borderRadius: '50%',
    border: '.12em solid #6d6a62',
    background: LAMP.off,
    boxShadow: GLOW.off,
    verticalAlign: 'middle',
  });
}

function setLamp(node: HTMLElement, state: LampState) {
  node.style.background = LAMP[state];
  node.style.boxShadow = GLOW[state];
}

function keycap(text: string) {
  return el('span', {
    display: 'inline-block',
    minWidth: '1.5em',
    padding: '.08em .38em',
    margin: '0 .12em',
    background: '#cfc3a0',
    color: '#1d201d',
    font: `bold .9em ${PLATE_FONT}`,
    textAlign: 'center',
    borderRadius: '.22em',
    boxShadow: '0 .14em 0 #6f6650, 0 .2em .3em rgba(0,0,0,.6)',
  }, text);
}

/** A slotted screw head at a corner of the housing. */
function screw(left: string, top: string, turn: number) {
  return el('span', {
    position: 'absolute',
    left,
    top,
    width: '.75em',
    height: '.75em',
    borderRadius: '50%',
    background: `linear-gradient(${turn}deg, transparent 43%, #2a2a26 43%, #2a2a26 57%, transparent 57%), radial-gradient(circle at 35% 30%, #c9c1b3, #7d766b 60%, #45413b)`,
    boxShadow: '0 1px 1px rgba(0,0,0,.7)',
    pointerEvents: 'none',
  });
}

function formatClock(ms: number) {
  const total = Math.floor(ms / 1000);
  const two = (v: number) => String(v).padStart(2, '0');
  return `${two(Math.floor(total / 3600))}:${two(Math.floor(total / 60) % 60)}:${two(total % 60)}`;
}

export function createArrivalCameras(ui: HTMLElement): ArrivalCameras {
  const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const grimeTile = texture(256, 256, grime);
  const chipSheet = texture(512, 320, chips);
  const grainTile = texture(128, 128, grain);

  // Overlay and housing.
  const root = el('div', {
    position: 'fixed',
    inset: '0',
    zIndex: '60',
    display: 'none',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 'clamp(6px, 2vw, 24px)',
    boxSizing: 'border-box',
    overflow: 'auto',
    background: 'radial-gradient(ellipse at 50% 40%, rgba(6,10,9,.72), rgba(2,3,3,.94))',
    fontSize: 'clamp(10px, 1.15vw, 15px)',
    color: PHOSPHOR,
    userSelect: 'none',
    outline: 'none',
    pointerEvents: 'auto',
  });
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Arrival relay cameras');

  const housing = el('div', {
    position: 'relative',
    width: 'min(1180px, 100%)',
    margin: 'auto',
    boxSizing: 'border-box',
    padding: '1.4em 1.5em 1.1em',
    borderRadius: '1.1em',
    backgroundColor: '#2b3d39',
    backgroundImage: [
      'radial-gradient(ellipse at 50% -12%, rgba(255,156,54,.17), rgba(255,156,54,0) 55%)',
      chipSheet,
      grimeTile,
      'linear-gradient(180deg, #36504a, #253532 70%, #1d2a27)',
    ].join(', '),
    backgroundSize: '100% 100%, 100% 100%, 256px 256px, 100% 100%',
    backgroundRepeat: 'no-repeat, no-repeat, repeat, no-repeat',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,.09), inset 0 -.25em .5em rgba(0,0,0,.45), 0 1.2em 3em rgba(0,0,0,.8)',
    display: 'flex',
    flexDirection: 'column',
    gap: '1em',
  });
  housing.append(
    screw('.55em', '.55em', 30),
    screw('calc(100% - 1.3em)', '.55em', 110),
    screw('.55em', 'calc(100% - 1.3em)', 75),
    screw('calc(100% - 1.3em)', 'calc(100% - 1.3em)', 160),
  );

  // Header: the desk's own plates and its lift charge cells.
  const header = el('div', { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '.6em 1.2em', padding: '0 .6em' });
  const title = plate('Surveillance · Arrival relay', 'dark', { fontSize: '1.15em' });
  const charge = el('div', { display: 'flex', alignItems: 'center', gap: '.6em' });
  const cells = el('div', {
    display: 'flex', gap: '.2em', padding: '.28em .35em', background: '#131718', borderRadius: '.2em',
    boxShadow: 'inset 0 1px 3px rgba(0,0,0,.8)',
  });
  for (let i = 0; i < 8; i++) {
    cells.append(el('span', {
      width: '.7em', height: '1em', borderRadius: '.1em',
      background: i < 2 ? '#ff9c36' : '#3a2410',
      boxShadow: i < 2 ? '0 0 .45em rgba(255,156,54,.7)' : 'inset 0 1px 2px rgba(0,0,0,.6)',
    }));
  }
  charge.append(plate('Lift charge · 1 trip', 'ivory'), cells);
  header.append(title, charge);

  // Monitor: bezel, tube and the strip of plates and lamps below it.
  const body = el('div', { display: 'flex', flexWrap: 'wrap', gap: '1.1em', alignItems: 'flex-start' });
  const monitor = el('div', { flex: '3 1 26em', minWidth: '0', display: 'flex', flexDirection: 'column', alignItems: 'center' });
  const bezel = el('div', {
    width: 'min(100%, calc((100vh - 13em) * 1.39))',
    minWidth: 'min(100%, 16em)',
    boxSizing: 'border-box',
    padding: '1.1em 1.2em .7em',
    borderRadius: '1.3em',
    background: 'linear-gradient(180deg, #1b2122, #101415)',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,.07), inset 0 0 1.2em rgba(0,0,0,.8), 0 .3em .8em rgba(0,0,0,.6)',
  });
  const tube = el('div', {
    position: 'relative',
    width: '100%',
    aspectRatio: `${FEED_W} / ${FEED_H}`,
    overflow: 'hidden',
    borderRadius: '7% / 9.5%',
    background: '#050907',
    boxShadow: 'inset 0 0 2.2em rgba(0,0,0,.9), 0 0 1.6em rgba(120,220,170,.09)',
    transformOrigin: '50% 50%',
  });
  const main = el('canvas', { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
  main.width = FEED_W;
  main.height = FEED_H;
  main.setAttribute('aria-hidden', 'true');
  const mainCtx = main.getContext('2d');
  const grainLayer = el('div', {
    position: 'absolute', left: '-50%', top: '-50%', width: '200%', height: '200%',
    backgroundImage: grainTile, backgroundSize: '128px 128px', opacity: '.07', mixBlendMode: 'screen', pointerEvents: 'none',
  });
  const rollBar = el('div', {
    position: 'absolute', left: '0', top: '0', width: '100%', height: '16%', pointerEvents: 'none',
    background: 'linear-gradient(180deg, rgba(200,240,210,0), rgba(200,240,210,.055) 50%, rgba(200,240,210,0))',
    transform: 'translateY(-120%)',
  });
  const flicker = el('div', { position: 'absolute', inset: '0', background: '#000', opacity: '0', pointerEvents: 'none' });
  const glass = el('div', {
    position: 'absolute', inset: '0', pointerEvents: 'none',
    background: 'linear-gradient(158deg, rgba(255,255,255,.085), rgba(255,255,255,0) 38%), radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 62%, rgba(0,0,0,.35))',
  });
  const overlayText: Partial<CSSStyleDeclaration> = {
    position: 'absolute', bottom: '5.5%', font: `bold clamp(9px, 1.05em, 16px) ${TUBE_FONT}`, color: '#e0f2da',
    textShadow: '0 0 .35em rgba(150,240,180,.6)', letterSpacing: '.08em', pointerEvents: 'none', whiteSpace: 'nowrap',
  };
  const feedName = el('div', { ...overlayText, left: '4%' });
  const clock = el('div', { ...overlayText, right: '4%' });
  tube.append(main, grainLayer, rollBar, flicker, glass, feedName, clock);

  const strip = el('div', { display: 'flex', alignItems: 'center', gap: '.7em', marginTop: '.65em', flexWrap: 'wrap', justifyContent: 'space-between' });
  const tubePlate = plate('', 'ivory', { minWidth: '13em' });
  const pilots = el('div', { display: 'flex', alignItems: 'center', gap: '.45em', font: `bold .8em ${PLATE_FONT}`, color: '#b9b1a0', letterSpacing: '.08em' });
  const recLamp = lamp('.7em');
  const powerLamp = lamp('.7em');
  setLamp(recLamp, 'red');
  setLamp(powerLamp, 'green');
  const knob = el('span', {
    width: '1.4em', height: '1.4em', borderRadius: '50%', marginLeft: '.4em',
    background: 'linear-gradient(115deg, transparent 46%, #cfc3a0 46%, #cfc3a0 54%, transparent 54%), radial-gradient(circle at 40% 35%, #3a3e3c, #0f1211 70%)',
    boxShadow: '0 0 0 .18em #6d6a62, 0 .15em .3em rgba(0,0,0,.7)',
  });
  pilots.append(recLamp, document.createTextNode('LIVE'), powerLamp, document.createTextNode('POWER'), knob);
  strip.append(tubePlate, pilots);
  bezel.append(tube, strip);
  monitor.append(bezel);

  // Selector: four feed buttons, then the seat and step-away buttons.
  const side = el('div', { flex: '1 1 17em', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '.8em' });
  const grid = el('div', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(7.5em, 1fr))', gap: '.6em' });
  const buttons: { n: FeedNumber; button: HTMLButtonElement; thumb: HTMLCanvasElement; onAir: HTMLElement; checked: HTMLElement; mark: HTMLElement }[] = [];
  for (const { n, name } of FEEDS) {
    const button = el('button', {
      display: 'flex', flexDirection: 'column', gap: '.35em', padding: '.45em', margin: '0', cursor: 'pointer',
      background: 'linear-gradient(180deg, #1b2122, #111516)', color: PHOSPHOR, border: '1px solid #3b4644',
      borderRadius: '.5em', font: 'inherit', textAlign: 'left', minWidth: '0',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,.05), 0 .15em .35em rgba(0,0,0,.55)',
    });
    button.type = 'button';
    button.tabIndex = -1;
    button.setAttribute('aria-label', `Camera ${n}, ${name.toLowerCase()}`);
    const thumbFrame = el('div', {
      position: 'relative', width: '100%', aspectRatio: `${FEED_W} / ${FEED_H}`, overflow: 'hidden',
      borderRadius: '8% / 11%', background: '#050907', boxShadow: 'inset 0 0 .8em rgba(0,0,0,.9)',
    });
    const thumb = el('canvas', { width: '100%', height: '100%', display: 'block', opacity: '.8' });
    thumb.width = THUMB_W;
    thumb.height = THUMB_H;
    thumbFrame.append(thumb, el('div', {
      position: 'absolute', inset: '0', pointerEvents: 'none',
      background: 'linear-gradient(158deg, rgba(255,255,255,.07), rgba(255,255,255,0) 40%)',
    }));
    const row = el('div', { display: 'flex', alignItems: 'center', gap: '.35em', minWidth: '0' });
    const onAir = lamp('.65em');
    const label = el('span', {
      flex: '1', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      font: `bold .85em ${PLATE_FONT}`, letterSpacing: '.05em', color: '#d8cfb4',
    }, name);
    const checked = lamp('.65em');
    row.append(keycap(String(n)), onAir, label, checked);
    const mark = el('div', { font: `bold .72em ${TUBE_FONT}`, letterSpacing: '.08em', color: '#7d8a83' }, 'NOT CHECKED');
    button.append(thumbFrame, row, mark);
    button.addEventListener('click', () => select(n));
    grid.append(button);
    buttons.push({ n, button, thumb, onAir, checked, mark });
  }

  const status = el('div', {
    font: `bold .9em ${TUBE_FONT}`, letterSpacing: '.06em', color: PHOSPHOR, padding: '.5em .6em',
    background: '#071511', borderRadius: '.3em', boxShadow: 'inset 0 0 .6em rgba(0,0,0,.9)', textShadow: '0 0 .3em rgba(150,240,180,.45)',
  });
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  const seat = el('button', {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '.5em', padding: '.65em .8em', margin: '0',
    border: 'none', borderRadius: '.3em', cursor: 'pointer', font: `bold 1.05em ${PLATE_FONT}`, letterSpacing: '.07em',
    textTransform: 'uppercase', outline: '1px solid #17130a', outlineOffset: '-.28em',
  });
  seat.type = 'button';
  seat.tabIndex = -1;
  const seatKeys = el('span', {}, '');
  seatKeys.append(keycap('E'), keycap('Enter'));
  const seatText = el('span', {}, 'Use the seat');
  seat.append(seatKeys, seatText);
  seat.addEventListener('click', () => commit());
  const warning = plate('One person · no return', 'red', { fontSize: '.85em' });
  const away = el('button', {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '.5em', padding: '.45em .8em', margin: '0',
    border: '1px solid #3b4644', borderRadius: '.3em', cursor: 'pointer', background: '#151b1c', color: '#b9b1a0',
    font: `bold .9em ${PLATE_FONT}`, letterSpacing: '.07em', textTransform: 'uppercase',
  });
  away.type = 'button';
  away.tabIndex = -1;
  away.append(keycap('Esc'), el('span', {}, 'Step away'));
  away.addEventListener('click', () => finish('cancel'));
  side.append(plate('Select feed', 'ochre'), grid, status, seat, warning, away);
  body.append(monitor, side);

  // Controls legend.
  const legend = el('div', {
    display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '.4em 1.6em',
    font: `bold .85em ${PLATE_FONT}`, letterSpacing: '.07em', textTransform: 'uppercase', color: '#b9b1a0',
    padding: '.2em .6em 0',
  });
  const legendItem = (caps: readonly string[], text: string) => {
    const item = el('span', { display: 'inline-flex', alignItems: 'center', gap: '.25em', whiteSpace: 'nowrap' });
    for (const cap of caps) item.append(keycap(cap));
    item.append(el('span', { marginLeft: '.3em' }, text));
    return item;
  };
  legend.append(
    legendItem(['1', '2', '3', '4'], 'Choose feed'),
    legendItem(['←', '→'], 'Previous / next'),
    legendItem(['E', 'Enter'], 'Use the seat once all four are checked'),
    legendItem(['Esc'], 'Step away'),
  );

  housing.append(header, body, legend);
  root.append(housing);
  ui.append(root);

  // Pointer input belongs to the console, never to the game's own window listeners.
  const swallow = (e: Event) => e.stopPropagation();
  const keepFocus = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  const pointerTypes = ['pointerup', 'mouseup', 'click', 'dblclick', 'wheel'] as const;
  for (const type of pointerTypes) root.addEventListener(type, swallow);
  for (const type of ['pointerdown', 'mousedown', 'contextmenu'] as const) root.addEventListener(type, keepFocus);

  let isOpen = false;
  let disposed = false;
  let thumbsDrawn = false;
  let current: FeedNumber = 1;
  let openedAt = 0;
  let acceptCb: (() => void) | null = null;
  let cancelCb: (() => void) | null = null;
  let clockTimer: ReturnType<typeof setInterval> | null = null;
  const reviewed = new Set<FeedNumber>();
  /** Keys pressed while open: their keyup is the console's too. Keys held from before pass through. */
  const heldHere = new Set<string>();
  /** Keys still down when the console closed (the Esc or E that closed it): their keyup is swallowed too. */
  const trailing = new Set<string>();
  const ambient: Animation[] = [];
  const transient: Animation[] = [];

  function animate(node: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions, into: Animation[]) {
    if (typeof node.animate !== 'function') return;
    into.push(node.animate(frames, options));
    if (into === transient && transient.length > 12) transient.splice(0, transient.length - 12);
  }

  function drawThumbs() {
    if (!mainCtx) return;
    for (const { n, thumb } of buttons) {
      const c = thumb.getContext('2d');
      if (!c) continue;
      drawCctvFeed(mainCtx, FEED_W, FEED_H, n);
      c.drawImage(main, 0, 0, THUMB_W, THUMB_H);
      tubeFinish(c, THUMB_W, THUMB_H, false);
    }
    thumbsDrawn = true;
  }

  function paint(n: FeedNumber) {
    if (!mainCtx) return;
    drawCctvFeed(mainCtx, FEED_W, FEED_H, n);
    tubeFinish(mainCtx, FEED_W, FEED_H, true);
  }

  function refresh(note?: string) {
    for (const { n, button, thumb, onAir, checked, mark } of buttons) {
      const live = n === current;
      const seen = reviewed.has(n);
      setLamp(onAir, live ? 'amber' : 'off');
      setLamp(checked, seen ? 'green' : 'off');
      mark.textContent = live ? 'ON MONITOR' : seen ? 'CHECKED' : 'NOT CHECKED';
      mark.style.color = live ? '#ffc56a' : seen ? '#8fe0a8' : '#7d8a83';
      button.style.borderColor = live ? '#d89c2e' : '#3b4644';
      button.style.boxShadow = live
        ? '0 0 0 1px #d89c2e, 0 0 .9em rgba(255,156,54,.3), inset 0 1px 0 rgba(255,255,255,.05)'
        : 'inset 0 1px 0 rgba(255,255,255,.05), 0 .15em .35em rgba(0,0,0,.55)';
      button.setAttribute('aria-pressed', String(live));
      thumb.style.opacity = live ? '1' : '.72';
    }
    const name = FEEDS[current - 1]!.name;
    tubePlate.textContent = `Cam ${current} · ${name}`;
    feedName.textContent = `CH ${current} · ${name}`;
    const all = reviewed.size === FEEDS.length;
    const [back, ink]: readonly [string, string] = all ? INK.ochre : ['#4a3d22', '#1a160c'];
    seat.style.background = all
      ? `linear-gradient(180deg, #e3aa40, ${back})`
      : back;
    seat.style.color = ink;
    seat.style.boxShadow = all ? '0 0 1em rgba(255,156,54,.35), 0 .15em .3em rgba(0,0,0,.6)' : 'inset 0 1px 3px rgba(0,0,0,.6)';
    seat.style.cursor = all ? 'pointer' : 'not-allowed';
    seat.setAttribute('aria-disabled', String(!all));
    status.style.color = note ? '#ffc56a' : PHOSPHOR;
    status.textContent = note ?? (all
      ? `FEEDS CHECKED ${reviewed.size} / 4 · ALL CLEAR`
      : `FEEDS CHECKED ${reviewed.size} / 4`);
  }

  function select(n: FeedNumber) {
    if (!isOpen) return;
    current = n;
    reviewed.add(n);
    paint(n);
    refresh();
    // A burst of static as the switcher changes over.
    animate(grainLayer, [{ opacity: 0.8 }, { opacity: 0.07 }], { duration: 260, easing: 'ease-out' }, transient);
    if (!reducedMotion) {
      animate(main, [
        { transform: 'translate(-1.5%, -3%) skewX(-3deg)' },
        { transform: 'translate(1%, 1.5%) skewX(1deg)' },
        { transform: 'none' },
      ], { duration: 180, easing: 'steps(3, end)' }, transient);
    }
  }

  function step(delta: number) {
    const next = ((current - 1 + delta + FEEDS.length) % FEEDS.length) + 1;
    select(next as FeedNumber);
  }

  function commit() {
    if (!isOpen) return;
    if (reviewed.size < FEEDS.length) {
      const missing = FEEDS.filter(({ n }) => !reviewed.has(n)).map(({ n }) => n);
      refresh(`CHECK FEED${missing.length > 1 ? 'S' : ''} ${missing.join(', ')} FIRST`);
      if (!reducedMotion) {
        animate(seat, [
          { transform: 'translateX(0)' }, { transform: 'translateX(-.3em)' }, { transform: 'translateX(.3em)' },
          { transform: 'translateX(-.15em)' }, { transform: 'translateX(0)' },
        ], { duration: 260 }, transient);
      }
      return;
    }
    finish('accept');
  }

  function finish(kind: 'accept' | 'cancel') {
    if (!isOpen) return;
    const callback = kind === 'accept' ? acceptCb : cancelCb;
    close();
    callback?.();
  }

  const onKeyDown = (e: KeyboardEvent) => {
    // Nothing typed at the console reaches the game.
    e.stopImmediatePropagation();
    heldHere.add(e.code);
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    let handled = true;
    if (e.repeat) {
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      return;
    }
    switch (e.code) {
      case 'Digit1': case 'Numpad1': select(1); break;
      case 'Digit2': case 'Numpad2': select(2); break;
      case 'Digit3': case 'Numpad3': select(3); break;
      case 'Digit4': case 'Numpad4': select(4); break;
      case 'ArrowLeft': case 'ArrowUp': case 'KeyA': case 'KeyW': step(-1); break;
      case 'ArrowRight': case 'ArrowDown': case 'KeyD': case 'KeyS': step(1); break;
      case 'KeyE': case 'Enter': case 'NumpadEnter':
        if (performance.now() - openedAt >= OPEN_GUARD_MS) commit();
        break;
      case 'Escape': finish('cancel'); break;
      case 'Tab': case 'Space': break;
      default: handled = false;
    }
    if (handled) e.preventDefault();
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (!heldHere.delete(e.code)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  };

  const onTrailingKeyUp = (e: KeyboardEvent) => {
    if (!trailing.delete(e.code)) return;
    e.stopImmediatePropagation();
    if (trailing.size === 0) stopTrailing();
  };

  function stopTrailing() {
    trailing.clear();
    removeEventListener('keyup', onTrailingKeyUp, true);
    removeEventListener('blur', stopTrailing);
  }

  function startAmbient() {
    clock.textContent = 'REL 00:00:00';
    clockTimer = setInterval(() => {
      clock.textContent = `REL ${formatClock(performance.now() - openedAt)}`;
    }, 1000);
    // The recorder lamp blinks even with reduced motion; it is the only sign the feed is live.
    animate(recLamp, [{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0.25, offset: 0.56 }, { opacity: 0.25 }], { duration: 1600, iterations: Infinity }, ambient);
    if (reducedMotion) return;
    animate(rollBar, [{ transform: 'translateY(-120%)' }, { transform: 'translateY(640%)' }], { duration: 8600, iterations: Infinity }, ambient);
    animate(grainLayer, [{ transform: 'translate(0, 0)' }, { transform: 'translate(-41%, -29%)' }], { duration: 720, iterations: Infinity, easing: 'steps(9, end)' }, ambient);
    animate(flicker, [
      { opacity: 0 }, { opacity: 0.045, offset: 0.12 }, { opacity: 0, offset: 0.2 }, { opacity: 0.03, offset: 0.58 },
      { opacity: 0.01, offset: 0.64 }, { opacity: 0 },
    ], { duration: 4300, iterations: Infinity }, ambient);
    animate(tube, [{ transform: 'scale(1, .015)', opacity: 0.6 }, { transform: 'scale(1, 1)', opacity: 1 }], { duration: 240, easing: 'ease-out' }, transient);
  }

  function stopAnimations() {
    for (const a of ambient) a.cancel();
    for (const a of transient) a.cancel();
    ambient.length = 0;
    transient.length = 0;
    if (clockTimer !== null) clearInterval(clockTimer);
    clockTimer = null;
  }

  function open(onAccept: () => void, onCancel: () => void) {
    if (disposed) return;
    if (isOpen) close();
    stopTrailing();
    acceptCb = onAccept;
    cancelCb = onCancel;
    reviewed.clear();
    heldHere.clear();
    openedAt = performance.now();
    isOpen = true;
    if (!thumbsDrawn) drawThumbs();
    root.style.display = 'flex';
    addEventListener('keydown', onKeyDown, true);
    addEventListener('keyup', onKeyUp, true);
    select(1);
    startAmbient();
    root.focus({ preventScroll: true });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    removeEventListener('keydown', onKeyDown, true);
    removeEventListener('keyup', onKeyUp, true);
    stopAnimations();
    stopTrailing();
    for (const code of heldHere) trailing.add(code);
    heldHere.clear();
    if (trailing.size > 0) {
      addEventListener('keyup', onTrailingKeyUp, true);
      addEventListener('blur', stopTrailing);
    }
    acceptCb = null;
    cancelCb = null;
    root.style.display = 'none';
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && root.contains(focused)) focused.blur();
  }

  function dispose() {
    if (disposed) return;
    close();
    stopTrailing();
    disposed = true;
    for (const type of pointerTypes) root.removeEventListener(type, swallow);
    for (const type of ['pointerdown', 'mousedown', 'contextmenu'] as const) root.removeEventListener(type, keepFocus);
    root.remove();
    main.width = 0;
    main.height = 0;
    for (const { thumb } of buttons) {
      thumb.width = 0;
      thumb.height = 0;
    }
  }

  return { open, close, dispose };
}
