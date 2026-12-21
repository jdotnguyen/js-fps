import * as THREE from 'three';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { canvasTex } from './conservatory.ts';
import { PieceBuilder, type PieceDef } from './types.ts';

const PI = Math.PI;
const smooth = THREE.MathUtils.smoothstep;

function nameplate(title: string, cream: boolean) {
  const map = canvasTex(1024, 192, (c) => {
    c.fillStyle = cream ? '#eaddbb' : '#111618';
    c.fillRect(0, 0, 1024, 192);
    c.strokeStyle = cream ? '#47371e' : '#b9afa0';
    c.lineWidth = 5;
    c.strokeRect(12, 12, 1000, 168);
    c.fillStyle = cream ? '#141a1d' : '#ffefd4';
    c.textAlign = 'center';
    c.font = 'bold 130px Arial, sans-serif';
    c.fillText(title, 512, 142, 886);
  });
  return new THREE.MeshBasicMaterial({ map, color: cream ? 0xcac6bb : 0xfff4e3, toneMapped: false });
}

function dial() {
  const map = canvasTex(384, 384, (c) => {
    const paper = c.createRadialGradient(178, 209, 25, 192, 192, 189);
    paper.addColorStop(0, '#fff6df');
    paper.addColorStop(0.82, '#eddab7');
    paper.addColorStop(1, '#68523a');
    c.fillStyle = paper;
    c.fillRect(0, 0, 384, 384);
    c.translate(192, 192);
    c.textAlign = 'center';
    c.font = 'bold 26px Arial';
    for (let n = 0; n <= 40; n++) {
      const angle = (n / 40 - 0.5) * PI * 1.5;
      c.save();
      c.rotate(angle);
      c.fillStyle = n > 32 ? '#b8311b' : '#16232a';
      c.fillRect(-2, -157, 4, n % 5 ? 12 : 29);
      c.restore();
      if (!(n % 5)) {
        c.fillStyle = '#181916';
        c.fillText(String(n / 5), Math.sin(angle) * 107, -Math.cos(angle) * 107 + 9);
      }
    }
    c.font = 'bold 21px monospace';
    c.fillText('BAR', 0, 76);
    c.font = '16px monospace';
    c.fillText('TAG / 09', 0, 107);
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.32 });
}

