import * as THREE from 'three';
import type { Materials } from '../../../../render/materials.ts';
import { withVertexColors } from '../../merge.ts';
import type { PieceDef } from '../../types.ts';
import { coach } from './coach.ts';
import { waiting } from './waiting.ts';
import { office } from './office.ts';
import { dispatch } from './dispatch.ts';
import { exchange, kiosk, luggage, southArcade } from './exchange.ts';
import { panelling, sign } from './fittings.ts';
import { arcade, board, pier } from './hall.ts';
import { dispatchTrim, platform } from './platform.ts';

const concourse = [
  arcade, board, pier, panelling, exchange, kiosk, southArcade,
  sign('ep02_terminal_name', 'T H A L A S S A', 8.66, 1.96),
];
const hallSupply = new WeakMap<Materials, Materials>();
export const pieces = [
  ...concourse, platform, dispatchTrim, dispatch, luggage, coach, waiting, office,
  sign('ep02_platform_name', 'PLATFORM B', 2.56, 0.93),
  sign('ep02_dispatch_name', 'DISPATCH', 1.18, 0.268),
].map(onReservePower);

// The restore emits wing:jay_state in both acts. Only Jay's guarded branch
// energises the track switchboard, both on the cut and when loading a save.
function onReservePower(def: PieceDef): PieceDef {
  const inHall = concourse.includes(def);
  return { ...def, generate(...args) {
    // Fittings share a finish palette by materials identity. Keep a second
    // palette for the hall so its reveal cannot relight the dark office.
    if (inHall) {
      const base = args[2];
      let local = hallSupply.get(base);
      if (!local) {
        local = Object.create(base) as Materials;
        hallSupply.set(base, local);
      }
      args[2] = local;
    }
    const out = def.generate(...args);
    const lamps = new Map<THREE.MeshStandardMaterial, number>();
    out.object.traverse(obj => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mat = obj.material;
      if (!(mat instanceof THREE.MeshStandardMaterial) || !mat.emissive.getHex()) return;
      // Scripted lamps must keep their own emission through the room merge.
      delete mat.userData.glow;
      lamps.set(mat, mat.emissiveIntensity);
    });
    const power = (on: boolean) => {
      for (const [mat, intensity] of lamps) {
        mat.emissiveIntensity = on ? intensity : 0;
        const merged = withVertexColors(mat);
        if (merged instanceof THREE.MeshStandardMaterial) merged.emissiveIntensity = mat.emissiveIntensity;
      }
    };
    out.listeners = [
      ...out.listeners ?? [],
      { event: 'wing:no_light', fn: () => power(false) },
      { event: 'wing:arrivals_open', fn: () => { if (inHall) power(true); } },
      { event: 'switchboard:state', fn: payload => {
        const board = payload as { id?: string; state?: string } | undefined;
        if (board?.id === 'w12_track_terminal') power((def !== coach && board.state === 'ready') || board.state === 'solved');
      } },
      { event: 'transit:train_aux_lights', fn: payload => {
        if (def !== coach) return;
        const car = payload as { carId?: string; on?: boolean } | undefined;
        // Extinguishing the parking lights on departure leaves the cabin lit.
        if (car?.carId === 'r16a_train' && car.on) power(true);
      } },
      { event: 'level:reset', fn: () => power(true) },
    ];
    return out;
  } };
}
