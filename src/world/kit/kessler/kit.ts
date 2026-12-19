import { PieceBuilder, type PieceDef } from '../types.ts';
import type { SetPiece } from '../../setpieces/types.ts';
import type { drawKesslerProp } from './props.ts';
import { messInterior, platformInterior } from './interiors.ts';

// Width, height, depth and local Z offset. Decorative wall pieces have no solid.
const bounds: Record<string, [number, number, number, number?] | null> = {
  sign: null, port: null, lamp: null, banner: null,
  observation: [12, 3.2, 0.18],
  bench: [3.45, 0.98, 1.35, 0.68], office: [3.3, 2.65, 1.85, 0.925],
  party: [1.85, 0.77, 0.92], table: [1.85, 0.86, 1.96], video: [0.9, 1.84, 0.62],
  galley: [5, 3, 1.7, -0.45], seats: [3.4, 0.92, 0.58, 0.23],
  hydrophone: [3, 2.2, 1], pump: [3.4, 3, 1.4], cradle: [6, 1.8, 3.5],
  lockers: [3.6, 2.2, 0.62], lab: [3.6, 2.35, 1], docks: [3.5, 2.2, 1.2],
  cctv: [3, 2.2, 1.15], lift: null, train: null, batch: [2.4, 1, 1],
  map: [2, 1.6, 0.8], valves: [2, 1.7, 0.8], radio: [0.85, 1.8, 0.32],
  flood: [2, 1.25, 0.8], crew: [3.6, 2.2, 0.35], annex: [3, 2.6, 1], recovery: [4.8, 2.2, 1.3],
};

// The level module supplies art only when South Line is loaded. Tools can validate geometry without a DOM.
let render: typeof drawKesslerProp | undefined;
let attach: SetPiece['attach'] | undefined;
export function installKessler(draw: typeof drawKesslerProp, scenes: SetPiece) {
  render = draw;
  attach = scenes.attach;
}

export const kesslerScenes: SetPiece = {
  id: 'south_line',
  attach: level => level.id === 'south_line' ? attach?.(level) ?? null : null,
};

export const KESSLER_PROPS: PieceDef[] = Object.entries(bounds).map(([kind, size]) => ({
  id: 'kd_' + kind, family: 'prop', footprint: [1, 1],
  generate(params, _rng, materials) {
    const pb = new PieceBuilder();
    if (size) {
      const [w, h, d, z = 0] = size;
      pb.solid(-w / 2, 0, z - d / 2, w / 2, h, z + d / 2, 'metal');
    }
    // The fifth locker swings out into the aisle, with the photos inside.
    if (kind === 'lockers') pb.solid(0.16, 0.1, 0.29, 0.64, 2.05, 0.68, 'metal');
    render?.(pb, kind, params, materials);
    return pb.build();
  },
}));

// The continuous patterned deck is drawn by the interior. The grid supplies
// walkable floor tiles, sockets and bounds without a second coplanar finish.
KESSLER_PROPS.push({
  id: 'floor_kessler', family: 'structure', footprint: [1, 1],
  generate() {
    const pb = new PieceBuilder();
    pb.solid(-2, -0.2, -2, 2, 0, 2, 'metal');
    pb.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    pb.nav(0, 0, 0);
    return pb.build();
  },
});
// The serving hatch extends into a sealed service cabinet on the pump-room side.
KESSLER_PROPS.push({
  id: 'wall_kessler_service', family: 'structure', footprint: [1, 1],
  generate(params, _rng, materials) {
    const pb = new PieceBuilder();
    pb.solid(-2.6, 0, -2, 2.6, Number(params.height), -0.7);
    render?.(pb, 'service', params, materials);
    return pb.build();
  },
});
for (const [kind, fit] of [['platform', platformInterior], ['mess', messInterior]] as const) {
  KESSLER_PROPS.push({
    id: 'kd_' + kind, family: 'structure', footprint: [3, kind === 'platform' ? 5 : 3],
    generate(params, _rng, materials) {
      const pb = new PieceBuilder();
      fit(pb);
      render?.(pb, kind, params, materials);
      return pb.build();
    },
  });
}