/** S02, around the two standard door sockets. The centre stays clear for two people. */
export const pressureLock: PieceDef = {
  id: 'conservatory_pressure_lock',
  family: 'prop',
  footprint: [0, 0],
  generate(_params, rng, m) {
    const b = new PieceBuilder();
    const bronze = m.steelScratched.clone();
    bronze.color.setHex(0xc28c54);
    bronze.roughness = 0.51;
    const enamel = m.paintTeal.clone();
    enamel.color.setHex(0x6caba5);
    const light = new THREE.MeshBasicMaterial({ color: 0xffd59d });
    const cool = new THREE.MeshBasicMaterial({ color: 0xc3edeb });
    const amber = new THREE.MeshStandardMaterial({ color: 0xf18413, emissive: 0xff7e06, emissiveIntensity: 1.25, roughness: 0.24 });
    const metal = m.steelScratched;
    const dark = m.steelDark;
    type Mat = THREE.Material;
    const box = (mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number, bevel = 0) =>
      b.add(bevel ? rounded(w, h, d, bevel, 1) : slab(w, h, d, 1), mat, at(x, y, z));
    const cyl = (mat: Mat, x: number, y: number, z: number, r: number, length: number, rx = 0, rz = 0, n = 14) =>
      b.add(new THREE.CylinderGeometry(r, r, length, n), mat, at(x, y, z, rx, 0, rz));
    const plate = (mat: Mat, w: number, h: number, transform: THREE.Matrix4) =>
      b.add(new THREE.PlaneGeometry(w, h), mat, transform);
    const screw = new THREE.CylinderGeometry(0.012, 0.012, 0.013, 6).rotateX(PI / 2);

    // Worn jamb surround, the two guard lamps and a broad enamel destination plate.
    box(m.paintBone, 0, 2.77, -1.662, 2.65, 0.62, 0.053, 0.025);
    box(dark, 0, 2.71, -1.611, 1.66, 0.34, 0.044, 0.018);
    plate(nameplate('CONSERVATORY', true), 1.63, 0.31, at(0, 2.71, -1.584));
    for (const s of [-1, 1]) {
      for (const y of [2.6, 2.82]) b.add(screw, dark, at(s * 0.768, y, -1.575));
      box(m.paintBone, s * 1.49, 1.24, -1.686, 0.35, 2.48, 0.15);
      box(enamel, s * 1.49, 1.22, -1.599, 0.35, 0.31, 0.028);
      box(m.paintDark, s * 1.35, 1.62, -1.55, 0.094, 3.24, 0.13, 0.015);
      const x = s * 1.014;
      box(dark, x, 2.6, -1.61, 0.18, 0.34, 0.048, 0.02);
      cyl(light, x, 2.59, -1.505, 0.052, 0.175);
      for (const y of [2.48, 2.71]) cyl(bronze, x, y, -1.505, 0.088, 0.048);
      for (const y of [2.555, 2.63]) {
        b.add(new THREE.TorusGeometry(0.079, 0.006, 6, 16), dark, at(x, y, -1.505, PI / 2));
      }
      for (let i = 0; i < 8; i++) cyl(dark, x + 0.076 * Math.sin(i * PI / 4), 2.59, -1.505 + 0.076 * Math.cos(i * PI / 4), 0.005, 0.22, 0, 0, 6);
    }
    b.light([-0.3, 2.25, -0.71], 'wall', 0, undefined, { embedded: true });
    b.light([-0.89, 1.49, 0.49], 'wall', 0, undefined, { embedded: true });
    b.light([-0.89, 1.49, -0.63], 'wall', 0, undefined, { embedded: true });
    box(m.hazardClean, 0, 0.009, -1.62, 2.03, 0.017, 0.09);

    // Run the painted stripe to the stair door. Gasketed steam mains above the waiting bench,
    // brightwork on the return pipes, and a low overhead rail with two protected tubes.
    for (const s of [-1, 1]) {
      box(enamel, 1.658 * s, 1.22, 0, 0.061, 0.31, 3.43);
      box(m.steelBrushed, 1.664 * s, 0.13, 0, 0.05, 0.235, 3.48);
      for (const z of [-1.43, 1.46]) {
        box(dark, s * 1.62, 1.64, z, 0.12, 3.28, 0.118, 0.01);
        for (const y of [0.3, 0.94, 1.62, 2.34, 2.94]) cyl(metal, s * 1.55, y, z, 0.019, 0.026, 0, PI / 2, 6);
      }
      const py = s < 0 ? 2.18 : 2.77;
      const r = s < 0 ? 0.151 : 0.102;
      cyl(m.paintBone, s * 1.47, py, 0, r, 3.28, PI / 2);
      for (const z of [-1.17, 0.82]) {
        cyl(m.rustDrip, s * 1.47, py, z, r + 0.04, 0.11, PI / 2);
        cyl(dark, s * 1.47, py, z, r + 0.044, 0.011, PI / 2);
        for (let i = 0; i < 10; i++) {
          const a = 2 * PI * i / 10;
          cyl(metal, s * 1.47 + (r + 0.019) * Math.sin(a), py + (r + 0.019) * Math.cos(a), z, 0.013, 0.146, PI / 2, 0, 6);
        }
      }
      for (let i = 0; i < 3; i++) {
        const x = s * (1.12 + i * 0.125);
        cyl(i === 1 ? bronze : dark, x, 3.12, 0, 0.037, 3.46, PI / 2);
        for (const z of [-1.1, 0.12, 1.25]) cyl(metal, x, 3.12, z, 0.051, 0.046, PI / 2);
      }
      box(dark, s * 0.83, 3.09, 0.13, 0.3, 0.106, 1.34, 0.02);
      for (const x of [-0.05, 0.05]) cyl(cool, s * 0.83 + x, 3.006, 0.13, 0.029, 1.22, PI / 2);
      for (let i = 0; i < 5; i++) box(metal, s * 0.83, 2.965, -0.47 + i * 0.3, 0.28, 0.014, 0.023);
    }
    for (const z of [-1.42, 1.46]) box(dark, 0, 3.23, z, 3.32, 0.136, 0.119);

    // Left-hand station. The guarded switch and screws are in the sloping panel's frame.
    box(enamel, -1.401, 0.47, 0.59, 0.49, 0.94, 0.66, 0.036);
    box(dark, -1.39, 0.064, 0.59, 0.52, 0.124, 0.68, 0.018);
    const wedge = new THREE.Shape();
    wedge.moveTo(-1.635, 0.913);
    wedge.lineTo(-1.162, 0.913);
    wedge.lineTo(-1.635, 1.325);
    wedge.closePath();
    b.add(new THREE.ExtrudeGeometry(wedge, { depth: 0.618, bevelEnabled: false }), metal, at(0, 0, 0.281));
    const deck = at(-1.38, 1.12, 0.59, -0.82, PI / 2);
    const local = (x: number, y: number, z: number) => deck.clone().multiply(at(x, y, z));
    b.add(rounded(0.69, 0.68, 0.112, 0.026), enamel, local(0, 0, -0.056));
    b.add(rounded(0.54, 0.131, 0.026, 0.01), dark, local(0, 0.156, 0.012));
    plate(nameplate('EQUALISE', false), 0.502, 0.106, local(0, 0.156, 0.03));
    for (const s of [-1, 1]) {
      for (const y of [-0.296, 0.296]) b.add(screw, metal, local(s * 0.3, y, 0.008));
      b.add(rounded(0.022, 0.246, 0.146, 0.01, 1), dark, local(s * 0.139, -0.119, 0.065));
    }
    for (const [r, z] of [[0.103, 0.021], [0.088, 0.045]] as const) {
      b.add(new THREE.CylinderGeometry(r, r, 0.038, 32).rotateX(PI / 2), r > 0.1 ? metal : bronze, local(0, -0.118, z));
    }
    // Preserve the piece-local stroke after the level re-parents moving parts into the room.
    const moving = b.dynamic(new THREE.Group());
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.081, 0.047, 32).rotateX(PI / 2), amber);
    moving.add(button);
    button.applyMatrix4(local(0, -0.118, 0.084));
    for (const r of [0.025, 0.049, 0.065]) button.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.0025, 6, 30).translate(0, 0, 0.024), light));
    b.solid(-1.74, 0, 0.235, -1.076, 1.26, 0.947, 'metal');

    // The manifold and the instrument bank on the right wall.
    box(enamel, 1.515, 0.858, -0.29, 0.336, 1.716, 1.27, 0.03);
    box(metal, 1.43, 0.897, -0.29, 0.481, 0.073, 1.33, 0.018);
    for (const z of [-0.59, 0.015]) {
      box(dark, 1.327, 0.45, z, 0.031, 0.771, 0.59);
      box(enamel, 1.307, 0.45, z, 0.032, 0.737, 0.556, 0.015);
      box(metal, 1.275, 0.716, z - 0.17, 0.034, 0.098, 0.058);
      for (let i = 0; i < 5; i++) box(dark, 1.283, 0.185 + 0.038 * i, z, 0.021, 0.023, 0.38);
      cyl(bronze, 1.564, 2.28, z, 0.021, 1.24);
      for (const y of [1.85, 2.54]) cyl(metal, 1.564, y, z, 0.034, 0.039);
    }
    const dialFace = dial();
    const needles: THREE.Mesh[] = [];
    const led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdf3712, emissiveIntensity: 1.8 });
    for (const z of [-0.688, -0.29, 0.108]) {
      cyl(bronze, 1.335, 1.45, z, 0.178, 0.075, 0, PI / 2, 32);
      cyl(dark, 1.29, 1.45, z, 0.158, 0.029, 0, PI / 2, 32);
      b.add(new THREE.CircleGeometry(0.148, 40), dialFace, at(1.269, 1.45, z, 0, -PI / 2));
      const needle = b.dynamic(new THREE.Mesh(slab(0.008, 0.131, 0.008).translate(0, 0.047, 0), m.black));
      needle.position.set(1.26, 1.45, z);
      needles.push(needle);
      cyl(bronze, 1.249, 1.45, z, 0.017, 0.023, 0, PI / 2);
      cyl(metal, 1.31, 1.213, z, 0.038, 0.077, 0, PI / 2);
      cyl(led, 1.253, 1.213, z, 0.024, 0.043, 0, PI / 2);
    }
    for (const z of [-0.761, -0.629, -0.497, 0.18]) {
      cyl(dark, 1.32, 1.056, z, 0.037, 0.084, 0, PI / 2);
      cyl(metal, 1.252, 1.062, z, 0.013, 0.09, 0, 1.26);
    }
    cyl(dark, 1.319, 1.09, -0.07, 0.044, 0.132, 0, PI / 2);
    const wheel = b.dynamic(new THREE.Group());
    wheel.position.set(1.245, 1.09, -0.07);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.015, 8, 28).rotateY(PI / 2), bronze));
    for (let i = 0; i < 3; i++) wheel.add(new THREE.Mesh(slab(0.016, 0.09, 0.017).translate(0, 0.043, 0).rotateX(2 * PI * i / 3), dark));
    b.solid(1.195, 0, -0.965, 1.74, 1.737, 0.378, 'metal');
    b.nav(0, 0, 0);

    // A waiting bench. Slatted seat, utility satchel with webbing, a pair of boots under the seat.
    for (const z of [-1.213, -0.073]) {
      box(dark, -1.34, 0.224, z, 0.063, 0.448, 0.062);
      box(dark, -1.461, 0.436, z, 0.411, 0.05, 0.065);
      box(dark, -1.596, 0.708, z, 0.047, 0.535, 0.055);
    }
    for (let i = 0; i < 4; i++) {
      box(m.woodPanel, -1.305 - i * 0.095, 0.473, -0.642, 0.087, 0.046, 1.42, 0.009);
      box(m.woodPanel, -1.542, 0.592 + i * 0.106, -0.642, 0.04, 0.092, 1.42, 0.008);
    }
    const canvas = m.rubber.clone();
    canvas.color.setHex(0x89795a);
    box(canvas, -1.407, 0.689, -0.638, 0.224, 0.398, 0.39, 0.073);
    box(canvas, -1.302, 0.787, -0.638, 0.061, 0.162, 0.398, 0.031);
    for (const z of [-0.756, -0.52]) {
      box(m.rubber, -1.267, 0.719, z, 0.022, 0.289, 0.034, 0.008);
      box(bronze, -1.252, 0.665, z, 0.021, 0.042, 0.055, 0.006);
    }
    for (const z of [-1.067, -0.914]) {
      box(m.rubber, -1.286, 0.067, z, 0.285, 0.115, 0.119, 0.046);
      cyl(canvas, -1.381, 0.208, z, 0.073, 0.278);
      cyl(m.black, -1.381, 0.348, z, 0.063, 0.011);
    }
    b.solid(-1.74, 0, -1.36, -1.217, 0.85, 0.1, 'metal');

    // The damp threshold reflects thin slivers of the amber seal. A diffusing vapour plume
    // rises from each drain, strongest as the two gauge needles meet.
    const streak = canvasTex(384, 256, (c) => {
      for (let i = 0; i < 1250; i++) {
        const y = rng.range(0, 256);
        c.fillStyle = 'rgba(255,190,86,' + (rng.range(0.08, 0.53) * (1 - y / 256)) + ')';
        c.fillRect(rng.range(0, 384), y, rng.range(1, 11), 1);
      }
    });
    const reflection = new THREE.MeshBasicMaterial({ map: streak, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    plate(reflection, 1.9, 1.3, at(0, 0.01, -1.138, -PI / 2));
    const slit = b.dynamic(new THREE.Mesh(slab(1.92, 0.023, 0.016), light));
    slit.position.set(0, 0.033, -1.91);
    const mist = canvasTex(128, 128, (c) => {
      for (let i = 0; i < 19; i++) {
        const x = rng.range(39, 89), y = rng.range(37, 91);
        const fog = c.createRadialGradient(x, y, 0, x, y, rng.range(14, 37));
        fog.addColorStop(0, 'rgba(232,241,239,.32)');
        fog.addColorStop(1, 'rgba(224,242,237,0)');
        c.fillStyle = fog;
        c.fillRect(0, 0, 128, 128);
      }
    });
    const vapour: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
    const puff = new THREE.PlaneGeometry(1, 1);
    for (const s of [-1, 1]) {
      const z = s < 0 ? -1.395 : 0.96;
      box(dark, 1.03 * s, 0.007, z, 0.263, 0.013, 0.332);
      for (let j = 0; j < 8; j++) box(metal, 1.03 * s, 0.019, z - 0.13 + 0.037 * j, 0.238, 0.011, 0.016);
      for (let i = 0; i < 3; i++) {
        const p = new THREE.Mesh(puff, new THREE.MeshBasicMaterial({
          map: mist, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        }));
        moving.add(p);
        p.rotation.order = 'YXZ';
        p.castShadow = false;
        p.position.set(1.03 * s, 0, z);
        vapour.push(p);
      }
    }
    const buttonAtRest = button.position.clone();
    const push = new THREE.Vector3(0, 0, -1).transformDirection(deck);
    let phase = 'idle', elapsed = 0;
    b.soundLoop({ sound: 'ductHiss', pos: [1.23, 1.1, -0.08], gain: 0.25, maxDist: 4,
      cutoff: 2500, reverb: 0.12, active: () => phase === 'ready' });
    b.on('pressure_lock:phase', (payload) => {
      phase = (payload as { phase: string }).phase;
      elapsed = 0;
      if (phase === 'ready') b.soundAt('signalsHaleLock', [0, 1.2, 1.8], { gain: 0.56 });
    });
    b.interact({
      id: 'conservatory_equalise', prompt: 'Equalise pressure',
      box: { min: [-1.68, 0.66, 0.198], max: [-1.012, 1.465, 0.966] },
      enabled: () => phase === 'ready',
      use: (emit) => { if (phase === 'ready') emit('pressure_lock:pressed', {}); },
    });
    b.tick((time, dt, eye) => {
      const prev = elapsed;
      elapsed += dt;
      const cycling = phase === 'cycling';
      const open = phase === 'open' || phase === 'past';
      const flow = open ? 1 : cycling ? smooth(elapsed, 0.86, 4.13) : 0;
      const press = cycling ? smooth(elapsed, 0.46, 0.58) - smooth(elapsed, 0.69, 0.8) : 0;
      if (cycling && prev < 0.54 && elapsed >= 0.54) b.soundAt('intercomClick', [-1.23, 1.08, 0.59], { gain: 0.89 });
      if (cycling && prev < 0.85 && elapsed >= 0.85) {
        b.soundAt('valveTurn', [1.25, 1.1, -0.07], { gain: 0.54 });
        b.soundAt('airlockHiss', [-1.1, 0.14, -1.44], { gain: 0.94 });
      }
      button.position.copy(buttonAtRest).addScaledVector(push, 0.025 * press);
      amber.emissiveIntensity = phase === 'ready' ? 3.1 : cycling ? 1.04 : 0.38;
      led.emissive.setHex(flow >= 0.96 ? 0x36eeb1 : phase === 'cycling' ? 0xfbb355 : 0xb62109);
      const turn = open ? 1 : cycling ? smooth(elapsed, 0.55, 2.2) : 0;
      wheel.rotation.x = turn * 2.5;
      needles.forEach((n, i) => { n.rotation.x = (i - 1) * 1.24 * (1 - flow) + 0.16; });
      slit.visible = !open;
      reflection.opacity = open ? 0.18 : 0.8;
      const strength = cycling ? Math.sin(flow * PI) : 0;
      vapour.forEach((p, i) => {
        const u = (time * 0.65 + i * 0.31) % 1;
        p.position.y = u * (0.57 + strength * 0.62);
        p.position.x = (i < 3 ? -1 : 1) * (1.03 + 0.099 * u * Math.sin(4 * u + i));
        p.scale.setScalar(0.23 + u * (0.53 + strength * 0.58));
        p.material.opacity = Math.sin(u * PI) * (0.18 + strength * 0.39);
        if (eye) p.rotation.y = Math.atan2(eye.x - 4 - p.position.x, eye.z + 8 - p.position.z);
        p.rotation.z = i + u * 1.3;
      });
    });
    return b.build();
  },
};
