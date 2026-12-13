import * as THREE from 'three';
import { fixtureMaterial } from '../../../../render/materials.ts';
import { PieceBuilder, type PieceDef } from '../../types.ts';
import { forge, finish, iron, rim, zinc } from './foundry.ts';

// A loader's handset dropped on the trail through the hall (ep02-freight-sound-and-escape). It lies face up on the floor,
// antenna toward +z. Its static is wired by the scene, from the prop's position; the piece itself is dressing only:
// no collider, light, interaction or tick. Piece metres, origin on the floor under the middle of the case.
const casing = finish(0x22262a, 0.72, 0.06);
const hazard = finish(0xc58a2a, 0.66, 0.1);
const rubber = finish(0x141515, 0.9, 0.02);
const lcd = new THREE.MeshStandardMaterial({ color: 0x0d1412, roughness: 0.18, metalness: 0.3 });
lcd.name = 'freight-radio-lcd';
const crack = new THREE.MeshStandardMaterial({ color: 0x6c7a76, roughness: 0.3, metalness: 0.2 });
crack.name = 'freight-radio-crack';
// Still on: the receive lamp glows, barely.
const led = fixtureMaterial(0x8cff6a, 0.55);
led.name = 'freight-radio-led';

export const radio: PieceDef = {
  id: 'ep02_freight_radio', family: 'prop', footprint: [0, 0],
  generate() {
    const pb = new PieceBuilder();
    const { slab, panel, bar } = forge(pb);
    // The battery pack under the case, its clip and the case itself.
    panel(casing, 0.064, 0.03, 0.15, 0, 0.021, -0.006, 0.006);
    slab(rim, 0.03, 0.006, 0.07, 0, 0.003, -0.02);
    panel(casing, 0.058, 0.026, 0.164, 0, 0.046 - 0.012, 0, 0.008);
    // The face: speaker slots, the cracked display and a keypad strip.
    for (let i = 0; i < 6; i++) slab(rim, 0.04, 0.003, 0.004, 0, 0.0475, -0.064 + i * 0.009);
    slab(lcd, 0.04, 0.002, 0.03, 0, 0.0475, 0.012);
    slab(crack, 0.0016, 0.0024, 0.034, 0.004, 0.0478, 0.012, 0, 0.62);
    slab(crack, 0.0014, 0.0024, 0.018, -0.007, 0.0478, 0.016, 0, -0.9);
    for (let i = 0; i < 3; i++) slab(zinc, 0.009, 0.003, 0.007, -0.014 + i * 0.014, 0.0475, 0.043);
    slab(hazard, 0.058, 0.004, 0.012, 0, 0.0475, 0.068);
    // Side push-to-talk bar.
    slab(rubber, 0.006, 0.014, 0.038, 0.031, 0.034, -0.002);
    // Top end: channel and volume knobs, the antenna base and the receive lamp.
    for (const x of [-0.016, 0.004]) bar(rubber, 0.0075, x, 0.034, 0.082, x, 0.034, 0.096, 10);
    bar(iron, 0.007, 0.018, 0.034, 0.082, 0.018, 0.034, 0.1, 8);
    bar(rubber, 0.0055, 0.018, 0.034, 0.1, 0.022, 0.033, 0.21, 8);
    bar(rubber, 0.007, 0.022, 0.033, 0.21, 0.0225, 0.033, 0.218, 8);
    slab(led, 0.004, 0.003, 0.004, -0.004, 0.0475, 0.076);
    return pb.build();
  },
};
