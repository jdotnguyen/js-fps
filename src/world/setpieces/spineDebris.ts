import * as THREE from 'three';
import { floorDebris, type DebrisBackend, type DebrisPiece } from '../../actors/debrisBackend.ts';
import { Rng } from '../../core/rng.ts';
import { flashingState } from '../../render/flashing.ts';
import type { SetPiece } from './types.ts';

const counts = { vault: 12, spine: 32, lobby: 24 };
type Burst = keyof typeof counts;

declare module '../../core/events.ts' {
  interface EventMap {
    'fx:fragments': { burst: Burst; instant?: boolean };
  }
}

// Leave one factory edge intact. The broken edges expose dark metal under the paint.
function tornSheet() {
  const outline = new THREE.Shape();
  outline.moveTo(-0.5, -0.5);
  for (const [x, y] of [
    [0.36, -0.5], [0.3, -0.34], [0.5, -0.19], [0.18, 0.22],
    [0.21, 0.5], [-0.24, 0.36], [-0.48, 0.5], [-0.32, 0.02], [-0.43, 0.08],
  ] as const) outline.lineTo(x, y);
  const g = new THREE.ExtrudeGeometry(outline, { depth: 0.86, bevelSize: 0.016, bevelThickness: 0.07, bevelSegments: 1 });
  g.center().rotateX(Math.PI / 2);
  const pos = g.getAttribute('position');
  const normal = g.getAttribute('normal');
  const colours = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const y = normal.getY(i);
    const shade = Math.abs(y) < 0.2 ? 0.18 : y < -0.9 ? 0.52 : 1;
    colours.fill(shade, i * 3, i * 3 + 3);
    pos.setY(i, pos.getY(i) * 0.8 + Math.max(0, pos.getX(i) - 0.2) * 0.68);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  g.computeVertexNormals();
  return g;
}

