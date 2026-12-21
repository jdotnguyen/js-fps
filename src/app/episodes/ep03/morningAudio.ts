import { Vector3 } from 'three';
import type { AudioEngine, LoopHandle } from '../../../audio/engine.ts';
import { RoomFoleyDirector, type RoomFoleyAudio } from '../../../audio/roomFoley.ts';
import type { SampleName } from '../../../audio/sounds.ts';
import roomFoley from '../../../data/roomFoley.json' with { type: 'json' };
import { validateRoomFoley, type RoomFoleyCue } from '../../../data/types/roomFoley.ts';
import type { MorningStage } from '../../../game/minaMorning.ts';

type Audio = RoomFoleyAudio & Pick<AudioEngine, 'loop'>;
type Point = [number, number, number];

// Only desks occupied on this visit. Reception and the printer have their own scripted cues.
const office = validateRoomFoley(roomFoley, 'roomFoley').cues.filter(c =>
  c.room === 'R14b' && ['officeType', 'officeChair', 'paperRustle'].includes(c.sound));

function cue(room: string, sound: SampleName, positions: Point[], every: [number, number], gain: number): RoomFoleyCue {
  return { id: room + '_' + sound, room, sound, positions, every, gain, rate: [0.93, 1.07], talkShare: 0.28 };
}

const staff = [
  cue('U06', 'crewLocker', [[49.54, 5.2, 1.2], [46.62, 5.3, 7.1]], [7, 17], 1.3),
  cue('U04', 'coatShift', [[53, 5, 10], [57.2, 5, 6.2]], [5, 12], 0.9),
  cue('U03', 'relayClick', [[71.5, 5, 15.25], [67.35, 5, 6]], [5, 11], 0.75),
];
const operator = [cue('E02_signals_exchange', 'officeType', [[-4.6, 32.84, -78]], [4, 10], 0.78)];
const bridge = [cue('B01_skybridge', 'railCreak', [[5.6, 33, -85], [2.4, 33, -92]], [9, 17], 0.32)];

const groups = { office, staff, operator, bridge, list: operator, register: operator };
type Group = keyof typeof groups | '';
const stages: Partial<Record<MorningStage, Group>> = {
  walk: 'staff', garden: 'operator', phone: 'operator', dial: 'operator',
  list: 'list', register: 'register', bridge: 'bridge',
};

export function morningAudio(audio: Audio, waiting: () => Point[]) {
  let group: Group = '';
  let director: RoomFoleyDirector | undefined;
  let lift: LoopHandle | undefined;
  const stopLift = () => {
    lift?.stop(0.28);
    lift = undefined;
  };
  const reset = () => {
    stopLift();
    director?.dispose();
    director = undefined;
    group = '';
  };
  return {
    reset,
    travel(descending: boolean) {
      if (lift || !audio.hasSample('liftTravel')) return;
      lift = audio.loop('liftTravel', {
        bus: 'ambience', gain: descending ? 0.25 : 0.42, rate: descending ? 0.82 : 1,
        ...(descending && { position: new Vector3(-4, 32.8, -9), cutoff: 800 }),
      });
    },
    stopLift,
    update(dt: number, listener: Vector3, stage: MorningStage, staffed: boolean, talking: boolean, busy: boolean) {
      const next = staffed ? 'office' : stages[stage] ?? '';
      if (group !== next) {
        director?.dispose();
        group = next;
        const cues = group ? [...groups[group]] : [];
        // Collecting the list brings more people in. Re-sample positions at registration.
        if (group === 'list' || group === 'register') {
          const seats = waiting();
          if (seats.length) {
            cues.push(cue('E04_waiting_room', 'coatShift', seats, [5, 13], 0.62));
            cues.push(cue('E04_waiting_room', 'officeChair', seats, [12, 26], 0.45));
          }
        }
        director = cues.length ? new RoomFoleyDirector(audio, { cues }) : undefined;
        director?.setMode('playing');
      }
      if (busy && (group === 'list' || group === 'register' || group === 'operator')) return;
      director?.update(dt, { listener, phase: 'morning', introOver: true, talking });
    },
  };
}
