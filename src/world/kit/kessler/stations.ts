import * as THREE from 'three';
import { Rng } from '../../../core/rng.ts';
import { cageLamp, fittings, type KesslerSurfaces } from './fittings.ts';

/**
 * Physical operator stations. Each has its origin at floor centre, faces +Z and puts the ochre
 * hand grip at y 1.3 (`userData.interact`). Art only: named meshes and groups are there for the
 * caller's logic (lamps swap material, switches, needles and wheels rotate).
 */

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
type V = readonly [number, number, number];

const PLATE = {
  ivory: ['#cfc3a0', '#1d201d'],
  dark: ['#1c2826', '#eadfbd'],
  brass: ['#ae9152', '#21180a'],
  ochre: ['#d89c2e', '#17130a'],
  paper: ['#d9d0b4', '#26231c'],
  red: ['#7d2a20', '#f3e5c6'],
} as const;
type PlateStyle = keyof typeof PLATE;

function canvasMap(w: number, h: number, draw: Draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Chips and grime baked into a printed face. */
function scuff(c: CanvasRenderingContext2D, w: number, h: number, seed: string) {
  const rng = new Rng(seed);
  const count = Math.round(w * h / 90);
  for (let i = 0; i < count; i++) {
    c.fillStyle = rng.next() < 0.65 ? '#2a1a0c38' : '#efe0bd30';
    c.fillRect(rng.next() * w, rng.next() * h, 0.5 + rng.next() * 2.5, 0.5 + rng.next() * 1.5);
  }
  // Heavier chipping stays on the rim so the lettering reads.
  c.fillStyle = '#33241699';
  for (let i = 0; i < 26; i++) {
    const along = rng.next();
    const size = 1 + rng.next() * Math.min(w, h) * 0.035;
    if (i % 2) c.fillRect(along * w, i % 4 === 1 ? 0 : h - size, size * 2.2, size);
    else c.fillRect(i % 4 === 0 ? 0 : w - size, along * h, size, size * 2.2);
  }
}

function printed(map: THREE.Texture, glow = 0.14) {
  return new THREE.MeshStandardMaterial({
    map, roughness: 0.6, metalness: 0.05, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow,
  });
}

function decal(map: THREE.Texture) {
  return new THREE.MeshStandardMaterial({
    map, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1,
  });
}

/** Materials and shared geometry for one station. */
function parts(s: KesslerSurfaces) {
  function std(color: number, roughness: number, metalness: number) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness });
  }
  const lampOff = std(0x6a4218, 0.25, 0.1);
  lampOff.emissive.setHex(0x2a1400);

  const smudge = canvasMap(256, 256, (c) => {
    const rng = new Rng('finger-dirt');
    for (let i = 0; i < 90; i++) {
      const x = 128 + (rng.next() - 0.5) * 170;
      const y = 128 + (rng.next() - 0.5) * 140;
      const r = 4 + rng.next() * 17;
      const fade = c.createRadialGradient(x, y, 0, x, y, r);
      fade.addColorStop(0, 'rgba(28,20,12,.17)');
      fade.addColorStop(1, 'rgba(28,20,12,0)');
      c.fillStyle = fade;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  const chips = canvasMap(256, 256, (c) => {
    const rng = new Rng('paint-chips');
    for (let i = 0; i < 150; i++) {
      const edge = i % 4;
      const along = rng.next() * 256;
      const inset = rng.next() * rng.next() * 34;
      const x = edge === 0 ? inset : edge === 1 ? 256 - inset : along;
      const y = edge === 2 ? inset : edge === 3 ? 256 - inset : along;
      const r = 0.8 + rng.next() * 3.6;
      c.fillStyle = rng.next() < 0.7 ? '#3b2617cc' : '#b9b1a0aa';
      c.beginPath();
      c.moveTo(x - r, y);
      c.lineTo(x, y - r * 0.6);
      c.lineTo(x + r * 1.2, y + r * 0.2);
      c.lineTo(x - r * 0.2, y + r * 0.8);
      c.closePath();
      c.fill();
    }
  });

  return {
    s,
    ivory: std(0xc2b592, 0.48, 0.08),
    brass: std(0xa88749, 0.36, 0.85),
    red: std(0x8c2b20, 0.42, 0.2),
    bakelite: std(0x101312, 0.32, 0.15),
    lampOff,
    green: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x56e089).multiplyScalar(2) }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xa9d6d2, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.14, depthWrite: false,
    }),
    screwGeo: new THREE.CylinderGeometry(0.008, 0.008, 0.006, 6).rotateX(Math.PI / 2),
    smudge: decal(smudge),
    chips: decal(chips),
  };
}
type Parts = ReturnType<typeof parts>;

function roundedShape(w: number, h: number, r: number) {
  const x = w / 2;
  const y = h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r);
  shape.quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y);
  shape.quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r);
  shape.quadraticCurveTo(-x, -y, -x + r, -y);
  return shape;
}

function tools(group: THREE.Group, p: Parts) {
  const { put, box, pipe } = fittings(group);
  const s = p.s;

  /** Moulded enclosure: rounded corners in the front view, softened front and back edges. */
  function slab(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0.03) {
    const bevel = Math.min(0.012, d * 0.3, w * 0.1, h * 0.1);
    const radius = Math.max(0.002, Math.min(r, w / 2 - bevel * 2, h / 2 - bevel * 2));
    const depth = d - bevel * 2;
    const g = new THREE.ExtrudeGeometry(roundedShape(w - bevel * 2, h - bevel * 2, radius), {
      depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 5,
    });
    g.translate(0, 0, -depth / 2);
    return put(g, mat, x, y, z);
  }

  function card(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number) {
    return put(new THREE.PlaneGeometry(w, h), mat, x, y, z);
  }

  function plate(lines: readonly string[], x: number, y: number, z: number, w: number, h: number, style: PlateStyle = 'ivory') {
    const density = Math.min(1600, 1024 / w, 1024 / h);
    const map = canvasMap(Math.round(w * density), Math.round(h * density), (c, cw, ch) => {
      const [back, ink] = PLATE[style];
      c.fillStyle = back;
      c.fillRect(0, 0, cw, ch);
      scuff(c, cw, ch, lines.join('|'));
      c.strokeStyle = ink;
      c.lineWidth = Math.max(2, ch * 0.025);
      const inset = Math.max(3, ch * 0.06);
      c.strokeRect(inset, inset, cw - inset * 2, ch - inset * 2);
      c.fillStyle = ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const row = ch * 0.82 / lines.length;
      c.font = `bold ${Math.floor(row * 0.8)}px "Arial Narrow", Arial, sans-serif`;
      lines.forEach((line, i) => c.fillText(line, cw / 2, ch * 0.09 + row * (i + 0.53), cw * 0.9));
    });
    return card(printed(map), x, y, z, w, h);
  }

  /** Lit tube face with scan lines, gently domed like a CRT. */
  function screen(x: number, y: number, z: number, w: number, h: number, draw: Draw, bulge = 0.01) {
    const map = canvasMap(768, Math.round(768 * h / w), (c, cw, ch) => {
      draw(c, cw, ch);
      c.fillStyle = 'rgba(0,0,0,.2)';
      for (let row = 0; row < ch; row += 4) c.fillRect(0, row, cw, 1.5);
      const shade = c.createRadialGradient(cw / 2, ch / 2, ch * 0.3, cw / 2, ch / 2, cw * 0.65);
      shade.addColorStop(0, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(0,0,0,.65)');
      c.fillStyle = shade;
      c.fillRect(0, 0, cw, ch);
    });
    const g = new THREE.PlaneGeometry(w, h, 12, 10);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) * 2 / w;
      const v = pos.getY(i) * 2 / h;
      pos.setZ(i, bulge * (1 - u * u) * (1 - v * v));
    }
    return put(g, new THREE.MeshBasicMaterial({ map }), x, y, z);
  }

  function screws(x: number, y: number, z: number, w: number, h: number) {
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) put(p.screwGeo, s.steel, x + sx * w / 2, y + sy * h / 2, z);
  }

  function knob(x: number, y: number, z: number, r: number, turn = 0) {
    pipe(s.steel, x, y, z + 0.004, r * 1.25, 0.008, 'z', 20);
    pipe(p.bakelite, x, y, z + 0.022, r, 0.034, 'z', 10);
    const mark = box(p.ivory, x + Math.sin(turn) * r * 0.5, y + Math.cos(turn) * r * 0.5, z + 0.041, r * 0.16, r * 0.85, 0.004);
    mark.rotation.z = -turn;
  }

  function rocker(mat: THREE.Material, x: number, y: number, z: number, on = false) {
    slab(s.gasket, x, y, z + 0.005, 0.048, 0.072, 0.01, 0.006);
    const paddle = box(mat, x, y, z + 0.017, 0.032, 0.054, 0.016);
    paddle.rotation.x = on ? -0.24 : 0.24;
    return paddle;
  }

  function toggle(x: number, y: number, z: number, up = true) {
    pipe(s.steel, x, y, z + 0.006, 0.015, 0.012, 'z', 6);
    const lean = up ? -0.5 : 0.5;
    const lever = new THREE.CylinderGeometry(0.0055, 0.007, 0.042, 8).rotateX(Math.PI / 2).translate(0, 0, 0.021);
    put(lever, s.steel, x, y, z + 0.01).rotation.x = lean;
    put(new THREE.SphereGeometry(0.009, 10, 8), p.bakelite, x, y - Math.sin(lean) * 0.043, z + 0.01 + Math.cos(lean) * 0.043);
  }

  function lamp(mat: THREE.Material, x: number, y: number, z: number, r: number) {
    pipe(s.steel, x, y, z + 0.006, r * 1.35, 0.012, 'z', 18);
    const dome = new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
    return put(dome, mat, x, y, z + 0.012);
  }

  function vents(x: number, y: number, z: number, w: number, count: number, gap: number) {
    for (let i = 0; i < count; i++) box(s.gasket, x, y - i * gap, z, w, gap * 0.38, 0.008);
  }

  function cable(points: readonly V[], radius = 0.01, mat: THREE.Material = s.gasket) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return put(new THREE.TubeGeometry(curve, Math.max(24, points.length * 6), radius, 8), mat, 0, 0, 0);
  }

  /** Straight tube between two points. */
  function strut(mat: THREE.Material, a: V, b: V, radius: number) {
    const from = new THREE.Vector3(...a);
    const span = new THREE.Vector3(...b).sub(from);
    const g = new THREE.CylinderGeometry(radius, radius, span.length(), 10);
    const mesh = put(g, mat, a[0] + span.x / 2, a[1] + span.y / 2, a[2] + span.z / 2);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.normalize());
    return mesh;
  }

  /** Rigid pipe with radiused elbows. */
  function run(mat: THREE.Material, points: readonly V[], radius: number) {
    const v = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const path = new THREE.CurvePath<THREE.Vector3>();
    let from = v[0]!;
    for (let i = 1; i < v.length - 1; i++) {
      const at = v[i]!;
      const bend = radius * 1.6;
      const enter = at.clone().addScaledVector(at.clone().sub(v[i - 1]!).normalize(), -bend);
      const leave = at.clone().addScaledVector(v[i + 1]!.clone().sub(at).normalize(), bend);
      path.add(new THREE.LineCurve3(from, enter));
      path.add(new THREE.QuadraticBezierCurve3(enter, at, leave));
      from = leave;
    }
    path.add(new THREE.LineCurve3(from, v[v.length - 1]!));
    return put(new THREE.TubeGeometry(path, 64, radius, 12), mat, 0, 0, 0);
  }

  function wear(kind: 'smudge' | 'chips', x: number, y: number, z: number, w: number, h: number) {
    return card(p[kind], x, y, z, w, h);
  }

  function leg(x: number, z: number, height: number) {
    box(s.dark, x, height / 2, z, 0.055, height, 0.055);
    pipe(s.gasket, x, 0.012, z, 0.045, 0.024, 'y', 10);
    pipe(s.steel, x, 0.035, z, 0.025, 0.024, 'y', 6);
  }

  function trunk(x: number, y0: number, y1: number, z: number, w = 0.1, d = 0.07) {
    box(s.dark, x, (y0 + y1) / 2, z, w, y1 - y0, d);
    for (let y = y0 + 0.1; y < y1 - 0.04; y += 0.22) box(s.steel, x, y, z, w + 0.012, 0.022, d + 0.006);
  }

  function cage(x: number, y: number, z: number, scale: number) {
    const fitting = cageLamp(s);
    fitting.position.set(x, y, z);
    fitting.scale.setScalar(scale);
    group.add(fitting);
  }

  /** The interact marker: ochre hand grip, its switch and a worn caption, centred at y 1.3. */
  function grip(z: number, caption: string, captionY = 1.2) {
    slab(s.dark, 0, 1.3, z + 0.008, 0.26, 0.14, 0.016, 0.022);
    screws(0, 1.3, z + 0.018, 0.225, 0.105);
    for (const x of [-0.062, 0.042]) {
      pipe(s.steel, x, 1.3, z + 0.02, 0.018, 0.01, 'z');
      pipe(s.ochre, x, 1.3, z + 0.042, 0.01, 0.052, 'z');
    }
    pipe(s.ochre, -0.01, 1.3, z + 0.065, 0.016, 0.136, 'x').name = 'interact-grip';
    toggle(0.092, 1.3, z + 0.016);
    plate([caption], 0, captionY, z + 0.007, 0.26, 0.046, 'ochre');
    wear('smudge', 0, 1.3, z + 0.0175, 0.25, 0.135);
    group.userData.interact = { x: 0, y: 1.3, z };
  }

  return {
    put, box, pipe, slab, card, plate, screen, screws, knob, rocker, toggle, lamp, vents, cable, strut, run, wear,
    leg, trunk, cage, grip,
  };
}