// A rolling flash at the threshold, cooling to soot as the shutter cuts it off. No extra room lights.
function flashover() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float time;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(17.13, 81.61))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x),
                   mix(hash(i + vec2(0.,1.)), hash(i + vec2(1.)), f.x), f.y);
      }
      void main() {
        vec2 p = vUv * 2. - 1.;
        vec2 q = p * (7. - 3. * time) - vec2(0., time * 4.);
        float billows = noise(q) * .55 + noise(q * 2.7) * .3 + noise(q * 5.) * .15;
        float r = length(p);
        float fuel = 1. - r + (billows - .55) * .82;
        float heat = smoothstep(.04, .96, fuel + .42 - time * 2.25);
        vec3 col = mix(vec3(.046, .032, .024), vec3(2.7, .24, .012), heat);
        col += vec3(3., 2., .65) * pow(heat, 5.);
        float a = smoothstep(.03, .45, fuel) * (1. - smoothstep(.66, .99, r));
        gl_FragColor = vec4(col, a * (1. - smoothstep(.29, .85, time)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.rotation.y = Math.PI / 2;
  mesh.visible = false;
  mesh.userData['skipGtao'] = true;
  return mesh;
}

/** The vault vents down the long axis of W2 towards the lab. Security blows across the short leg. */
export const spineDebris: SetPiece = {
  id: 'spineDebris',
  attach(level) {
    if (level.id !== 'research_wing') return null;
    const room = level.roomGroup('W2');
    if (!room) return null;
    const flash = flashover();
    room.add(flash);
    let time = 0;
    let backend: DebrisBackend = floorDebris(() => 0);
    const geometry = tornSheet();
    const material = new THREE.MeshStandardMaterial({
      roughness: 0.52, metalness: 0.38, vertexColors: true, normalMap: level.materials.steelScratched?.normalMap ?? null,
    });
    const batches = new Map<Burst, { mesh: THREE.InstancedMesh; pieces: DebrisPiece[] }>();
    const matrix = new THREE.Matrix4();
    const size = new THREE.Vector3();
    function sync(mesh: THREE.InstancedMesh, pieces: DebrisPiece[]) {
      pieces.forEach(({ object, halfExtents }, i) => {
        mesh.setMatrixAt(i, matrix.compose(object.position, object.quaternion, size.copy(halfExtents!).multiplyScalar(2)));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }

    function clear() {
      for (const { mesh, pieces } of batches.values()) {
        for (const piece of pieces) piece.backend.release(piece);
        mesh.removeFromParent();
        mesh.dispose();
      }
      batches.clear();
      flash.visible = false;
    }

    const off = level.events.on('fx:fragments', ({ burst, instant }) => {
      if (batches.has(burst)) return;
      const lobby = burst === 'lobby';
      const rng = new Rng('research-' + burst);
      const mesh = new THREE.InstancedMesh(geometry, material, counts[burst]);
      mesh.name = 'fragments-' + burst;
      const pieces: DebrisPiece[] = [];
      for (let i = 0; i < mesh.count; i++) {
        const object = new THREE.Object3D();
        // Chipped enamel, steel trim and strips of the service tray.
        const strip = i % 4 === 0;
        const radius = rng.range(0.01, strip ? 0.018 : 0.03);
        const half = new THREE.Vector3(rng.range(0.047, strip ? 0.24 : 0.125), radius, rng.range(0.025, strip ? 0.043 : 0.1));
        const spin = new THREE.Vector3(rng.range(-18, 18), rng.range(-16, 16), rng.range(-18, 18));
        const lane = (i % 6 - 2.5) * 0.255;
        const row = Math.floor(i / 6);
        const velocity = new THREE.Vector3();
        if (lobby) {
          object.position.set(81.72 - rng.range(0, 0.35), 0.48 + row * 0.43, 52 + lane);
          velocity.set(rng.range(3.6, 11.5), rng.range(-0.5, 3), lane * 2.4);
        } else {
          object.position.set(88.55 + lane, 0.88 + (row % 3) * 0.68, 60.5 + row * 0.33);
          velocity.set(rng.range(-3, 0.65), rng.range(0.4, 3.8), burst === 'vault' ? rng.range(5, 12) : rng.range(7, 24));
        }
        object.rotation.set(rng.next(), rng.range(1, 2), rng.next());
        mesh.setColorAt(i, new THREE.Color(rng.pick([0xaab7bc, 0xdbcbb3, 0x55616b, 0xa2673d, 0xdeddd4])));
        const piece: DebrisPiece = {
          object, velocity, spin, radius, halfExtents: half,
          probes: [new THREE.Vector3(-half.x, 0, 0), new THREE.Vector3(half.x, 0, 0)],
          age: 0, asleep: false, fading: -1, dispose() {}, backend,
        };
        pieces.push(piece);
        if (instant) {
          // Saves carry story flags, not rigid bodies. Rebuild a quiet, repeatable scatter in the same lane.
          object.rotation.set(0, rng.range(0, Math.PI), 0);
          if (lobby) object.position.set(rng.range(82.7, 87.6), half.y, rng.range(50.65, 53.35));
          else object.position.set(rng.range(86.65, 89.35), half.y, burst === 'vault' ? rng.range(61, 68) : rng.range(66, 84));
        } else backend.add(piece);
      }
      sync(mesh, pieces);
      room.add(mesh);
      batches.set(burst, { mesh, pieces: instant ? [] : pieces });
      if (lobby && !instant && !flashingState.reduced) {
        time = 0;
        flash.visible = true;
      }
    });

    return {
      setDebris(next) {
        if (!next) clear();
        backend = next ?? floorDebris(() => 0);
      },
      reset: clear,
      update(dt) {
        if (flash.visible) {
          time += dt;
          flash.visible = time < 0.85 && !flashingState.reduced;
          flash.material.uniforms['time']!.value = time;
          flash.position.set(81.82 + 1.42 * (1 - Math.exp(-6 * time)), 1.18 + 0.7 * time, 52);
          flash.scale.setScalar(0.44 + 0.66 * (1 - Math.exp(-11 * time)));
        }
        for (const { mesh, pieces } of batches.values()) {
          if (!pieces.length || dt <= 0) continue;
          for (const piece of pieces) piece.age += dt;
          backend.update(pieces, dt, () => {});
          sync(mesh, pieces);
          if (pieces.every(p => p.asleep)) {
            for (const piece of pieces) piece.backend.release(piece);
            pieces.length = 0;
          }
        }
      },
      dispose() {
        off();
        clear();
        flash.removeFromParent();
        flash.geometry.dispose();
        flash.material.dispose();
        geometry.dispose();
        material.dispose();
      },
    };
  },
};
