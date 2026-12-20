import * as THREE from 'three';
import type { Humanoid } from '../../../actors/humanoid.ts';
import type { AudioEngine, LoopHandle } from '../../../audio/engine.ts';
import type { EventBus } from '../../../core/events.ts';
import { Rng } from '../../../core/rng.ts';
import type { WaterCurrent } from '../../../physics/waterRagdoll.ts';
import type { WaterBody } from '../../../world/water.ts';

const { smoothstep } = THREE.MathUtils;
const jawAxis = new THREE.Vector3(1, 0, 0);
const breaths = [[2.78, 21], [4.24, 18], [6.27, 29], [7.47, 12], [8.84, 5]] as const;

// A clear centre with a bright rim and a small reflection of the booth strip.
// Face the gallery camera even when the player walks along the glass.
function trappedAir() {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 disc;
      void main() {
        disc = position.xy;
        vec4 eye = modelViewMatrix * instanceMatrix[3];
        eye.xy += disc * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec2 disc;
      void main() {
        float d = length(disc);
        float edge = smoothstep(.49, .88, d);
        float light = 1. - smoothstep(.06, .38, length(disc - vec2(-.28, .48)));
        float alpha = (.12 + .42 * edge + .74 * light) * (1. - smoothstep(.83, 1., d));
        gl_FragColor = vec4(mix(vec3(.25,.64,.78), vec3(1.), light + .47 * edge), alpha);
      }`,
  });
  return new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), material, 256);
}

/** Trapped air pulled off the suit and air from Hale's mouth share the same
 * moving water. Only strokes close to the free surface can break it. */
export function createFloodWake(booth: THREE.Object3D, water: WaterBody, current: WaterCurrent, events: EventBus,
  audio?: Pick<AudioEngine, 'play' | 'hasSound'>) {
  const air = trappedAir();
  air.name = 'hale_trapped_air';
  air.frustumCulled = false;
  air.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  booth.add(air);
  const bubbles = Array.from({ length: air.count }, () => ({
    p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, radius: 0,
  }));
  const limbs = (['hand_L', 'hand_R', 'foot_L', 'foot_R', 'chest'] as const).map(joint => ({
    joint, p: new THREE.Vector3(), v: new THREE.Vector3(), travel: 0,
  }));
  const matrix = new THREE.Matrix4(), flow = new THREE.Vector3(), mouth = new THREE.Vector3();
  const wake = new THREE.Vector3();
  let rng = new Rng('hale'), next = 0, primed = false, nextSound = 0;
  let cry: LoopHandle | undefined;
  let underAt = -1;
  function clear() {
    cry?.stop();
    cry = undefined;
    underAt = -1;
    air.visible = primed = false;
    air.count = next = nextSound = 0;
    for (const b of bubbles) b.life = 0;
    for (const limb of limbs) limb.travel = 0;
    rng = new Rng('hale');
  }
  clear();

  function shed(p: THREE.Vector3, velocity?: THREE.Vector3, burst = false) {
    const b = bubbles[next]!;
    next = (next + 1) % bubbles.length;
    const spread = velocity ? 0.066 : 0.025;
    b.p.set(p.x + rng.range(-spread, spread), Math.min(water.level - 0.02, p.y + rng.range(-spread, spread)),
      p.z + rng.range(-spread, spread));
    b.v.set(rng.range(-0.32, 0.32), rng.range(0.04, 0.55), rng.range(-0.32, 0.32));
    if (velocity) b.v.addScaledVector(velocity, rng.range(0.09, 0.32));
    if (burst) {
      // The jet hits the pane and fans out before the bubbles rise.
      b.v.x -= rng.range(0.6, 1.8);
      b.v.y += rng.range(0.15, 0.85);
      b.v.z += rng.range(-0.85, 0.85);
    }
    b.radius = velocity ? rng.range(0.005, 0.017) : rng.range(0.008, 0.024);
    b.life = velocity ? rng.range(0.38, 1.12) : 2.3;
  }

  function exhale(t: number, dt: number, count: number, gain: number, burst = false) {
    const duration = burst ? 0.83 : 0.53;
    if (t < 0 || t > duration + dt) return;
    if (burst ? t === 0 : t < dt) {
      events.emit('relay:sound', { sound: 'cultureBubble', at: mouth.clone(), gain, rate: burst ? 0.74 : 0.86, reverb: 0.17 });
    }
    const emitted = (s: number) => Math.floor(count * Math.sqrt(THREE.MathUtils.clamp(s / duration, 0, 1)));
    for (let i = emitted(t - dt); i < emitted(t); i++) shed(mouth, undefined, burst);
  }

  function update(body: Humanoid, age: number, dt: number, effort: number) {
    if (dt <= 0) return;
    let strongest = 0;
    let stroke: typeof limbs[number] | undefined;
    for (const limb of limbs) {
      const { joint, p, v } = limb;
      v.copy(p);
      body.jointWorld(joint, p);
      v.subVectors(p, v).multiplyScalar(primed ? 1 / dt : 0).clampLength(0, 6);
      const depth = water.level - p.y;
      if (depth <= 0 || !water.contains(p.x, p.z)) {
        limb.travel = 0;
        v.setScalar(0);
        continue;
      }
      const speed = v.length();
      limb.travel += Math.max(0, speed - 0.55) * dt * effort;
      if (limb.travel < 0.17) continue;
      limb.travel %= 0.17;
      const power = smoothstep(speed, 0.55, 4.5) * effort;
      const surface = 1 - smoothstep(depth, 0.05, 0.8);
      if (surface > 0) water.disturb(p.x, p.z, joint === 'chest' ? 0.43 : 0.23, 0.064 * surface * power * (v.y < 0 ? -1 : 1));
      for (let i = 0; i < Math.ceil(4 * power); i++) shed(p, v);
      if (power > strongest) {
        strongest = power;
        stroke = limb;
      }
    }
    primed = true;
    if (stroke && strongest > 0.34 && age >= nextSound) {
      nextSound = age + 0.27 + 0.19 * strongest;
      events.emit('relay:sound', {
        sound: stroke.joint.startsWith('foot') ? 'waterSplashKick' : 'waterSplashTakeoff',
        at: stroke.p.clone(), gain: 0.34 + 0.5 * strongest, rate: rng.range(0.61, 0.81), reverb: 0.23,
      });
    }

    // Sample the animated mouth throughout each gasp, never seed air above the water.
    if (effort > 0) {
      // Halfway between the resting lip and the dropped jaw.
      body.mouthInHead(mouth);
      const jaw = body.bones.jaw;
      mouth.sub(jaw.position).applyAxisAngle(jawAxis, jaw.rotation.x * 0.5).add(jaw.position);
      body.bones.head.localToWorld(mouth);
      const depth = water.level - mouth.y;
      if (underAt < 0 && !cry && depth > -0.47 && age >= 1 && age < 2 && audio?.hasSound('relayHaleCry')) {
        cry = audio.play('relayHaleCry', {
          bus: 'sfx', position: mouth.clone(), refDistance: 3, occlude: false, relay: false,
          cutoff: 3100, gain: 0.85, rate: 0.84, reverb: 0.19,
        });
      }
      if (depth > 0 && water.contains(mouth.x, mouth.z)) {
        if (underAt < 0) {
          underAt = age;
          cry?.setCutoff?.(810);
          cry?.setGain(0.74, 0.05);
        }
        exhale(age - underAt, dt, 112, 0.74, true);
        for (const [start, count] of breaths) exhale(age - start, dt, count, 0.46 * effort);
      }
    }

    let n = 0;
    for (const b of bubbles) {
      if (b.life <= 0) continue;
      b.life -= dt;
      if (b.life <= 0) continue;
      const { p, v } = b;
      current(p, age, flow);
      flow.add(water.flowAt(p.x, p.z, wake));
      flow.y += 0.46 + 23 * b.radius;
      flow.x += 0.12 * Math.sin(13 * age + p.z * 9);
      // A passing hand sweeps even the bubbles emitted by an earlier breath.
      for (const limb of limbs) {
        const weight = Math.max(0, 1 - p.distanceToSquared(limb.p) / 0.16);
        flow.addScaledVector(limb.v, 0.51 * weight * weight);
      }
      v.lerp(flow, 1 - Math.exp(-7 * dt));
      p.addScaledVector(v, dt);
      p.x = Math.max(p.x, 6.1); // observation glass
      if (p.y >= water.level || p.y < water.floor || !water.contains(p.x, p.z)) {
        b.life = 0;
        continue;
      }
      const r = b.radius * smoothstep(b.life, 0, 0.23);
      const flatten = 1 + 0.17 * Math.min(1, Math.abs(v.y));
      matrix.makeScale(r * flatten, r / flatten, r).setPosition(p);
      air.setMatrixAt(n++, matrix);
    }
    air.count = n;
    air.visible = n > 0;
    if (n) air.instanceMatrix.needsUpdate = true;
  }
  return {
    clear, update,
    dispose() {
      air.removeFromParent();
      air.geometry.dispose();
      air.material.dispose();
      air.dispose();
    },
  };
}