/** A named sub-assembly that can be angled, hidden or animated as one. */
function assembly(parent: THREE.Group, p: Parts, name: string, x: number, y: number, z: number) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  parent.add(group);
  return { group, ...tools(group, p) };
}

/** Round dial with a free needle: rotation.z runs from 0.75π (zero) to -0.75π (full). */
function gauge(parent: THREE.Group, p: Parts, name: string, title: string, x: number, y: number, z: number, r: number, value: number) {
  const g = assembly(parent, p, name, x, y, z);
  const face = canvasMap(768, 768, (c) => {
    c.fillStyle = '#ddd2ae';
    c.fillRect(0, 0, 768, 768);
    scuff(c, 768, 768, name);
    const angle = (v: number) => Math.PI * (0.75 + v * 1.5);
    c.lineWidth = 34;
    c.strokeStyle = '#8e2d20';
    c.beginPath();
    c.arc(384, 384, 300, angle(0.78), angle(1));
    c.stroke();
    c.strokeStyle = '#47704f';
    c.beginPath();
    c.arc(384, 384, 300, angle(0.4), angle(0.6));
    c.stroke();
    c.fillStyle = '#1c1d19';
    c.strokeStyle = '#1c1d19';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 62px "Arial Narrow", Arial, sans-serif';
    for (let i = 0; i <= 50; i++) {
      const a = angle(i / 50);
      const major = i % 5 === 0;
      c.lineWidth = major ? 10 : 4;
      c.beginPath();
      c.moveTo(384 + Math.cos(a) * (major ? 268 : 292), 384 + Math.sin(a) * (major ? 268 : 292));
      c.lineTo(384 + Math.cos(a) * 320, 384 + Math.sin(a) * 320);
      c.stroke();
      if (major) c.fillText(String(i / 5), 384 + Math.cos(a) * 224, 384 + Math.sin(a) * 224);
    }
    c.fillText('BAR', 384, 500);
    c.fillText(title, 384, 610, 330);
  });
  g.pipe(p.s.dark, 0, 0, 0.03, r * 1.08, 0.06, 'z', 40);
  g.put(new THREE.CircleGeometry(r * 0.95, 48), printed(face, 0.2), 0, 0, 0.0615);
  g.put(new THREE.TorusGeometry(r, r * 0.075, 10, 48), p.brass, 0, 0, 0.065);
  const needle = new THREE.BoxGeometry(r * 0.032, r * 0.94, 0.004).translate(0, r * 0.3, 0);
  const hand = g.put(needle, p.bakelite, 0, 0, 0.069);
  hand.rotation.z = Math.PI * (0.75 - value * 1.5);
  hand.name = `${name}-needle`;
  g.pipe(p.brass, 0, 0, 0.074, r * 0.075, 0.012, 'z', 16);
  g.put(new THREE.CircleGeometry(r * 0.95, 48), p.glass, 0, 0, 0.082);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    g.pipe(p.s.steel, Math.cos(a) * r, Math.sin(a) * r, 0.078, Math.min(0.009, r * 0.05), 0.008, 'z', 6);
  }
}

function graticule(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#071511';
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#1c4536';
  c.lineWidth = 1.5;
  c.beginPath();
  for (let x = 24; x < w; x += 48) {
    c.moveTo(x, 0);
    c.lineTo(x, h);
  }
  for (let y = 24; y < h; y += 48) {
    c.moveTo(0, y);
    c.lineTo(w, y);
  }
  c.stroke();
}

function path(c: CanvasRenderingContext2D, points: readonly (readonly [number, number])[]) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
}

/** A phosphor trace: wide soft pass, then a sharp core. */
function trace(c: CanvasRenderingContext2D, points: readonly (readonly [number, number])[], color: string, width = 4) {
  path(c, points);
  c.strokeStyle = color;
  c.globalAlpha = 0.22;
  c.lineWidth = width * 3;
  c.stroke();
  c.globalAlpha = 1;
  c.lineWidth = width;
  c.stroke();
}

function caption(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center') {
  c.fillStyle = color;
  c.font = `bold ${size}px "Courier New", monospace`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(text, x, y);
}

type View = 'concourse' | 'dispatch' | 'platform' | 'tunnel';

