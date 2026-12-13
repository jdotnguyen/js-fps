import * as THREE from 'three';
import type { Rng } from '../core/rng.ts';
import type { Materials } from '../render/materials.ts';
import { buildDoor } from '../world/kit/doors.ts';
import { at, cylinderBetween, MergeBuilder, rounded } from '../world/kit/geom.ts';
import { CELL, PieceBuilder } from '../world/kit/types.ts';
import { addCageLamp, canvasTexture, glow, std } from '../world/kit/upperIndustryShared.ts';
import { OFFICE_DOOR, type SecurityRoomData } from './securityRoomData.ts';
import { rolledSteel } from './ep02Enamel.ts';

/** Printed watch sheets pinned to the cork panel under the guard's task light.
 * Each sheet and its pins sit proud of the backing, including the curled corners. */
function shiftBoard(b: MergeBuilder, m: Materials, rng: Rng): void {
  const edge = std(0x8c6947, 0.59, 0.28);
  const cork = rolledSteel('cork', '#664930', 512);
  cork.metalness = 0;
  cork.roughness = 0.99;
  b.add(rounded(1.37, 0.97, 0.048, 0.014), m.paintDark, at(0.256, 1.59, -1.721));
  b.add(new THREE.BoxGeometry(1.308, 0.91, 0.029), cork, at(0.256, 1.59, -1.689));
  for (const s of [-1, 1]) {
    b.add(rounded(1.365, 0.024, 0.036, 0.005), edge, at(0.256, 1.59 + s * 0.462, -1.675));
    b.add(rounded(0.024, 0.92, 0.036, 0.005), edge, at(0.256 + s * 0.66, 1.59, -1.675));
  }
  const sheets = [
    ['WATCH BILL', -0.18, 1.776, 0.328, 0.443, 0.031],
    ['DECK ACCESS', 0.268, 1.824, 0.438, 0.338, -0.039],
    ['RADIO LOG', 0.681, 1.742, 0.303, 0.433, 0.026],
    ['CHECKPOINTS', -0.176, 1.348, 0.34, 0.284, -0.081],
    ['TAG   /   02', 0.155, 1.403, 0.234, 0.307, -0.037],
    ['SIGN OUT', 0.52, 1.333, 0.378, 0.234, 0.048],
  ] as const;
  const red = std(0x7a2119, 0.45);
  for (const [title, x, y, w, h, roll] of sheets) {
    const paper = canvasTexture(384, 480, (g) => {
      const blueprint = title === 'DECK ACCESS';
      g.fillStyle = blueprint ? '#28454d' : rng.pick(['#c0b499', '#d2c8b0', '#a69678']);
      g.fillRect(0, 0, 384, 480);
      g.fillStyle = blueprint ? '#d0d7ca' : '#373d38';
      g.font = 'bold 32px Consolas, monospace';
      g.fillText(title, 20, 47);
      g.fillRect(20, 60, 343, 4);
      if (blueprint) {
        g.strokeStyle = '#dddacc';
        g.lineWidth = 3;
        g.strokeRect(156, 87, 56, 349);
        for (const [u, v, a, c] of [[52, 95, 104, 81], [22, 190, 134, 124], [78, 326, 78, 108],
          [212, 124, 118, 74], [212, 199, 118, 82], [212, 303, 78, 113], [290, 304, 59, 71]] as const) {
          g.strokeRect(u, v, a, c);
          g.fillRect(u + 18, v + 26, 30, 6);
        }
        g.fillStyle = '#bd543d';
        g.fillRect(182, 115, 8, 243);
        g.fillRect(183, 350, 85, 8);
      } else {
        for (let line = 0; line < 13; line++) {
          const top = 83 + 27 * line;
          g.fillRect(20, top + 17, 340, 1);
          for (const u of [20, 151, 278]) g.fillRect(u, top, rng.int(20, 77), 5);
        }
        for (const u of [141, 268]) g.fillRect(u, 73, 2, 352);
        g.strokeStyle = '#944132';
        g.lineWidth = 6;
        g.strokeRect(260, 379, 90, 44);
      }
    });
    const page = new THREE.PlaneGeometry(w, h, 4, 5);
    const vertices = page.getAttribute('position');
    vertices.setZ(vertices.count - 1, rng.range(0.01, 0.039));
    vertices.setZ(vertices.count - 2, 0.008);
    page.computeVertexNormals();
    b.add(page, std(0xffffff, 0.98, 0, { map: paper }), at(x, y, -1.67, 0, 0, roll));
    b.add(new THREE.SphereGeometry(0.011, 8, 5), red, at(x, y + h * 0.42, -1.662));
  }
}

/** Strapped ceiling services continue over the workstations. The smaller return
 * below the hall pipe is framed through the pressure door on CAM 03. */
