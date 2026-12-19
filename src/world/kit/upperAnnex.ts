import * as THREE from 'three';
import type { PowerState } from '../../game/upperPower.ts';
import { at, boxUv, cylinderBetween, MergeBuilder, pipe, rounded } from './geom.ts';
import { PieceBuilder, type PieceDef, type Vec3 } from './types.ts';
import { indexWheel, motorConsole } from './upperMotor.ts';
import { canvasTexture, glow, std } from './upperIndustryShared.ts';

const quarter = Math.PI / 2;
const brass = std(0xc58d51, 0.35, 0.66);
const yellow = std(0xf9b34e, 0.48, 0.13);
const bulbs = glow(0xffbf67, 1.85);
const porcelain = glow(0xbdeafa, 1.35);
const reflector = glow(0xffb454, 0.48, 0x956622);
brass.userData.flat = yellow.userData.flat = true;
porcelain.userData.glow = bulbs.userData.glow = true;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function box(b: PieceBuilder | MergeBuilder, mat: THREE.Material, size: Vec3, pos: Vec3, bevel = 0) {
  b.add(bevel ? rounded(...size, bevel, 1) : boxUv(...size), mat, at(...pos));
}

function bind(b: PieceBuilder, pump: boolean, change: (on: boolean) => void) {
  change(false);
  b.on('level:reset', () => change(false));
  if (pump) b.on('upper:power', data => change((data as PowerState).sump));
  else b.on('upper:drive', data => change((data as { running: boolean }).running));
}

/** Inset smoked glass with a lit station number band. Both states stay resident. */
function panel(b: PieceBuilder, centre: Vec3, yaw: number, w: number, h: number, pump: boolean,
    title: string, off: string, on: string) {
  for (const active of [false, true]) {
    const map = canvasTexture(768, 256, ctx => {
      const tint = active ? '#78efd3' : '#ffbe69';
      ctx.fillStyle = '#0c1c21';
      ctx.fillRect(0, 0, 768, 256);
      ctx.fillStyle = tint;
      ctx.fillRect(0, 132, 768, 124);
      ctx.fillRect(15, 18, 14, 90);
      ctx.fillRect(739, 18, 14, 90);
      ctx.textAlign = 'center';
      ctx.font = 'bold 86px Arial';
      ctx.fillStyle = '#e1edea';
      ctx.fillText(title, 384, 96, 678);
      ctx.fillStyle = '#12262b';
      ctx.font = 'bold 84px Arial';
      ctx.fillText(active ? on : off, 384, 224, 725);
    });
    const screen = b.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map })));
    screen.position.set(...centre);
    screen.rotation.y = yaw;
    screen.userData.noShadow = true;
    bind(b, pump, state => { screen.visible = active === state; });
  }
}

/** Local X crosses the tank. Every tread, landing and side rail carries collision.
 * A bank of insulated mains occupies the space inside the bridge between the stairs. */
