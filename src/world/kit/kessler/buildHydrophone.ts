import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type V = [number, number, number];
type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;

export function buildHydrophone(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'hydrophone';
  const PI = Math.PI, TAU = PI * 2;
  let seed = 1974;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const tex = (w: number, h: number, draw: Draw): THREE.CanvasTexture => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d')!, w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  };
  const wear = (base: string, chips: number) => tex(512, 512, c => {
    c.fillStyle = base; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3000; i++) {
      c.fillStyle = rnd() < .5 ? '#ffffff0b' : '#00000016';
      c.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    for (let i = 0; i < 90; i++) {
      c.fillStyle = '#e8e2cc20';
      c.fillRect(rnd() * 512, rnd() * 512, 8 + rnd() * 45, 1);
    }
    for (let i = 0; i < chips; i++) {
      const x = rnd() * 512, y = rnd() * 512, r = 1 + rnd() * 4;
      c.fillStyle = '#65361d55'; c.fillRect(x - 1, y, 2, 8 + rnd() * 35);
      c.fillStyle = '#4c2c1d'; c.beginPath(); c.ellipse(x, y, r * 1.6, r, rnd() * 3, 0, TAU); c.fill();
      c.fillStyle = '#929a98'; c.fillRect(x - r / 2, y - r / 3, r, r * .6);
    }
  });
  const std = (color: string, metalness: number, roughness: number, map: THREE.Texture | null = null) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness, map });
  const enamel = std('#ffffff', .3, .52, wear('#2d585b', 42));
  const dark = std('#ffffff', .3, .6, wear('#1b373b', 18));
  const brass = std('#ffffff', .8, .36, wear('#b08d52', 0));
  const steel = std('#aeb4b0', .85, .32);
  const rubber = std('#141716', 0, .82);
  const ivory = std('#ded3b2', 0, .55);
  const tape = std('#3b2115', .15, .42);
  const amber = new THREE.MeshStandardMaterial({ color: '#d87813', emissive: '#ff8a08', emissiveIntensity: 1.3, roughness: .25 });

  const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, p: V, r: V = [0, 0, 0]): THREE.Mesh => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(...p); o.rotation.set(...r); g.add(o);
    return o;
  };
  const box = (m: THREE.Material, [w, h, d]: V, p: V, rad = .008, r?: V) =>
    mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(rad, w * .45, h * .45, d * .45)), m, p, r);
  const disc = (m: THREE.Material, r: number, d: number, p: V, n = 32) =>
    mesh(new THREE.CylinderGeometry(r, r, d, n), m, p, [PI / 2, 0, 0]);
  const rod = (m: THREE.Material, a: V, b: V, r: number, n = 12, end = r) => {
    const s = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(s);
    const o = mesh(new THREE.CylinderGeometry(end, r, d.length(), n), m, [0, 0, 0]);
    o.position.copy(s).addScaledVector(d, .5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  const tube = (m: THREE.Material, pts: V[], r: number, n = 48) =>
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, 8), m, [0, 0, 0]);
  const ring = (m: THREE.Material, R: number, r: number, p: V, rot?: V) =>
    mesh(new THREE.TorusGeometry(R, r, 10, 40), m, p, rot);
  const decal = (w: number, h: number, p: V, draw: Draw, glow = 0, r?: V) => {
    const t = tex(Math.round(w * 1400), Math.round(h * 1400), draw);
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: .6, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: glow });
    return mesh(new THREE.PlaneGeometry(w, h), m, p, r);
  };
  const words = (c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, col: string, max: number) => {
    c.fillStyle = col; c.font = `bold ${size}px Arial, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y, max);
  };
  const label = (s: string, w: number, h: number, p: V, bg = '#152b2d', fg = '#eadfbd') =>
    decal(w, h, p, (c, W, H) => {
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      c.strokeStyle = fg; c.lineWidth = 2; c.strokeRect(3, 3, W - 6, H - 6);
      words(c, s, W / 2, H / 2, H * .62, fg, W * .9);
    });
  const screw = (x: number, y: number, z: number) => {
    disc(steel, .012, .012, [x, y, z], 12);
    box(rubber, [.017, .003, .003], [x, y, z + .007], .001, [0, 0, rnd() * 3]);
  };

  box(enamel, [3, .06, 1], [0, .78, 0], .022);
  rod(steel, [-1.48, .78, .5], [1.48, .78, .5], .009);
  box(enamel, [2.96, 1.36, .38], [0, 1.49, -.29], .035);
  box(dark, [3, .05, .42], [0, 2.175, -.29], .02);
  for (const x of [-1.455, -.34, .02, 1.455]) {
    rod(steel, [x, .83, -.095], [x, 2.14, -.095], .008);
    for (const y of [.86, 1.5, 2.11]) screw(x, y, -.084);
  }
  label('PELAGIC SIGNAL WORKS  ·  HYDROPHONE STATION 9', 1.3, .075, [-.6, 2.085, -.098], '#8f7342', '#171d1b');

  for (const side of [-1, 1]) {
    const x = side * 1.05;
    box(enamel, [.88, .68, .9], [x, .415, -.02], .025);
    box(rubber, [.84, .08, .84], [x, .04, -.02]);
    ([[.2, .2], [.42, .2], [.63, .18]] as const).forEach(([y, h], i) => {
      box(rubber, [.82, h + .012, .012], [x, y, .429]);
      box(dark, [.8, h - .006, .035], [x, y, .444], .012);
      for (const e of [-1, 1]) {
        rod(brass, [x + e * .13, y - .025, .46], [x + e * .13, y - .025, .495], .012);
        screw(x + e * .36, y, .466);
      }
      rod(brass, [x - .17, y - .025, .495], [x + .17, y - .025, .495], .016);
      label(`${side < 0 ? 'A' : 'B'}-${i + 1}  ${side < 0 ? ['CABLES', 'FUSES', 'CHARTS'][i] : ['SPOOLS', 'VALVES', 'TOOLS'][i]}`, .22, .045, [x, y + .045, .463], '#d9cda9', '#1c2524');
    });
  }
  box(dark, [1.24, .67, .04], [0, .415, -.42]);
  for (let i = 0; i < 7; i++) box(rubber, [.6, .018, .025], [0, .3 + i * .05, -.393]);
  rod(brass, [-.61, .17, .2], [.61, .17, .2], .025);

  box(brass, [.82, .64, .025], [-.87, 1.6, -.095], .03);
  decal(.72, .52, [-.87, 1.61, -.08], (c, W, H) => {
    c.fillStyle = '#041b11'; c.fillRect(0, 0, W, H);
    c.lineWidth = 1;
    for (let i = 0; i <= 50; i++) {
      c.strokeStyle = i % 5 ? '#4b9d6b22' : '#70c58d66';
      c.beginPath(); c.moveTo(i * W / 50, 0); c.lineTo(i * W / 50, H); c.stroke();
    }
    for (let i = 0; i <= 40; i++) {
      c.strokeStyle = i % 5 ? '#4b9d6b22' : '#70c58d66';
      c.beginPath(); c.moveTo(0, i * H / 40); c.lineTo(W, i * H / 40); c.stroke();
    }
    for (const [lw, col] of [[18, '#32ff7c22'], [7, '#56ff9366'], [2.5, '#d5ffe0']] as const) {
      c.lineWidth = lw; c.strokeStyle = col; c.beginPath();
      for (let x = 0; x <= W; x += 2) {
        const u = x / W, env = .12 + .9 * Math.exp(-(((u - .32) / .12) ** 2)) + .6 * Math.exp(-(((u - .74) / .09) ** 2));
        const y = H / 2 - H * .27 * env * (Math.sin(u * 150) * .8 + Math.sin(u * 61) * .2);
        if (x) c.lineTo(x, y); else c.moveTo(x, y);
      }
      c.stroke();
    }
    words(c, 'CH A  20 mV      2 ms/DIV', W * .5, H * .93, H * .055, '#9fe8b4', W);
  }, .85);
  for (const e of [-1, 1]) {
    box(rubber, [.76, .035, .065], [-.87, 1.61 + e * .277, -.063], .015);
    box(rubber, [.035, .54, .065], [-.87 + e * .377, 1.61, -.063], .015);
    for (const f of [-1, 1]) screw(-.87 + e * .39, 1.6 + f * .3, -.078);
  }
  box(dark, [.82, .025, .13], [-.87, 1.935, -.045]);
  label('SONARSCOPE  TYPE 7', .4, .045, [-.87, 1.995, -.097]);

  const knob = (x: number, y: number, name: string) => {
    disc(brass, .058, .012, [x, y, -.092]);
    disc(rubber, .046, .06, [x, y, -.062], 18);
    disc(steel, .032, .008, [x, y, -.028]);
    const a = rnd() * 2 - 1;
    box(ivory, [.007, .034, .005], [x - Math.sin(a) * .016, y + Math.cos(a) * .016, -.022], .002, [0, 0, a]);
    label(name, .14, .035, [x, y - .085, -.097]);
  };
  (['GAIN', 'TIMEBASE', 'TRIGGER'] as const).forEach((n, i) => knob(-1.27 + i * .17, 1.12, n));
  (['CH A', 'CH B', 'FILTER'] as const).forEach((n, i) => {
    const x = -.75 + i * .13;
    disc(brass, .028, .022, [x, 1.11, -.09], 6);
    rod(steel, [x, 1.11, -.085], [x, i === 1 ? 1.075 : 1.15, -.025], .008, 10, .014);
    mesh(new THREE.SphereGeometry(.018, 16, 10), amber, [x, 1.2, -.092]);
    label(n, .105, .035, [x, 1.035, -.097]);
  });

  decal(.27, .27, [-.16, 1.79, -.094], (c, W) => {
    const m = W / 2;
    c.fillStyle = '#ded2ac'; c.fillRect(0, 0, W, W);
    for (let i = 0; i <= 30; i++) {
      const a = PI * .75 + i * PI * .05;
      c.strokeStyle = '#1b2928'; c.lineWidth = i % 5 ? 2 : 6; c.beginPath();
      c.moveTo(m + Math.cos(a) * m * .7, m + Math.sin(a) * m * .7);
      c.lineTo(m + Math.cos(a) * m * .85, m + Math.sin(a) * m * .85); c.stroke();
    }
    words(c, 'DEPTH m', m, W * .7, W * .09, '#1b2928', W);
    words(c, '340', m, W * .82, W * .1, '#8a351e', W);
    c.lineWidth = 7; c.strokeStyle = '#a23c1e'; c.beginPath(); c.moveTo(m, m); c.lineTo(W * .76, W * .3); c.stroke();
  });
  ring(brass, .135, .018, [-.16, 1.79, -.085]);
  disc(steel, .016, .018, [-.16, 1.79, -.09]);
  for (let i = 0; i < 9; i++) box(rubber, [.24, .016, .02], [-.16, 1.23 + i * .037, -.097]);
  label('MONITOR', .18, .04, [-.16, 1.58, -.097]);

  box(dark, [1.38, 1.05, .025], [.74, 1.55, -.097], .02);
  const flange = new THREE.Shape();
  flange.absarc(0, 0, .265, 0, TAU, false);
  for (let k = 0; k < 3; k++) {
    const a = k * TAU / 3 + PI / 2, hole = new THREE.Path();
    hole.moveTo(Math.cos(a) * .075, Math.sin(a) * .075);
    hole.absarc(0, 0, .22, a - .72, a + .72, false);
    hole.closePath(); flange.holes.push(hole);
  }
  const reelGeo = new THREE.ExtrudeGeometry(flange, { depth: .006, bevelSize: .003, bevelThickness: .003, bevelSegments: 2, curveSegments: 32 });
  ([[.39, .2, .25], [1.07, .14, -.4]] as const).forEach(([x, pack, turn]) => {
    mesh(reelGeo, steel, [x, 1.775, -.07], [0, 0, turn]);
    disc(tape, pack, .022, [x, 1.775, -.048], 48);
    mesh(reelGeo, steel, [x, 1.775, -.03], [0, 0, turn]);
    disc(brass, .058, .035, [x, 1.775, -.012]);
    disc(rubber, .022, .05, [x, 1.775, -.003], 6);
    for (let k = 0; k < 3; k++) screw(x + .04 * Math.cos(k * TAU / 3 + turn), 1.775 + .04 * Math.sin(k * TAU / 3 + turn), .009);
  });
  const path: V[] = [[.19, 1.775, -.048], [.23, 1.42, -.048], [.26, 1.385, -.048], [.55, 1.365, -.048], [.91, 1.365, -.048], [1.2, 1.385, -.048], [1.235, 1.42, -.048], [1.21, 1.775, -.048]];
  path.reduce((a, b) => { rod(tape, a, b, .005); return b; });
  for (const x of [.265, 1.195]) {
    disc(brass, .034, .055, [x, 1.42, -.06]);
    disc(steel, .012, .07, [x, 1.42, -.05]);
  }
  box(brass, [.34, .07, .05], [.73, 1.425, -.065]);
  for (const x of [.62, .73, .84]) rod(steel, [x, 1.366, -.052], [x, 1.405, -.052], .026, 20);
  label('ERASE      REC      PLAY', .31, .034, [.73, 1.43, -.038]);

  ([[.45, 'LEFT', -.35], [1.02, 'RIGHT', .2]] as const).forEach(([x, name, a]) => {
    box(brass, [.43, .25, .035], [x, 1.175, -.08], .02);
    decal(.38, .2, [x, 1.175, -.061], (c, W, H) => {
      c.fillStyle = '#e8bd70'; c.fillRect(0, 0, W, H);
      c.lineWidth = 5; c.strokeStyle = '#27251c';
      c.beginPath(); c.arc(W / 2, H * 1.15, H * .78, PI * 1.25, PI * 1.75); c.stroke();
      for (let i = 0; i <= 10; i++) {
        const t = PI * (1.25 + i * .05);
        c.strokeStyle = i > 7 ? '#a62d18' : '#27251c'; c.beginPath();
        c.moveTo(W / 2 + Math.cos(t) * H * .78, H * 1.15 + Math.sin(t) * H * .78);
        c.lineTo(W / 2 + Math.cos(t) * H * .9, H * 1.15 + Math.sin(t) * H * .9); c.stroke();
      }
      words(c, '-20   -10   -5    0   +3', W / 2, H * .14, H * .1, '#27251c', W * .9);
      words(c, `VU  ${name}`, W / 2, H * .73, H * .13, '#27251c', W);
      c.strokeStyle = '#161511'; c.beginPath(); c.moveTo(W / 2, H); c.lineTo(W / 2 + Math.sin(a) * H * .75, H - Math.cos(a) * H * .75); c.stroke();
    }, .35);
  });
  box(brass, [.82, .035, .18], [.73, .83, -.02]);
  (['REW', 'PLAY', 'STOP', 'FWD', 'REC'] as const).forEach((n, i) => {
    const x = .43 + i * .15, y = n === 'PLAY' ? .878 : .9;
    box(n === 'REC' ? amber : ivory, [.125, .065, .13], [x, y, -.015], .016);
    label(n, .1, .038, [x, y, .051], n === 'REC' ? '#9b4312' : '#d9cda9', n === 'REC' ? '#fff0c8' : '#17201f');
  });

  const coil: V[] = [];
  for (let i = 0; i <= 240; i++) {
    const a = i / 240 * TAU * 6, r = .17 + Math.sin(a * .63) * .016;
    coil.push([-1.08 + Math.cos(a) * r, .825 + i * .00018, .23 + Math.sin(a) * r]);
  }
  coil.push([-.93, .88, .1], [-1.05, .84, -.02], [-1.3, .93, -.05]);
  tube(rubber, coil, .011, 480);
  rod(steel, [-1.3, .93, -.11], [-1.3, .93, -.03], .022);
  disc(brass, .035, .018, [-1.3, .93, -.094], 6);

  const hx = -.48, hy = .905, hz = .23;
  for (const e of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(.093, .072, .065, 32), enamel, [hx + e * .14, hy, hz], [0, 0, e * PI / 2]);
    ring(rubber, .065, .028, [hx + e * .1, hy, hz], [0, PI / 2, 0]);
    rod(brass, [hx + e * .175, hy, hz], [hx + e * .175, hy + .12, hz], .011);
    mesh(new THREE.SphereGeometry(.022, 16, 10), brass, [hx + e * .175, hy, hz]);
  }
  tube(steel, [[hx - .175, hy + .11, hz], [hx - .15, hy + .22, hz], [hx, hy + .29, hz], [hx + .15, hy + .22, hz], [hx + .175, hy + .11, hz]], .012);
  tube(rubber, [[hx - .12, hy + .247, hz], [hx, hy + .29, hz], [hx + .12, hy + .247, hz]], .028);
  tube(rubber, [[hx - .17, hy - .03, hz], [hx - .23, .825, .32], [hx - .02, .822, .37], [hx + .22, .822, .08], [-.28, .93, -.095]], .007, 90);

  box(enamel, [.23, .065, .19], [-.02, .843, .23], .028);
  box(brass, [.13, .028, .05], [-.02, .882, .295], .012);
  label('PUSH TO TALK', .17, .032, [-.02, .84, .327]);
  rod(steel, [-.02, .87, .2], [-.02, 1.17, .2], .018);
  rod(brass, [-.02, .87, .2], [-.02, .93, .2], .036, 24, .024);
  mesh(new THREE.CapsuleGeometry(.062, .08, 8, 24), steel, [-.02, 1.25, .2]);
  for (let i = 0; i < 9; i++) ring(rubber, .062, .004, [-.02, 1.21 + i * .01, .2], [PI / 2, 0, 0]);
  ring(brass, .068, .009, [-.02, 1.25, .2]);

  const yaw = -.14;
  box(tape, [.4, .012, .31], [.52, .816, .25], .005, [0, yaw, 0]);
  box(ivory, [.38, .032, .29], [.52, .838, .25], .003, [0, yaw, 0]);
  box(tape, [.4, .012, .31], [.52, .86, .25], .005, [0, yaw, 0]);
  decal(.37, .28, [.52, .8668, .25], (c, W, H) => {
    c.fillStyle = '#56382a'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 350; i++) { c.fillStyle = '#d5b98b22'; c.fillRect(rnd() * W, rnd() * H, rnd() * 12, 2); }
    c.fillStyle = '#d8caa0'; c.fillRect(W * .12, H * .18, W * .76, H * .48);
    words(c, 'SERVICE LOG', W / 2, H * .33, H * .14, '#1d2926', W * .7);
    words(c, 'STATION 9  ·  1974', W / 2, H * .52, H * .08, '#1d2926', W * .7);
  }, 0, [-PI / 2, 0, yaw]);
  rod(brass, [.78, .824, .39], [1.04, .824, .24], .013, 6);
  rod(ivory, [1.04, .824, .24], [1.078, .824, .218], .013, 6, .003);
  rod(rubber, [1.078, .824, .218], [1.088, .824, .212], .003, 6, .0005);
  rod(tape, [.755, .824, .404], [.78, .824, .39], .014);

  return g;
}
