import type { LevelData } from '../../../data/types/level.ts';

// Take a private copy of the seven real rooms. Keep both faces of the glazing,
// original door pivots, anchors and W8 machinery. No campaign setpieces or saves.
export function studyRooms(wing: LevelData): LevelData {
  const ids = new Set(['W9', 'W8', 'W2', 'W0', 'R16c', 'W1', 'W6']);
  const rooms = structuredClone(wing.rooms.filter(r => ids.has(r.id)));
  const doors = wing.doors.filter(d => d.between.every(id => ids.has(id)));
  for (const room of rooms) {
    if (room.id === 'W6') room.props = room.props?.filter(p => p.kit !== 'door_sign') ?? [];
  }
  return { ...wing, id: 'decon_study', rooms, doors: structuredClone(doors), checkpoints: [], pickups: [], vents: [] };
}

export type State = 'idle' | 'rinse' | 'open' | 'before' | 'after' | 'jay';

export function passages(state: State) {
  const emergency = state === 'before' || state === 'after' || state === 'jay';
  const locked = state === 'rinse';
  const through = emergency || state === 'open';
  return {
    emergency,
    dock: locked ? 'locked' : through ? 'open' : 'closed',
    spine: locked ? 'locked' : 'open',
    dispatch: emergency ? 'jammed' : 'open',
    lobby: emergency && state !== 'jay' ? 'sealed' : 'open',
    service: state === 'before' ? 'locked' : 'open',
  } as const;
}
