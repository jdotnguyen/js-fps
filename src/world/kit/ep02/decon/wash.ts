import * as THREE from 'three';
import { architecture } from './architecture.ts';
import { dockDoors, pressureFaces } from './pressings.ts';
import { surface } from './surfaces.ts';
import type { Materials } from '../../../../render/materials.ts';
import { at, cylinderBetween } from '../../geom.ts';
import { PieceBuilder, type PieceDef } from '../../types.ts';
import { DECON_SPRAY_EVENT, DECON_SPRAY_RAMP } from '../../deconSpray.ts';
import { wetPane } from './wetPane.ts';

const V = THREE.Vector3;
const PI = Math.PI;

function finish(color: number, roughness: number, metalness: number) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  mat.userData.flat = true;
  return mat;
}

// A shallow film on the central fall, between the two channels. Distort the
// reflected strips with the existing grain at two scales and a slow ripple.
// This only runs during the rinse and its tail, with no scene capture.
function runoff(m: Materials) {
  const material = new THREE.ShaderMaterial({
    uniforms: { grain: { value: m.concreteFloor.normalMap }, wet: { value: 0 }, time: { value: 0 }, pressure: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 world;
      varying vec2 deck;
      void main() {
        deck = vec2(position.x, -position.y);
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D grain;
      uniform float wet, time, pressure;
      varying vec3 world;
      varying vec2 deck;
      // The two rows have 14 outlets each at 45 cm pitch. Phase, impact
      // point and radius vary by outlet, and the rings die before the sill.
      float impacts(vec2 p, float pixel) {
        float outlet = clamp(floor(p.x / .45), -7., 6.);
        float seed = outlet + 14. * step(0.,p.y);
        float t = time * 1.67 + fract(seed * .618);
        vec2 offset = fract((floor(t) + seed * 7.3) * vec2(.815,.337)) - .5;
        vec2 centre = vec2(.45 * (outlet + .5), sign(p.y) * .78) + offset * .086;
        float r = length(p - centre);
        float a = fract(t);
        float ring = r - .173 * a;
        float w = .004 + pixel;
        return exp(-ring*ring/(w*w)) * (1. - a) * smoothstep(0.,.12,a) * .004/w;
      }
      void main() {
        vec2 p = deck;
        float ripple = impacts(p, length(fwidth(p))) * pressure;
        vec2 n = texture2D(grain, p * .39).xy - .5;
        n += .6 * (texture2D(grain, p.yx * vec2(1.2, .85) + vec2(time * .024, .7)).xy - .5);
        n += .47 * ripple;
        vec3 ray = reflect(normalize(world - cameraPosition), normalize(vec3(n.x * .38, 1., n.y * .27)));
        vec2 strip = p + ray.xz * 3.25 / max(ray.y, .08);
        vec2 lens = p + ray.xz * 2.64 / max(ray.y, .08) - vec2(-2., 1.55);
        vec2 dist = vec2(abs(strip.x) - 2., strip.y);
        float bright = exp(-dot(dist, dist * vec2(3., 8.)));
        float warm = exp(-dot(lens, lens * vec2(4., 1.3)));
        vec2 glass = p + ray.xz * 1.85 / max(ray.y,.08);
        float pane = exp(-pow(abs(glass.y - 1.78), 2.) * 2.8);
        float row = exp(-pow(abs(abs(glass.x - 2.) - .825), 2.) * 16.);
        float edge = (1. - smoothstep(.99, 1.16, abs(p.y))) * (1. - smoothstep(3.16, 3.57, abs(p.x)));
        vec3 light = vec3(.62, .58, .48) * bright + vec3(.95, .365, .09) * (warm + pane * row);
        light += vec3(.56,.62,.78) * ripple * (.48 + abs(n.x));
        gl_FragColor = vec4(light, edge * wet * (.25 + min(length(n), .48)));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.32), material);
  mesh.rotation.x = -PI / 2;
  mesh.position.y = 0.004;
  mesh.name = 'wash-runoff';
  mesh.visible = false;
  return mesh;
}

// A continuous collision surface over flush, load-bearing grilles. Cut the troughs
// through the resin itself so the well stays below the bars at grazing angles.
const deck: PieceDef = {
  id: 'floor_wing_wash', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    const metal = surface('stainless', 0xa4a49a, .29, .48);
    const resin = surface('resin', p.dispatch ? 0x918578 : 0x929694, .25, .12);
    let start = -2;
    const offset = p.dispatch ? 1.054 : 1.222;
    for (const z of [-offset, offset]) {
      const end = z - 0.137;
      b.add(new THREE.BoxGeometry(4, 0.085, end - start), resin, at(0, -0.0425, (start + end) / 2));
      b.add(new THREE.BoxGeometry(4, 0.02, 0.274), m.black, at(0, -0.065, z));
      for (const side of [-1, 1]) {
        b.add(new THREE.BoxGeometry(4, 0.07, 0.023), metal, at(0, -0.034, z + side * .126));
      }
      for (const side of [-1, 1]) {
        b.add(new THREE.BoxGeometry(4, .03, .011), metal, at(0, -.027, z + side * .054));
      }
      for (let i = 0; i < 72; i++) {
        const x = -2 + (i + 0.5) / 18;
        b.add(new THREE.BoxGeometry(i % 18 === 0 ? .035 : .015, .024, .235), metal, at(x, -0.014, z));
      }
      start = z + 0.137;
    }
    b.add(new THREE.BoxGeometry(4, 0.085, 2 - start), resin, at(0, -0.0425, (start + 2) / 2));
    b.solid(-2, -0.2, -2, 2, 0, 2, 'concrete');
    b.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    b.nav(0, 0, 0);
    return b.build();
  },
};

// Curved epoxy return in the XY plane, open towards +Z. The vertical cut
// meets the liner at z=0, the horizontal tangent meets the deck at z=.15.
function cove(length: number) {
  const geo = new THREE.PlaneGeometry(length, 1, 1, 12);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const t = (0.5 - pos.getY(i)) * PI / 2;
    pos.setXYZ(i, pos.getX(i), 0.15 * (1 - Math.sin(t)), 0.15 * (1 - Math.cos(t)));
  }
  geo.computeVertexNormals();
  return geo;
}

function plaque(dock: boolean) {
  const fallback = () => finish(0x102f31, 0.42, 0);
  if (typeof document === 'undefined') return fallback();
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof ctx.strokeRect !== 'function' || typeof Path2D === 'undefined') return fallback();
  ctx.fillStyle = !dock ? '#ded2b5' : '#102f31';
  ctx.fillRect(0, 0, 1536, 320);
  ctx.strokeStyle = !dock ? '#958773' : '#93ad9e';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 1512, 296);
  if (!dock) {
    ctx.fillStyle = '#2c2723';
    ctx.font = 'bold 177px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('D I S P A T C H', 768, 225, 889);
  } else {
    ctx.fillStyle = '#f2eede';
    ctx.save();
    ctx.translate(134, 161);
    ctx.rotate(-.28);
    ctx.beginPath();
    ctx.ellipse(0, 0, 102, 55, 0, .17, PI * 1.83);
    ctx.stroke();
    ctx.restore();
    ctx.font = 'italic bold 57px Arial';
    ctx.fillText('TAG', 74, 181);
    ctx.fillRect(261, 47, 4, 226);
    ctx.font = 'bold 84px Arial';
    ctx.fillText('DOCK', 320, 121);
    ctx.font = 'bold 118px Arial';
    ctx.fillText('DECONTAMINATION', 313, 254, 1145);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.42, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: dock ? .065 : 0 });
  mat.userData.keepUvs = true;
  return mat;
}

