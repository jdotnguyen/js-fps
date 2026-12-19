import type { DoorData } from '../data/types/level.ts';

/** Each physical station owns its ordered actions. Only the last action releases the next door. */
export type SouthFlags = Record<string, boolean | number | string>;
export interface SouthAction {
  key: string;
  prompt: string;
  groups: string[];
  hold?: number;
}

function step(key: string, prompt: string, groups = key, hold?: number): SouthAction {
  const action = { key, prompt, groups: groups.split(' ').filter(Boolean) };
  return hold ? { ...action, hold } : action;
}

export const stations: Record<string, SouthAction[]> = {
  SL01: [step('seat', 'Review the Arrival cameras', 'seat')],
  SL02: [step('lift', 'Spend the last charge · Arrival', 'lift', 0.7)],
  SL03: [step('arrival', 'Call the lift back')],
  SL04: [step('route', 'Trace the emergency release · depart for Arrival')],
  SL05: [step('return', 'Check on Mina')],
  SL06: [step('dispatch', 'Recover Batch 47 · keep cold')],
  SL07: [step('south', 'Open South Line · descend', 'south descent', 0.8)],
  K01: [step('register', 'Read 06:00 transfer register')],
  K02: [step('map', 'Trace manual release access')],
  K03: [step('mum', 'Listen to Evan’s message')],
  K04: [step('ballast', 'Check P-17 service history')],
  K05: [step('party', 'Play Frank’s 40th')],
  K06: [step('inlet', 'Prime inlet · 0 bar', '', 0.75), step('pressure', 'Equalise return · 4 bar', 'pressure', 0.9)],
  K07: [step('speaker', 'Restore Survey Operations intercom')],
  K08: [step('survey', 'Identify the survey team')],
  K09: [step('ward1', 'Ward · Borehole 4 / 37 hours'), step('ward2', 'Ward · tissue response'), step('phase4', 'Read the Phase IV review')],
  K10: [step('call12', '11 March · 03:12 distress'), step('call19', '11 March · 03:19 contact resumed'), step('breath', 'Align both tracks'), step('ward3', 'Ward · outgoing call to Tokyo')],
  K11: [step('recovery', 'Check the recovery register'), step('ward4', 'Ward · final field log')],
  K12: [step('rock', 'Light 1 · trench wall', ''), step('drill', 'Light 2 · drill', ''), step('fibres', 'Light 3 · fibres', ''), step('badge', 'Light 4 · debris', ''), step('lights', 'Light 5 · foundations', 'lights evan')],
  // The two reactions belong to the animal's movement, before the seal.
  K12B: [step('shepherd', 'Seal the flooded passage', '', 0.65)],
  K13: [step('transferlog', 'Read Meridian transport record')],
  K14: [
    step('breach', 'Check freight indicator'),
    step('booth', 'Bring the booth online · card reader'),
    step('condition', 'Restore conditioning · left switches', 'condition', 1),
    step('batch', 'Start Batch 47 · right switches', 'batch notebook47', 1.2),
    step('sea', 'Flood transfer lock · centre release', 'sea', 1.5),
  ],
  K15: [step('docking', 'Release Halcyon · Ring 02', 'docking welcome', 1.1)],
};

export const optionalRooms = new Set(['K01', 'K03', 'K05']);
export const stationFlag = (key: string) => 'sl_done_' + key;

export function nextAction(flags: SouthFlags, room: string) {
  return stations[room]?.find(action => !flags[stationFlag(action.key)]);
}

/** Restore a finished station's gate closed but unlocked, leaving ordinary doors alone. */
export function stationDoor(flags: SouthFlags, door: DoorData): DoorData['state'] {
  return door.state === 'locked' && !nextAction(flags, door.between[0]) ? 'closed' : door.state;
}

export function available(flags: SouthFlags, room: string) {
  for (const id of Object.keys(stations)) {
    if (id === room) return true;
    if (!optionalRooms.has(id) && nextAction(flags, id)) return false;
  }
  return false;
}

export function complete(flags: SouthFlags, room: string, key: string): boolean {
  if (!available(flags, room) || nextAction(flags, room)?.key !== key) return false;
  flags[stationFlag(key)] = true;
  if (key === 'seat') flags.sl_mina = true;
  if (key === 'arrival') flags.sl_jay = true;
  if (key === 'shepherd') flags.sl_survived = !flags.sl_shepherd_lost;
  return true;
}

/** A jump is equivalent to finishing the preceding required stations in order. */
export function beforeRoom(room: string): SouthFlags {
  const flags: SouthFlags = {};
  if (!Object.hasOwn(stations, room)) return flags;
  for (const [id, actions] of Object.entries(stations)) {
    if (id === room) break;
    if (!optionalRooms.has(id)) for (const action of actions) complete(flags, id, action.key);
  }
  return flags;
}
