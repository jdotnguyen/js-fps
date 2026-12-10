import * as THREE from 'three';
import type { SampleName } from '../../audio/sounds.ts';
import { at, cylinderBetween, MergeBuilder, rounded } from './geom.ts';
import { PieceBuilder, numParam, strParam, type PieceDef } from './types.ts';

/**
 * Pieces that dress Episode 3's Conservatory beside the dome itself (openspec ep03-conservatory-overhaul D15): the PA
 * speakers playing recorded birdsong over the planted forest, and the dark head of `LIFT 01`'s shaft behind its doors.
 */

/**
 * A PA speaker on a post, playing a nature recording from where it stands (the forest is planted, the birds are a tape).
 * It plays while the breather lasts, on `conservatory:calm_music`: it starts with the dome's music and dies with the
 * first bang from the lift shaft. Its pilot lamp is lit while it plays. Faces -Z.
 *
 * Params: `sound` (a registered loop), `gain`, `range` (m), `post` (m, the speaker's height).
 */
export const natureSpeakerPiece: PieceDef = {
  id: 'nature_speaker',
  family: 'prop',
  footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    const post = Math.max(1.2, numParam(p, 'post', 2.7));
    const steel = new THREE.MeshStandardMaterial({ name: 'cons_speaker_post', color: 0x2c3438, roughness: 0.5, metalness: 0.65 });
    const shell = new THREE.MeshStandardMaterial({ name: 'cons_speaker_shell', color: 0xa9ada0, roughness: 0.6, metalness: 0.15 });
    const grille = new THREE.MeshStandardMaterial({ name: 'cons_speaker_grille', color: 0x14181a, roughness: 0.85, metalness: 0.2 });
    const mb = new MergeBuilder();
    mb.add(new THREE.CylinderGeometry(0.035, 0.045, post, 10), steel, at(0, post / 2, 0));
    mb.add(new THREE.CylinderGeometry(0.13, 0.17, 0.06, 14), steel, at(0, 0.03, 0));
    // Cabinet tipped a little down at the path, with a woofer, a tweeter and a rain hood.
    const head = at(0, post - 0.1, -0.1, -0.2);
    const on = (x: number, y: number, z: number): THREE.Matrix4 => head.clone().multiply(at(x, y, z));
    mb.add(rounded(0.3, 0.5, 0.22, 0.03), shell, on(0, 0, 0));
    mb.add(rounded(0.25, 0.44, 0.02, 0.01), grille, on(0, 0, -0.112));
    mb.add(new THREE.TorusGeometry(0.09, 0.012, 6, 24), shell, on(0, -0.08, -0.122));
    mb.add(new THREE.TorusGeometry(0.04, 0.008, 6, 18), shell, on(0, 0.12, -0.122));
    mb.add(rounded(0.36, 0.025, 0.32, 0.01), steel, on(0, 0.27, -0.03));
    mb.add(cylinderBetween(new THREE.Vector3(0, post - 0.22, 0), new THREE.Vector3(0, post - 0.14, -0.06), 0.03, 8), steel);
    // The feed cable clipped down the post.
    mb.add(cylinderBetween(new THREE.Vector3(0.045, 0.05, 0.02), new THREE.Vector3(0.045, post - 0.2, 0.02), 0.008, 5), grille);
    b.dynamic(mb.build('nature_speaker'));
    const lampMat = new THREE.MeshStandardMaterial({ name: 'cons_speaker_lamp', color: 0x101a12, emissive: 0x62f088, emissiveIntensity: 0.05, roughness: 0.35 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), lampMat);
    lamp.applyMatrix4(on(0.1, 0.2, -0.124));
    b.dynamic(lamp);
    b.solid(-0.08, 0, -0.08, 0.08, post, 0.08, 'metal');

    let playing = false;
    const set = (next: boolean): void => {
      playing = next;
      lampMat.emissiveIntensity = next ? 2.5 : 0.05;
    };
    b.on('conservatory:calm_music', (payload) => set((payload as { on?: boolean } | undefined)?.on === true));
    b.soundLoop({
      sound: strParam(p, 'sound', 'conservatorySpeakerBirdsA') as SampleName,
      pos: [0, post - 0.1, -0.2],
      gain: numParam(p, 'gain', 0.5),
      maxDist: numParam(p, 'range', 18),
      reverb: 0.25,
      bus: 'ambience',
      active: () => playing,
    });
    return b.build();
  },
};

