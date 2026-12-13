import type { Aabb, ColliderQuery } from '../actors/motor.ts';

/**
 * Old saves in the rebuilt Commons (ep01-commons-rebuild task 4.1). The rebuild removed cells of Episode 1's Commons
 * (slice01 R02) and added solids there, and saves keep absolute eye positions, so a save taken in a removed cell would
 * load over nothing and fall. Only such a save moves: one in slice01, inside the old Commons footprint, whose eye is
 * in no room now or stands inside a solid. It lands at the Commons checkpoint anchor `cp_intro` (the intro's kitchen
 * spot, which the drop jump also lands on). Everything else in the save (flags, checkpoint, items, map, loadout) stays
 * as saved, and every other position is left exactly as it was.
 */

/** The level and the old Commons footprint (cells x 4..8, z 3..6 of 4 m, floor 0), metres; eye heights on that floor only. */
// A cell is centred on its grid coordinate. Old walls are half a cell beyond the outer centres.
const OLD_COMMONS = { level: 'slice01', minX: 14, maxX: 34, minZ: 10, maxZ: 26, minEyeY: 0.5, maxEyeY: 4 } as const;
/** Where a recovered save lands: the anchor of the Commons' own checkpoint. */
export const COMMONS_RECOVERY_ANCHOR = 'cp_intro';

/** Body span tested for a solid, metres below the eye: knee to chest, so a floor, step or overhead beam never counts. */
const SOLID_FROM = 1.2;
const SOLID_TO = 0.3;

type V3 = { x: number; y: number; z: number };

export interface CommonsRecoveryQuery {
  /** The room id holding the eye (x, y, z), or null where no room is. */
  roomAt(x: number, y: number, z: number): string | null;
  /** The player's solids, when known. */
  solids?: ColliderQuery | null | undefined;
  /** A named anchor's feet position and yaw (radians), null for an unknown id. */
  anchor?(id: string): { pos: V3; yaw: number } | null;
  /** Eye height above the feet, metres. */
  eyeHeight: number;
}

export interface RecoveredEye {
  position: [number, number, number];
  yaw: number;
  pitch: number;
}

/** A translated visit can have new furniture or a smaller footprint. Preserve the saved view. */
export function recoverStationEye(save: {
  stationAnchor?: string; player: { position: readonly number[]; yaw: number; pitch: number };
}, q: CommonsRecoveryQuery): RecoveredEye | null {
  if (!save.stationAnchor) return null;
  const anchor = q.anchor?.(save.stationAnchor);
  if (!anchor) return null;
  const [x, y, z] = save.player.position as [number, number, number];
  const pos = anchor.pos;
  const eye = pos.y + q.eyeHeight;
  const room = q.roomAt(x, y, z);
  if (room && room === q.roomAt(pos.x, eye, pos.z) && !(q.solids && insideSolid(q.solids, x, y, z))) return null;
  return { position: [pos.x, eye, pos.z], yaw: save.player.yaw, pitch: save.player.pitch };
}

/** True when a solid of the player's collision holds the point (x, z) at body height under the eye. */
function insideSolid(solids: ColliderQuery, x: number, eyeY: number, z: number): boolean {
  const found: Aabb[] = solids.query(x, z, x, z, []);
  return found.some((b) => x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2] && b.min[1] < eyeY - SOLID_TO && b.max[1] > eyeY - SOLID_FROM);
}

/**
 * Where a loaded save should put the player's eye: null to keep the saved position (every valid one), or the Commons
 * checkpoint anchor for an old slice01 save left in a removed Commons cell or inside a new solid there.
 */
export function recoverOldCommonsEye(
  save: { level: string; player: { position: readonly number[]; yaw: number; pitch: number } },
  q: CommonsRecoveryQuery,
): RecoveredEye | null {
  if (save.level !== OLD_COMMONS.level) return null;
  const [x, y, z] = save.player.position as [number, number, number];
  if (x <= OLD_COMMONS.minX || x >= OLD_COMMONS.maxX || z <= OLD_COMMONS.minZ || z >= OLD_COMMONS.maxZ
    || y < OLD_COMMONS.minEyeY || y >= OLD_COMMONS.maxEyeY) return null;
  if (q.roomAt(x, y, z) !== null && !(q.solids && insideSolid(q.solids, x, y, z))) return null;
  const a = q.anchor?.(COMMONS_RECOVERY_ANCHOR);
  return a ? { position: [a.pos.x, a.pos.y + q.eyeHeight, a.pos.z], yaw: a.yaw, pitch: 0 } : null;
}