function services(b: MergeBuilder, m: Materials): void {
  const copper = std(0x98643c, 0.48, 0.45);
  const band = std(0xba996f, 0.53, 0.38);
  const dark = std(0x364549, 0.57, 0.24);
  const end = new THREE.Vector3();
  const start = new THREE.Vector3();
  for (const [z, r, material] of [[-0.803, 0.071, dark], [-0.626, 0.049, copper], [-0.5, 0.033, copper]] as const) {
    b.add(cylinderBetween(start.set(-1.76, 2.984, z), end.set(5.77, 2.984, z), r, 16), material);
    for (const x of [-1.56, 0.48, 2.41, 4.66, 5.7]) {
      b.add(new THREE.CylinderGeometry(r + 0.013, r + 0.013, 0.061, 16), band, at(x, 2.984, z, 0, 0, Math.PI / 2));
    }
  }
  for (const x of [-1.56, 0.48, 2.41, 4.66]) {
    b.add(rounded(0.068, 0.031, 0.553, 0.005), dark, at(x, 2.884, -0.675));
    for (const z of [-0.923, -0.425]) {
      b.add(new THREE.CylinderGeometry(0.012, 0.012, 0.31, 8), band, at(x, 3.039, z));
    }
  }
  for (const x of [1.957, 2.034, 2.111]) {
    b.add(new THREE.CylinderGeometry(0.024, 0.024, 2.306, 12), x === 2.034 ? copper : dark, at(x, 2, -1.694));
    for (const y of [1.304, 2.557]) {
      b.add(new THREE.CylinderGeometry(0.031, 0.031, 0.04, 12), band, at(x, y, -1.694));
    }
  }
  b.add(rounded(0.302, 0.375, 0.122, 0.018), dark, at(2.034, 1.92, -1.671));
  b.add(rounded(0.251, 0.323, 0.035, 0.01), m.paintDark, at(2.034, 1.92, -1.6));
  for (let j = 0; j < 6; j++) b.add(new THREE.BoxGeometry(0.168, 0.012, 0.015), m.black, at(2.034, 1.976 - 0.027 * j, -1.58));
  b.add(new THREE.BoxGeometry(0.089, 0.025, 0.016), band, at(2.034, 2.036, -1.579));
  b.add(new THREE.CylinderGeometry(0.036, 0.036, 11.52, 12), band, at(9.568, 1.053, 0, Math.PI / 2));
  for (let z = -5.5; z < 5.6; z += 1) {
    b.add(new THREE.BoxGeometry(0.194, 0.042, 0.043), dark, at(9.66, 1.053, z));
  }
}

/** The centre of the brass lip is the authored spotlight origin. Rotating the
 * shade and beam together keeps the pool on the radio and Novak's hand. */
function deskLamp(b: MergeBuilder, lamp: SecurityRoomData['lights']['desk']): void {
  const paint = std(0x29433d, 0.4, 0.32, { emissive: 0x0b1613 });
  const brass = std(0xb88447, 0.42, 0.4, { emissive: 0x211308 });
  const foot = new THREE.Vector3(0.633, 0.842, -1.556);
  const elbow = new THREE.Vector3(0.535, 1.272, -1.557);
  const rim = new THREE.Vector3(...lamp.pos);
  const axis = rim.clone().sub(new THREE.Vector3(...lamp.aim)).normalize();
  const hinge = rim.clone().addScaledVector(axis, 0.186);
  b.add(new THREE.CylinderGeometry(0.086, 0.105, 0.034, 28), paint, at(foot.x, foot.y, foot.z));
  b.add(new THREE.CylinderGeometry(0.052, 0.071, 0.032, 24), brass, at(foot.x, foot.y + 0.03, foot.z));
  for (const joint of [foot, elbow, hinge]) {
    b.add(new THREE.CylinderGeometry(0.026, 0.026, 0.063, 14), paint, at(joint.x, joint.y, joint.z, Math.PI / 2));
    b.add(new THREE.CylinderGeometry(0.015, 0.015, 0.074, 14), brass, at(joint.x, joint.y, joint.z, Math.PI / 2));
  }
  for (const [lo, hi] of [[foot, elbow], [elbow, hinge]] as const) {
    for (const offset of [-0.016, 0.016]) {
      const shift = new THREE.Vector3(0, 0, offset);
      b.add(cylinderBetween(lo.clone().add(shift), hi.clone().add(shift), 0.009), brass);
    }
  }
  const pose = new THREE.Matrix4().makeRotationFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis),
  ).setPosition(rim);
  const profile = [[0.129, 0], [0.127, 0.012], [0.087, 0.099], [0.07, 0.115],
    [0.043, 0.124], [0.036, 0.13], [0.036, 0.177], [0, 0.177]] as const;
  b.add(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 36), paint, pose);
  b.add(new THREE.TorusGeometry(0.128, 0.005, 8, 36).rotateX(Math.PI / 2), brass, pose);
  b.add(new THREE.CylinderGeometry(0.119, 0.121, 0.004, 32).translate(0, 0.003, 0), glow(0xffbb6b, 2.6), pose);
}

/** This is the same safe as U05's ud_vault before someone opens it. Keep the
 * casing, hinge, reader and lintel in their Upper Deck positions. No open
 * recess, disturbed reader or evidence of the later break-in in Episode 2. */
