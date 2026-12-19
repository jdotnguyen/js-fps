import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type V = [number, number, number];
type Axis = 'x' | 'y' | 'z';
type Draw = (c: CanvasRenderingContext2D) => void;

export function buildPump(): THREE.Group {
  const g = new THREE.Group();
  let seed = 7193;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tex = (w: number, h: number, draw: Draw) => {
    const e = document.createElement('canvas');
    e.width = w;
    e.height = h;
    const c = e.getContext('2d');
    if (!c) throw new Error('2D canvas unavailable');
    draw(c);
    const t = new THREE.CanvasTexture(e);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  const streaks = (c: CanvasRenderingContext2D, n: number) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * 512, y = rnd() * 330, l = 40 + rnd() * 160;
      const q = c.createLinearGradient(0, y, 0, y + l);
      q.addColorStop(0, 'rgba(25,16,6,.65)');
      q.addColorStop(1, 'rgba(45,27,8,0)');
      c.fillStyle = q;
      c.fillRect(x, y, 2 + rnd() * 6, l);
    }
  };
  const paint = (base: string, metal: number, rough: number) => {
    const map = tex(512, 512, c => {
      c.fillStyle = base;
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 6000; i++) {
        c.fillStyle = rnd() > .5 ? 'rgba(190,215,200,.09)' : 'rgba(0,8,8,.14)';
        c.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 3, 1 + rnd() * 3);
      }
      for (let i = 0; i < 65; i++) {
        const x = rnd() * 512, y = rnd() * 512, r = 1 + rnd() * 6;
        for (const [color, k] of [['#59351f', 1], ['#899090', .45]] as const) {
          c.fillStyle = color;
          c.beginPath();
          for (let j = 0; j < 7; j++) {
            const d = r * k * (.5 + rnd());
            c.lineTo(x + Math.cos(j * .9) * d, y + Math.sin(j * .9) * d);
          }
          c.fill();
        }
      }
      streaks(c, 16);
    });
    return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: .6, metalness: metal, roughness: rough });
  };
  const green = paint('#2b6062', .35, .48), iron = paint('#24484b', .55, .62), brass = paint('#ab884d', .8, .34);
  const ochre = paint('#b7862d', .25, .55), steel = paint('#929997', .85, .3), rubber = paint('#151716', 0, .85);
  const amber = new THREE.MeshStandardMaterial({ color: '#d98a18', emissive: '#a34f00', emissiveIntensity: .7, roughness: .2 });
  const decal = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: .65 });
  const oil = decal(tex(512, 512, c => streaks(c, 22)));

  const add = (geo: THREE.BufferGeometry, m: THREE.Material, p: V) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(...p);
    g.add(o);
    return o;
  };
  const AX: Record<Axis, THREE.Vector3> = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
  const box = (s: V, p: V, m: THREE.Material = green, r = .018) => add(new RoundedBoxGeometry(...s, 2, Math.min(r, Math.min(...s) * .4)), m, p);
  const cyl = (r: number, l: number, p: V, m: THREE.Material = green, a: Axis = 'y') => {
    const o = add(new THREE.CylinderGeometry(r, r, l, 40), m, p);
    o.quaternion.setFromUnitVectors(AX.y, AX[a]);
    return o;
  };
  const torus = (r: number, t: number, p: V, m: THREE.Material, a: Axis = 'z') => {
    const o = add(new THREE.TorusGeometry(r, t, 10, 48), m, p);
    o.quaternion.setFromUnitVectors(AX.z, AX[a]);
    return o;
  };
  const hex = new THREE.CylinderGeometry(.019, .019, .085, 6);
  const bolt = (p: V, a: Axis) => add(hex, steel, p).quaternion.setFromUnitVectors(AX.y, AX[a]);
  const ring = (p: V, a: Axis, r: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const u = Math.cos(i / n * Math.PI * 2) * r, v = Math.sin(i / n * Math.PI * 2) * r;
      bolt([p[0] + (a === 'x' ? 0 : u), p[1] + (a === 'x' ? u : a === 'z' ? v : 0), p[2] + (a === 'z' ? 0 : v)], a);
    }
  };
  const flange = (p: V, a: Axis, r: number) => {
    cyl(r * 1.55, .05, p, iron, a);
    ring(p, a, r * 1.3, 8);
  };
  const pipe = (pts: V[], r: number, m: THREE.Material, bend = .16) => {
    const v = pts.map(p => new THREE.Vector3(...p));
    const path = new THREE.CurvePath<THREE.Vector3>();
    let from = v[0] ?? new THREE.Vector3();
    v.slice(1).forEach((b, i) => {
      const next = v[i + 2];
      if (!next) { path.add(new THREE.LineCurve3(from, b)); return; }
      const d = Math.min(bend, b.distanceTo(from) * .45, b.distanceTo(next) * .45);
      const a = b.clone().add(from.clone().sub(b).setLength(d));
      const c = b.clone().add(next.clone().sub(b).setLength(d));
      path.add(new THREE.LineCurve3(from, a));
      path.add(new THREE.QuadraticBezierCurve3(a, b, c));
      from = c;
    });
    add(new THREE.TubeGeometry(path, 160, r, 16), m, [0, 0, 0]);
  };
  const sign = (text: string, w: number, h: number, bg: string | null, fg = '#ded4b4') => decal(tex(1024, Math.round(1024 * h / w), c => {
    const { width: W, height: H } = c.canvas;
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W, H); }
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const lines = text.split('|');
    c.font = `bold ${H / lines.length * .68}px "Arial Narrow", Arial`;
    lines.forEach((s, i) => c.fillText(s, W / 2, H * (i + .5) / lines.length, W * .94));
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 350; i++) c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 2);
  }));
  const label = (text: string, w: number, h: number, p: V, bg: string | null = null, fg?: string) => add(new THREE.PlaneGeometry(w, h), sign(text, w, h, bg, fg), p);
  const extrude = (s: THREE.Shape, depth: number, m: THREE.Material, p: V, b = .012) => add(new THREE.ExtrudeGeometry(s, { depth, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 32 }), m, p);

  // Skid
  box([3.4, .1, 1.38], [0, .13, 0], iron);
  for (const z of [-.55, .55]) box([3.4, .085, .15], [0, .042, z], iron);
  for (const x of [-1.62, -.6, .6, 1.62]) for (const z of [-.6, .63]) bolt([x, .2, z], 'y');
  label('SW PUMP 02  •  GREASE WEEKLY', 1.4, .075, [.35, .132, .692]);

  // Motor, saddles, fins
  cyl(.38, 1.05, [-.65, .85, -.2], green, 'x');
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2;
    if (Math.cos(a) < .85) box([.94, .016, .085], [-.65, .85 + Math.sin(a) * .408, -.2 + Math.cos(a) * .408], green, .006).rotation.x = -a;
  }
  for (const x of [-1.175, -.12]) { cyl(.43, .09, [x, .85, -.2], iron, 'x'); ring([x, .85, -.2], 'x', .36, 8); }
  cyl(.37, .17, [-1.3, .85, -.2], green, 'x');
  for (const r of [.07, .14, .21, .28, .345]) torus(r, .009, [-1.39, .85, -.2], steel, 'x');
  box([.018, .7, .025], [-1.395, .85, -.2], steel);
  const saddle = new THREE.Shape();
  saddle.moveTo(-.42, 0);
  saddle.lineTo(.42, 0);
  saddle.lineTo(.3, .437);
  saddle.absarc(0, .67, .38, -.66, -2.48, true);
  saddle.closePath();
  for (const x of [-1.04, -.38]) {
    extrude(saddle, .12, iron, [x, .19, -.2]).rotation.y = Math.PI / 2;
    for (const z of [-.54, .14]) bolt([x + .06, .22, z], 'y');
  }
  box([.52, .24, .09], [-.65, .85, .22], brass);
  label('MARINE DUTY MOTOR|45 kW  •  415 V  •  50 Hz|980 r/min  •  IP56', .48, .21, [-.65, .85, .267], '#c6aa6b', '#172020');
  box([.38, .22, .32], [-.65, 1.31, -.2]);
  box([.31, .025, .26], [-.65, 1.43, -.2], iron);
  for (const x of [-.77, -.53]) for (const z of [-.29, -.11]) bolt([x, 1.43, z], 'y');

  // Coupling, drive casing, reciprocating head, air vessel
  cyl(.085, .34, [.06, .85, -.2], steel, 'x');
  for (const x of [.015, .09]) { cyl(.165, .06, [x, .85, -.2], iron, 'x'); ring([x, .85, -.2], 'x', .125, 6); }
  const guard = new THREE.Shape();
  guard.absarc(0, 0, .23, 0, Math.PI, false);
  guard.absarc(0, 0, .205, Math.PI, 0, true);
  extrude(guard, .3, brass, [-.075, .85, -.2], .004).rotation.y = Math.PI / 2;
  box([.5, .66, .44], [.48, .85, -.2], iron, .07);
  box([.42, .36, .38], [.48, .35, -.2], iron);
  cyl(.155, .34, [.5, 1.34, -.2], iron);
  flange([.5, 1.2, -.2], 'y', .13);
  flange([.5, 1.5, -.2], 'y', .13);
  const dome = ([[.15, 0], [.2, .06], [.2, .47], [.175, .59], [.11, .67], [0, .71]] as [number, number][]).map(p => new THREE.Vector2(...p));
  add(new THREE.LatheGeometry(dome, 48), brass, [.5, 1.51, -.2]);
  for (const y of [1.61, 1.95]) torus(.204, .012, [.5, y, -.2], steel, 'y');

  // Volute
  const spiral = new THREE.Shape();
  for (let i = 0; i <= 80; i++) {
    const a = i / 80 * Math.PI * 2, r = .34 + .16 * i / 80;
    if (i) spiral.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else spiral.moveTo(r, 0);
  }
  spiral.lineTo(.5, .52);
  spiral.lineTo(.26, .52);
  spiral.closePath();
  extrude(spiral, .18, iron, [.5, .85, .085], .04);
  cyl(.22, .12, [.5, .85, .03], iron, 'z');
  cyl(.27, .055, [.5, .85, .33], green, 'z');
  ring([.5, .85, .35], 'z', .23, 12);
  torus(.3, .018, [.5, .85, .31], iron);
  add(new THREE.PlaneGeometry(.48, .6), oil, [.5, .62, .361]);

  // Suction and discharge
  pipe([[-1.52, 2.95, .5], [-1.52, .36, .5], [-.05, .36, .5], [.5, .85, .57], [.5, .85, .35]], .095, green);
  pipe([[.88, 1.33, .17], [.88, 1.65, .17], [1.5, 1.65, .17], [1.5, 2.95, .17]], .112, green);
  flange([-1.52, 2.965, .5], 'y', .095);
  flange([-1.52, .8, .5], 'y', .095);
  flange([-.45, .36, .5], 'x', .095);
  flange([.5, .85, .38], 'z', .095);
  flange([1.5, 2.965, .17], 'y', .112);
  flange([.88, 1.41, .17], 'y', .112);
  flange([1.18, 1.65, .17], 'x', .112);
  for (const x of [-1.15, -.18]) { box([.11, .09, .2], [x, .225, .5], iron); torus(.105, .014, [x, .36, .5], steel, 'x'); }
  for (const [x, z, pz, r] of [[-1.52, .3, .5, .095], [1.5, -.06, .17, .112]] as const) {
    box([.075, 2.35, .075], [x, 1.355, z], iron);
    box([.18, .025, .18], [x, .192, z], steel);
    box([.055, .055, pz - z - r], [x, 2.48, (z + pz - r) / 2], steel);
    torus(r + .01, .016, [x, 2.48, pz], steel, 'y');
  }
  for (const [text, x, z, r] of [['SUCTION ↓', -1.52, .5, .095], ['DISCHARGE ↑', 1.5, .17, .112]] as const)
    add(new THREE.CylinderGeometry(r + .003, r + .003, .12, 32, 1, true, -1, 2), sign(text, 2 * r, .12, null), [x, 2.7, z]);

  // Valves and handwheels
  for (const [x, y, z, f] of [[-1.52, 1.45, .5, .674], [1.5, 2.12, .17, .45]] as const) {
    cyl(.148, .24, [x, y, z]);
    flange([x, y - .15, z], 'y', .1);
    flange([x, y + .15, z], 'y', .1);
    cyl(.072, .13, [x, y, z + .13], brass, 'z');
    cyl(.024, f - z, [x, y, (z + f) / 2], steel, 'z');
    torus(.155, .022, [x, y, f], ochre);
    for (let i = 0; i < 3; i++) box([.31, .024, .022], [x, y, f], ochre).rotation.z = i * Math.PI / 3;
    cyl(.043, .05, [x, y, f], brass, 'z');
  }

  // Gauge board
  for (const x of [-1.07, .14]) {
    box([.07, 2.34, .065], [x, 1.35, -.667], iron);
    box([.2, .03, .07], [x, .19, -.665], steel);
  }
  box([1.4, .72, .055], [-.465, 2.18, -.65]);
  label('SEAWATER PUMP STATION', 1.2, .11, [-.465, 2.455, -.62]);
  label('ISOLATE BEFORE SERVICE', .82, .07, [-.465, 1.875, -.62]);
  add(new THREE.PlaneGeometry(1.36, .55), oil, [-.465, 2.08, -.621]);
  for (const [x, name, value] of [[-.85, 'SUCTION', .28], [-.45, 'AIR VESSEL', .55], [-.05, 'DISCHARGE', .66]] as const) {
    cyl(.15, .08, [x, 2.19, -.59], brass, 'z');
    const face = tex(512, 512, c => {
      c.fillStyle = '#e4dbbd';
      c.fillRect(0, 0, 512, 512);
      c.fillStyle = c.strokeStyle = '#18201f';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let i = 0; i <= 50; i++) {
        const a = Math.PI * (.75 + i * .03), u = Math.cos(a), v = Math.sin(a), r = i % 5 ? 212 : 193;
        c.lineWidth = i % 5 ? 3 : 8;
        c.beginPath();
        c.moveTo(256 + u * r, 256 + v * r);
        c.lineTo(256 + u * 232, 256 + v * 232);
        c.stroke();
        c.font = 'bold 34px Arial';
        if (i % 10 === 0) c.fillText(String(i / 5), 256 + u * 160, 256 + v * 160);
      }
      c.fillText(name, 256, 340);
      c.fillText('bar', 256, 390);
      c.font = '22px Arial';
      c.fillText('CLASS 1.6', 256, 440);
    });
    add(new THREE.CircleGeometry(.132, 48), new THREE.MeshStandardMaterial({ map: face, roughness: .4 }), [x, 2.19, -.548]);
    torus(.14, .014, [x, 2.19, -.546], brass);
    const a = -Math.PI * (.75 + value * 1.5);
    box([.105, .008, .006], [x + Math.cos(a) * .042, 2.19 + Math.sin(a) * .042, -.538], rubber, .002).rotation.z = a;
    cyl(.016, .02, [x, 2.19, -.535], brass, 'z');
  }
  for (const x of [-1.04, .11]) { cyl(.045, .04, [x, 1.93, -.61], brass, 'z'); add(new THREE.SphereGeometry(.03, 24, 16), amber, [x, 1.93, -.58]); }
  pipe([[-.85, 2.05, -.59], [-.85, 1.79, -.59], [-1.52, 1.79, -.5], [-1.52, 1.79, .43]], .014, brass, .08);
  pipe([[-.45, 2.05, -.59], [-.45, 1.72, -.5], [-.45, 1.72, -.2], [.32, 1.72, -.2]], .014, brass, .08);
  pipe([[-.05, 2.05, -.59], [-.05, 1.83, -.56], [1.5, 1.83, -.5], [1.5, 1.83, .09]], .014, brass, .08);

  // Hoses and clamps
  for (const x of [-.72, -.65, -.58]) {
    pipe([[x, 1.41, -.2], [x, 1.62, -.23], [x, 1.66, -.58], [x, 1.86, -.625]], .026, rubber, .12);
    cyl(.037, .055, [x, 1.46, -.2], brass);
  }
  box([.23, .035, .075], [-.65, 1.6, -.23], steel);
  for (const z of [-.3, -.18]) {
    pipe([[.7, .65, z], [1.08, .65, z - .12], [1.12, .18, z - .12]], .03, rubber);
    cyl(.045, .065, [.745, .65, z], brass, 'x');
    cyl(.047, .06, [1.12, .2, z - .12], brass);
  }
  return g;
}
