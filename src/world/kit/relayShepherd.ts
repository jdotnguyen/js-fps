import * as THREE from 'three';
import { flashingState } from '../../render/flashing.ts';
import { at } from './geom.ts';
import { buildDiver } from './shepherd/buildDiver.ts';
import { ShepherdRig } from './shepherd/shepherd.ts';
import type { PieceBuilder } from './types.ts';

const smooth = THREE.MathUtils.smoothstep;

/** Seconds relative to the first fracture. Keep the motion seekable so an
 * offscreen frame or a late first render cannot change the point of contact. */
function passWindow(rig: ShepherdRig, strike: THREE.Vector3, time: number) {
  // One stroke tangential to the glass. The open fan travels with the
  // shoulder, skimming the fracture on its way across the window.
  const speed = 3.15;
  const turn = Math.tanh(time / 0.42);
  const away = 0.42 * Math.log(Math.cosh(time / 0.42));
  const bank = turn ** 3;
  const reach = Math.exp(-((time / 0.57) ** 4));

  // Bank about the mantle. In the open pose the leading toe is at
  // (1.399, -0.209, 1.162). The pane is 2 cm behind the overlay origin.
  const animal = rig.root;
  animal.position.set(strike.x + 1.162 - speed * time, strike.y + 1.209 + 0.21 * time, -1.42 - 0.96 * away);
  animal.rotation.set(-0.12 * bank, -Math.PI / 2 - 0.21 * bank, -0.15 * bank, 'YXZ');
  animal.translateY(-1);
  rig.paddle(3.8 * time, 0.72, animal.rotation.z, 0);
  rig.brush(reach);
  rig.attend(-0.16 * turn, 0.24 * reach);
  rig.pulse(time, 0.4);
  rig.wet(0, speed, -0.96 * turn);
  rig.apply(0, Infinity);
}

/** Backlight only the edge of the passing limb. Neither the booth's lights
 * nor the player's flashlight should expose the skin in this episode. */
function inspectionBeam(animal: THREE.Group) {
  const power = { value: 0 };
  const pane = { value: new THREE.Matrix4() };
  const materials = new Set<THREE.MeshStandardMaterial>();
  animal.traverse(part => {
    if (!(part instanceof THREE.Mesh)) return;
    part.userData.noShadow = true;
    if (part.material instanceof THREE.MeshStandardMaterial) materials.add(part.material);
  });
  for (const skin of materials) {
    const compile = skin.onBeforeCompile;
    const key = skin.customProgramCacheKey();
    skin.customProgramCacheKey = () => 'relay-inspection-' + key;
    skin.onBeforeCompile = (shader, renderer) => {
      compile.call(skin, shader, renderer);
      shader.uniforms.inspectionPower = power;
      shader.uniforms.worldToPane = pane;
      shader.vertexShader = 'uniform mat4 worldToPane; varying vec3 panePos;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', `
          panePos = (worldToPane * modelMatrix * vec4(transformed, 1.)).xyz;
          #include <project_vertex>
        `);
      shader.fragmentShader = 'uniform float inspectionPower; varying vec3 panePos;\n' + shader.fragmentShader.replace(
        '#include <opaque_fragment>', `
          float cone = 1. - smoothstep(.08, .75, abs(panePos.x - .53));
          float spill = (1. - smoothstep(2.08, 2.42, panePos.y)) * smoothstep(-2.2, -.45, panePos.z);
          float beamRim = pow(1. - saturate(abs(dot(normal, normalize(vViewPosition)))), 3.);
          outgoingLight = vec3(.0006, .003, .006) + vec3(.18, .26, .29) * beamRim * cone * spill * inspectionPower;
          #include <opaque_fragment>
        `);
    };
  }
  const silk = animal.getObjectByName('fringe') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  const opacity = silk.material.opacity;
  silk.renderOrder = 2;
  return (root: THREE.Group, glint: number) => {
    root.updateWorldMatrix(true, false);
    pane.value.copy(root.matrixWorld).invert();
    power.value = glint;
    silk.material.opacity = opacity * glint * 0.22;
  };
}

/** Exterior of the north pane. Only the underside can enter the aperture.
 * The wash lives on the seaward side, so it can't light the dry gallery. */