function closedVault(m: Materials): THREE.Group {
  const b = new PieceBuilder();
  const cyan = glow(0x7cfff6, 2.1);
  b.add(rounded(1.24, 0.83, 0.52, 0.04), m.paintDark, at(0, 0.415, 0));
  b.add(rounded(1.24, 1.08, 0.11, 0.026), m.black, at(0, 1.35, -0.207));
  for (const side of [-1, 1]) {
    b.add(rounded(0.115, 1.12, 0.53, 0.018), m.steel, at(side * 0.56, 1.35, 0));
    b.add(rounded(1.035, 0.11, 0.53, 0.017), m.steelBrushed, at(0, 1.35 + side * 0.5, 0));
    b.add(new THREE.CylinderGeometry(0.048, 0.048, 0.19, 12), m.steel, at(-0.57, 1.35 + side * 0.31, 0.294));
  }
  b.add(rounded(1.04, 1.03, 0.112, 0.024), m.paintDark, at(-0.05, 1.35, 0.29));
  b.add(rounded(1.21, 0.34, 0.17, 0.03), m.paintDark, at(0, 2.11, -0.12));
  const label = canvasTexture(768, 192, (g) => {
    g.fillStyle = '#0d2429';
    g.fillRect(0, 0, 768, 192);
    g.fillStyle = '#ffae52';
    g.fillRect(0, 0, 18, 192);
    g.font = 'bold 38px Consolas, monospace';
    g.fillText('01   /   EMERGENCY ISSUE', 46, 157, 694);
    g.fillStyle = '#e1fff8';
    g.font = 'bold 86px Arial, sans-serif';
    g.fillText('FULL ACCESS', 42, 98, 696);
  });
  b.add(new THREE.PlaneGeometry(1.14, 0.29), std(0xffffff, 0.46, 0, {
    map: label, emissiveMap: label, emissive: 0xffffff, emissiveIntensity: 0.54,
  }), at(0, 2.11, -0.028));
  b.add(rounded(0.31, 0.47, 0.28, 0.03), m.steelBrushed, at(0.83, 1.35, -0.074));
  b.add(rounded(0.25, 0.37, 0.03, 0.016), m.black, at(0.83, 1.35, 0.075));
  b.add(new THREE.BoxGeometry(0.204, 0.015, 0.02), cyan, at(0.83, 1.497, 0.09));
  const vault = b.build().object;
  vault.name = 'ud_vault';
  vault.position.set(2.65, 0, 1.4);
  vault.rotation.y = Math.PI;
  return vault;
}

/** Build the real station pressure slides. The U04 end doors contain the set
 * between takes. The office door opens off-camera with the existing sound. */
export function securityArchitecture(data: SecurityRoomData, m: Materials, rng: Rng) {
  const group = new THREE.Group();
  group.add(closedVault(m));
  const interior = new MergeBuilder();
  deskLamp(interior, data.lights.desk);
  shiftBoard(interior, m, rng.fork('watch'));
  services(interior, m);
  group.add(interior.build('watch-office'));
  const lamps = new PieceBuilder();
  for (const mount of [at(5.67, 2.95, 0, 0, -Math.PI / 2), at(0.4, 2.37, -1.64), at(-1.64, 2.22, -0.9, 0, Math.PI / 2)]) {
    const { bulb } = addCageLamp(lamps, mount, 0, 0);
    bulb.color.setHex(0x485157);
  }
  group.add(lamps.build().object);

  let opened = false;
  // The film renderer has no metal reflection probe. Choose a diffuse, worn
  // enamel for the office face so the door stays readable as the light falls.
  const entrance = buildDoor('pressure_slide', 3.2, () => opened ? 'open' : 'closed',
    rng.fork('D_U04_U05'), { ...m, steelDark: rolledSteel('security hatch', '#606c69') },
    { front: 'dock', back: 'security' }, { split: true });
  const north = buildDoor('pressure_slide', 3.2, () => 'closed',
    rng.fork('D_U04_U06'), m, { front: 'dock', back: 'labs' });
  const east = buildDoor('pressure_slide', 5, () => 'locked',
    rng.fork('D_U03_U04'), m, { front: 'dock', back: 'dock' });
  for (const [door, id, x, z, yaw] of [
    [entrance, 'D_U04_U05', OFFICE_DOOR.x + CELL / 2, OFFICE_DOOR.z, Math.PI / 2],
    [north, 'D_U04_U06', 8, -4, 0],
    [east, 'D_U03_U04', 12, 4, Math.PI / 2],
  ] as const) {
    const assembly = new THREE.Group();
    assembly.add(door.frame.object, door.leaves);
    assembly.name = `door:${id}`;
    assembly.position.set(x, 0, z);
    assembly.rotation.y = yaw;
    group.add(assembly);
  }
  return {
    group,
    enter(open: boolean) {
      if (open === opened) return;
      opened = open;
      entrance.setOpen(open ? 1 : 0);
    },
    tick(time: number) {
      entrance.tick(time);
      north.tick(time);
      east.tick(time);
    },
  };
}
