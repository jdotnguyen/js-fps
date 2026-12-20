import * as THREE from 'three';
import { flashingState } from '../../render/flashing.ts';
import { boothWaterY, FLOOD_DURATION, type RelayClimaxState } from '../setpieces/relayClimax.ts';
import { canvasTexture } from './relayPrint.ts';
import type { PieceBuilder } from './types.ts';

// The room skips invisible kit ticks. Catch up at the interlock and enter the
// settled phase directly on load, even when restarting from the credits.
function onFlood(b: PieceBuilder, draw: (seconds: number, depth: number) => void): void {
  let age = -1;
  const paint = () => {
    draw(age, boothWaterY(age) - 32);
  };
  const clear = () => {
    age = -1;
    paint();
  };
  b.on('relay:state', payload => {
    const { state, silent } = payload as { state: RelayClimaxState; silent?: boolean };
    if (state === 'flooding') age = 0;
    else if (state === 'relay_ready' || state === 'buoy_launched' || state === 'complete') {
      age = silent ? FLOOD_DURATION : Math.max(age, FLOOD_DURATION);
    } else age = -1;
    paint();
  });
  b.on('level:reset', clear);
  b.on('relay:clear', clear);
  b.tick((_t, dt) => {
    if (age < 0) return;
    age += dt;
    paint();
  });
  clear();
}