export function buildRelayPass(b: PieceBuilder, strike: THREE.Vector3): void {
  const root = b.dynamic(new THREE.Group());
  root.name = 'relay:exterior';
  const basic = (color: number) => new THREE.MeshBasicMaterial({ color });
  const animal = buildDiver();
  const rig = new ShepherdRig(animal);
  const lightSkin = inspectionBeam(animal);
  animal.name = 'relay:passing';
  root.add(animal);
  // Only the trailing filaments enter the beam. Never expose the bill from
  // a side view down the aisle, even with the player's flashlight on.
  for (const part of animal.getObjectByName('hood')!.children) {
    if (part.name !== 'fringe') part.visible = false;
  }
  const add = (parent: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const part = new THREE.Mesh(geo, mat);
    part.position.set(x, y, z);
    part.userData.noShadow = true;
    parent.add(part);
    return part;
  };
  const shell = new THREE.SphereGeometry(1, 20, 12);
  const lamp = new THREE.Group();
  lamp.name = 'relay:inspection';
  lamp.position.set(0.53, 0.94, -0.39);
  root.add(lamp);
  const casing = basic(0x102738), lens = basic(0x9cd8ed);
  add(lamp, new THREE.CylinderGeometry(0.117, 0.075, 0.16, 12), casing, 0, 0.08);
  add(lamp, new THREE.CylinderGeometry(0.106, 0.115, 0.035, 12), lens, 0, 0.17);
  b.add(new THREE.BoxGeometry(0.36, 0.075, 0.32), casing, at(0.53, 0.93, -0.37));
  const wash = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { power: { value: 1 }, lean: { value: 0 }, shade: { value: 0 }, shoulder: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float power, lean, shade, shoulder;
      void main() {
        float h = vUv.y;
        // The overhead shadow travels with the shoulder, ahead of the fan.
        float x = vUv.x - shoulder;
        float shadow = shade * (1. - smoothstep(.12, .52, length(vec2(x, (1. - h) * .56))));
        float d = abs(vUv.x - .615 - h * lean);
        float ray = (1. - smoothstep(.008, .035 + .15*h, d)) * (1.-h) * power * smoothstep(.06,.15,h);
        ray *= 1. - shadow * smoothstep(.18, .62, h);
        float mist = .06 + .75 * pow(1.-h,2.) + max(shadow, 1. - power) * .78;
        gl_FragColor = vec4(mix(vec3(.001,.012,.026),vec3(.21,.61,.84),ray),min(.94,mist+.63*ray));
      }
    `,
  });
  // The reaching limb passes between the illuminated water and the glass.
  const veil = add(root, new THREE.PlaneGeometry(5, 1.7), wash, 0.18, 1.65, -0.78);
  veil.renderOrder = 1;
  const school = new THREE.Group();
  root.add(school);
  const fish = basic(0x617e87);
  const tail = new THREE.ConeGeometry(0.045, 0.065, 3).rotateZ(Math.PI / 2);
  for (let i = 0; i < 7; i++) {
    const fry = new THREE.Group();
    add(fry, shell, fish).scale.set(0.088, 0.027, 0.021);
    add(fry, tail, fish, 0.089);
    school.add(fry);
  }
  const bubbles = new THREE.InstancedMesh(shell, basic(0x90bbcf), 12);
  bubbles.userData.noShadow = true;
  bubbles.frustumCulled = false;
  root.add(bubbles);
  const transform = new THREE.Matrix4();
  let escape = 0;
  const pose = (time: number) => {
    const hit = smooth(time, 0, 0.34);
    const power = 1 - smooth(time, 0.04, 0.46);
    animal.visible = time > -1.38 && time < 1.14;
    if (animal.visible) {
      passWindow(rig, strike, time);
      const glint = smooth(time, -0.85, -0.17) * power;
      lightSkin(root, glint * (flashingState.reduced ? 0.35 : 1));
    }
    lamp.rotation.z = -hit * 1.21;
    lens.color.setHex(0x112934).lerp(new THREE.Color(0xbceeff), power);
    wash.uniforms['power']!.value = power;
    wash.uniforms['lean']!.value = hit * 0.68;
    wash.uniforms['shade']!.value = smooth(time, -1.35, -0.46) * (1 - smooth(time, 0.72, 1.12));
    wash.uniforms['shoulder']!.value = 0.5 + (animal.position.x - 0.8 - veil.position.x) / 5;
    escape = smooth(time, -2.25, -1.36);
    school.visible = escape < 1;
    // A single pocket of air trails the passing fan, then rises free.
    bubbles.count = 0;
    for (let i = 0; i < 12; i++) {
      const age = time - i * 0.015;
      if (age <= 0 || age >= 1.16) continue;
      const drift = 1 - Math.exp(-3 * age);
      const size = (0.007 + 0.003 * (i % 4)) * smooth(age, 0, 0.08) * (1 - smooth(age, 0.65, 1.16));
      transform.makeScale(size, size, size).setPosition(
        strike.x - i * 0.038 - drift * (0.32 + 0.16 * Math.sin(i * 4)) + 0.035 * Math.sin(i + age * 7),
        strike.y + age * (0.44 + 0.11 * (i % 5)), -0.08 - drift * (0.11 + 0.03 * i));
      bubbles.setMatrixAt(bubbles.count++, transform);
    }
    bubbles.visible = bubbles.count > 0;
    if (bubbles.visible) bubbles.instanceMatrix.needsUpdate = true;
  };
  pose(-4);
  b.on('relay:pass', payload => {
    const { time, contact } = payload as { time: number; contact: number };
    pose(time - contact);
  });
  b.on('glass:set', payload => {
    const { id, state } = payload as { id: string; state: string };
    if (id !== 'h02_ocean_window') return;
    if (state === 'intact') pose(-4);
    if (state === 'breached') pose(2);
  });
  b.on('relay:clear', () => pose(-4));
  b.on('level:reset', () => pose(-4));
  b.tick(t => {
    if (school.visible) school.children.forEach((f, i) => {
      f.position.set(0.51 - i * 0.21 - escape * 3.3 + Math.sin(t * 0.71 + i) * 0.12,
        1.72 + Math.cos(i * 14.5 + t * 0.8) * 0.21 + escape * 0.54, -0.8 - i * 0.04);
      f.rotation.y = Math.sin(t * 5 + i) * 0.36;
    });
  });
}