/** Surveillance pictures of empty architecture. Nothing in them is alive or a hint of anything. */
function feed(view: View, index: number): Draw {
  return (c, w, h) => {
    const vx = w * 0.5;
    const vy = h * 0.32;
    const f = w * 0.66;
    const at = (x: number, y: number, z: number): [number, number] => [vx + f * x / z, vy + f * (2.7 - y) / z];
    function face(points: readonly V[], fill: string, line = '#6f9b86') {
      path(c, points.map(([x, y, z]) => at(x, y, z)));
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      c.strokeStyle = line;
      c.lineWidth = 2;
      c.stroke();
    }
    function line(a: V, b: V, color = '#557b6b', width = 2) {
      path(c, [at(...a), at(...b)]);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    function block(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, fill: string) {
      const side = x0 > 0 ? x0 : x1;
      face([[side, y0, z0], [side, y1, z0], [side, y1, z1], [side, y0, z1]], '#1a2b25');
      face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], '#547565');
      face([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], fill);
    }

    c.fillStyle = '#09120f';
    c.fillRect(0, 0, w, h);

    if (view === 'tunnel') {
      for (const z of [2.6, 3.4, 4.5, 6, 8, 11, 15, 21]) {
        const [cx, cy] = at(0, 1.5, z);
        c.strokeStyle = z < 7 ? '#638a78' : '#38574a';
        c.lineWidth = Math.max(2, 34 / z);
        c.beginPath();
        c.arc(cx, cy, f * 2.6 / z, Math.PI * 0.82, Math.PI * 2.18);
        c.stroke();
        // One lamp to a ring, always the same wall.
        const [lx, ly] = at(-2.25, 2.3, z);
        c.fillStyle = '#c4d8b0';
        c.fillRect(lx, ly, Math.max(2, 70 / z), Math.max(1, 16 / z));
      }
      for (let z = 2.2; z < 24; z *= 1.14) line([-1.15, 0, z], [1.15, 0, z], '#3c5a4d', Math.max(1, 16 / z));
      for (const x of [-0.75, 0.75]) line([x, 0.08, 1.8], [x, 0.08, 40], '#9cc0a9', 4);
      line([-1.8, 0, 1.8], [-1.8, 0, 40]);
      line([1.8, 0, 1.8], [1.8, 0, 40]);
    } else {
      const end = view === 'dispatch' ? 10 : 17;
      const edge = view === 'platform' ? 0.9 : 3.2;
      face([[-3.2, 0, 1.8], [edge, 0, 1.8], [edge, 0, end], [-3.2, 0, end]], '#24382f');
      face([[-3.2, 0, 1.8], [-3.2, 3.6, 1.8], [-3.2, 3.6, end], [-3.2, 0, end]], '#172720');
      face([[3.2, 0, 1.8], [3.2, 3.6, 1.8], [3.2, 3.6, end], [3.2, 0, end]], '#14231d');
      face([[-3.2, 0, end], [3.2, 0, end], [3.2, 3.6, end], [-3.2, 3.6, end]], '#1f3129');
      for (const z of [2.4, 3.1, 4, 5.2, 6.8, 9, 12, 15]) {
        if (z >= end) continue;
        line([-3.2, 0, z], [edge, 0, z]);
        line([-3.2, 0, z], [-3.2, 3.6, z]);
        line([3.2, 0, z], [3.2, 3.6, z]);
        line([-0.7, 3.6, z], [0.7, 3.6, z], '#d3e6c4', Math.max(2, 28 / z));
      }
      for (const x of [-2, -1, 0]) line([x, 0, 1.8], [x, 0, end], '#3a5a4b');
    }

    if (view === 'concourse') {
      for (const z of [11, 7.5, 4.8]) {
        for (const x of [-2.3, 2]) block(x, x + 0.3, 0, 3.6, z, z + 0.3, '#345044');
      }
      for (const z of [9, 6]) block(-1.9, -0.7, 0.3, 0.55, z, z + 0.45, '#41604f');
      face([[-1.2, 0, 17], [1.2, 0, 17], [1.2, 2.5, 17], [-1.2, 2.5, 17]], '#0a1511');
      face([[-1, 2.75, 12], [1, 2.75, 12], [1, 3.25, 12], [-1, 3.25, 12]], '#86a78f');
    } else if (view === 'dispatch') {
      face([[-1.8, 0, 9.9], [1.8, 0, 9.9], [1.8, 2.7, 9.9], [-1.8, 2.7, 9.9]], '#385246', '#a9c8b0');
      for (let y = 0.25; y < 2.7; y += 0.25) line([-1.8, y, 9.9], [1.8, y, 9.9], '#15241e', 4);
      for (let x = -1.8; x < 1.7; x += 0.6) line([x, 0, 9.85], [x + 0.3, 0.3, 9.85], '#c9d9a8', 7);
      const [sx, sy] = at(0, 3.15, 9.8);
      caption(c, 'DISPATCH · SEALED', sx, sy, 27, '#cfe6c8');
      block(1.4, 2.9, 0, 1, 4.5, 5.6, '#31493e');
      block(-2.9, -2, 0, 0.8, 6, 7, '#3b5749');
      block(-2.75, -2.15, 0.8, 1.4, 6.2, 6.8, '#48685a');
    } else if (view === 'platform') {
      face([[0.9, -0.8, 1.8], [3.2, -0.8, 1.8], [3.2, -0.8, 17], [0.9, -0.8, 17]], '#060d0a', '#1f342a');
      for (const x of [1.5, 2.5]) line([x, -0.7, 1.8], [x, -0.7, 17], '#88ab96', 4);
      line([0.9, 0.02, 1.8], [0.9, 0.02, 17], '#e0e2a4', 7);
      face([[-3.18, 0, 5], [-3.18, 2.4, 5], [-3.18, 2.4, 6.4], [-3.18, 0, 6.4]], '#4a6a59', '#b0ccb4');
      line([-3.17, 0, 5.7], [-3.17, 2.4, 5.7], '#101c17', 4);
      face([[-1.8, 2.3, 8], [0.4, 2.3, 8], [0.4, 3.1, 8], [-1.8, 3.1, 8]], '#08120e', '#a9c8b0');
      for (const y of [2.5, 2.7, 2.9]) line([-1.6, y, 8], [0.2, y, 8], '#8fb59c', 3);
      line([-0.7, 3.1, 8], [-0.7, 3.6, 8]);
      block(-2.1, -0.8, 0.35, 0.5, 4.6, 5, '#486857');
      block(-0.55, 0.05, 0, 0.5, 4.3, 4.55, '#577864');
      block(-1.25, -1.13, 0.5, 0.66, 4.65, 4.75, '#a4bfa8');
    }

    const rng = new Rng(view);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = rng.next() < 0.5 ? '#bfe3c81c' : '#0000003c';
      c.fillRect(rng.next() * w, rng.next() * h, 2, 2);
    }
    caption(c, `CAM 0${index}`, 30, 36, 34, '#e0f2da', 'left');
    caption(c, 'LIVE', w - 30, 36, 34, '#e0f2da', 'right');
  };
}

function cctv(root: THREE.Group, p: Parts) {
  const t = tools(root, p);
  const s = p.s;

  // Desk, end cabinets and frame.
  t.box(s.paint, 0, 0.78, 0, 3, 0.08, 1.15);
  t.pipe(s.gasket, 0, 0.8, 0.548, 0.027, 3, 'x');
  t.box(s.steel, 0, 0.738, 0.5, 2.9, 0.012, 0.09);
  t.wear('chips', 0, 0.779, 0.5755, 2.9, 0.07);
  for (const x of [-1.12, 1.12]) {
    t.box(s.paint, x, 0.42, -0.06, 0.6, 0.64, 0.82);
    for (const y of [0.615, 0.42, 0.225]) {
      t.slab(s.paint, x, y, 0.36, 0.53, 0.175, 0.022, 0.015);
      t.pipe(s.steel, x, y + 0.04, 0.4, 0.01, 0.18, 'x');
      for (const dx of [-0.08, 0.08]) t.pipe(s.steel, x + dx, y + 0.04, 0.385, 0.007, 0.03, 'z', 6);
      t.wear('smudge', x, y + 0.02, 0.373, 0.3, 0.14);
    }
    t.wear('chips', x, 0.42, 0.374, 0.58, 0.62);
  }
  for (const x of [-1.43, 1.43]) for (const z of [-0.47, 0.47]) t.leg(x, z, 0.74);
  for (const x of [-0.8, 0.8]) t.leg(x, -0.47, 0.74);
  t.pipe(s.steel, 0, 0.18, -0.2, 0.022, 1.64, 'x');
  t.box(s.dark, 0, 0.47, -0.46, 1.62, 0.46, 0.025);
  t.vents(-0.4, 0.62, -0.445, 0.4, 6, 0.05);
  t.trunk(0.45, 0, 0.74, -0.51);
  t.cable([[0.45, 0.5, -0.47], [0.18, 0.25, -0.4], [-0.4, 0.34, -0.42], [-0.9, 0.7, -0.5]], 0.014);
  t.cable([[0.45, 0.66, -0.47], [0.7, 0.42, -0.42], [1.1, 0.73, -0.5]], 0.012);

  // Four picture tubes, the outer pair turned in towards the chair.
  const screens: readonly (readonly [number, number, View, string])[] = [
    [-1.165, 0.14, 'concourse', 'CAM 1 · CONCOURSE'],
    [-0.585, 0, 'dispatch', 'CAM 2 · DISPATCH'],
    [0.585, 0, 'platform', 'CAM 3 · PLATFORM'],
    [1.165, -0.14, 'tunnel', 'CAM 4 · TUNNEL MOUTH'],
  ];
  screens.forEach(([x, turn, view, name], i) => {
    const crt = assembly(root, p, `crt-${i + 1}`, x, 1.25, -0.04);
    crt.group.rotation.y = turn;
    crt.slab(s.paint, 0, 0, -0.18, 0.57, 0.48, 0.36, 0.065);
    crt.slab(s.dark, 0, 0.01, -0.39, 0.37, 0.31, 0.08, 0.08);
    crt.slab(s.gasket, 0, 0.035, 0.006, 0.49, 0.37, 0.018, 0.055);
    crt.screen(0, 0.035, 0.018, 0.43, 0.31, feed(view, i + 1), 0.014).name = `feed-${i + 1}`;
    crt.plate([name], -0.04, -0.194, 0.003, 0.34, 0.047);
    crt.knob(0.205, -0.194, 0, 0.018, i);
    crt.screws(0, 0, 0.002, 0.525, 0.432);
    crt.wear('chips', 0, 0, 0.0025, 0.55, 0.46);
    for (let n = 0; n < 6; n++) crt.box(s.gasket, -0.15 + n * 0.06, 0.2405, -0.2, 0.022, 0.004, 0.18);
    crt.pipe(s.dark, 0, -0.29, -0.18, 0.05, 0.12, 'y');
    crt.slab(s.dark, 0, -0.394, -0.18, 0.3, 0.075, 0.24, 0.025);
  });

  // Centre pod: lift charge, grip and feed selector.
  t.slab(s.paint, 0, 1.27, -0.14, 0.53, 0.9, 0.26, 0.055);
  t.plate(['SURVEILLANCE', 'ARRIVAL RELAY'], 0, 1.645, -0.008, 0.42, 0.095, 'dark');
  t.plate(['LIFT CHARGE · 1 TRIP'], 0, 1.555, -0.008, 0.42, 0.048);
  t.slab(s.gasket, 0, 1.49, -0.008, 0.43, 0.064, 0.012, 0.008);
  for (let i = 0; i < 8; i++) {
    t.box(i < 2 ? s.amber : p.lampOff, -0.175 + i * 0.05, 1.49, 0.002, 0.036, 0.042, 0.008).name = `charge-cell-${i + 1}`;
  }
  t.plate(['ONE PERSON · NO RETURN'], 0, 1.423, -0.008, 0.42, 0.036, 'red');
  t.grip(-0.01, 'SELECT FEED');
  const dial = canvasMap(512, 512, (c) => {
    c.fillStyle = '#cfc3a0';
    c.fillRect(0, 0, 512, 512);
    scuff(c, 512, 512, 'selector');
    [1, 2, 3, 4].forEach((n, i) => {
      const a = -Math.PI * 0.82 + i * Math.PI * 0.213;
      caption(c, String(n), 256 + Math.cos(a) * 190, 256 + Math.sin(a) * 190, 72, '#181a16');
    });
    caption(c, 'FEED', 256, 450, 58, '#181a16');
  });
  t.put(new THREE.CircleGeometry(0.11, 40), printed(dial), 0, 1.055, -0.008);
  const selector = assembly(root, p, 'feed-selector', 0, 1.055, -0.008);
  selector.knob(0, 0, 0, 0.042, -0.99);
  for (let i = 0; i < 4; i++) {
    const x = -0.15 + i * 0.1;
    t.slab(p.ivory, x, 0.9, -0.002, 0.07, 0.05, 0.026, 0.01);
    t.lamp(i === 0 ? s.amber : p.lampOff, x, 0.945, -0.012, 0.01).name = `feed-lamp-${i + 1}`;
  }
  t.screws(0, 1.27, -0.008, 0.48, 0.85);
  t.cage(0, 1.84, -0.19, 0.55);

  // Keyboard deck: local +Z is up.
  const deck = assembly(root, p, 'key-deck', 0, 0.858, 0.24);
  deck.group.rotation.x = -Math.PI / 2 + 0.14;
  deck.slab(s.dark, 0, 0, 0, 1.05, 0.31, 0.05, 0.04);
  for (let i = 0; i < 10; i++) {
    deck.rocker(i % 4 === 0 ? p.red : p.ivory, -0.43 + i * 0.075, 0.045, 0.024, i % 3 === 0);
  }
  for (let i = 0; i < 3; i++) deck.knob(0.36 + i * 0.065, 0.045, 0.025, 0.02, i - 1);
  deck.plate(['PAN · TILT · HOLD · RELAY'], -0.1, -0.08, 0.027, 0.72, 0.048, 'dark');
  deck.wear('smudge', -0.1, 0.03, 0.043, 0.7, 0.18);

  // What was left on the desk: a mug, a notebook and a pencil.
  t.pipe(p.ivory, 1.03, 0.875, 0.27, 0.047, 0.11, 'y', 24);
  t.pipe(p.bakelite, 1.03, 0.931, 0.27, 0.039, 0.003, 'y', 24);
  t.put(new THREE.TorusGeometry(0.031, 0.008, 8, 20), p.ivory, 1.08, 0.877, 0.27);
  const book = assembly(root, p, 'notebook', -0.94, 0.821, 0.27);
  book.group.rotation.y = 0.16;
  book.box(p.red, 0, 0.008, 0, 0.3, 0.016, 0.23);
  const pages = canvasMap(512, 384, (c) => {
    c.fillStyle = '#dbd3b9';
    c.fillRect(0, 0, 512, 384);
    scuff(c, 512, 384, 'pages');
    c.fillStyle = '#8c806366';
    c.fillRect(253, 0, 6, 384);
    const rng = new Rng('names');
    c.strokeStyle = '#27324a';
    c.lineWidth = 2.5;
    for (let row = 0; row < 9; row++) {
      path(c, Array.from({ length: 18 }, (_, i) => [34 + i * 9, 48 + row * 34 + (rng.next() - 0.5) * 11] as const));
      c.stroke();
    }
  });
  book.card(printed(pages, 0.05), 0, 0.0175, 0, 0.28, 0.21).rotation.x = -Math.PI / 2;
  t.strut(s.ochre, [-0.76, 0.828, 0.2], [-0.68, 0.828, 0.35], 0.006);
}

