import * as THREE from 'three';
import type { PowerState } from '../../game/upperPower.ts';
import { at, MergeBuilder, rounded } from './geom.ts';
import { PieceBuilder, numParam, strParam, type PieceDef } from './types.ts';
import { canvasTexture, glow, std } from './upperIndustryShared.ts';

/** The service reader follows the actual lock, including when its automatic leaves close between crossings. */
function stationControl(lift: boolean): PieceDef {
  return {
    id: lift ? 'ud_lift_reader' : 'ud_shortcut_reader',
    family: 'prop',
    footprint: [0, 0],
    generate(p) {
      const b = new PieceBuilder();
      const slot = numParam(p, 'slotY', 1.429);
      const bezel = std(0x171e20, 0.37, 0.36);
      const trim = std(0xb5985f, 0.37, 0.75);
      const lamp = glow(0xffab34, lift ? 1.3 : 1.55);
      if (lift) {
        const label = canvasTexture(512, 132, (ctx) => {
          ctx.fillStyle = '#102025';
          ctx.fillRect(0, 0, 512, 132);
          ctx.fillStyle = '#ffd292';
          ctx.font = 'bold 32px monospace';
          ctx.fillText('D2    /    FULL ACCESS', 22, 39);
          ctx.fillStyle = '#eaf7f4';
          ctx.font = 'bold 60px sans-serif';
          ctx.fillText('LIFT 01', 19, 106);
        });
        b.add(rounded(0.55, 0.4, 0.13, 0.023), trim, at(0, 1.13, 0.064));
        b.add(rounded(0.524, 0.376, 0.04, 0.014), bezel, at(0, 1.13, 0.136));
        b.add(new THREE.PlaneGeometry(0.455, 0.455 * 132 / 512),
          new THREE.MeshBasicMaterial({ map: label }), at(0, 1.218, 0.162));
        b.add(rounded(0.28, 0.081, 0.03, 0.008), trim, at(0, 1.05, 0.168));
        b.add(new THREE.BoxGeometry(0.23, 0.023, 0.012), bezel, at(0, 1.05, 0.186));
      } else {
        b.add(rounded(0.192, 0.372, 0.082, 0.021), bezel, at(0, slot + 0.021, 0.039));
        b.add(rounded(0.134, 0.042, 0.019, 0.007), trim, at(0, slot, 0.081));
        b.add(new THREE.BoxGeometry(0.119, 0.02, 0.007), bezel, at(0, slot, 0.093));
        for (const x of [-0.064, 0.064]) for (const y of [slot - 0.132, slot + 0.173]) {
          b.add(new THREE.CylinderGeometry(0.006, 0.006, 0.009, 6), trim, at(x, y, 0.081, Math.PI / 2));
        }
      }
      const strip = b.dynamic(new THREE.Mesh(rounded(lift ? 0.46 : 0.146, lift ? 0.028 : 0.069, 0.016, 0.006), lamp));
      strip.position.set(0, lift ? 1.291 : slot + 0.111, lift ? 0.16 : 0.082);
      function indicate(on: boolean) {
        lamp.emissive.setHex(on ? (lift ? 0x50eeb5 : 0x56fc48) : 0xffab34);
        lamp.color.copy(lamp.emissive);
      }
      if (lift) {
        b.on('upper:power', payload => indicate((payload as PowerState).ready));
      } else {
        const door = strParam(p, 'door', 'D_U13_U15');
        b.on('door:state', payload => {
          const { id, state } = payload as { id: string; state: string };
          if (id === door) indicate(state === 'open' || state === 'closed');
        });
      }
      b.on('level:reset', () => indicate(false));
      return b.build();
    },
  };
}