/** Loose copies and Hale's clipped ID lift from the actual desk in H02. */
export function dressFloodedDesk(b: PieceBuilder, screen: THREE.MeshBasicMaterial, top: number, equipment: [THREE.Object3D, THREE.Object3D, THREE.Object3D]): void {
  const form = canvasTexture(256, 384, ctx => {
    ctx.fillStyle = '#e7ddc8';
    ctx.fillRect(0, 0, 256, 384);
    ctx.fillStyle = '#2e525b';
    ctx.fillRect(20, 26, 158, 15);
    for (let i = 0; i < 19; i++) ctx.fillRect(20, 64 + 15 * i, i % 5 ? 212 : 138, 3);
    ctx.strokeStyle = '#a33d2f';
    ctx.lineWidth = 6;
    ctx.strokeRect(123, 243, 105, 38);
  });
  // The observer is in air below the surface. Attenuate by the short path
  // from the seal to each item, excluding the dry part of the sightline.
  const stock = () => new THREE.MeshBasicMaterial({ map: form, side: THREE.DoubleSide });
  const badge = canvasTexture(180, 256, ctx => {
    ctx.fillStyle = '#f6e6bd';
    ctx.fillRect(0, 0, 180, 256);
    ctx.fillStyle = '#c54225';
    ctx.fillRect(0, 0, 180, 52);
    ctx.fillStyle = '#132e3a';
    ctx.fillRect(20, 70, 72, 84);
    for (let i = 0; i < 4; i++) ctx.fillRect(103, 73 + 18 * i, 62, 6);
    ctx.font = 'bold 30px Consolas, monospace';
    ctx.fillText('R. HALE', 20, 192);
    ctx.fillRect(20, 211, 141, 24);
  });
  // Level.integrate reparents direct dynamic children to the room. Keep
  // desk-local animation under a single root that retains the desk transform.
  const loose = b.dynamic(new THREE.Group());
  const card = new THREE.Group();
  loose.add(card);
  card.name = 'relay:badge';
  const pass = new THREE.MeshBasicMaterial({ map: badge, side: THREE.DoubleSide });
  card.add(new THREE.Mesh(new THREE.PlaneGeometry(0.091, 0.132), pass));
  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.005, 5, 18), new THREE.MeshBasicMaterial({ color: 0x85361d }));
  ribbon.scale.set(0.54, 1.32, 1);
  ribbon.position.set(0, 0.112, 0);
  card.add(ribbon);
  const sheets = [0, 1, 2].map(i => {
    const geo = new THREE.PlaneGeometry(0.205, 0.294, 4, 8);
    const flat = geo.attributes.position!;
    const curl = flat.clone();
    for (let v = 0; v < curl.count; v++) curl.setZ(v, Math.sin(flat.getY(v) * 26 + i) * 0.024 + flat.getX(v) ** 2);
    geo.morphAttributes.position = [curl];
    const mesh = new THREE.Mesh(geo, stock());
    loose.add(mesh);
    mesh.name = 'relay:sheet';
    return mesh;
  });
  // Destinations in desk space, clear of the work lamp, chair and the slanted pane.
  const drift = [
    { obj: sheets[0]!, start: [0.013, top + 0.016, 0.15], to: [0.62, 1.73, 0.28] },
    { obj: sheets[1]!, start: [0.013, top + 0.021, 0.15], to: [-1.4, 1.42, 0.19] },
    { obj: sheets[2]!, start: [0.013, top + 0.026, 0.15], to: [0.33, 1.96, 1.12] },
    { obj: card, start: [-0.197, top + 0.008, 0.195], to: [-0.32, 1.36, -1.02] },
  ] as const;

  const thrown = [
    { obj: equipment[0], x: -0.596, y: top, z: 0.04, dx: -0.39, dz: -1.53, height: 1.13, spin: 12 },
    { obj: equipment[1], x: 0.224, y: top + 0.006, z: 0.137, dx: -1.57, dz: -0.77, height: 1.42, spin: -21 },
    { obj: equipment[2], x: -0.75, y: top - 0.12, z: 0.05, dx: -0.85, dz: -0.85, height: 0.77, spin: 8 },
  ];
  // Air escapes from the flooded desk in two short trains, then a pause.
  const bubbles = b.dynamic(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({
    color: 0x84c6da, transparent: true, opacity: 0.43, depthWrite: false,
  }), 15));
  bubbles.name = 'relay:air';
  bubbles.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  const cold = new THREE.Color(0x668e9a);
  const dry = new THREE.Color(0x877960);
  const dim = new THREE.Color(0x151f22);
  const surge = new THREE.Color(0xb5d1df);
  onFlood(b, (age, depth) => {
    // One brownout and two fading attempts at restart, confined to the desk display.
    const pulse = (at: number) => 1 - THREE.MathUtils.smoothstep(Math.abs(age - at), 0, 0.29);
    const bounce = flashingState.reduced ? 0 : 0.5 * pulse(2.19) + 0.28 * pulse(3.46);
    screen.color.setHex(0xffffff).lerp(dim, THREE.MathUtils.smoothstep(depth, 0.72, 1.13)).lerp(surge, bounce);
    // The first pressure front clears the desk well ahead of the waterline.
    for (const [i, item] of thrown.entries()) {
      const { obj, x, y, z, dx, dz, height, spin } = item;
      const t = Math.max(0, age - 0.13 - 0.055 * i);
      const flight = 1 - Math.exp(-3.6 * t);
      const sink = THREE.MathUtils.smoothstep(t, 0.46, 2.55 + i * 0.67);
      const arc = 4 * height * flight * (1 - flight);
      obj.position.set(x + dx * flight, THREE.MathUtils.lerp(y + arc, 0.12, sink), z + dz * flight);
      obj.rotation.set((i === 1 ? Math.PI / 2 : 0) + spin * flight, (i === 1 ? -0.33 : 0) + flight * 8, spin * flight * 0.45);
    }
    for (const [i, { obj, start, to }] of drift.entries()) {
      const launch = Math.max(0, age - 0.11 - 0.04 * i);
      const lift = 1 - Math.exp(-launch * (i === 3 ? 2.1 : 3.4));
      const flutter = 4 * lift * (1 - lift);
      const swing = age * (0.57 + i * 0.06) + i * 2.3;
      const y = Math.max(start[1], Math.min(depth - 0.15 + 0.024 * i, to[1] + 0.12 * Math.sin(swing)));
      obj.position.set(
        THREE.MathUtils.lerp(start[0], to[0] + 0.085 * Math.sin(swing), lift), y + flutter * (1.26 - i * 0.18),
        THREE.MathUtils.lerp(start[2], to[2] + 0.081 * Math.cos(swing), lift) - 0.76 * flutter,
      );
      obj.rotation.set(-Math.PI / 2 + lift * (1.25 + 0.46 * Math.sin(swing)) + flutter * (i + 2.2), lift * (i + 0.57 * Math.cos(swing)), (i === 3 ? 0 : Math.PI / 2) + lift * Math.cos(swing));
      const tint = i === 3 ? pass.color : sheets[i]!.material.color;
      // World +X runs into the booth. The gasket is at X 6.12.
      const m = loose.matrixWorld.elements;
      const behindGlass = Math.max(0, m[12]! + m[0]! * obj.position.x + m[8]! * obj.position.z - 6.12);
      tint.copy(dry).lerp(cold, lift).multiplyScalar(Math.exp(-0.67 * lift * behindGlass));
      if (i < 3) sheets[i]!.morphTargetInfluences![0] = lift * Math.sin(swing * 1.6);
    }
    let count = 0;
    for (let i = 0; i < 15; i++) {
      const u = (age + 6 - i * 0.092 - (i > 9 ? 1.7 : 0)) % 6;
      const y = 0.68 + u * (0.68 + 0.08 * Math.sin(i));
      if (y > Math.min(3.08, depth - 0.03)) continue;
      const r = 0.008 + (i % 4) * 0.004;
      matrix.makeScale(r, r * 1.12, r).setPosition(-0.74 - 0.068 * u + 0.04 * Math.sin(6 * u + i), y, 0.035 + 0.041 * Math.cos(u * 4 + i));
      bubbles.setMatrixAt(count++, matrix);
    }
    bubbles.visible = count > 0;
    bubbles.count = count;
    bubbles.instanceMatrix.needsUpdate = true;
  });
}