function lift(root: THREE.Group, p: Parts) {
  const t = tools(root, p);
  const s = p.s;
  const grain = canvasMap(256, 1024, (c) => {
    c.fillStyle = '#5a321c';
    c.fillRect(0, 0, 256, 1024);
    const rng = new Rng('walnut');
    for (let i = 0; i < 210; i++) {
      const x = rng.next() * 256;
      const sway = (rng.next() - 0.5) * 34;
      c.strokeStyle = rng.next() < 0.6 ? '#2a130a70' : '#9a623855';
      c.lineWidth = 0.5 + rng.next() * 2.5;
      c.beginPath();
      c.moveTo(x, 0);
      c.quadraticCurveTo(x + sway, 512, x - sway * 0.4, 1024);
      c.stroke();
    }
  });
  const brushed = canvasMap(512, 512, (c) => {
    c.fillStyle = '#aaa9a2';
    c.fillRect(0, 0, 512, 512);
    const rng = new Rng('brushed');
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = rng.next() < 0.5 ? '#ffffff20' : '#30302a26';
      c.fillRect(rng.next() * 512 - 90, rng.next() * 512, 30 + rng.next() * 180, 1);
    }
  });
  const wood = new THREE.MeshStandardMaterial({ map: grain, roughness: 0.34, metalness: 0.05 });
  const metal = new THREE.MeshStandardMaterial({ map: brushed, roughness: 0.34, metalness: 0.75 });

  t.slab(wood, 0, 1.34, -0.062, 0.56, 1.36, 0.076, 0.03);
  for (const x of [-0.255, 0.255]) t.pipe(wood, x, 1.34, -0.028, 0.014, 1.29, 'y');
  for (const y of [0.695, 1.985]) t.pipe(wood, 0, y, -0.028, 0.018, 0.53, 'x');
  t.slab(metal, 0, 1.355, -0.011, 0.43, 1.02, 0.028, 0.025);
  t.screws(0, 1.355, 0.005, 0.39, 0.98);
  t.plate(['DIRECTOR · ONE PERSON'], 0, 1.93, -0.022, 0.43, 0.062, 'brass');

  t.slab(s.gasket, 0, 1.73, 0.01, 0.3, 0.16, 0.018, 0.022);
  t.screen(0, 1.73, 0.022, 0.27, 0.13, (c, w, h) => {
    graticule(c, w, h);
    caption(c, 'PRIVATE LIFT', w / 2, h * 0.25, 62, '#ffc56a');
    caption(c, '▼ ARRIVAL', w / 2, h * 0.67, 92, '#ffc56a');
  }, 0.004);
  t.lamp(s.amber, -0.13, 1.55, 0.002, 0.024).name = 'pilot';
  t.plate(['BATTERY'], -0.13, 1.493, 0.005, 0.12, 0.033, 'dark');
  t.toggle(0.02, 1.55, 0.003, false);
  t.lamp(p.lampOff, 0.13, 1.55, 0.002, 0.024).name = 'door-lamp';
  t.plate(['DOORS'], 0.13, 1.493, 0.005, 0.11, 0.033, 'dark');
  t.grip(0.005, 'DESCEND');

  const notice = assembly(root, p, 'emergency-notice', 0.008, 1.035, 0.008);
  notice.group.rotation.z = -0.085;
  notice.slab(p.brass, 0, 0, 0, 0.35, 0.22, 0.009, 0.008);
  notice.plate(['IN AN EMERGENCY', 'REMAIN SEATED', 'ONE OCCUPANT ONLY', 'DO NOT FORCE DOORS'], 0, 0, 0.006, 0.33, 0.2, 'paper');
  notice.screws(0, 0, 0.009, 0.33, 0.2);

  for (const x of [-0.13, 0.13]) t.pipe(p.brass, x, 0.89, 0.008, 0.012, 0.012, 'z', 8);
  t.vents(0, 0.89, 0.005, 0.18, 2, 0.022);
  t.wear('smudge', 0.04, 1.34, 0.0062, 0.36, 0.45);
  t.trunk(0.14, 0, 0.665, -0.062, 0.08, 0.06);
  t.cable([[-0.15, 0.67, -0.06], [-0.18, 0.42, -0.05], [-0.04, 0.2, -0.07], [0.12, 0.14, -0.06]], 0.009);
}