/** Warm backlight through the slow rotor opposite the north exit. +Z faces the room. */
const extractor: PieceDef = {
  id: 'ud_plant_extractor',
  family: 'prop',
  footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    const y = 2.48;
    const warm = glow(0xff9554, 0.46, 0x8e452d);
    const rotor = new MergeBuilder();
    b.add(rounded(3.16, 3.16, 0.2, 0.065), m.steelDark, at(0, y, 0.04));
    b.add(new THREE.CircleGeometry(1.39, 48), warm, at(0, y, 0.148));
    for (const s of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.13, 3.3, 0.24), m.paintTeal, at(s * 1.57, y, 0.08));
      b.add(new THREE.BoxGeometry(3.45, 0.12, 0.23), m.steelBrushed, at(0, y + s * 1.8, 0.08));
      b.add(new THREE.BoxGeometry(0.08, 5, 0.12), m.steel, at(s * 1.69, 2.5, 0));
    }
    for (let k = 0; k < 8; k++) {
      const angle = k * Math.PI / 4;
      const axis = at(0, 0, 0, 0, 0, angle);
      rotor.add(rounded(1.14, 0.37, 0.046, 0.02, 1), m.steelDark, axis.multiply(at(0.77, 0, 0, 0.11, 0, 0.18)));
    }
    const fan = b.dynamic(rotor.build('ud_extract'));
    fan.position.set(0, y, 0.212);
    b.soundLoop({ sound: 'freightFanLoop', pos: [0, y, 0.35], gain: 0.21, rate: 0.86, maxDist: 10 });
    b.tick((t) => { fan.rotation.z = -t * 0.88; });
    b.add(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 20), m.steel, at(0, y, 0.238, Math.PI / 2));
    b.add(new THREE.CylinderGeometry(0.11, 0.14, 0.08, 12), m.paintTeal, at(0, y, 0.34, Math.PI / 2));
    for (let k = 1; k <= 9; k++) {
      b.add(new THREE.TorusGeometry(0.155 * k, k === 9 ? 0.064 : 0.012, 5, 44), m.steelBrushed, at(0, y, 0.294));
    }
    for (let k = 0; k < 8; k++) {
      b.add(new THREE.BoxGeometry(2.8, 0.023, 0.024), m.steel, at(0, y, 0.309, 0, 0, k * Math.PI / 8));
    }
    for (let k = 0; k < 20; k++) {
      const a = Math.PI * k / 10;
      b.add(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 6), m.steelDark,
        at(Math.sin(a) * 1.39, y + Math.cos(a) * 1.39, 0.349, Math.PI / 2));
    }
    b.light([0, y, 0.49], 'wall', 0, undefined, { embedded: true, aim: [0, -0.35, 1], cone: 69 });
    return b.build();
  },
};

/** Worn route arrow viewed from +Z, pointing down the lane toward -Z. */
const direction: PieceDef = {
  id: 'ud_service_arrow',
  family: 'prop',
  footprint: [0, 0],
  generate(p, rng) {
    const b = new PieceBuilder();
    const label = strParam(p, 'label', 'OPS');
    const map = canvasTexture(640, 480, (ctx) => {
      ctx.fillStyle = '#edbe70';
      ctx.beginPath();
      ctx.moveTo(320, 15);
      ctx.lineTo(516, 150);
      ctx.lineTo(384, 150);
      ctx.lineTo(384, 239);
      ctx.lineTo(256, 239);
      ctx.lineTo(256, 150);
      ctx.lineTo(124, 150);
      ctx.closePath();
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = 'bold 126px sans-serif';
      ctx.fillText(label, 320, 394, 612);
      for (let i = 0; i < 1850; i++) ctx.clearRect(rng.next() * 640, rng.next() * 480, rng.next() * 6, rng.next() * 4);
    });
    b.add(new THREE.PlaneGeometry(1.6, 1.2), std(0xffffff, 0.83, 0, {
      map, transparent: true, opacity: 0.84, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    }), at(0, 0.006, 0, -Math.PI / 2));
    return b.build();
  },
};

export const UPPER_HUNT_PIECES: PieceDef[] = [stationControl(false), stationControl(true), extractor, direction];
