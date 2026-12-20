import * as THREE from 'three';
import { buildRelayPass } from './relayShepherd.ts';
import { Rng } from '../../core/rng.ts';
import { PieceBuilder, type PieceDef } from './types.ts';

/** Razor-bright fracture faces at the strike point, above the window's regular
 * laminated hairlines. One impact, opening along the same branches each time. */
function strikeStar(): THREE.Mesh {
  const rng = new Rng('hale:impact');
  const vertices: number[] = [];
  const colors: number[] = [];
  const facet = (a: THREE.Vector2, b: THREE.Vector2, width: number): void => {
    const d = b.clone().sub(a).normalize();
    const ex = -d.y * width;
    const ey = d.x * width;
    vertices.push(a.x - ex, a.y - ey, 0, a.x, a.y, 0, b.x, b.y, 0,
      a.x, a.y, 0, a.x + ex, a.y + ey, 0, b.x, b.y, 0);
    const v = 0.55 + rng.next() * 0.89;
    colors.push(0.13, 0.46, 0.65, v * 0.76, v, v * 1.2, 0.58, 1, 1,
      0.05, 0.12, 0.15, 0, 0.008, 0.017, 0.024, 0.047, 0.076);
  };
  const branches: THREE.Vector2[][] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i + rng.next() * 0.61) * Math.PI / 8;
    const branch = [new THREE.Vector2()];
    const x = Math.cos(a);
    const y = Math.sin(a);
    const span = Math.min((x < 0 ? 0.49 : 1.13) / Math.abs(x), 0.625 / Math.abs(y));
    const length = span * (0.69 + rng.next() * 0.29);
    for (let j = 1; j <= 9; j++) {
      const d = length * Math.pow(j / 9, 1.34);
      const offset = (rng.next() - 0.5) * 0.046;
      const next = new THREE.Vector2(x * d + y * offset, y * d - x * offset);
      facet(branch[j - 1]!, next, 0.008 + 0.025 * Math.exp(-j / 3));
      branch.push(next);
    }
    branches.push(branch);
  }
  for (const [i, branch] of branches.entries()) {
    const next = branches[(i + 1) % branches.length]!;
    for (let j = 2; j < 8; j += 2) {
      if (rng.next() * j > 3.4) continue;
      facet(branch[j]!, next[j + (rng.next() > 0.5 ? 1 : 0)]!, 0.005);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false,
  }));
  mesh.name = 'relay:impact';
  mesh.position.set(0.61, 1.65, 0.005);
  mesh.userData.noShadow = true;
  mesh.renderOrder = 5;
  return mesh;
}

export const relayOceanPane: PieceDef = {
  id: 'relay_ocean_pane',
  family: 'prop',
  footprint: [0, 0],
  generate(params) {
    const id = params['id'] ?? 'h02_ocean_window';
    const b = new PieceBuilder();
    const star = b.dynamic(strikeStar());
    // The loader transforms each dynamic root into world space independently.
    buildRelayPass(b, star.position.clone());
    // Reflected inspection light along the head of the laminated window.
    const sheen = b.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(3.72, 1.38), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
      `,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          float x = vUv.x + (1. - vUv.y) * .14;
          float streak = .28 + .45 * pow(abs(sin(x * 10. + sin(x * 12.))), 3.) + .12 * sin(x * 68.);
          gl_FragColor = vec4(vec3(.002, .117, .226), .12 + vUv.y * vUv.y * streak);
        }
      `,
    })));
    sheen.position.y = 1.65;
    sheen.userData.noShadow = true;
    sheen.renderOrder = 3;
    const set = (state: unknown): void => {
      const scale = state === 'hairline' ? 0.42 : state === 'cracked' ? 0.72 : state === 'critical' ? 1 : 0;
      star.visible = scale > 0;
      star.scale.setScalar(scale);
      sheen.visible = state !== 'breached' && state !== 'shattered';
    };
    set('intact');
    b.on('glass:set', p => {
      const event = p as { id?: string; state?: string } | undefined;
      if (event?.id === id) set(event.state);
    });
    b.on('relay:clear', () => set('intact'));
    b.on('level:reset', () => set('intact'));
    return b.build();
  },
};