/**
 * The head of `LIFT 01`'s shaft on Deck 9, behind the doors in the dome wall: a near-black box 4 m square and 4 m tall
 * with guide rails, hoist cables and a torn hatch over the drop the Stalker climbs. Its -Z side is open to the doors. It
 * lines the cell's own walls, so nothing pale shows past the doors, and it keeps dark under the dome's lamps. The
 * origin is the cell's floor centre.
 */
export const liftShaftHeadPiece: PieceDef = {
  id: 'lift_shaft_head',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const mb = new MergeBuilder();
    const dark = new THREE.MeshStandardMaterial({ name: 'cons_shaft_wall', color: 0x07090a, roughness: 0.95, metalness: 0 });
    const steel = new THREE.MeshStandardMaterial({ name: 'cons_shaft_steel', color: 0x14181a, roughness: 0.7, metalness: 0.4 });
    const drop = new THREE.MeshBasicMaterial({ name: 'cons_shaft_drop', color: 0x000000 });
    // Inside the cell's own wall panels and their ribs, which would show pale in the dome's light.
    const W = 1.5;
    const H = 3.6;
    for (const s of [-1, 1]) mb.add(new THREE.BoxGeometry(0.04, H, 4), dark, at(s * W, H / 2, -0.25));
    mb.add(new THREE.BoxGeometry(W * 2, H, 0.04), dark, at(0, H / 2, W));
    // Cheeks from the box's mouth out to the cell's walls.
    for (const s of [-1, 1]) mb.add(new THREE.BoxGeometry(0.6, H, 0.04), dark, at(s * (W + 0.28), H / 2, -2.2));
    mb.add(new THREE.BoxGeometry(W * 2, 0.04, 4), dark, at(0, H, 0));
    mb.add(new THREE.BoxGeometry(W * 2, 0.02, 4), dark, at(0, 0.012, 0));
    // The hatch over the drop, with its grating bent up and back where something came through.
    mb.add(new THREE.PlaneGeometry(1.7, 1.5), drop, at(0, 0.026, 0.7, -Math.PI / 2));
    for (const s of [-1, 1]) {
      mb.add(new THREE.BoxGeometry(1.86, 0.05, 0.08), steel, at(0, 0.04, 0.7 + s * 0.79));
      mb.add(new THREE.BoxGeometry(0.08, 0.05, 1.5), steel, at(s * 0.89, 0.04, 0.7));
    }
    for (let i = 0; i < 9; i++) {
      const len = 0.35 + 0.3 * Math.abs(Math.sin(i * 2.3));
      mb.add(new THREE.BoxGeometry(0.02, 0.04, len), steel, at(-0.76 + i * 0.19, 0.06 + len * 0.3, 1.46 - len * 0.36, 0.7 + 0.35 * Math.sin(i * 1.7), 0.2 * Math.sin(i * 3.1)));
    }
    // Guide rails on the side walls, crossbeams, and the hoist cables running down into the drop.
    for (const s of [-1, 1]) {
      mb.add(new THREE.BoxGeometry(0.1, H, 0.16), steel, at(s * (W - 0.08), H / 2, 0.7));
      mb.add(new THREE.BoxGeometry(0.05, H, 0.05), steel, at(s * (W - 0.16), H / 2, 0.7));
    }
    for (const z of [0.2, 1.2]) mb.add(new THREE.BoxGeometry(W * 2, 0.22, 0.14), steel, at(0, H - 0.3, z));
    for (const [x, z] of [[-0.3, 0.6], [-0.18, 0.68], [0.2, 0.62], [0.32, 0.7]] as const) {
      mb.add(cylinderBetween(new THREE.Vector3(x, 0.02, z), new THREE.Vector3(x, H - 0.3, z), 0.016, 6), steel);
    }
    const built = mb.build('lift_shaft_head');
    built.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false;
    });
    b.dynamic(built);
    return b.build();
  },
};