const span: PieceDef = {
  id: 'ud_span', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    b.solidC(0, 1, 0, 20, 2, 3.2, 'grate');
    box(b, m.grating, [20, 0.085, 3.18], [0, 1.958, 0]);
    box(b, m.steelDark, [20, 1.64, 2.12], [0, 0.82, 0]);
    // Bolted blind flanges on the header stack by each stair.
    for (const y of [0.55, 1.64, 2.73, 3.82]) {
      b.add(new THREE.CylinderGeometry(0.49, 0.49, 19.92, 24), y > 3 ? m.paintBone : m.paintTeal, at(0, y, -2.87, 0, 0, quarter));
      for (const x of [-9.85, -6, -2, 2, 6, 9.85]) {
        b.add(new THREE.CylinderGeometry(0.54, 0.54, 0.12, 24), m.steelBrushed, at(x, y, -2.87, 0, 0, quarter));
      }
      for (const side of [-1, 1]) {
        const x = 9.965 * side;
        b.add(new THREE.CylinderGeometry(0.525, 0.525, 0.068, 28), m.steelDark, at(x, y, -2.87, 0, 0, quarter));
        b.add(new THREE.CylinderGeometry(0.345, 0.345, 0.089, 28), m.paintTeal, at(x, y, -2.87, 0, 0, quarter));
        for (let j = 0; j < 12; j++) {
          const a = j * Math.PI / 6;
          b.add(new THREE.CylinderGeometry(0.033, 0.033, 0.072, 6), brass,
            at(side * 10, y + 0.437 * Math.cos(a), -2.87 + 0.437 * Math.sin(a), 0, 0, quarter));
        }
        // Bleed lines turn back into the wall through a short gland.
        b.add(pipe([v(x, y, -2.87), v(x + side * 0.22, y, -2.87),
          v(x + side * 0.35, y, -3.02), v(x + side * 0.35, y, -3.76)], 0.072), brass);
        b.add(new THREE.CylinderGeometry(0.123, 0.123, 0.103, 16), m.steelBrushed,
          at(x + side * 0.35, y, -3.67, quarter));
      }
    }
    b.solid(-10.39, 0, -3.75, 10.39, 4.38, -2.28);
    // Suspended feeder runs and fused disconnects above head height. The main
    // branches step down, away from the cable tray, before diving into the wall.
    for (let j = 0; j < 3; j++) {
      const y = 4.65 + 0.16 * j;
      const z = -3.49 + 0.064 * j;
      const x = 14.96 + j * 0.2;
      b.add(pipe([v(-x, 3.92, z), v(-x, y - 0.29, z), v(-x + 0.27, y, z),
        v(-x + 1.5, y, z), v(0, y, z), v(x - 1.5, y, z), v(x - 0.27, y, z), v(x, y - 0.29, z),
        v(x, 3.92, z)], 0.068, 1, 8), j === 1 ? brass : m.cable);
    }
    for (let x = -14; x <= 14; x += 2) {
      box(b, m.steelBrushed, [0.085, 0.63, 0.43], [x, 4.81, -3.53], 0.024);
      for (const y of [4.58, 5.04]) box(b, brass, [0.055, 0.052, 0.045], [x, y, -3.31]);
    }
    for (const s of [-1, 1]) {
      const x = s * 15.17;
      box(b, m.paintBone, [1.31, 0.98, 0.58], [x, 3.54, -3.45], 0.075);
      box(b, m.steelDark, [1.16, 0.77, 0.06], [x, 3.54, -3.145], 0.03);
      box(b, m.paintTeal, [1.08, 0.707, 0.06], [x, 3.54, -3.115], 0.03);
      for (let i = 0; i < 7; i++) {
        box(b, m.steelDark, [0.47, 0.026, 0.041], [x + s * 0.211, 3.34 + 0.065 * i, -3.084]);
      }
      for (const dx of [-0.16, -0.36]) {
        box(b, brass, [0.136, 0.43, 0.065], [x + s * dx, 3.54, -3.07], 0.021);
        box(b, bulbs, [0.074, 0.35, 0.04], [x + s * dx, 3.54, -3.027]);
      }
    }
    for (const s of [-1, 1]) {
      const z = s * 1.55;
      box(b, m.steelDark, [20, 0.31, 0.17], [0, 1.81, z]);
      box(b, yellow, [20, 0.075, 0.11], [0, 2.035, z]);
      b.solidC(0, 2.6, z, 20, 1.2, 0.1);
      for (let x = -10; x <= 10; x += 2) {
        box(b, m.steelDark, [0.096, 1.25, 0.094], [x, 2.575, z]);
        box(b, m.steelBrushed, [0.16, 0.19, 0.12], [x, 2.13, z]);
        if (x % 4 === 0) box(b, bulbs, [0.09, 0.045, 0.135], [x, 2.18, z]);
        if (s > 0) box(b, m.steelBrushed, [0.14, 0.17, 3.08], [x, 1.88, 0]);
      }
      for (const h of [0.56, 1.19]) {
        b.add(cylinderBetween(v(-10, 2 + h, z), v(10, 2 + h, z), 0.038), yellow);
        for (const end of [-1, 1]) {
          b.add(cylinderBetween(v(10 * end, 2 + h, z), v(14 * end, h, z), 0.038), yellow);
        }
      }
      for (let i = 0; i < 10; i++) {
        const x = s * (13.8 - i * 0.4);
        const y = (i + 1) * 0.2;
        box(b, m.steelDark, [0.398, y - 0.055, 3.1], [x, (y - 0.055) / 2, 0]);
        box(b, m.grating, [0.397, 0.06, 3.15], [x, y - 0.03, 0]);
        box(b, yellow, [0.044, 0.067, 3.16], [x + s * 0.18, y - 0.031, 0]);
        // Let the tread nosing overlap the riser. Flush edges on the voxel
        // boundary can otherwise cut the navmesh across an entire flight.
        b.solidC(x, y / 2, 0, 0.434, y, 3.15, 'grate');
        b.nav(x, y, 0);
        for (const edge of [-1.55, 1.55]) {
          b.solidC(x, (y + 1.12) / 2, edge, 0.4, y + 1.12, 0.1);
          if (!(i % 3)) box(b, m.steelBrushed, [0.08, 1.18, 0.08], [x, y + 0.53, edge]);
        }
      }
    }
    for (let x = -10; x <= 10; x += 2) b.nav(x, 2, 0);
    for (const y of [0.4, 1.19]) {
      b.add(new THREE.CylinderGeometry(0.345, 0.345, 20, 24), m.paintBone, at(0, y, 1.23, 0, 0, quarter));
      for (let x = -9; x <= 9; x += 2) {
        b.add(new THREE.CylinderGeometry(0.377, 0.377, 0.12, 20), brass, at(x, y, 1.23, 0, 0, quarter));
      }
    }
    // A paired busway runs through the portals, with a separate, sagging
    // instrument loom slung from the north brackets.
    for (const z of [-0.43, 0.43]) {
      box(b, m.steelBrushed, [21, 0.16, 0.09], [0, 5.55, z]);
      for (const dz of [-0.09, 0.09]) {
        b.add(cylinderBetween(v(-10.5, 5.56, z + dz), v(10.5, 5.56, z + dz), 0.047, 8), m.cable);
      }
    }
    for (const end of [-10.5, 10.5]) {
      box(b, m.steelDark, [0.56, 0.92, 1.34], [end, 5.94, 0], 0.05);
      box(b, brass, [0.62, 0.08, 1.4], [end, 5.63, 0]);
    }
    for (const x of [-8, 0]) for (const dz of [0, 0.085]) {
      const z = -1.69 + dz;
      b.add(pipe([v(x, 4.84, z), v(x + 2, 4.39, z), v(x + 4, 4.23 + dz, z),
        v(x + 6, 4.39, z), v(x + 8, 4.84, z)], 0.034, 1, 7), dz ? brass : m.cable);
    }
    for (const x of [-8, 0, 8]) {
      for (const z of [-1.77, 1.77]) {
        box(b, m.steelDark, [0.26, 6.4, 0.24], [x, 3.2, z]);
        box(b, m.paintBone, [0.32, 0.34, 0.29], [x, 2.89, z]);
        const s = Math.sign(z);
        for (const dx of [-0.119, 0.119]) {
          box(b, m.steelBrushed, [0.044, 2.18, 0.31], [x + dx, 4.18, z]);
          b.add(boxUv(0.045, 1.13, 0.155), yellow, at(x + dx, 4.77, s * 1.32, s * 0.79));
        }
        box(b, m.paintTeal, [0.32, 0.87, 0.32], [x, 3.8, z], 0.03);
        box(b, porcelain, [0.334, 0.61, 0.064], [x, 3.8, z - s * 0.059]);
        for (const y of [3.54, 3.8, 4.06]) box(b, brass, [0.35, 0.027, 0.33], [x, y, z]);
        b.solidC(x, 3.2, z, 0.29, 6.4, 0.26);
      }
      box(b, m.steelDark, [0.26, 0.31, 4.05], [x, 5.28, 0]);
      for (const z of [-1.16, 1.16]) {
        box(b, brass, [0.19, 0.108, 0.86], [x, 5.09, z]);
        box(b, bulbs, [0.119, 0.068, 0.75], [x, 5.03, z]);
      }
    }
    return b.build();
  },
};

