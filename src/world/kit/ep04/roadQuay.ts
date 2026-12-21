import * as THREE from 'three';
import { at } from '../geom.ts';
import { canvas, type Decor } from './roadFinish.ts';
import type { Vec3 } from '../types.ts';

const PI = Math.PI;
export function roadCarOffset(seconds: number): Vec3 {
  const t = THREE.MathUtils.clamp(seconds - 0.95, 0, 8);
  return [1.56 * t * t, 0, 2.13 * THREE.MathUtils.smoothstep(t, 0, 2)];
}

function rain(d: Decor, x: number, y: number, z: number, w: number, depth: number) {
  const lines = new Float32Array(6 * 680);
  for (let i = 0; i < lines.length; i += 6) {
    const a = x + w * (((i * 1.7355521) % 1) - 0.5);
    const b = y + 13 * (((i * 1.7871481) % 1) - 0.18);
    const c = z + depth * (((i * 2.965731) % 1) - 0.5);
    lines.set([a, b, c, a + 0.015, b - 0.129, c + 0.008], i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(lines, 3));
  const drizzle = d.b.dynamic(
    new THREE.LineSegments(
      g,
      new THREE.LineBasicMaterial({
        color: 0xd1ebff,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    ),
  );
  d.b.tick((t) => {
    drizzle.position.y = -((t * 7.8) % 6);
    drizzle.position.x = (t * 0.9) % 1;
  });
}

function skyline(d: Decor, z: number, base: number, front: number) {
  const dusk = canvas(1024, 512, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#131934');
    sky.addColorStop(0.52, '#293d67');
    sky.addColorStop(0.74, '#746884');
    sky.addColorStop(0.85, '#dd967a');
    sky.addColorStop(1, '#655b6c');
    c.fillStyle = sky;
    c.fillRect(0, 0, 1024, 512);
    c.fillStyle = '#181f3720';
    for (let i = 0; i < 95; i++) {
      c.beginPath();
      c.ellipse((i * 701) % 1024, (i * 71) % 334, 15 + ((i * 31) % 104), 2 + ((i * 19) % 11), 0.017, 0, PI * 2);
      c.fill();
    }
  });
  const backdrop = new THREE.MeshBasicMaterial({ map: dusk, side: THREE.BackSide, fog: false });
  const sky = d.b.dynamic(d.b.add(new THREE.CylinderGeometry(79, 79, 114, 72), backdrop, at(0, base + 38, z)));
  sky.userData.noShadow = true;
  // Windows on the far quayside, with the same strips picked up in the water.
  for (let i = 0; i < 31; i++) {
    const x = i * 3.9 - 58;
    const h = 3 + Math.round(13 * Math.sin(i * 45) ** 4);
    const az = z + front * (44 + Math.sin(i * 8) * 2.1);
    d.box(d.mat(i % 2 ? 0x2b303d : 0x323442), x, base + h * 0.5, az, 3.73, h, 2);
    d.box(d.dark, x, base + h + 0.22, az, 1.9, 0.55, 1.5);
    for (let k = 0; k < 3; k++) {
      const light = i % 4 ? d.glow(0xffbd79) : d.glow(0x97bdd8);
      for (let j = 0; j < h - 1; j += 1.36) {
        if (Math.sin(i * 45 + j * 5 + k * 9) < -0.1) continue;
        d.box(light, x + k - 1, base + j + 0.87, az - front * 1.02, 0.44, 0.54, 0.03);
      }
      d.box(
        d.mat(i % 4 ? 0x945f42 : 0x538899),
        x + 0.07 * k,
        base + 0.02,
        z + front * (22 + k * 3 + (i % 6)),
        0.057,
        0.012,
        1.8,
      );
    }
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 17; i++) {
      const x = s * (32 + Math.sin(i) * 4);
      const az = z + front * (42 - i * 3.5);
      const h = 3 + Math.round(12 * Math.sin(i * 941) ** 2);
      d.box(d.dark, x, base + h * 0.5, az, 6, h, 3.67);
      if (i % 3) d.can(d.dark, x, base + h + 0.84, az, 0.033, 1.7);
      for (let j = 1; j < h; j += 1.42) {
        if (Math.cos(j + i) < -0.36) continue;
        for (const k of [-0.86, 0, 0.86])
          d.box(d.glow(i % 2 ? 0xffcd8c : 0x7996b3), x - 3.02 * s, base + j, az + k, 0.052, 0.47, 0.49);
      }
    }
  d.box(d.mat(0x263849), 0, base - 0.08, z + front * 23, 152, 0.16, 52);
  for (let i = 0; i < 215; i++) {
    d.box(
      d.mat(i % 3 ? 0x365365 : 0x22283a),
      Math.sin(i * 32.1) * 36,
      base + 0.007,
      z + front * (1 + i * 0.193),
      1.2 + (i % 4),
      0.011,
      0.076,
    );
  }
}

function vessel(d: Decor, x: number, y: number, z: number, ferry: boolean) {
  const ship = d.b.dynamic(new THREE.Group());
  ship.add(d.box(d.dark, 0, 0.375, 0, 6.9, 0.944, 1.81, 0.27), d.box(d.rust, 0, 0.618, 0, 7.072, 0.206, 1.85, 0.077));
  ship.add(d.box(d.ivory, -0.46, 1.271, 0, ferry ? 5.6 : 3, 0.924, 1.52, 0.118));
  for (const s of [-1, 1]) ship.add(d.box(d.glow(0xeac593), -0.53, 1.369, s * 0.76, ferry ? 5.26 : 2.697, 0.321, 0.06));
  ship.add(d.box(d.teal, -1.36, 1.924, 0, 0.568, 0.509, 0.639));
  ship.add(d.can(d.ivory, 0.027, 2.393, 0, 0.037, 1.37), d.can(d.glow(0xff6860), 0.027, 3.096, 0, 0.048, 0.11));
  ship.position.set(x, y, z);
  d.b.tick((t) => {
    ship.position.x = x + (ferry ? ((t * 1.8 + 39) % 74) - 39 : 0);
    ship.rotation.z = Math.sin(t * 1.5 + x) * 0.018;
    ship.position.y = y + Math.sin(t * 2 + z) * 0.04;
  });
}

export function harbour(d: Decor) {
  skyline(d, -6, -12, -1);
  rain(d, -4, 0, -8, 18, 9);
  vessel(d, -7, -12, -22, true);
  vessel(d, 10, -12, -13, false);
  for (const x of [-10, -2]) {
    d.b.solidC(x, 0.63, -4, 0.09, 1.257, 4);
    d.box(d.teal, x, 0.587, -4, 0.117, 1.174, 4);
    d.box(d.wood, x, 1.193, -4, 0.143, 0.068, 4);
  }
  d.b.solidC(-6, 0.61, -5.95, 8, 1.22, 0.09);
  for (let i = 0; i <= 40; i++) d.box(d.teal, -10 + i * 0.2, 0.53, -5.95, 0.031, 1.06, 0.038);
  d.box(d.wood, -6, 1.062, -5.95, 8, 0.077, 0.154);
  for (let i = 0; i < 3; i++) {
    const a = (i * PI * 2) / 3;
    d.tube(d.brass, [-8, 1.174, -5.22], [-8 + 0.42 * Math.sin(a), 0, -5.22 + 0.42 * Math.cos(a)], 0.024);
  }
  d.can(d.dark, -8, 1.197, -5.22, 0.093, 0.116);
  d.tube(d.brass, [-8, 1.329, -5.694], [-8, 1.26, -4.83], 0.084);
  d.tube(d.dark, [-8, 1.26, -4.83], [-8, 1.251, -4.72], 0.045);
  d.tube(d.dark, [-8, 1.34, -5.767], [-8, 1.329, -5.694], 0.113);
  d.can(d.wood, -4.31, 0.66, -4.22, 0.485, 0.073);
  d.can(d.dark, -4.31, 0.33, -4.22, 0.051, 0.66);
  for (const x of [-5.16, -3.46]) {
    d.can(d.teal, x, 0.446, -4.22, 0.277, 0.076);
    for (const s of [-1, 1]) d.can(d.dark, x + s * 0.197, 0.224, -4.22, 0.03, 0.443);
    d.box(d.wood, x, 0.664, -4.479, 0.507, 0.533, 0.076, 0.036);
  }
  d.box(d.dark, 8, -6.4, -7.89, 23, 11.8, 7);
  for (const z of [-10.8, -7.68]) d.box(d.mat(0x9a5432), 12, -1.777, z, 10, 3.02, 2.62);
  for (const x of [2, 15]) {
    d.box(d.brass, x, -3.35, -12, 0.41, 13, 0.41);
    d.box(d.brass, x, 2.93, -12, 8.262, 0.28, 0.432);
    d.tube(d.dark, [x - 2, 2.9, -12], [x - 2, -2, -12], 0.039);
    d.tube(d.dark, [x, 4.47, -12], [x - 4.08, 3.07, -12], 0.041);
    d.tube(d.dark, [x, 4.47, -12], [x + 4.08, 3.07, -12], 0.041);
    d.box(d.brass, x, 3.61, -12, 0.291, 1.765, 0.35);
    d.box(d.dark, x + 0.77, 2.377, -12, 1.05, 0.886, 0.807);
    d.box(d.glow(0xeab379), x + 0.77, 2.504, -11.587, 0.785, 0.37, 0.024);
    d.can(d.glow(0xff4433), x, 4.568, -12, 0.082, 0.191);
  }
  d.label('TAG   /   PERSONNEL   TERMINAL', 6, -1.206, -4.1, 8, 0.95);
  d.can(d.ivory, -20, -6.3, -34, 1.26, 12, 0.81);
  d.can(d.rust, -20, -3, -34, 0.981, 1.53);
  d.can(d.dark, -20, -0.152, -34, 1.496, 0.38);
  d.can(d.glow(0xffdf8d), -20, 0.67, -34, 0.877, 1.27);
  d.can(d.rust, -20, 1.792, -34, 1.422, 0.986, 0.03);
  const beam = d.b.dynamic(
    d.b.add(
      new THREE.ConeGeometry(1.5, 17, 12, 1, true).rotateZ(PI / 2).translate(8.5, 0, 0),
      new THREE.MeshBasicMaterial({ color: 0xffdd99, transparent: true, opacity: 0.095, depthWrite: false }),
      at(-20, 0.72, -34),
    ),
  );
  d.b.tick((t) => {
    beam.rotation.y = t * 0.58;
  });
}

/** Three 4 m flights, 20 treads per flight, with a full two metre landing at either end. */
export function flights(d: Decor) {
  for (let i = 0; i <= 3; i++) {
    const y = -4 * i,
      z = i === 3 ? 32 : 7 + 8 * i;
    const lengthOfLanding = i === 3 ? 4 : 2;
    d.solid(d.wood, 0, y - 0.114, z, 4, 0.228, lengthOfLanding);
    d.box(d.ivory, 0, y + 3.15, z, 4, 0.133, lengthOfLanding);
    d.box(d.dark, 0, y + 3.015, z, 0.22, 0.105, 1.232);
    d.box(d.glow(i === 2 ? 0xd9ffff : 0xffdfa1), 0, y + 2.947, z, 0.168, 0.045, 1.181);
    d.b.light([0, y + 2.824, z], 'ceiling', 0, undefined, { embedded: true });
    for (const s of [-1, 1]) {
      d.solid(d.plaster, s * 1.88, y + 1.56, z, 0.24, 3.46, lengthOfLanding);
      d.box(d.teal, s * 1.733, y + 0.562, z, 0.06, 1.125, lengthOfLanding);
      d.box(d.wood, s * 1.69, y + 1.123, z, 0.071, 0.08, lengthOfLanding);
    }
    d.label(i === 3 ? 'G' : '0' + (3 - i), 1.741, y + 1.825, z, 0.592, 0.52, '#294040', '#fff2d1', -PI / 2);
    if (i === 3) break;
    for (let j = 0; j < 20; j++) {
      const top = y - (j + 1) * 0.2;
      const z1 = z + 1 + (j + 0.5) * 0.3;
      d.box(d.wood, 0, top - 0.146, z1, 3.63, 0.281, 0.3);
      d.box(d.mat(0x713e36), 0, top - 0.094, z1, 2.376, 0.203, 0.296);
      d.b.solid(-1.84, top - 0.312, z1 - 0.15, 1.84, top, z1 + 0.15, 'rubber');
      d.box(d.brass, 0, top + 0.006, z1 + 0.134, 2.376, 0.012, 0.032);
      for (const s of [-1, 1]) d.box(d.wood, 0.998 * s, top + 0.008, z1, 0.041, 0.012, 0.225);
    }
    const length = Math.hypot(6, 4);
    const slope = Math.atan2(4, 6);
    d.box(d.ivory, 0, y + 1.16, z + 4, 4, 0.147, length).rotation.x = slope;
    for (const s of [-1, 1]) {
      d.b.solidC(1.83 * s, y - 0.606, z + 4, 0.422, 8, 6);
      d.box(d.plaster, 1.88 * s, y - 0.5, z + 4, 0.24, 7.306, 6);
      d.box(d.teal, 1.739 * s, y - 1.636, z + 4, 0.067, 1.15, length).rotation.x = slope;
      d.tube(d.wood, [1.611 * s, y + 1, z + 1], [1.611 * s, y - 3, z + 7], 0.048);
      for (let j = 0; j <= 4; j++) d.box(d.brass, 1.687 * s, y + 0.89 - j, z + 1 + j * 1.5, 0.196, 0.119, 0.08);
    }
  }
  // A bicycle chained to the rail at the second landing.
  const bike = d.mat(0x9b4038);
  for (const z of [14.506, 15.44]) {
    d.b.add(new THREE.TorusGeometry(0.324, 0.026, 7, 34), d.dark, at(-1.45, -3.65, z, 0, PI / 2));
    d.tube(bike, [-1.45, -3.65, z], [-1.45, -3.15, 14.918], 0.026);
    for (let j = 0; j < 7; j++) {
      const a = Math.sin(j * 0.449) * 0.322,
        b = Math.cos(j * 0.449) * 0.322;
      d.tube(d.brass, [-1.45, -3.65 - a, z - b], [-1.45, -3.65 + a, z + b], 0.005);
    }
  }
  d.box(d.dark, -1.45, -3.093, 14.918, 0.115, 0.048, 0.213);
  d.b.solidC(-1.53, -3.5, 15, 0.26, 1, 1.687);
  d.can(d.teal, 1.37, 0.171, 7.16, 0.142, 0.342, 0.183);
  d.can(d.glass, 1.37, 0.351, 7.16, 0.168, 0.012);
  d.solid(d.teal, 0, -9.214, 34, 4, 0.668, 0.12);
  for (const s of [-1, 1]) d.solid(d.teal, s * 1.5, -10.8, 34, 1, 2.4, 0.12);
  const latch = d.b.dynamic(new THREE.Group());
  latch.position.set(0, -10.795, 34);
  latch.add(
    d.box(d.wood, 0, 0, 0, 2, 2.404, 0.071),
    d.box(d.teal, 0, 0.24, 0.044, 1.824, 1.584, 0.026),
    d.box(d.brass, 0.673, -0.049, 0.114, 0.069, 0.642, 0.095),
  );
  const door = d.b.solidC(0, -10.8, 34, 2, 2.4, 0.12);
  let departed = false;
  d.on((f) => {
    departed = !!f.road_car;
  });
  d.b.tick((_t, dt, eye) => {
    const open = (eye?.z ?? 0) > 29 && !(departed && (eye?.z ?? 0) > 34.4);
    latch.position.x = THREE.MathUtils.damp(latch.position.x, open ? 2.1 : 0, 10, dt);
    door.setEnabled(!open);
  });
}

function sedan(d: Decor, paint: THREE.Material, driverDoor = false) {
  const car = d.b.dynamic(new THREE.Group());
  car.add(
    d.box(paint, 0, 0.561, 0.048, 4.363, 0.661, 1.691, 0.184),
    d.box(paint, -0.148, 1.397, 0, 2.17, 0.169, 1.589, 0.08),
    d.box(d.dark, -0.18, 0.989, 0.821, 2.308, 0.467, 0.027),
    d.box(d.dark, 0, 0.203, 0, 3.74, 0.187, 1.654),
    d.box(d.dark, 1.209, 0.897, 0, 0.289, 0.181, 1.61),
    d.box(d.dark, 2.183, 0.491, 0, 0.063, 0.298, 1.484),
    d.box(d.dark, -2.186, 0.398, 0, 0.084, 0.141, 1.638, 0.04),
    d.box(d.ivory, -2.196, 0.614, 0, 0.026, 0.157, 0.513),
    d.box(paint, -1.204, 0.565, -0.782, 1.927, 0.654, 0.225, 0.087),
    d.box(paint, 1.621, 0.565, -0.782, 1.12, 0.654, 0.225, 0.087),
    d.box(d.dark, -1.28, 1.103, 0, 0.051, 0.431, 1.38),
  );
  const door = new THREE.Group();
  car.add(door);
  door.position.set(1.076, 0, -0.856);
  door.add(
    d.box(paint, -0.651, 0.56, -0.014, 1.294, 0.648, 0.068, 0.023),
    d.box(d.brass, -1.026, 0.768, -0.071, 0.221, 0.043, 0.036, 0.011),
    d.box(d.dark, -0.065, 0.986, -0.143, 0.169, 0.122, 0.223, 0.036),
    d.box(d.glass, -0.651, 1.113, 0.057, 1.274, 0.496, 0.028),
  );
  if (driverDoor)
    d.on((f) => {
      const t = Number(f.road_car) || 0;
      door.rotation.y = -1.07 * (THREE.MathUtils.smoothstep(t, 0, 0.25) - THREE.MathUtils.smoothstep(t, 0.65, 0.95));
    });
  for (const s of [-1, 1]) {
    car.add(
      d.box(d.glow(0xffdf9a), 2.173, 0.666, s * 0.623, 0.082, 0.187, 0.339, 0.033),
      d.box(d.glow(0xff5741), -2.167, 0.655, s * 0.611, 0.083, 0.218, 0.369, 0.034),
      d.box(d.brass, 0, 0.832, 0.893 * s, 3.762, 0.031, 0.042),
      d.box(d.dark, -0.197, 1.121, 0.805 * s, 0.118, 0.566, 0.08),
      d.box(d.glass, -0.72, 1.127, 0.79 * s, 1.052, 0.43, 0.036),
      d.box(d.dark, 0.243, 1.041, 0.403 * s, 0.162, 0.56, 0.464, 0.064),
    );
    for (const sx of [-1, 1]) {
      car.add(
        d.tube(paint, [1.3 * sx - 0.172, 0.846, 0.827 * s], [0.96 * sx - 0.141, 1.381, 0.75 * s], 0.06),
        d.tube(d.dark, [1.461 * sx, 0.348, 0.78 * s], [1.461 * sx, 0.348, 0.955 * s], 0.348),
        d.tube(d.brass, [1.461 * sx, 0.348, 0.952 * s], [1.461 * sx, 0.348, 0.961 * s], 0.224),
        d.tube(d.dark, [1.461 * sx, 0.348, 0.96 * s], [1.461 * sx, 0.348, 0.969 * s], 0.154),
      );
    }
    const screen = d.box(d.glass, 1.099 * s - 0.16, 1.114, 0, 0.059, 0.593, 1.519);
    screen.rotation.z = s * 0.57;
    car.add(screen);
  }
  return car;
}

function walkers(d: Decor) {
  for (const s of [0, 1]) {
    const person = d.b.dynamic(new THREE.Group());
    person.add(
      d.can(s ? d.rust : d.teal, 0, 1.057, 0, 0.234, 0.68, 0.19),
      d.can(d.mat(0xd8a77f), 0, 1.54, 0, 0.127, 0.261),
      d.can(d.dark, 0, 1.665, 0, 0.135, 0.119, 0.061),
      d.can(d.dark, 0, 1.993, 0, 0.675, 0.253, 0.051),
      d.can(d.brass, 0.199, 1.532, 0, 0.016, 0.852),
    );
    for (const sign of [-1, 1]) {
      const leg = d.box(d.dark, 0, 0.481, sign * 0.116, 0.16, 0.799, 0.157, 0.047);
      person.add(leg, d.box(s ? d.rust : d.teal, 0.08, 1.152, sign * 0.215, 0.143, 0.55, 0.133, 0.052));
      d.b.tick((t) => {
        leg.rotation.z = sign * 0.429 * Math.sin(t * 5 + s);
      });
    }
    d.b.tick((t) => {
      person.position.set(((t * 1.31 + 29) % 58) - 26 + s * 1.072, -12 + Math.cos(t * 10) * 0.02, 46.117 + s * 0.416);
    });
    if (s) {
      const dog = d.box(d.wood, 0.924, 0.261, 0.31, 0.411, 0.204, 0.157, 0.07);
      person.add(
        dog,
        d.box(d.dark, 1.115, 0.388, 0.31, 0.149, 0.157, 0.148, 0.038),
        d.tube(d.wood, [0.148, 1.062, 0.204], [0.914, 0.346, 0.329], 0.009),
      );
      for (const x of [0.769, 1.063]) for (const z of [0.247, 0.382]) person.add(d.can(d.dark, x, 0.127, z, 0.028, 0.229));
    }
  }
}

export function street(d: Decor) {
  rain(d, 0, -12, 41, 22, 15);
  skyline(d, 49, -13, 1);
  vessel(d, -4, -13, 59, true);
  d.box(d.mat(0x292e3a), 0, -12.207, 41.9, 132, 0.201, 7.8);
  d.box(d.mat(0x5f6070), 0, -12.081, 47.69, 65, 0.165, 3.94);
  for (const x of [-10, 10]) d.solid(d.teal, x, -11.494, 36, 0.2, 1.017, 4);
  d.b.playerOnlySolid(-10, -12.3, 37.719, 10, -9.8, 37.916);
  for (let i = -9; i < 10; i++) d.box(d.ivory, i * 3, -12.098, 42, 1.292, 0.011, 0.087);
  d.box(d.wood, 0, -5.413, 33.83, 4, 6.845, 0.313);
  for (const s of [-1, 1]) {
    d.solid(d.plaster, 6 * s, -5.5, 33.825, 8, 13, 0.315);
    d.box(d.dark, 6 * s, -11.587, 34.034, 8, 0.787, 0.12);
    d.box(d.wood, 6 * s, -9.037, 34.159, 8, 0.211, 0.516);
    d.box(d.dark, 6 * s, -8.604, 34.345, 8, 0.238, 1.148);
    for (let k = 0; k < 2; k++)
      for (let j = 0; j < 5; j++) {
        d.box(d.teal, s * (0.983 + j * 1.966), -7.192 + k * 3.002, 34.004, 1.518, 1.728, 0.123);
        for (const pane of [-1, 1])
          d.box(
            d.glow((k + j + s) % 3 ? 0x263347 : 0xe8b585),
            s * (0.983 + j * 1.966) + pane * 0.35,
            -7.192 + k * 3.002,
            34.079,
            0.639,
            1.481,
            0.03,
          );
      }
    for (let j = 0; j < 5; j++) {
      d.box(d.teal, s * (2.8 + j * 1.6), -10.339, 34.021, 1.312, 1.527, 0.082);
      d.box(d.glow(j % 3 ? 0xd99861 : 0x445979), s * (2.8 + j * 1.6), -10.339, 34.084, 1.161, 1.38, 0.063);
    }
    const x = s * 7.552;
    d.can(d.dark, x, -10.255, 37.28, 0.05, 3.49, 0.029);
    d.can(d.dark, x, -11.737, 37.28, 0.097, 0.526, 0.064);
    d.can(d.brass, x, -8.346, 37.28, 0.119, 0.38, 0.206);
    d.can(d.glow(0xffde91), x, -8.346, 37.28, 0.116, 0.35, 0.21);
    d.can(d.dark, x, -8.101, 37.28, 0.334, 0.147, 0.04);
    d.b.light([x, -8.647, 37.28], 'pendant', 0, undefined, { embedded: true });
    for (let j = 0; j < 14; j++)
      d.box(d.mat(0xaa6f46), x + Math.sin(j * 7) * 0.421, -12.095, 38 + j * 0.495, 0.085, 0.009, 0.359);
  }
  d.box(d.glow(0xbedeff), 0, -9.37, 34.112, 0.652, 0.122, 0.165);
  d.b.light([0, -9.573, 34.236], 'wall', 0, undefined, { embedded: true });
  d.label('17   /   HARBOUR COURT', 0, -9.047, 34.12, 2.441, 0.44);
  d.box(d.teal, -9, -10.436, 47.922, 9, 3.239, 3.78);
  d.label('QUAYSIDE    •    FISH   &   CHIPS', -9, -9.299, 45.988, 8.208, 0.617, '#a02d1c', '#ffe4b4', PI);
  for (let i = 0; i < 6; i++) {
    const sx = -12.28 + 1.32 * i;
    d.box(d.glow(0xffce86), sx, -10.89, 46.009, 1.27, 1.741, 0.061);
    d.box(d.teal, sx, -10.295, 45.96, 1.3, 0.078, 0.073);
    d.can(d.dark, sx, -11.303, 45.504, 0.038, 1.357);
    d.can(d.rust, sx, -10.658, 45.504, 0.306, 0.056);
    d.box(d.rust, sx, -9.974, 45.696, 1.319, 0.187, 0.908).rotation.x = -0.32;
    d.box(d.ivory, sx, -9.974, 45.696, 0.298, 0.2, 0.911).rotation.x = -0.32;
  }
  d.box(d.dark, 0, -10.96, 49.427, 61, 0.061, 0.061);
  for (let x = -28; x < 29; x += 2) d.can(d.dark, x, -11.451, 49.427, 0.041, 1.093);
  walkers(d);
  const car = sedan(d, d.mat(0x516976), true);
  car.position.set(5, -12, 38.55);
  const parked = d.b.solidC(5, -11.273, 38.55, 4.352, 1.477, 1.811);
  d.on((f) => {
    const time = Number(f.road_car) || 0;
    const [x, , z] = roadCarOffset(time);
    car.position.set(5 + x, -12, 38.55 + z);
    parked.setEnabled(time < 1.1);
    car.visible = time < 6;
  });
  const traffic = sedan(d, d.rust);
  traffic.rotation.y = PI;
  d.b.tick((t) => {
    traffic.position.set(40 - ((t * 8 + 10) % 80), -12.1, 43.752);
  });
}
