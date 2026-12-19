import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type V3 = [number, number, number];
type Ctx = CanvasRenderingContext2D;

export function buildDocks(plant = false): THREE.Group {
  const root = new THREE.Group();
  root.name = 'PortControlDesk';
  let seed = 7021;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const PI = Math.PI;
  const tex = (w: number, h: number, bg: string, draw: (c: Ctx) => void = () => {}) => {
    const el = document.createElement('canvas');
    el.width = w; el.height = h;
    const c = el.getContext('2d')!;
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    draw(c);
    c.shadowBlur = 0;
    for (let i = 0; i < w * h / 220; i++) {
      c.fillStyle = rnd() < .5 ? 'rgba(5,15,15,.16)' : 'rgba(225,220,190,.09)';
      c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2);
    }
    c.strokeStyle = 'rgba(190,195,180,.25)'; c.lineWidth = 1;
    for (let i = 0; i < 45; i++) {
      const x = rnd() * w, y = rnd() * h;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd() * 30, y + rnd() * 7); c.stroke();
    }
    const t = new THREE.CanvasTexture(el);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  };
  const mat = (color: number, metalness: number, roughness: number, map: THREE.Texture | null = null) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness, map });
  const enamel = mat(0xffffff, .35, .48, tex(1024, 512, '#244b57'));
  const dark = mat(0x7b969b, .4, .55, enamel.map);
  const brass = mat(0xb28d4d, .8, .34), steel = mat(0x899295, .85, .32);
  const rubber = mat(0x111516, 0, .85), ivory = mat(0xe5dfc5, .05, .28);
  const amber = mat(0xd98a19, .1, .3);
  amber.emissive.set(0x8a4700);
  const stripes = mat(0xffffff, .2, .5, tex(256, 256, '#c48a24', c => {
    c.strokeStyle = '#151719'; c.lineWidth = 32;
    for (let x = -256; x < 512; x += 90) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 256, 256); c.stroke(); }
  }));
  const glass = new THREE.MeshStandardMaterial({ color: 0xa9ddd5, roughness: .08, transparent: true, opacity: .13, depthWrite: false });

  const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z); p.add(o);
    return o;
  };
  const box = (p: THREE.Object3D, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) =>
    add(p, new RoundedBoxGeometry(w, h, d, 2, Math.min(.015, w * .3, h * .3, d * .3)), m, x, y, z);
  const cyl = (p: THREE.Object3D, m: THREE.Material, r: number, h: number, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'z', n = 24) => {
    const g = new THREE.CylinderGeometry(r, r, h, n);
    if (axis === 'x') g.rotateZ(PI / 2);
    if (axis === 'z') g.rotateX(PI / 2);
    return add(p, g, m, x, y, z);
  };
  const ring = (p: THREE.Object3D, m: THREE.Material, r: number, t: number, x: number, y: number, z: number) =>
    add(p, new THREE.TorusGeometry(r, t, 10, 64), m, x, y, z);
  const tube = (p: THREE.Object3D, m: THREE.Material, r: number, pts: V3[]) =>
    add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v => new THREE.Vector3(...v))), pts.length * 10, r, 8), m, 0, 0, 0);
  const bolt = (p: THREE.Object3D, x: number, y: number, z: number) => cyl(p, steel, .012, .012, x, y, z, 'z', 6);
  const plate = (p: THREE.Object3D, text: string, w: number, h: number, x: number, y: number, z: number) => {
    box(p, brass, w + .025, h + .018, .012, x, y, z);
    const H = Math.round(512 * h / w);
    const t = tex(512, H, '#b39b67', c => {
      c.fillStyle = '#172326'; c.font = `bold ${H * .62}px sans-serif`;
      c.fillText(text, 256, H / 2, 488);
    });
    add(p, new THREE.PlaneGeometry(w, h), mat(0xffffff, .3, .45, t), x, y, z + .007);
  };

  for (const x of [-1.24, 1.24]) {
    box(root, rubber, .9, .1, .86, x, .08, -.08);
    box(root, enamel, .96, .8, .95, x, .52, -.075);
    box(root, dark, .82, .68, .025, x, .52, .41);
    for (const y of [.31, .73]) cyl(root, steel, .018, .12, x - .4, y, .43, 'y');
    for (let i = 0; i < 6; i++) box(root, rubber, .48, .018, .018, x, .28 + i * .04, .425);
    tube(root, brass, .014, [[x + .28, .48, .42], [x + .28, .52, .47], [x + .28, .66, .47], [x + .28, .7, .42]]);
    plate(root, x < 0 ? 'HYDRAULIC ISOLATION' : 'SIGNAL EXCHANGE · 7', .46, .07, x, .76, .43);
    for (const dx of [-.37, .37]) for (const y of [.22, .82]) bolt(root, x + dx, y, .428);
    for (const dx of [-.42, .42]) for (const z of [-.45, .37]) {
      box(root, steel, .13, .03, .14, x + dx, .015, z);
      cyl(root, brass, .022, .025, x + dx, .04, z + .035, 'y', 6);
    }
  }
  box(root, dark, 1.54, .8, .48, 0, .52, -.31);
  box(root, steel, .72, .2, .1, 0, .48, -.03);
  plate(root, 'DECK JUNCTION  J-02', .5, .06, 0, .48, .028);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * .085;
    tube(root, i === 3 ? brass : rubber, .018, [[x * 2, .96, .02], [x * 1.7, .75, .13], [x, .57, -.02]]);
    tube(root, rubber, .022, [[x, .39, -.02], [x * 1.3, .22, .08], [x * 2, .02, .14]]);
    cyl(root, brass, .032, .05, x, .58, -.02, 'y', 8);
    cyl(root, steel, .035, .04, x * 2, .02, .14, 'y', 8);
  }

  const shape = new THREE.Shape();
  shape.moveTo(-.55, .89); shape.lineTo(-.55, .915); shape.lineTo(.09, 1.13);
  shape.lineTo(.55, 1.13); shape.lineTo(.55, .89); shape.closePath();
  for (const [x, w, m] of [[-1.72, 3.44, enamel], [-1.75, .04, steel], [1.71, .04, steel]] as const) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
    g.rotateY(PI / 2);
    add(root, g, m, x, 0, 0);
  }
  cyl(root, brass, .022, 3.42, 0, .9, .578, 'x');
  for (const x of [-1.66, -.55, .55, 1.66]) box(root, steel, .045, .045, .06, x, .9, .55);

  const deck = new THREE.Group();
  deck.position.set(0, 1.04, .24);
  deck.rotation.x = -1.245;
  root.add(deck);
  box(deck, dark, 3.42, .68, .024, 0, 0, 0);
  for (const y of [-.335, .335]) box(deck, steel, 3.44, .018, .034, 0, y, .006);
  for (let x = -1.65; x <= 1.66; x += .275) for (const y of [-.31, .31]) bolt(deck, x, y, .017);

  for (const [x, name] of [[-1.42, plant ? 'AUXILIARY' : 'RING 02'], [-1.11, plant ? 'COOLANT' : 'RECOVERY']] as const) {
    box(deck, steel, .23, .4, .022, x, .02, .02);
    box(deck, rubber, .055, .27, .012, x, .02, .033);
    const lever = new THREE.Group();
    lever.position.set(x, .06, .035); lever.rotation.x = .38; deck.add(lever);
    ring(lever, rubber, .033, .016, 0, 0, 0);
    cyl(lever, steel, .018, .2, 0, 0, .1);
    cyl(lever, stripes, .034, .19, 0, 0, .21, 'x');
    for (const s of [-.105, .105]) cyl(lever, brass, .039, .025, s, 0, .21, 'x');
    plate(deck, name, .2, .045, x, -.22, .02);
    plate(deck, 'EMERGENCY PULL', .23, .035, x, .26, .02);
  }

  box(deck, stripes, .44, .39, .018, 0, .02, .018);
  box(deck, steel, .37, .32, .022, 0, .02, .027);
  ring(deck, brass, .09, .017, 0, .02, .085);
  for (const a of [0, PI / 3, 2 * PI / 3]) box(deck, brass, .18, .018, .018, 0, .02, .085).rotation.z = a;
  cyl(deck, amber, .034, .075, 0, .02, .065);
  box(deck, glass, .37, .32, .12, 0, .02, .098);
  for (const x of [-.185, .185]) {
    for (const y of [-.14, .18]) cyl(deck, brass, .009, .12, x, y, .098);
    box(deck, brass, .012, .32, .012, x, .02, .158);
    cyl(deck, steel, .018, .09, x * .65, .187, .07, 'x');
  }
  for (const y of [-.14, .18]) box(deck, brass, .37, .012, .012, 0, y, .158);
  box(deck, brass, .07, .025, .08, 0, -.15, .09);
  plate(deck, plant ? 'FLOOD TRANSFER LOCK' : 'GUARDED HAND RELEASE', .42, .048, 0, -.235, .023);

  box(deck, enamel, .26, .36, .055, .58, .02, .036);
  box(deck, rubber, .17, .025, .012, .58, .12, .067);
  box(deck, ivory, .11, .008, .085, .58, .12, .11);
  for (let i = 0; i < 12; i++) box(deck, ivory, .035, .032, .022, .53 + (i % 3) * .05, .045 - Math.floor(i / 3) * .044, .072);
  cyl(deck, amber, .014, .018, .675, .165, .072);
  plate(deck, 'IDENT READER', .25, .045, .58, -.22, .02);

  for (const cx of [-.62, .98]) {
    for (let i = 0; i < 3; i++) {
      const x = cx + (i - 1) * .14;
      ring(deck, ivory, .043, .003, x, .11, .018);
      cyl(deck, brass, .033, .046, x, .11, .037, 'z', 14);
      box(deck, ivory, .007, .029, .005, x, .122, .063);
      cyl(deck, steel, .022, .018, x, -.07, .022, 'z', 6);
      cyl(deck, steel, .009, .075, x, -.07, .057).rotation.x = i === 1 ? -.4 : .4;
      cyl(deck, amber, .015, .02, x, .22, .022);
    }
    const names = plant ? ['CONDITIONING', 'BATCH 47'] : ['COLLAR DRIVE', 'HARBOUR CIRCUITS'];
    plate(deck, names[cx < 0 ? 0 : 1]!, .38, .045, cx, -.19, .02);
  }

  box(deck, steel, .18, .4, .045, 1.42, .02, .034);
  tube(deck, ivory, .029, [[1.42, -.14, .095], [1.42, -.08, .155], [1.42, .09, .155], [1.42, .15, .095]]);
  for (const y of [-.14, .16]) {
    cyl(deck, ivory, .068, .055, 1.42, y, .097);
    ring(deck, ivory, .052, .014, 1.42, y, .122);
    cyl(deck, rubber, .072, .018, 1.42, y, .064);
  }
  const cord: V3[] = [];
  for (let i = 0; i <= 150; i++) {
    const t = i / 150, a = i * PI / 4;
    cord.push([1.42 - .28 * t + .022 * Math.cos(a), -.19 - .07 * Math.sin(t * PI) + .012 * Math.sin(a), .065 - .03 * t + .022 * Math.sin(a)]);
  }
  tube(deck, rubber, .007, cord);
  cyl(deck, brass, .03, .035, 1.14, -.19, .029);
  plate(deck, 'PA HANDSET', .24, .045, 1.42, .275, .02);

  box(root, enamel, 3.44, 1.06, .18, 0, 1.64, -.5);
  box(root, brass, 3.5, .035, .2, 0, 2.182, -.5);
  for (const x of [-1.72, 1.72]) {
    box(root, steel, .06, 1.08, .2, x, 1.63, -.49);
    for (let y = 1.18; y < 2.15; y += .16) bolt(root, x, y, -.385);
    for (const d of [0, .045]) {
      const s = Math.sign(x), e = s * (1.62 - d);
      tube(root, rubber, .018, [[e, 2.02, -.4], [e, 1.6, -.36 + d], [e, 1.2, -.33], [s * (1.63 - d), 1.12, -.16]]);
    }
    for (const y of [1.3, 1.82]) box(root, brass, .11, .035, .03, Math.sign(x) * 1.598, y, -.335);
  }

  const screen = tex(1024, 1024, '#04191c', c => {
    const teal = '#77d9c7', gold = '#e5a642';
    const circle = (r: number, color = teal, w = 3) => {
      c.strokeStyle = color; c.lineWidth = w;
      c.beginPath(); c.arc(512, 512, r, 0, PI * 2); c.stroke();
    };
    const ray = (a: number, r: number, R: number, color = teal, w = 2) => {
      c.strokeStyle = color; c.lineWidth = w; c.beginPath();
      c.moveTo(512 + r * Math.cos(a), 512 + r * Math.sin(a));
      c.lineTo(512 + R * Math.cos(a), 512 + R * Math.sin(a)); c.stroke();
    };
    const label = (s: string, y: number, size: number) => {
      c.font = `bold ${size}px monospace`;
      const w = c.measureText(s).width + 20;
      c.fillStyle = '#04191c'; c.fillRect(512 - w / 2, y - size * .6, w, size * 1.2);
      c.fillStyle = '#eee8c9'; c.fillText(s, 512, y);
    };
    c.shadowColor = teal; c.shadowBlur = 7;
    for (const r of [90, 140, 285, 430]) circle(r, '#245d5b', 1);
    for (let a = 0; a < 12; a++) ray(a * PI / 6, 40, 440, '#1d5050', 1);
    for (let i = 0; i < 180; i++) ray(i * PI / 90, i % 5 ? 447 : 433, 461);
    c.font = '22px monospace'; c.fillStyle = teal;
    for (let d = 0; d < 360; d += 30) c.fillText(String(d).padStart(3, '0'), 512 + 484 * Math.sin(d * PI / 180), 512 - 484 * Math.cos(d * PI / 180));
    for (const [r, n, off, col] of [[355, 12, .13, teal], [210, 8, .47, gold]] as const) {
      circle(r - 27, col, 5); circle(r + 27, col, 5); circle(r, col, 1);
      for (let i = 0; i < n; i++) {
        const a = off + i * PI * 2 / n;
        for (const d of [-.05, .05]) ray(a + d, r - 27, r + 27, col, 4);
        ray(a, r + 27, r + 45, col, 12);
      }
      ray(off - 1, r - 45, r + 58, col, 7);
    }
    circle(48);
    for (const a of [0, PI / 2, PI, -PI / 2]) ray(a, 15, 75, '#eee8c9', 3);
    label(plant ? 'FREIGHT' : 'RING 02', 157, 40);
    label(plant ? 'CRADLE' : 'RECOVERY', 722, 35);
    label(plant ? 'TRANSFER LOCK' : 'BERTH PLAN VIEW', 797, 23);
  });
  add(root, new THREE.CircleGeometry(.48, 96), new THREE.MeshBasicMaterial({ map: screen }), 0, 1.65, -.394).name = 'control-display';
  ring(root, steel, .488, .016, 0, 1.65, -.39);
  ring(root, brass, .515, .019, 0, 1.65, -.39);
  for (let i = 0; i < 16; i++) bolt(root, .515 * Math.cos(i * PI / 8), 1.65 + .515 * Math.sin(i * PI / 8), -.37);

  const gauges = [[-1.3, 'BALLAST', .34], [-.77, 'SEAL PRESS', .68], [.77, 'HYDRAULIC', .57], [1.3, 'AIR RESERVE', .76]] as const;
  for (const [x, name, v] of gauges) {
    const face = tex(512, 512, '#ddd6b9', c => {
      c.fillStyle = c.strokeStyle = '#142427';
      for (let i = 0; i <= 50; i++) {
        const a = PI * (.75 + i * .03), cos = Math.cos(a), sin = Math.sin(a), r = i % 5 ? 207 : 188;
        c.lineWidth = i % 5 ? 3 : 7;
        c.beginPath(); c.moveTo(256 + r * cos, 256 + r * sin); c.lineTo(256 + 228 * cos, 256 + 228 * sin); c.stroke();
        c.font = 'bold 28px sans-serif';
        if (i % 10 === 0) c.fillText(String(i / 5), 256 + 155 * cos, 256 + 155 * sin);
      }
      c.font = 'bold 34px sans-serif'; c.fillText(name, 256, 345);
      c.font = '26px sans-serif'; c.fillText('BAR × 10', 256, 390);
    });
    cyl(root, brass, .188, .07, x, 1.79, -.38, 'z', 48);
    add(root, new THREE.CircleGeometry(.164, 64), mat(0xffffff, 0, .6, face), x, 1.79, -.343);
    ring(root, brass, .174, .017, x, 1.79, -.34);
    const needle = new THREE.Group();
    needle.position.set(x, 1.79, -.334); needle.rotation.z = -PI * (1.25 + v * 1.5); root.add(needle);
    box(needle, rubber, .007, .16, .004, 0, .044, 0);
    cyl(needle, brass, .018, .012, 0, 0, .006);
    add(root, new THREE.CircleGeometry(.163, 48), glass, x, 1.79, -.318);
  }
  for (const s of [-1, 1]) {
    const labels = plant ? ['FREIGHT SHAFT', 'RECOVERY PLANT'] : ['PORT CONTROL', 'BERTHING AUTHORITY'];
    plate(root, labels[s < 0 ? 0 : 1]!, .72, .07, s * 1.035, 2.07, -.4);
    for (let i = 0; i < 5; i++) {
      const x = s * 1.035 + (i - 2) * .18;
      ring(root, brass, .032, .008, x, 1.47, -.402);
      cyl(root, i % 3 === 0 ? amber : ivory, .025, .025, x, 1.47, -.404);
    }
    plate(root, s < 0 ? 'SEAL    LATCH    PUMP    VENT    TRIM' : 'MAINS    COMMS    TIDE    LOCK    AUX', .88, .048, s * 1.035, 1.39, -.402);
    for (let i = 0; i < 4; i++) box(root, rubber, .72, .014, .012, s * 1.035, 1.21 + i * .033, -.406);
  }
  return root;
}