function batch(root: THREE.Group, p: Parts) {
  const t = tools(root, p);
  const s = p.s;

  // Freight counter.
  t.box(s.steel, 0, 0.81, 0, 2.4, 0.06, 0.95);
  t.pipe(s.gasket, 0, 0.81, 0.47, 0.03, 2.4, 'x');
  t.box(s.paint, 0, 0.72, 0.4, 2.3, 0.11, 0.05);
  t.wear('chips', 0, 0.72, 0.4265, 2.28, 0.1);
  for (const x of [-1.14, 1.14]) for (const z of [-0.43, 0.4]) t.leg(x, z, 0.78);
  t.box(s.dark, 0, 0.23, -0.05, 2.28, 0.035, 0.78);
  for (const [x, w, h] of [[-0.72, 0.56, 0.34], [-0.1, 0.44, 0.24], [0.72, 0.68, 0.4]] as const) {
    t.slab(s.paint, x, 0.248 + h / 2, -0.05, w, h, 0.6, 0.035);
    for (const dx of [-w * 0.3, w * 0.3]) t.box(s.dark, x + dx, 0.248 + h / 2, 0.255, 0.04, h - 0.04, 0.012);
    t.plate(['FREIGHT'], x, 0.248 + h * 0.6, 0.252, w * 0.34, 0.06, 'paper');
  }

  // Back gantry and station sign.
  for (const x of [-1.15, 1.15]) t.box(s.dark, x, 1.36, -0.44, 0.07, 1.05, 0.07);
  t.box(s.dark, 0, 1.89, -0.44, 2.37, 0.18, 0.08);
  t.plate(['DISPATCH'], 0, 1.89, -0.397, 1.05, 0.14, 'dark');
  t.cage(-0.83, 1.89, -0.4, 0.5);
  t.cage(0.83, 1.89, -0.4, 0.5);
  // Pigeonholes of waybills.
  t.box(s.dark, -0.62, 1.53, -0.45, 0.82, 0.4, 0.025);
  for (const y of [1.33, 1.53, 1.73]) t.box(s.paint, -0.62, y, -0.39, 0.84, 0.018, 0.13);
  for (let i = 0; i <= 4; i++) t.box(s.paint, -1.03 + i * 0.205, 1.53, -0.39, 0.016, 0.4, 0.13);
  const rng = new Rng('waybills');
  for (let i = 0; i < 8; i++) {
    const tall = 0.08 + rng.next() * 0.07;
    const sheet = t.box(p.ivory, -0.93 + (i % 4) * 0.205, (i < 4 ? 1.339 : 1.539) + tall / 2, -0.38, 0.11, tall, 0.012);
    sheet.rotation.z = (rng.next() - 0.5) * 0.12;
  }

  // Open instrument case holding the vial.
  t.slab(s.dark, 0, 0.885, -0.02, 0.52, 0.09, 0.34, 0.025);
  t.box(s.gasket, 0, 0.933, -0.02, 0.45, 0.012, 0.27);
  t.slab(s.paint, 0, 1.175, -0.17, 0.52, 0.49, 0.04, 0.035);
  t.box(s.gasket, 0, 1.12, -0.146, 0.4, 0.3, 0.008);
  for (const x of [-0.235, 0.235]) {
    t.pipe(s.steel, x, 1.12, 0.11, 0.012, 0.38, 'y');
    t.box(s.steel, x, 1.31, -0.02, 0.022, 0.022, 0.27);
    t.box(s.steel, x * 0.78, 0.895, 0.155, 0.05, 0.035, 0.012);
  }
  t.pipe(s.steel, 0, 1.3, 0.11, 0.012, 0.47, 'x');
  t.plate(['B-47 SERIES · COLD CHAIN'], 0, 0.875, 0.153, 0.27, 0.042, 'brass');
  const halo = canvasMap(256, 256, (c) => {
    const fade = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    fade.addColorStop(0, 'rgba(70,130,255,.85)');
    fade.addColorStop(0.45, 'rgba(30,80,230,.3)');
    fade.addColorStop(1, 'rgba(20,60,200,0)');
    c.fillStyle = fade;
    c.fillRect(0, 0, 256, 256);
  });
  t.card(new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 1.04, -0.14, 0.3, 0.32);

  const vial = assembly(root, p, 'vial', 0, 0.939, 0.01);
  const cobalt = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x1c5cff).multiplyScalar(2.6) });
  vial.pipe(s.steel, 0, 0.011, 0, 0.047, 0.022, 'y', 24);
  vial.pipe(cobalt, 0, 0.086, 0, 0.031, 0.126, 'y', 24);
  vial.pipe(p.glass, 0, 0.098, 0, 0.038, 0.154, 'y', 24);
  vial.pipe(s.steel, 0, 0.184, 0, 0.041, 0.024, 'y', 24);
  vial.pipe(p.bakelite, 0, 0.202, 0, 0.026, 0.014, 'y', 12);
  const wrap = canvasMap(512, 288, (c, w, h) => {
    c.fillStyle = '#e1d9be';
    c.fillRect(0, 0, w, h);
    caption(c, 'BATCH 47', w / 2, 58, 82, '#101820');
    caption(c, 'VOSS', w / 2, 130, 54, '#101820');
    caption(c, 'KEEP UPRIGHT.', w / 2, 194, 50, '#8a2118');
    caption(c, 'KEEP COLD.', w / 2, 248, 50, '#8a2118');
  });
  vial.put(new THREE.CylinderGeometry(0.039, 0.039, 0.07, 24, 1, true, -1.15, 2.3), printed(wrap, 0.25), 0, 0.062, 0);

  t.grip(0.12, 'TAKE VIAL', 1.392);

  // Large copy of the label, leaning where it can be read from the doorway.
  const sign = assembly(root, p, 'batch-label', 0.49, 0.975, 0.22);
  sign.group.rotation.x = -0.22;
  sign.slab(s.dark, 0, 0, 0, 0.4, 0.27, 0.02, 0.015);
  sign.plate(['BATCH 47', 'VOSS', 'KEEP UPRIGHT. KEEP COLD.'], 0, 0, 0.012, 0.38, 0.25, 'paper');

  // Josh's provisional badge. The photograph field is empty.
  const badge = assembly(root, p, 'badge', -0.46, 0.943, 0.23);
  badge.group.rotation.set(-0.3, 0.14, 0);
  const face = canvasMap(512, 704, (c, w, h) => {
    c.fillStyle = '#e4ddc6';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#d89c2e';
    c.fillRect(0, 0, w, 150);
    caption(c, 'THALASSA', w / 2, 52, 66, '#17130a');
    caption(c, 'PROVISIONAL', w / 2, 116, 62, '#17130a');
    c.fillStyle = '#c9c6b8';
    c.fillRect(136, 180, 240, 300);
    c.strokeStyle = '#4a4a42';
    c.lineWidth = 6;
    c.strokeRect(136, 180, 240, 300);
    caption(c, 'J. BURRILL', w / 2, 552, 70, '#1a1c19');
    caption(c, 'DISPATCH ACCESS', w / 2, 630, 40, '#1a1c19');
    scuff(c, w, 160, 'badge');
  });
  badge.slab(p.ivory, 0, 0, 0, 0.15, 0.204, 0.01, 0.01);
  badge.card(printed(face, 0.18), 0, 0, 0.0065, 0.14, 0.193);
  badge.box(s.steel, 0, 0.108, 0, 0.038, 0.022, 0.012);
  t.cable([[-0.46, 1.042, 0.195], [-0.5, 1.0, 0.11], [-0.62, 0.848, 0.13], [-0.56, 0.848, 0.31], [-0.42, 0.848, 0.33]], 0.006, p.red);

  // Records terminal.
  const terminal = assembly(root, p, 'records', 0.83, 1.135, -0.15);
  terminal.group.rotation.y = -0.18;
  terminal.slab(p.ivory, 0, 0, -0.09, 0.52, 0.42, 0.22, 0.05);
  terminal.slab(s.gasket, 0, 0.02, 0.027, 0.45, 0.32, 0.016, 0.035);
  terminal.screen(0, 0.02, 0.038, 0.41, 0.28, (c, w, h) => {
    graticule(c, w, h);
    caption(c, 'DISPATCH RECORDS', 34, 56, 46, '#b7ffd0', 'left');
    caption(c, 'BATCH 47 · VOSS', 34, 160, 54, '#b7ffd0', 'left');
    caption(c, 'B-47 / C-04', 34, 250, 54, '#ffc56a', 'left');
    caption(c, 'THERMAL STABILISATION', 34, 335, 46, '#ffc56a', 'left');
    caption(c, 'KEEP UPRIGHT · COLD', 34, 440, 40, '#b7ffd0', 'left');
  });
  terminal.plate(['RECORDS'], 0, -0.172, 0.022, 0.24, 0.04, 'dark');
  t.slab(s.dark, 0.83, 0.882, -0.22, 0.28, 0.085, 0.24, 0.02);

  // Cold store flask with its coil.
  t.pipe(s.bone, -0.91, 1.095, -0.17, 0.16, 0.47, 'y', 28);
  t.pipe(s.dark, -0.91, 0.852, -0.17, 0.18, 0.035, 'y', 28);
  t.pipe(s.steel, -0.91, 1.345, -0.17, 0.17, 0.035, 'y', 28);
  t.pipe(p.brass, -0.91, 1.39, -0.17, 0.035, 0.07, 'y', 10);
  for (let i = 0; i < 6; i++) {
    t.put(new THREE.TorusGeometry(0.166, 0.01, 8, 32), p.brass, -0.91, 0.91 + i * 0.038, -0.17).rotation.x = Math.PI / 2;
  }
  t.plate(['COLD STORE'], -0.91, 1.22, -0.005, 0.22, 0.065);
  t.cable([[-0.91, 1.42, -0.17], [-0.78, 1.46, -0.3], [-0.5, 1.12, -0.33], [-0.27, 0.9, -0.16]], 0.012);
  t.trunk(-0.28, 0, 0.78, -0.42);
  t.wear('smudge', 0, 0.8415, 0.3, 0.7, 0.001).rotation.x = -Math.PI / 2;
}

/** SL07 uses the original CRT. Only redraw when a track marker changes. */
export function trainDisplay(room: THREE.Group) {
  const screen = room.getObjectByName('train-route') as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  const map = screen.material.map!;
  const { width, height } = map.image as HTMLCanvasElement;
  const c = (map.image as HTMLCanvasElement).getContext('2d')!;
  const route = c.getImageData(0, 0, width, height);
  let last = -1;
  return (remaining: number) => {
    if (remaining === last) return;
    last = remaining;
    if (remaining < 0) c.putImageData(route, 0, 0);
    else {
      graticule(c, width, height);
      caption(c, 'ENGINEERING TRANSIT   /   CAR B', 384, 47, 30, '#d1ddce');
      caption(c, remaining ? 'SOUTHBOUND' : 'KESSLER DEEP', 384, 128, 62, '#ffc056');
      caption(c, remaining ? 'KD  /  0' + remaining : 'SURVEY & EXCAVATION', 384, 213, 34, '#80f2b4');
      c.fillStyle = 'rgba(0,0,0,.28)';
      for (let y = 0; y < height; y += 4) c.fillRect(0, y, width, 1);
    }
    map.needsUpdate = true;
  };
}