/** Thin runs down the end gaskets collect on the cap, above the dry floor. */
export function dressPressureSeal(b: PieceBuilder): void {
  const seal = b.dynamic(new THREE.Group());
  seal.name = 'relay:seepage';
  const wet = new THREE.MeshStandardMaterial({
    color: 0x49727e, emissive: 0x0b1a21, roughness: 0.09, transparent: true, opacity: 0.68, depthWrite: false,
  });
  const bead = new THREE.SphereGeometry(1, 9, 7);
  const drops: { drop: THREE.Mesh; trail: THREE.Mesh; h: number; offset: number }[] = [];
  for (const side of [-1, 1]) {
    const pool = new THREE.Mesh(bead, wet);
    pool.position.set(-0.126, 0.884, 1.71 * side);
    pool.scale.set(0.049, 0.006, 0.141);
    seal.add(pool);
    for (let i = 0; i < 3; i++) {
      const trail = new THREE.Mesh(bead, wet);
      const drop = new THREE.Mesh(bead, wet);
      const z = side * (1.794 + 0.034 * i);
      const h = 0.22 + (i === 1 ? 0.49 : i * 0.07);
      // Just proud of the post. The bead follows the wet line down to the sill.
      trail.scale.set(0.004, h / 2, 0.003 + 0.001 * i);
      trail.position.set(-0.134, 0.88 + h / 2, z);
      drop.position.set(-0.142, 0.88, z);
      drop.scale.set(0.01, 0.025, 0.011);
      drops.push({ drop, trail, h, offset: i * 0.28 + side * 0.1 });
      seal.add(trail, drop);
    }
  }
  onFlood(b, (age, depth) => {
    seal.visible = depth > 1.12;
    if (!seal.visible) return;
    wet.opacity = 0.48 * THREE.MathUtils.smoothstep(depth, 1.12, 1.55);
    for (const { drop, trail, h, offset } of drops) {
      const u = (age * 0.41 + offset) % 1;
      const head = Math.min(depth - 0.96, h);
      trail.scale.y = head / 2;
      trail.position.y = 0.88 + head / 2;
      drop.position.y = 0.9 + head * (1 - u * u);
    }
  });
}
