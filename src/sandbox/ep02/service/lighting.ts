import * as THREE from 'three';
import { Rng } from '../../../core/rng.ts';
import type { Materials } from '../../../render/materials.ts';
import type { KitRegistry } from '../../../world/registry.ts';
import type { Vec3 } from '../../../world/kit/types.ts';
import { at, rounded } from '../../../world/kit/geom.ts';
import type { Phase } from './assemble.ts';

export function lighting(scene: THREE.Scene, m: Materials, kit: KitRegistry) {
  const ambient = new THREE.HemisphereLight(0xffeddb, 0xb4bcc9);
  scene.add(ambient);
  function point(pos: Vec3, color: number, power: number, range: number) {
    const light = new THREE.PointLight(color, power, range);
    light.position.set(...pos);
    scene.add(light);
    return light;
  }
  function spot(pos: Vec3, target: Vec3, color: number, range: number, angle: number) {
    const light = new THREE.SpotLight(color, 0, range, angle, 0.44);
    light.position.set(...pos);
    light.target.position.set(...target);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.normalBias = 0.007;
    light.shadow.bias = -0.0002;
    scene.add(light, light.target);
    return light;
  }
  function fixture(x: number, z: number, y: number) {
    const material = new THREE.MeshStandardMaterial({ emissive: 0xffecd4 });
    const frame = new THREE.Mesh(rounded(0.34, 0.108, 1.4, 0.035, 1), m.steelBrushed);
    frame.position.set(x, y, z);
    for (const sign of [-1, 1]) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 1.28, 10).rotateX(Math.PI / 2), material);
      tube.position.set(sign * 0.066, -0.063, 0);
      frame.add(tube);
    }
    scene.add(frame);
    return material;
  }
  const bays = [55.24, 59.02].map(z => ({
    light: point([72, 2.69, z], 0xffecd0, 9, 5.9), tube: fixture(72, z, 2.99),
  }));
  const office = [64, 68].map(x => ({
    light: point([x, 3.08, 52], 0xc4e8ff, 11, 5.7), tube: fixture(x, 52, 3.42),
  }));
  const guide = point([72, 2.81, 50.86], 0xffac53, 2.2, 3.4);
  const threshold = point([70.72, 2.21, 52.21], 0xb0e5ff, 1.3, 2.65);
  const lobby = point([75.7, 1.5, 51.6], 0xff7925, 4, 4.2);
  const wash = point([72, 3, 48], 0xff3a22, 4, 4.2);
  const spill = spot([68.62, 2.7, 52], [71.42, 0, 52.54], 0xc7eaff, 6, 0.52);
  // A slit in the reflector shapes the rotating light on the panel faces.
  const slit = document.createElement('canvas');
  slit.width = slit.height = 128;
  const ctx = slit.getContext('2d')!;
  ctx.fillStyle = 'black';
  ctx.fillRect(0, 0, 128, 128);
  ctx.translate(64, 64);
  ctx.rotate(-0.47);
  const falloff = ctx.createLinearGradient(0, -22, 0, 22);
  for (const [offset, color] of [[0, '#000'], [0.22, '#444'], [0.48, '#fff'], [0.72, '#bbb'], [1, '#000']] as const) {
    falloff.addColorStop(offset, color);
  }
  ctx.fillStyle = falloff;
  ctx.fillRect(-96, -22, 192, 44);
  const gobo = new THREE.CanvasTexture(slit);
  const aim = new THREE.Vector3();
  function beacon(x: number, z: number, yaw: number, phase: number, tilt: number) {
    const piece = kit.create('transit_rotating_beacon', {
      area: 'dock', phase, tilt, sweep: true, event: 'wing:sirens', cone: 23,
    }, new Rng('ruby'), m);
    piece.object.applyMatrix4(at(x, 2.48, z, 0, yaw));
    scene.add(piece.object);
    const slot = piece.lightSlots[0]!;
    // Additional wire cage outside the stock ruby lens, clear of the moving reflector.
    const guard = new THREE.Group();
    for (const y of [-0.047, 0.05, 0.115]) {
      guard.add(new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.004, 6, 20)
        .rotateX(Math.PI / 2).translate(0, y, 0), m.steelDark));
    }
    for (let i = 0; i < 8; i++) {
      const angle = Math.PI * i / 4;
      guard.add(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.21, 6)
        .translate(0.09 * Math.sin(angle), 0.025, 0.09 * Math.cos(angle)), m.steelDark));
    }
    guard.position.set(0, 0.12, -0.16);
    piece.object.add(guard);
    const glow = point([x - 0.31 * Math.sin(yaw), 2.6, z], 0xff1e0b, 0, 1.64);
    const beam = spot([x, 2.6, z], [72, 0, z], 0xff1205, 7, THREE.MathUtils.degToRad(slot.cone!));
    beam.map = gobo;
    let active = false;
    return (on: boolean, t: number) => {
      if (active !== on) {
        active = on;
        piece.listeners!.find(l => l.event === 'wing:sirens')!.fn({ on });
      }
      piece.tick!(t, 0);
      slot.follow!.getWorldPosition(beam.position);
      slot.aimFrom!.updateWorldMatrix(true, false);
      aim.set(0, -1, 0).transformDirection(slot.aimFrom!.matrixWorld);
      beam.target.position.copy(beam.position).add(aim);
      const lit = slot.gate!.on;
      beam.intensity = lit ? 255 : 0;
      glow.intensity = lit ? 1.08 : 0;
      slot.emissive!.emissiveIntensity = lit ? 6 : 0;
    };
  }
  // West reflector starts on the doors of the switchboard, just below the tray.
  const west = beacon(70.27, 57.4, -Math.PI / 2, 2.00, 19);
  const east = beacon(73.73, 56.1, Math.PI / 2, 2.61, 35);
  return (phase: Phase, t: number, open: number) => {
    const alarm = phase !== 'normal';
    const backup = phase === 'release' || phase === 'jay';
    const pulse = 0.5 + 0.5 * Math.sin(4.2 * t);
    scene.environmentIntensity = alarm ? 0.085 : 0.21;
    ambient.intensity = alarm ? 0.25 : 0.42;
    guide.intensity = backup ? 0 : 1.13;
    threshold.intensity = backup ? 0 : 1.4 + open * 1.65;
    lobby.intensity = phase === 'jay' ? 0.15 : alarm ? 5 : 0;
    wash.intensity = alarm ? 2.2 + pulse : 10;
    wash.color.set(alarm ? 0xff361d : 0xd6e6ee);
    spill.intensity = backup ? 0 : 65 * open;
    for (const { light, tube } of office) {
      light.color.set(backup ? 0xff291e : 0xc4e8ff);
      light.intensity = backup ? 4 : 11;
      tube.emissive.copy(light.color);
      tube.emissiveIntensity = backup ? 0.8 : 3.8;
    }
    for (const { light, tube } of bays) {
      light.color.set(alarm ? 0xff9673 : 0xffe4c3);
      light.intensity = alarm ? 1.75 + 1.9 * pulse : 10;
      tube.emissive.copy(light.color);
      tube.emissiveIntensity = alarm ? 0.07 + 0.08 * pulse : 1.4;
    }
    west(alarm, t);
    east(alarm, t);
  };
}