function train(root: THREE.Group, p: Parts) {
  const t = tools(root, p);
  const s = p.s;
  t.slab(s.paint, 0, 1.5, -0.065, 1.8, 1.28, 0.07, 0.09);
  t.screws(0, 1.5, -0.028, 1.7, 1.18);
  t.wear('chips', 0, 1.5, -0.0285, 1.76, 1.24);
  t.slab(s.dark, 0, 1.69, -0.012, 1.66, 0.62, 0.036, 0.06);
  t.slab(s.gasket, 0, 1.69, 0.006, 1.57, 0.555, 0.012, 0.045);
  t.screen(0, 1.69, 0.015, 1.52, 0.52, (c, w, h) => {
    graticule(c, w, h);
    const green = '#80f2b4';
    const amber = '#ffc056';
    caption(c, 'SOUTH LINE · ROUTE DIAGRAM', 30, 30, 28, green, 'left');
    trace(c, [[64, 82], [190, 82], [312, 82], [388, 82], [468, 160], [552, 160]], green, 6);
    trace(c, [[552, 160], [610, 184], [632, 214], [610, 238], [566, 236]], green, 6);
    c.setLineDash([12, 11]);
    trace(c, [[566, 236], [480, 228], [350, 228], [190, 228]], amber, 4);
    c.setLineDash([]);
    for (const [x, y] of [[64, 82], [190, 82], [312, 82], [388, 82], [552, 160]] as const) {
      c.fillStyle = '#071511';
      c.strokeStyle = green;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(x, y, 10, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    caption(c, 'DEPARTURE', 74, 116, 21, green);
    caption(c, 'ARRIVAL', 194, 56, 21, green);
    caption(c, 'TRACK MAINT.', 298, 116, 21, green);
    caption(c, 'W12 GATE', 418, 56, 21, amber);
    caption(c, 'RESEARCH WING', 574, 128, 21, green);
    caption(c, 'SUB DOCK', 686, 214, 21, green);
    caption(c, 'NO DATA', 138, 228, 26, amber);
  }, 0.008).name = 'train-route';
  t.plate(['SOUTH LINE'], 0, 2.07, -0.025, 0.86, 0.105, 'dark');
  for (const x of [-0.59, 0.59]) t.pipe(s.steel, x, 2.07, -0.02, 0.022, 0.022, 'z', 6);

  t.grip(-0.03, 'LINE CONTROL');

  // Signal keys on the left, announcement speaker on the right.
  t.slab(s.dark, -0.48, 1.255, -0.02, 0.5, 0.22, 0.025, 0.025);
  ['RUN', 'HOLD', 'DOORS', 'GATE'].forEach((name, i) => {
    const x = -0.65 + i * 0.113;
    t.lamp(i === 1 ? s.amber : p.lampOff, x, 1.33, -0.009, 0.015).name = `line-lamp-${i + 1}`;
    t.rocker(i === 1 ? p.red : p.ivory, x, 1.253, -0.008, i === 1);
    t.plate([name], x, 1.18, -0.006, 0.1, 0.032);
  });
  t.wear('smudge', -0.48, 1.25, 0.022, 0.42, 0.14);
  t.slab(s.dark, 0.46, 1.255, -0.02, 0.44, 0.22, 0.025, 0.1);
  for (let i = 0; i < 7; i++) t.pipe(s.steel, 0.46, 1.183 + i * 0.024, -0.004, 0.005, 0.34, 'x', 8);

  t.plate(['ENGINEERING TRANSIT', 'REMAIN CLEAR OF DRIVE CONTROLS'], 0, 1.01, -0.027, 0.8, 0.12);
  t.cage(-0.76, 1.03, -0.03, 0.45);
  t.cage(0.76, 1.03, -0.03, 0.45);
  for (const x of [-0.66, 0.66]) t.trunk(x, 0, 0.87, -0.067, 0.085, 0.06);
  t.cable([[-0.62, 0.72, -0.05], [-0.3, 0.55, -0.045], [0.25, 0.6, -0.055], [0.62, 0.42, -0.05]], 0.011);
}

function map(root: THREE.Group, p: Parts, manifest = false) {
  const t = tools(root, p);
  const s = p.s;

  // Splayed trestles under a plotting table.
  for (const x of [-0.84, 0.84]) {
    for (const z of [-1, 1]) {
      t.strut(s.dark, [x, 0.02, z * 0.35], [x, 0.85, z * 0.2], 0.035);
      t.box(s.gasket, x, 0.018, z * 0.35, 0.12, 0.036, 0.09);
    }
    t.pipe(s.steel, x, 0.3, 0, 0.018, 0.58, 'z');
  }
  t.pipe(s.steel, 0, 0.3, 0, 0.025, 1.68, 'x');
  t.box(s.paint, 0, 0.88, 0, 2, 0.08, 0.78);
  t.pipe(s.gasket, 0, 0.88, 0.375, 0.025, 2, 'x');
  t.wear('chips', 0, 0.88, 0.4005, 1.94, 0.07);

  const table = assembly(root, p, 'chart-table', 0, 0.973, 0.15);
  table.group.rotation.x = -Math.PI / 2 + 0.22;
  table.slab(s.dark, 0, 0, 0, 1.24, 0.43, 0.035, 0.03);
  const chart = canvasMap(1024, 340, (c, w, h) => {
    c.fillStyle = '#c9c3a9';
    c.fillRect(0, 0, w, h);
    scuff(c, w, h, 'chart');
    c.strokeStyle = '#4b626655';
    c.lineWidth = 1.5;
    for (let x = 0; x < w; x += 56) {
      path(c, [[x, 0], [x, h]]);
      c.stroke();
    }
    trace(c, [[90, 90], [330, 90], [430, 190], [700, 190], [790, 250], [920, 250]], '#203c4a', 7);
    trace(c, [[610, 190], [690, 100], [860, 100]], '#203c4a', 4);
    for (const [x, y] of [[90, 90], [430, 190], [700, 190], [920, 250], [860, 100]] as const) {
      c.fillStyle = '#8b2b1f';
      c.fillRect(x - 10, y - 10, 20, 20);
    }
    caption(c, 'STATION', 110, 48, 30, '#1a2b31');
    caption(c, 'SOUTH LINE', 440, 235, 30, '#1a2b31');
    caption(c, 'MANUAL RELEASE', 835, 295, 30, '#8b2b1f');
    caption(c, 'SUB DOCK', 870, 56, 30, '#1a2b31');
  });
  table.card(printed(chart, 0.08), 0, 0, 0.0185, 1.18, 0.39);
  for (const x of [-0.56, 0.56]) table.pipe(p.brass, x, 0.165, 0.022, 0.018, 0.008, 'z');

  // Instrument riser and the route monitor.
  t.slab(s.paint, 0, 1.16, -0.18, 1.9, 0.5, 0.2, 0.05);
  t.screws(0, 1.16, -0.078, 1.83, 0.43);
  t.slab(s.dark, 0, 1.72, -0.22, 1.22, 0.63, 0.24, 0.07);
  t.slab(s.gasket, 0, 1.73, -0.098, 1.13, 0.545, 0.016, 0.045);
  t.screen(0, 1.73, -0.087, 1.07, 0.5, (c, w, h) => {
    graticule(c, w, h);
    const amber = '#ffb54d';
    if (manifest) {
      caption(c, 'LOWER BAY   /   RECOVERY', w / 2, 46, 36, amber);
      trace(c, [[42, 86], [726, 86]], amber, 2);
      caption(c, 'MERIDIAN   →   THALASSA', w / 2, 132, 39, '#80f2b4');
      caption(c, '01   LIVE TRANSFER     B-47', w / 2, 201, 38, '#d5ebdf');
      caption(c, '00   PASSENGER BERTHS', w / 2, 257, 34, '#ff8065');
      caption(c, 'TRANSFER COMPLETE', w / 2, 320, 27, amber);
      return;
    }
    caption(c, 'MANUAL DOCKING RELEASE', w / 2, 36, 36, amber);
    trace(c, [[74, 110], [190, 110], [266, 250], [502, 250], [578, 110], [694, 110]], amber, 5);
    trace(c, [[110, 130], [172, 130], [248, 282], [520, 282], [596, 130], [658, 130]], amber, 3);
    for (const x of [74, 694]) {
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = '#80f2b4';
        c.lineWidth = 3;
        c.strokeRect(x - 14, 96 + i * 44, 28, 26);
      }
    }
    caption(c, 'HALCYON · RING 02', w / 2, 118, 28, '#80f2b4');
    caption(c, 'REMOTE INTERLOCK: NO ACCESS', w / 2, 180, 24, '#ff8065');
    caption(c, 'LOCAL RELEASE ONLY', w / 2, 222, 26, amber);
    caption(c, 'CLAMPS ENGAGED', w / 2, 325, 30, amber);
  });
  t.plate(['DOCKING ROUTE CONSOLE'], 0, 1.433, -0.094, 0.58, 0.04, 'brass');

  gauge(root, p, 'pressure-a', 'CLAMP A', -0.76, 1.24, -0.08, 0.078, 0.66);
  gauge(root, p, 'pressure-b', 'CLAMP B', -0.56, 1.24, -0.08, 0.078, 0.7);
  gauge(root, p, 'pressure-line', 'LINE', -0.36, 1.24, -0.08, 0.078, 0.42);
  for (let i = 0; i < 5; i++) t.knob(-0.74 + i * 0.095, 1.05, -0.08, 0.022, i * 0.7 - 1.4);
  for (let i = 0; i < 5; i++) t.rocker(i === 4 ? p.red : p.ivory, 0.24 + i * 0.07, 1.035, -0.08, i < 2);
  t.grip(-0.08, 'PLOT ROUTE');

  const reader = assembly(root, p, 'access-reader', 0.62, 1.245, -0.06);
  reader.slab(p.ivory, 0, 0, 0, 0.27, 0.27, 0.05, 0.035);
  reader.box(s.steel, 0, 0.005, 0.03, 0.18, 0.055, 0.012);
  reader.box(s.gasket, 0, 0.005, 0.038, 0.14, 0.013, 0.006);
  reader.lamp(s.amber, -0.07, 0.078, 0.022, 0.013).name = 'access-lamp';
  reader.lamp(p.lampOff, 0.07, 0.078, 0.022, 0.013).name = 'access-ok-lamp';
  reader.plate(['FULL-ACCESS', 'CARD'], 0, -0.078, 0.027, 0.22, 0.07, 'dark');
  reader.wear('smudge', 0, 0, 0.0285, 0.24, 0.2);

  // Throw lever (dark handled; ochre is kept for the interact grip).
  t.pipe(s.steel, -0.8, 0.93, 0.17, 0.09, 0.14, 'x', 24);
  for (const x of [-0.855, -0.745]) t.pipe(s.dark, x, 0.945, 0.17, 0.105, 0.022, 'x', 24);
  t.strut(s.steel, [-0.8, 0.95, 0.17], [-0.8, 1.14, 0.29], 0.018);
  t.strut(p.red, [-0.86, 1.14, 0.29], [-0.74, 1.14, 0.29], 0.025);

  // Jointed desk lamp; its bulb is emissive only.
  t.pipe(s.dark, 0.84, 0.935, 0.15, 0.085, 0.03, 'y', 24);
  t.strut(p.brass, [0.84, 0.94, 0.15], [0.91, 1.2, 0.06], 0.012);
  t.strut(p.brass, [0.91, 1.2, 0.06], [0.75, 1.34, 0.2], 0.012);
  t.put(new THREE.SphereGeometry(0.017, 10, 8), s.steel, 0.91, 1.2, 0.06);
  t.put(new THREE.CylinderGeometry(0.035, 0.09, 0.09, 24, 1, false), s.dark, 0.73, 1.33, 0.215).rotation.z = -0.22;
  t.put(new THREE.SphereGeometry(0.034, 14, 10), s.amber, 0.72, 1.287, 0.215);

  t.trunk(0.3, 0, 0.84, -0.3);
  t.cable([[0.3, 0.6, -0.26], [0.05, 0.38, -0.2], [-0.4, 0.5, -0.27], [-0.6, 0.86, -0.3]], 0.014);
}

function radio(root: THREE.Group, p: Parts) {
  const t = tools(root, p);
  const s = p.s;

  t.slab(s.dark, 0, 0.042, 0, 0.6, 0.084, 0.32, 0.025);
  for (const x of [-0.24, 0.24]) for (const z of [-0.11, 0.11]) t.pipe(s.steel, x, 0.088, z, 0.018, 0.014, 'y', 6);
  t.slab(s.paint, 0, 0.51, -0.045, 0.35, 0.87, 0.18, 0.035);
  t.wear('chips', 0, 0.51, 0.0455, 0.33, 0.84);
  t.vents(0, 0.43, 0.047, 0.2, 6, 0.04);
  t.plate(['STATION', 'INTERCOM'], 0, 0.72, 0.047, 0.26, 0.12);

  t.slab(s.paint, 0, 1.31, -0.05, 0.85, 0.78, 0.2, 0.095);
  t.screws(0, 1.31, 0.052, 0.74, 0.66);
  t.wear('chips', 0, 1.31, 0.0515, 0.81, 0.73);

  // Round loudspeaker above the panel.
  t.pipe(s.dark, 0, 1.89, -0.055, 0.225, 0.17, 'z', 40);
  t.put(new THREE.TorusGeometry(0.205, 0.022, 10, 48), s.paint, 0, 1.89, 0.032);
  t.pipe(s.gasket, 0, 1.89, 0.032, 0.188, 0.008, 'z', 40);
  for (let i = -4; i <= 4; i++) {
    const y = i * 0.038;
    t.box(s.steel, 0, 1.89 + y, 0.044, Math.sqrt(0.185 * 0.185 - y * y) * 2, 0.012, 0.012);
  }
  for (const r of [0.06, 0.12]) t.put(new THREE.TorusGeometry(r, 0.006, 6, 36), p.brass, 0, 1.89, 0.054);
  t.box(s.dark, 0, 1.69, -0.055, 0.14, 0.05, 0.12);

  t.slab(s.gasket, 0, 1.52, 0.056, 0.39, 0.22, 0.016, 0.035);
  t.screen(0, 1.52, 0.067, 0.35, 0.185, (c, w, h) => {
    graticule(c, w, h);
    caption(c, 'RELAY · OPEN MIC', w / 2, 46, 40, '#b7ffd0');
    const points = Array.from({ length: 160 }, (_, i) => {
      const x = i / 159;
      const swell = Math.exp(-(((x - 0.45) * 5) ** 2));
      return [30 + x * (w - 60), h * 0.6 + Math.sin(i * 0.82) * (6 + swell * h * 0.23)] as const;
    });
    trace(c, points, '#80f2b4', 4);
  }, 0.006);
  t.grip(0.05, 'PRESS TO TALK');

  // Handset in its cradle, with a coiled lead.
  t.slab(s.dark, -0.3, 1.27, 0.057, 0.13, 0.38, 0.018, 0.035);
  for (const y of [1.385, 1.155]) {
    t.box(s.steel, -0.3, y - 0.045, 0.085, 0.075, 0.016, 0.05);
    t.pipe(p.bakelite, -0.3, y, 0.09, 0.047, 0.044, 'z', 24);
    t.pipe(s.steel, -0.3, y, 0.1145, 0.025, 0.006, 'z', 20);
  }
  t.cable([[-0.3, 1.385, 0.095], [-0.3, 1.34, 0.136], [-0.3, 1.27, 0.142], [-0.3, 1.2, 0.136], [-0.3, 1.155, 0.095]], 0.022, p.bakelite);
  const coil: V[] = [];
  for (let i = 0; i <= 120; i++) {
    const u = i / 120;
    const a = i * Math.PI / 4;
    coil.push([
      -0.3 + u * 0.14 + Math.cos(a) * 0.016,
      1.11 - Math.sin(u * Math.PI) * 0.13 - u * 0.1 + Math.sin(a) * 0.016,
      0.085 - u * 0.025 + Math.sin(a) * 0.006,
    ]);
  }
  t.cable(coil, 0.0045, p.bakelite);

  // Gooseneck microphone.
  t.pipe(s.steel, 0.3, 1.11, 0.062, 0.042, 0.026, 'z', 18);
  t.cable([[0.3, 1.11, 0.07], [0.31, 1.18, 0.115], [0.29, 1.3, 0.11], [0.235, 1.38, 0.095], [0.215, 1.43, 0.115]], 0.011, s.steel);
  t.pipe(p.bakelite, 0.205, 1.45, 0.127, 0.03, 0.06, 'z', 18).rotation.y = -0.2;
  for (const dz of [-0.008, 0.008, 0.024]) {
    t.put(new THREE.TorusGeometry(0.031, 0.0035, 5, 20), s.steel, 0.205 - dz * 0.2, 1.45, 0.127 + dz);
  }

  ['LINE 1', 'LINE 2', 'SPEAKER'].forEach((name, i) => {
    const x = (i - 1) * 0.15;
    t.lamp(i === 0 ? s.amber : p.lampOff, x, 1.115, 0.05, 0.014).name = `radio-lamp-${i + 1}`;
    t.rocker(i === 2 ? p.red : p.ivory, x, 1.045, 0.05, i !== 1);
    t.plate([name], x, 0.977, 0.053, 0.11, 0.032);
  });
  t.wear('smudge', 0, 1.08, 0.09, 0.45, 0.14);

  t.box(s.dark, -0.33, 1.73, -0.11, 0.05, 0.1, 0.03);
  t.cage(-0.33, 1.84, -0.11, 0.5);
  t.trunk(0.1, 0.08, 0.95, -0.135, 0.08, 0.05);
  t.cable([[-0.22, 0.93, -0.08], [-0.24, 0.62, -0.1], [-0.18, 0.3, -0.12], [-0.12, 0.09, -0.11]], 0.012);
}

function wheel(root: THREE.Group, p: Parts, name: string, x: number, y: number, z: number, r: number) {
  const w = assembly(root, p, name, x, y, z);
  w.put(new THREE.TorusGeometry(r, r * 0.11, 10, 48), p.red, 0, 0, 0);
  for (let i = 0; i < 3; i++) {
    w.pipe(p.red, 0, 0, 0, r * 0.055, r * 1.96, 'x', 8).rotation.z = Math.PI / 6 + i * Math.PI / 3;
  }
  w.pipe(s_hub(p), 0, 0, 0.012, r * 0.23, 0.055, 'z', 20);
  w.pipe(p.brass, 0, 0, 0.046, r * 0.09, 0.016, 'z', 6);
  w.wear('smudge', 0, r, r * 0.115, r, r * 0.24);
}

function s_hub(p: Parts) {
  return p.s.steel;
}

function valves(root: THREE.Group, p: Parts) {
  const t = tools(root, p);
  const s = p.s;

  for (const x of [-0.955, 0.955]) {
    t.box(s.dark, x, 1.03, -0.22, 0.09, 2.04, 0.09);
    t.box(s.dark, x, 0.025, -0.02, 0.09, 0.05, 0.66);
    t.strut(s.dark, [x, 0.05, 0.25], [x, 0.65, -0.2], 0.025);
  }
  t.slab(s.paint, 0, 1.41, -0.2, 1.9, 1.2, 0.1, 0.07);
  t.screws(0, 1.41, -0.148, 1.8, 1.1);
  t.wear('chips', 0, 1.41, -0.1485, 1.86, 1.16);
  t.plate(['PRESSURE BALANCE'], 0, 2.075, -0.17, 1.2, 0.11, 'dark');
  t.box(s.dark, 0, 2.075, -0.2, 1.28, 0.13, 0.05);

  gauge(root, p, 'gauge-left', 'SECTION A', -0.56, 1.65, -0.15, 0.285, 0.74);
  gauge(root, p, 'gauge-right', 'SECTION B', 0.56, 1.65, -0.15, 0.285, 0.24);

  t.slab(s.dark, 0, 1.69, -0.14, 0.47, 0.37, 0.03, 0.04);
  t.screen(0, 1.69, -0.12, 0.42, 0.31, (c, w, h) => {
    graticule(c, w, h);
    const green = '#80f2b4';
    caption(c, 'EQUALISE A / B', w / 2, 46, 48, green);
    trace(c, [[90, 160], [90, 410], [w - 90, 410], [w - 90, 160]], green, 8);
    trace(c, [[w / 2, 410], [w / 2, 270]], '#ffc056', 8);
    for (const x of [90, w - 90]) {
      c.strokeStyle = green;
      c.lineWidth = 5;
      c.strokeRect(x - 54, 110, 108, 130);
    }
    caption(c, 'A', 90, 175, 58, green);
    caption(c, 'B', w - 90, 175, 58, green);
    caption(c, 'P-17', w / 2, 240, 52, '#ffc056');
    caption(c, 'MATCH BOTH NEEDLES', w / 2, 500, 38, '#ffc056');
  }, 0.008);
  t.plate(['P-17 · BALLAST'], 0, 1.445, -0.147, 0.36, 0.058, 'brass');
  t.grip(-0.15, 'BALANCE');
  t.cage(-0.23, 1.02, -0.15, 0.5);
  t.cage(0.23, 1.02, -0.15, 0.5);

  // Manifold, risers, valve bodies and impulse lines.
  t.run(s.paint, [[-0.99, 0.42, -0.04], [0.99, 0.42, -0.04]], 0.095);
  for (const x of [-0.94, -0.3, 0.3, 0.94]) {
    t.pipe(s.trim, x, 0.42, -0.04, 0.132, 0.05, 'x', 24);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      t.pipe(s.steel, x, 0.42 + Math.cos(a) * 0.113, -0.04 + Math.sin(a) * 0.113, 0.011, 0.07, 'x', 6);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 0.56;
    t.run(s.paint, [[x, 0.42, -0.04], [x, 1.03, -0.04]], 0.065);
    for (const y of [0.56, 0.88]) t.pipe(s.trim, x, y, -0.04, 0.095, 0.035, 'y', 20);
    t.put(new THREE.SphereGeometry(0.115, 20, 14), s.dark, x, 1.03, -0.04);
    t.pipe(s.trim, x, 1.03, 0.065, 0.062, 0.09, 'z', 12);
    t.pipe(s.steel, x, 1.03, 0.145, 0.022, 0.11, 'z', 10);
    wheel(root, p, side < 0 ? 'wheel-left' : 'wheel-right', x, 1.03, 0.205, 0.19);
    t.run(s.paint, [[x, 1.03, -0.04], [side * 0.86, 1.03, -0.04], [side * 0.86, 0.08, -0.04]], 0.048);
    t.pipe(s.trim, side * 0.86, 0.09, -0.04, 0.085, 0.04, 'y', 18);
    t.run(p.brass, [[x, 1.14, -0.06], [x, 1.25, -0.11], [side * 0.34, 1.25, -0.11], [side * 0.34, 1.53, -0.12]], 0.011);
    t.plate([side < 0 ? 'VALVE A' : 'VALVE B'], x, 0.73, 0.03, 0.22, 0.066);
  }
  t.run(s.dark, [[-0.99, 0.66, -0.31], [0.99, 0.66, -0.31]], 0.065);
  t.run(s.dark, [[-0.12, 0.42, -0.04], [-0.12, 0.2, -0.28], [-0.12, 0, -0.28]], 0.045);
  t.trunk(0.16, 0, 0.82, -0.23);
}

function flood(root: THREE.Group, p: Parts) {
  const t = tools(root, p);
  const s = p.s;

  // Cabinet on raking gallery legs, with a guard rail.
  for (const x of [-0.89, 0.89]) {
    t.strut(s.dark, [x, 0.02, 0.33], [x, 0.89, 0.12], 0.035);
    t.strut(s.dark, [x, 0.02, -0.33], [x, 0.89, -0.14], 0.035);
    for (const z of [-0.33, 0.33]) t.box(s.gasket, x, 0.018, z, 0.14, 0.036, 0.12);
    t.strut(s.steel, [x, 0.91, 0.25], [x, 0.91, 0.38], 0.016);
  }
  t.pipe(s.steel, 0, 0.91, 0.378, 0.021, 1.98, 'x');
  t.box(s.paint, 0, 0.51, -0.11, 1.62, 0.68, 0.38);
  for (const x of [-0.52, 0.52]) {
    t.slab(s.paint, x, 0.51, 0.09, 0.51, 0.56, 0.022, 0.025);
    t.vents(x, 0.45, 0.104, 0.34, 6, 0.04);
    t.screws(x, 0.51, 0.103, 0.46, 0.51);
  }
  t.plate(['OBSERVATION GALLERY', 'EXTERIOR LIGHTING'], 0, 0.62, 0.083, 0.43, 0.15);
  t.box(s.steel, 0, 0.9, 0.04, 2, 0.06, 0.58);
  t.wear('chips', 0, 0.9, 0.3305, 1.96, 0.055);

  t.slab(s.paint, 0, 1.22, -0.07, 1.94, 0.58, 0.22, 0.06);
  t.screws(0, 1.22, 0.042, 1.87, 0.51);
  for (let i = 0; i < 5; i++) {
    const n = i + 1;
    const x = (i - 2) * 0.35;
    t.slab(p.ivory, x, 1.07, 0.048, 0.23, 0.18, 0.016, 0.025);
    t.pipe(s.steel, x, 1.09, 0.062, 0.04, 0.016, 'z', 6);
    // Down is off: set rotation.x to -0.55 for on.
    const lever = assembly(root, p, `flood-switch-${n}`, x, 1.09, 0.066);
    lever.group.rotation.x = 0.55;
    lever.pipe(s.steel, 0, 0, 0.038, 0.012, 0.076, 'z', 10);
    lever.pipe(p.bakelite, 0, 0, 0.076, 0.024, 0.04, 'z', 14);
    t.plate([`L${n}`], x, 1.01, 0.058, 0.09, 0.032, 'dark');
    t.lamp(p.lampOff, x, 1.445, 0.04, 0.033).name = `flood-lamp-${n}`;
    for (const turn of [-0.5, 0.5]) {
      const guard = t.put(new THREE.TorusGeometry(0.045, 0.0045, 5, 18, Math.PI), s.dark, x, 1.445, 0.052);
      guard.rotation.set(Math.PI / 2, turn * 1.6, 0, 'YXZ');
    }
    t.plate([`FLOOD ${n}`], x, 1.39, 0.043, 0.16, 0.028);
    t.wear('smudge', x, 1.075, 0.0575, 0.2, 0.16);
  }
  t.grip(0.04, 'FLOODLIGHTS');

  // Mimic display of the five beam angles.
  t.slab(s.dark, 0, 1.77, -0.15, 1.42, 0.5, 0.18, 0.09);
  t.slab(s.gasket, 0, 1.765, -0.056, 1.28, 0.43, 0.016, 0.04);
  t.screen(0, 1.765, -0.044, 1.22, 0.39, (c, w, h) => {
    graticule(c, w, h);
    const green = '#80f2b4';
    const amber = '#ffc056';
    caption(c, 'GALLERY · BEAM PLOT', w / 2, 24, 24, green);
    for (let i = 0; i < 5; i++) {
      const x = 92 + i * (w - 184) / 4;
      c.setLineDash([8, 8]);
      trace(c, [[w / 2, 62], [x - 36, 178]], amber, 2);
      trace(c, [[w / 2, 62], [x + 36, 178]], amber, 2);
      c.setLineDash([]);
      caption(c, String(i + 1), x, 214, 30, amber);
    }
    trace(c, [[w / 2 - 50, 62], [w / 2 + 50, 62]], green, 8);
    trace(c, [[20, 176], [110, 190], [190, 168], [280, 194], [360, 182], [455, 197], [540, 170], [650, 188], [748, 172]], green, 4);
  }, 0.008);
  const visor = t.box(s.paint, 0, 2.035, -0.09, 1.38, 0.035, 0.24);
  visor.rotation.x = 0.14;
  for (const x of [-0.6, 0.6]) t.box(s.dark, x, 1.52, -0.14, 0.08, 0.05, 0.14);
  t.cage(-0.84, 1.72, -0.15, 0.65);
  t.cage(0.84, 1.72, -0.15, 0.65);
  for (const x of [-0.84, 0.84]) t.box(s.dark, x, 1.54, -0.165, 0.07, 0.24, 0.035);

  t.trunk(-0.18, 0, 0.85, -0.34);
  t.cable([[-0.18, 0.7, -0.33], [0.12, 0.4, -0.36], [0.5, 0.52, -0.34], [0.72, 0.9, -0.24]], 0.016);
}

const STATIONS = new Map<string, (root: THREE.Group, p: Parts) => void>([
  ['cctv', cctv],
  ['lift', lift],
  ['batch', batch],
  ['train', train],
  ['map', map],
  ['manifest', (root, p) => map(root, p, true)],
  ['radio', radio],
  ['valves', valves],
  ['flood', flood],
]);

export function buildStation(kind: string, s: KesslerSurfaces): THREE.Group {
  const build = STATIONS.get(kind);
  if (!build) throw new Error(`Unknown Kessler station: ${kind}`);
  const root = new THREE.Group();
  root.name = `station-${kind}`;
  build(root, parts(s));
  return root;
}

/**
 * Paints one of the CCTV desk's four pictures (1 concourse, 2 dispatch, 3 platform, 4 tunnel mouth)
 * with the same drawing as its tubes, before their scan lines and shading. The desk draws at 768 x 554.
 */
export function drawCctvFeed(c: CanvasRenderingContext2D, w: number, h: number, feedNumber: 1 | 2 | 3 | 4): void {
  const views: readonly View[] = ['concourse', 'dispatch', 'platform', 'tunnel'];
  feed(views[feedNumber - 1]!, feedNumber)(c, w, h);
}