/** The sump is fenced on all four sides whenever water is present. Its moving
 * surface covers the enclosed tank only, never the room's walkable floors. */
const sluice: PieceDef = {
  id: 'ud_sluice', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    box(b, m.paintTeal, [20, 1.19, 0.24], [0, 0.595, 2]);
    box(b, yellow, [20, 0.07, 0.26], [0, 1.217, 2]);
    b.solidC(0, 0.625, 2, 20, 1.25, 0.25);
    for (let x = -10; x <= 10; x += 2) {
      box(b, m.steelDark, [0.14, 1.28, 0.34], [x, 0.64, 2]);
      for (const y of [0.18, 1.07]) {
        b.add(new THREE.CylinderGeometry(0.036, 0.036, 0.36, 6), brass, at(x, y, 2, quarter));
      }
      // Ridged depth staves carry the same metre marks whether flooded or dry.
      if (x % 4 === 0) {
        box(b, m.steelDark, [0.24, 1.18, 0.066], [x, 0.62, 1.79]);
        for (let i = 1; i <= 11; i++) {
          const major = i % 5 === 0;
          box(b, major ? bulbs : m.paintBone, [major ? 0.19 : 0.1, major ? 0.044 : 0.028, 0.016],
            [x + (major ? 0 : 0.045), i * 0.1, 1.753]);
        }
        box(b, m.steelBrushed, [0.69, 0.167, 0.17], [x, 1.115, 1.79], 0.029);
        box(b, porcelain, [0.58, 0.061, 0.044], [x, 1.094, 1.697]);
      }
    }
    for (const s of [-1, 1]) {
      const x = s * 10;
      b.solidC(x, 0.625, -3.1, 0.25, 1.25, 2.6);
      box(b, m.paintTeal, [0.25, 1.25, 2.6], [x, 0.625, -3.1]);
      box(b, yellow, [0.28, 0.058, 2.6], [x, 1.25, -3.1]);
      for (const z of [-1.8, 2, 5.67]) {
        const h = s > 0 && z < 0 ? 1.54 : 3.64;
        box(b, m.steelDark, [0.32, h, 0.29], [x, h / 2, z]);
        b.solidC(x, h / 2, z, 0.32, h, 0.29);
        box(b, m.steelBrushed, [0.39, 0.17, 0.39], [x, 0.09, z]);
        box(b, yellow, [0.33, 0.24, 0.31], [x, 1.37, z]);
        if (h > 2) {
          box(b, m.paintTeal, [0.37, 1.2, 0.32], [x, 2.17, z], 0.026);
          for (const side of [-1, 1]) {
            box(b, brass, [0.029, 0.98, 0.14], [x + side * 0.19, 2.17, z]);
            box(b, porcelain, [0.017, 0.83, 0.072], [x + side * 0.21, 2.17, z]);
          }
        }
      }
      for (const pump of [false, true]) {
        const z = pump ? 0.1 : 3.835;
        const size = pump ? 3.8 : 3.67;
        // Leave the far sill low to frame the motor through the entrance.
        if (!pump || s < 0) {
          box(b, m.steelDark, [0.33, 0.79, size], [x, 3.25, z]);
          box(b, brass, [0.36, 0.041, size], [x, 2.85, z]);
          if (pump) {
            panel(b, [x - 0.17, 3.25, z], -quarter, 3.04, 0.704, true,
              '←  BRIDGE  /  PUMP', 'LOWER FLOODED', 'LOWER OPEN');
          } else {
            panel(b, [x + s * 0.17, 3.25, z], s * quarter, 2.47, 0.704, false,
              'OPERATIONS', 'START MOTOR', 'RETURN OPEN');
          }
        }
        // The east side of the cable run stays accessible. Its actual lock is
        // the pressure door in the south wall, also tracked by navigation.
        if (!pump && s > 0) continue;
        const gate = new MergeBuilder();
        box(gate, m.steelDark, [0.153, 1, size], [0, 0.5, 0]);
        box(gate, m.paintTeal, [0.175, 0.8, size - 0.38], [0, 0.5, 0], 0.038);
        box(gate, yellow, [0.208, 0.088, size], [0, 1.25, 0]);
        for (let i = -5; i <= 5; i++) {
          box(gate, m.steelBrushed, [0.2, 1.08, 0.051], [0, 0.68, i * 0.29]);
          gate.add(boxUv(0.214, 0.072, 0.115), reflector, at(0, 1.105, i * 0.29, -0.46));
        }
        const leaf = b.dynamic(gate.build('ud_flood_leaf'));
        leaf.position.set(x, 0, z);
        const solid = b.navGate(x - 0.104, 0, z - size / 2, x + 0.104, 1.3, z + size / 2);
        bind(b, pump, open => {
          leaf.visible = !open;
          solid.setEnabled(!open);
        });
      }
    }

    const surface = new THREE.PlaneGeometry(20, 6.4, 94, 32);
    surface.rotateX(-quarter);
    // Keep room reflections and local lighting. Calculate displacement and its
    // gradient together on the GPU without streaming new geometry every frame.
    const waterMat = std(0x246073, 0.13, 0.32, { envMapIntensity: 1.46 });
    const clock = { value: 0 };
    waterMat.customProgramCacheKey = () => 'drive-sump';
    waterMat.onBeforeCompile = shader => {
      shader.uniforms.sumpTime = clock;
      shader.vertexShader = 'uniform float sumpTime; varying vec2 vBasin;\n' + shader.vertexShader
        .replace('#include <beginnormal_vertex>', `
          #include <beginnormal_vertex>
          vec3 phase = position.x * vec3(4., -.9, 9.) + position.z * vec3(1.8, 6.1, -7.)
            + sumpTime * vec3(2.1, -1.7, 3.);
          vec3 wave = vec3(.011, .009, .004);
          vec3 slope = cos(phase) * wave;
          objectNormal = normalize(vec3(-dot(slope, vec3(4., -.9, 9.)), 1., -dot(slope, vec3(1.8, 6.1, -7.))));
        `)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBasin = position.xz; transformed.y += dot(sin(phase), wave);');
      // The five staff lamps are 4 m apart along the south wall. Break up
      // their reflected streaks with the same normal that catches the spots.
      shader.fragmentShader = 'varying vec2 vBasin;\n' + shader.fragmentShader
        .replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          float bank = max(0., 3.1 - vBasin.y);
          vec3 ripple = transformDirectionByInverseViewMatrix(normal, viewMatrix);
          float dx = mod(vBasin.x + 2. + ripple.x * (2. + bank), 4.) - 2.;
          float strip = exp(-abs(dx) * 4. - bank * 1.4);
          float glint = smoothstep(.012, .073, ripple.z) * exp(-dx * dx * 4. - bank * .48);
          totalEmissiveRadiance += vec3(.22, .67, .89) * (strip * .8 + glint * .56 + .034);
        `);
    };
    const water = b.dynamic(new THREE.Mesh(surface, waterMat));
    water.position.set(0, 0.94, -1.2);
    water.userData.noShadow = true;
    water.raycast = () => {};
    bind(b, true, drained => { water.visible = !drained; });
    b.tick(t => { clock.value = t; });
    return b.build();
  },
};

const control: PieceDef = {
  id: 'ud_drive_control', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    box(b, m.steelDark, [0.83, 0.13, 0.64], [0, 0.065, 0], 0.049);
    box(b, m.paintTeal, [0.52, 0.99, 0.35], [0, 0.597, 0], 0.065);
    box(b, m.steelBrushed, [1.18, 1.08, 0.35], [0, 1.422, 0], 0.06);
    box(b, m.paintBone, [1.14, 1.03, 0.036], [0, 1.422, 0.175], 0.016);
    box(b, m.steelDark, [1.08, 0.437, 0.038], [0, 1.646, 0.205], 0.019);
    panel(b, [0, 1.646, 0.228], 0, 1.029, 0.39, true, 'SUMP  /  1 UNIT', 'PUMP OFF', 'DRAINED');
    b.solidC(0, 0.99, 0, 1.14, 1.98, 0.47);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        box(b, m.steelDark, [0.204, 0.013, 0.022], [s * 0.361, 1.114 + i * 0.041, 0.196]);
      }
      for (const y of [1, 1.895]) {
        b.add(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 6), brass, at(s * 0.51, y, 0.2, quarter));
      }
      const x = s * 0.287;
      b.add(pipe([v(x, 1.06, -0.1), v(x, 0.81, -0.1), v(x, 0.43, -0.35), v(x, 0.21, -0.91)], 0.056), m.cable);
    }
    b.add(new THREE.CylinderGeometry(0.175, 0.18, 0.073, 28), brass, at(0, 1.181, 0.221, quarter));
    b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.035, 28), m.steelDark, at(0, 1.181, 0.265, quarter));
    const led = glow(0xff9837, 1.34);
    // Level attaches the dynamic root to the room. Keep button travel local to
    // the casing even when the cabinet faces along a different axis.
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.113, 0.113, 0.058, 24), led);
    button.name = 'ud_sump_button';
    button.userData.noShadow = true;
    b.dynamic(new THREE.Group()).add(button);
    button.rotation.x = quarter;
    let active = false;
    bind(b, true, on => {
      active = on;
      button.position.set(0, 1.181, on ? 0.273 : 0.304);
      led.emissive.setHex(on ? 0x77ffcc : 0xff9837);
      led.color.copy(led.emissive);
    });
    b.soundLoop({ sound: 'pumpRoom', pos: [0, 0.8, -0.8], gain: 0.27, maxDist: 17 });
    b.soundLoop({ sound: 'waterRumble', pos: [0, 0.45, -0.9], gain: 0.32, maxDist: 15, active: () => active });
    b.soundLoop({ sound: 'fertigationPump', pos: [0, 0.86, -0.76], gain: 0.58, maxDist: 16, active: () => active });
    return b.build();
  },
};

const motor: PieceDef = {
  id: 'ud_lift_motor', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    const base = 2.29;
    box(b, m.steelDark, [4.26, 0.35, 3.63], [0, 0.175, 0], 0.083);
    box(b, m.paintTeal, [3.99, 0.66, 3.47], [0, 0.61, 0], 0.096);
    b.solidC(0, 0.47, 0, 4.26, 0.94, 3.63);
    b.solidC(0, 2.35, 0, 3.92, 3.78, 3.6);
    const drum = (r: number, len: number, z: number, mat: THREE.Material) =>
      b.add(new THREE.CylinderGeometry(r, r, len, 52), mat, at(0, base, z, quarter));
    drum(1.75, 2.95, -0.24, m.paintTeal);
    for (let i = 0; i <= 12; i++) drum(1.81, 0.076, -1.6 + i * 0.21, i % 6 === 0 ? brass : m.steelDark);
    drum(1.91, 0.31, 1.12, m.paintBone);
    drum(1.71, 0.27, 1.27, m.steelDark);
    const halo = glow(0xffa54a, 1.77);
    const rim = b.dynamic(new THREE.Mesh(new THREE.TorusGeometry(1.675, 0.053, 8, 56), halo));
    rim.position.set(0, base, 1.406);
    rim.userData.noShadow = true;
    const wheel = new MergeBuilder();
    for (const r of [0.58, 1.44, 1.57]) wheel.add(new THREE.TorusGeometry(r, 0.081, 9, 56), brass);
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const spoke = at(0, 0, 0, 0, 0, angle);
      wheel.add(rounded(0.174, 1.09, 0.126, 0.049, 1), m.steelBrushed, spoke.multiply(at(0, 1, 0)));
      const x = Math.sin(angle), y = Math.cos(angle);
      wheel.add(new THREE.CylinderGeometry(0.049, 0.05, 0.11, 6), m.steelDark, at(x * 1.5, y * 1.5, 0.07, quarter));
      b.add(new THREE.CylinderGeometry(0.041, 0.049, 0.082, 6), brass, at(x * 1.82, base + y * 1.82, 1.291, quarter));
    }
    // One marked spoke and a fixed datum on the housing match the small dial.
    box(wheel, bulbs, [0.108, 0.67, 0.04], [0, 1, 0.086], 0.013);
    wheel.add(new THREE.ConeGeometry(0.164, 0.297, 4), bulbs, at(0, 1.428, 0.152));
    b.add(new THREE.ConeGeometry(0.167, 0.33, 4), glow(0x83ffcd, 1.28), at(0, base + 1.888, 1.462, Math.PI));
    const rotor = wheel.build('ud_wheel');
    b.dynamic(new THREE.Group()).add(rotor);
    rotor.position.set(0, base, 1.49);
    indexWheel(b, rotor, true);
    drum(0.497, 0.383, 1.466, m.steel);
    drum(0.385, 0.117, 1.674, m.paintTeal);
    drum(0.189, 0.128, 1.751, brass);
    for (const s of [-1, 1]) {
      for (const z of [-0.78, -0.44, -0.1]) {
        const x = s * 1.48;
        b.add(pipe([v(s * 0.74, 3.34, z), v(x, 4.15, z), v(x, 4.96, z), v(x, 6.4, z)], 0.11), m.cable);
        for (const y of [4.83, 5.92]) box(b, m.steel, [0.36, 0.116, 0.34], [x, y, z]);
      }
      box(b, m.steelBrushed, [0.185, 4.93, 0.185], [s * 1.99, 2.73, 0.98]);
      box(b, bulbs, [0.099, 2.46, 0.05], [s * 1.99, 2.37, 1.085]);
    }
    // Keep the datum clear of the status band when looking up from the console.
    box(b, m.steelDark, [4.48, 1.1, 0.31], [0, 5.09, 1.04], 0.064);
    panel(b, [0, 5.09, 1.202], 0, 4.26, 0.95, false, 'LIFT 01', 'MOTOR OFFLINE', 'MOTOR ONLINE');
    let active = false;
    bind(b, false, running => {
      active = running;
      halo.emissive.setHex(running ? 0x8ce8c1 : 0xffa54a);
      halo.color.copy(halo.emissive);
    });
    b.soundLoop({ sound: 'generatorHum', pos: [0, base, 1.6], gain: 0.19, maxDist: 15, rate: 0.72 });
    b.soundLoop({ sound: 'freightHoistMotor', pos: [0, base, 1.6], rate: 0.84, gain: 0.59, maxDist: 17, active: () => active });
    return b.build();
  },
};

export const UPPER_ANNEX_PIECES: PieceDef[] = [span, sluice, control, motor, motorConsole];