function fittings(dock: boolean, m: Materials) {
  const b = new PieceBuilder();
  const { steel, chrome: bright, gasket: seal, enamel, apron: liner, bone, brass, frame, roof } = architecture(b, dock);
  pressureFaces(b, dock);

  // Work in the wall's frame, with +Z into the chamber.
  function wall(x: number, z: number, yaw: number) {
    const { put, plate, rod } = frame(x, z, yaw);
    function apron(width: number, height: number) {
      const edge = width / 2 - 0.09;
      plate(liner, 0, (height + 0.13) / 2, 0, width, height - 0.13, 0.05);
      put(cove(width), steel, 0, 0.001, 0.026);
      plate(seal, 0, height, 0.011, width, 0.023, 0.039);
      for (const px of [-edge, edge]) for (const y of [0.2, height - 0.048]) {
        rod(new V(px, y, 0.022), new V(px, y, 0.03), 0.012);
      }
    }
    function sign(y: number, dispatch = false) {
      const width = dispatch ? 2.21 : 2.38;
      const height = width / (dispatch ? 6.65 : 4.88);
      plate(steel, 0, y, .03, width + .03, height + .02, .066);
      put(new THREE.PlaneGeometry(width, height), plaque(dock), 0, y, 0.065);
      for (const px of [0.055 - width / 2, width / 2 - 0.055]) for (const dy of [0.06 - height / 2, height / 2 - 0.06]) {
        rod(new V(px, y + dy, 0.064), new V(px, y + dy, 0.076), 0.013);
      }
    }
    function squeegee() {
      plate(steel, 0, 1.17, .012, .154, .11, .102);
      rod(new V(0, 0.35, 0.092), new V(0, 1.96, 0.092), 0.022, finish(0xb08a5b, 0.56, 0));
      rod(new V(0, 1.79, 0.092), new V(0, 1.99, 0.092), 0.03, finish(0x246258, 0.5, 0));
      rod(new V(0, 0.32, 0.092), new V(0, 0.49, 0.092), 0.028);
      plate(bright, 0, 1.17, 0.098, 0.085, 0.055, 0.065);
      plate(bright, 0, 0.33, 0.092, 0.49, 0.055, 0.054);
      plate(seal, 0, 0.286, 0.092, 0.5, 0.052, 0.017);
    }
    return { plate, apron, sign, squeegee };
  }

  if (dock) {
    const pane = wetPane();
    pane.mesh.position.set(2, 1.724, 1.842);
    b.dynamic(pane.mesh);
    const film = b.dynamic(runoff(m));
    let rinsing = false;
    let wet = 0;
    let pressure = 0;
    b.on(DECON_SPRAY_EVENT, payload => {
      const e = payload as { id?: string; state?: string } | undefined;
      if (e?.id === 'wing_dock_decon') rinsing = e.state === 'on';
    });
    b.on('level:reset', () => {
      rinsing = false;
      wet = pressure = 0;
      film.visible = false;
      pane.update(0, 0);
    });
    b.tick((time, dt) => {
      wet = THREE.MathUtils.clamp(wet + dt * (rinsing ? 1 / DECON_SPRAY_RAMP.fill : -1 / 7), 0, 1);
      pressure = THREE.MathUtils.clamp(pressure + dt * (rinsing ? 1 / DECON_SPRAY_RAMP.fill : -1 / DECON_SPRAY_RAMP.shut), 0, 1);
      pane.update(time, wet);
      film.visible = wet > 0;
      film.material.uniforms.wet!.value = wet;
      film.material.uniforms.pressure!.value = pressure;
      film.material.uniforms.time!.value = time;
    });
    // South inspection port, returning to a steel sill and intercom at the dock door.
    const port = frame(2, 1.663, PI);
    port.port();
    port.rail(-1.776, 1.753, .774);
    b.add(cove(3.92), steel, at(2, .001, 1.638, 0, PI));
    const head = wall(2, 1.716, PI);
    head.plate(enamel, 0, 3.02, 0, 4, .88, .047);
    for (const px of [-1.94, 1.94]) head.plate(enamel, px, 1.47, 0, .12, 2.24, .055);
    frame(-.451, 1.67, PI).speaker();
    wall(3.631, 1.24, -PI / 2).squeegee();

    // Solid north return. Deep-drawn panels share a single splash rail which
    // leads from the dock entry across to the clean side. No window behind it.
    const bank = frame(-1.85, -1.682, 0);
    wall(-1.85, -1.682, 0).apron(3.69, .789);
    bank.rail(-1.44, 1.732, .898);
    for (let i = 0; i < 3; i++) {
      const u = (i - 1) * 1.23;
      bank.plate(enamel, u, 2.134, 0, 1.224, 2.664, .05, .014);
      for (const du of [-.555, .555]) for (const y of [1.019, 3.211]) bank.bolt(u + du, y, .024);
    }
    // Removable air return, with shadow behind the angled stainless vanes.
    bank.plate(liner, 0, 2.573, .039, 3.44, .378, .047);
    for (const u of [-1.105, 0, 1.105]) {
      bank.plate(seal, u, 2.573, .064, 1.06, .282, .013);
      for (let row = -2; row <= 2; row++) {
        bank.put(new THREE.BoxGeometry(1.046, .013, .048).rotateX(.65), steel, u, 2.573 + row * .051, .091);
      }
    }
    for (const u of [-1.676, -.551, .551, 1.676]) for (const y of [2.427, 2.719]) bank.bolt(u, y, .062);

    for (const [, x, z, yaw] of dockDoors) {
      const side = Math.sign(z);
      frame(x, side * 1.673, yaw).door();
      const door = wall(x, side * 1.631, yaw);
      door.plate(side > 0 ? enamel : bone, 0, 3.102, -.029, 3.99, .746, .057);
      if (side > 0) {
        door.sign(3.028);
        door.plate(steel, 0, 2.64, .007, .445, .101, .046);
        door.plate(seal, 0, 2.64, 0.06, 0.354, 0.137, 0.078);
        const lens = new THREE.MeshStandardMaterial({ color: 0xf79642, emissive: 0xff7a18, emissiveIntensity: 1.3 });
        // Amber lens over a lamp on the room circuit. Follow its intensity,
        // but keep the amber glass when the work tubes switch to violet.
        lens.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\n totalEmissiveRadiance = vec3(1., .345, .051) * length(totalEmissiveRadiance);');
        };
        b.dynamic(door.plate(lens, 0, 2.64, .097, .303, .095, .053));
        b.light([x, 2.62, 1.21], 'wall', PI, undefined, {
          embedded: true, emissive: lens, aim: [0, -1, 0.19], cone: 73,
        });
        for (let i = -4; i <= 4; i++) door.plate(steel, i * .031, 2.64, .132, .006, .125, .014);
        for (const y of [2.606, 2.641, 2.676]) door.plate(steel, 0, y, .136, .322, .005, .012);
        for (const dx of [-.242, .242]) {
          door.plate(bright, dx, 2.64, .023, .105, .068, .053);
          door.plate(seal, dx, 2.64, .051, .023, .023, .008);
        }
      } else {
        // The room's door_sign sits on this carrier. A hood screens the warm
        // task lamp below the sign from the far end of the narrow spine.
        door.plate(liner, 0, 2.96, .017, 3.14, .612, .063);
        door.plate(seal, 0, 2.96, .049, 3.08, .58, .013);
        door.plate(steel, 0, 2.596, .016, 1.637, .115, .095);
        door.plate(liner, 0, 2.645, .091, 1.65, .034, .152);
        const diffuser = new THREE.MeshStandardMaterial({ color: 0xfff1db, emissive: 0xffedcc });
        b.dynamic(door.plate(diffuser, 0, 2.575, .089, 1.456, .061, .081));
        for (const dx of [-.76, .76]) {
          door.plate(steel, dx, 2.585, .088, .066, .103, .128);
        }
        b.light([x, 2.51, -1.26], 'wall', 0, undefined, {
          embedded: true, emissive: diffuser, aim: [0, -1, -.16], cone: 60,
        });
      }
      for (const dx of [-1.65, 1.65]) {
        const jamb = wall(x + dx, side * 1.716, yaw);
        if (side > 0) {
          jamb.plate(enamel, 0, 1.45, 0, .64, 2.74, .04);
          jamb.apron(.64, .24);
        } else {
          jamb.plate(bone, 0, 2.069, 0, .686, 1.344, .04);
          jamb.plate(enamel, 0, 1.098, 0, .686, .591, .04);
          jamb.apron(.686, .789);
        }
      }
    }
    for (const side of [-1, 1]) {
      const end = wall(side * 3.676, 0, -side * PI / 2);
      end.apron(3.36, .789);
      const cap = frame(side * 3.676, 0, -side * PI / 2);
      cap.rail(-1.462, side > 0 ? .929 : 1.462, .898);
      for (const px of [-1.12, 0, 1.12]) end.plate(enamel, px, 2.136, 0, 1.113, 2.672, 0.042);
    }
  } else {
    const ivory = bone;
    const valve = finish(0xab3021, 0.33, 0.42);
    const north = wall(0, -1.675, 0);
    north.apron(3.36, 0.16);
    north.plate(enamel, 0, 0.77, 0, 3.4, 1.2, 0.05);
    north.plate(ivory, 0, 2.285, 0, 3.4, roof - 1.37, 0.05);

    const dispatch = wall(-1.582, 0, PI / 2);
    dispatch.sign(2.697, true);
    // Recessed intercom, heat vents, test switches and a guarded inspection light.
    north.plate(seal, -.821, 1.477, .038, .682, .97, .054);
    north.plate(liner, -.821, 1.477, .075, .632, .915, .038);
    const access = frame(0, -1.675, 0);
    for (const x of [-1.094, -.546]) for (const y of [1.06, 1.853]) access.bolt(x, y, .095, .015);
    for (const y of [1.297, 1.49]) {
      north.plate(seal, -.664, y, .108, .115, .121, .046);
      north.plate(steel, -.664, y, .13, .085, .093, .022);
    }
    north.plate(seal, -.974, 1.316, .109, .14, .304, .045);
    access.rod(new V(-.974, 1.336, .126), new V(-.974, 1.336, .154), .044, brass);
    for (const x of [-1.018, -.93]) for (const y of [1.195, 1.434]) access.bolt(x, y, .132, .008);
    const lens = new THREE.MeshStandardMaterial({ color: 0xd7fff5, emissive: 0x80ffe5, emissiveIntensity: 2 });
    north.plate(steel, -.821, 1.938, .113, .674, .08, .168);
    b.dynamic(north.plate(lens, -.821, 1.909, .195, .502, .02, .021));
    for (let i = 0; i < 5; i++) north.plate(seal, -.973, 1.746 - i * .044, .097, .16, .015, .019);
    b.light([-.821, 1.89, -1.23], 'wall', 0, undefined, {
      embedded: true, emissive: lens, aim: [0, -1, -0.38], cone: 57,
    });
    for (const side of [-1, 1]) {
      // The south service door interrupts both the dado and the rail.
      const jamb = wall(side * 1.50, 1.674, PI);
      jamb.apron(0.37, 0.16);
      jamb.plate(enamel, 0, 0.77, 0, 0.37, 1.2, 0.05);
      jamb.plate(ivory, 0, 2.285, 0, 0.37, roof - 1.37, 0.05);
      const z = side * 1.54;
      // Radiused risers and short branches end in perforated shower heads.
      const x = -1.35;
      const pipe = new THREE.CatmullRomCurve3([
        new V(x, 1.16, z), new V(x, 2.78, z), new V(x, 2.874, side * 1.501),
        new V(x, 2.91, side * 1.414), new V(x, 2.91, side * 1.1),
        new V(x, 2.88, side * 1.026), new V(x, 2.78, side * .988),
      ]);
      b.add(new THREE.TubeGeometry(pipe, 36, .036, 14), bright);
      b.add(new THREE.CylinderGeometry(.053, .053, .035, 12), brass, at(x, 2.802, side * .99));
      for (const u of [1.237, 1.286]) {
        b.add(new THREE.CylinderGeometry(.061, .061, .036, 12), steel, at(x, 2.909, side * u, PI / 2));
      }
      for (const y of [1.21, 1.51, 2.54]) {
        b.add(new THREE.CylinderGeometry(0.062, 0.062, 0.072, 14), steel, at(x, y, z));
        b.add(cylinderBetween(new V(x, y, z), new V(x, y, side * 1.67), 0.037), steel);
      }
      b.add(cylinderBetween(new V(x, 1.51, z), new V(x, 1.51, side * 1.429), 0.044), brass);
      b.add(cylinderBetween(new V(x, 1.51, side * 1.427), new V(x + 0.046, 1.31, side * 1.427), 0.022), valve);
      b.add(new THREE.CylinderGeometry(0.056, 0.195, 0.073, 24), bright, at(x, 2.75, side * .988));
      b.add(new THREE.CylinderGeometry(0.196, 0.196, 0.045, 24), steel, at(x, 2.69, side * .988));
      for (let i = 0; i < 31; i++) {
        const r = 0.029 * Math.sqrt(i);
        b.add(new THREE.CylinderGeometry(0.009, 0.009, 0.007, 6), seal, at(x + Math.sin(i * 2.4) * r, 2.667, side * .988 + Math.cos(i * 2.4) * r));
      }
    }
  }

  return b.build();
}

export const washPieces: PieceDef[] = [deck, {
  id: 'wing_wash_fittings', family: 'prop', footprint: [0, 0],
  generate: (p, _rng, m) => fittings(!p.dispatch, m),
}];
