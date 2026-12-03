import type { LevelData } from './types/level.ts';

/** The text a `door_sign` shows, resolved from the room on the far side of its door (ep01-wayfinding-signs D5). */
export interface DoorSignText {
  /** The far room's wing display name (its area in `areas`), else its room name. */
  title: string;
  /** The far room's name, when it differs from the title (ignoring capitals); otherwise empty. */
  sub: string;
}

/** Why a door sign cannot resolve, or null when it can. */
export function doorSignProblem(level: Pick<LevelData, 'doors'>, signRoom: string, doorId: unknown): string | null {
  if (typeof doorId !== 'string') return 'a door_sign needs a "door" param naming a door id';
  const door = level.doors.find((d) => d.id === doorId);
  if (!door) return `unknown door "${doorId}"`;
  if (!door.between.includes(signRoom)) return `door "${doorId}" does not touch room "${signRoom}"`;
  return null;
}

/** Resolve a sign's title and sub-line. Throws when `doorSignProblem` would report one. */
export function resolveDoorSign(level: Pick<LevelData, 'doors' | 'rooms' | 'areas'>, signRoom: string, doorId: unknown): DoorSignText {
  const problem = doorSignProblem(level, signRoom, doorId);
  if (problem) throw new Error(`door_sign in ${signRoom}: ${problem}`);
  const door = level.doors.find((d) => d.id === doorId)!;
  const farId = door.between[0] === signRoom ? door.between[1] : door.between[0];
  const far = level.rooms.find((r) => r.id === farId);
  const name = far?.name ?? farId;
  const wing = far?.area !== undefined ? level.areas?.[far.area] : undefined;
  const title = wing ?? name;
  return { title, sub: name.toLowerCase() === title.toLowerCase() ? '' : name };
}
