import type { SetPiece, SetPieceActors } from './types.ts';

export type ConservatoryState = 'breather' | 'cleared';
export interface ConservatoryRestorePayload { state: ConservatoryState }
export type SanctuaryBeat = 'walk' | 'giles_at_bench' | 'bench' | 'radio_up' | 'radio_down' | 'directions' | 'leave_bench' | 'follow';

declare module '../../core/events.ts' {
  interface EventMap {
    'conservatory:entered': Record<string, never>;
    'conservatory:clearing_reached': Record<string, never>;
    'conservatory:airlock_entered': Record<string, never>;
    'conservatory:restore': ConservatoryRestorePayload;
    'conservatory:state': { state: ConservatoryState; silent?: boolean };
    'conservatory:sanctuary': { beat: SanctuaryBeat };
    'conservatory:calm_music': { on: boolean };
    'door:unlock': { id: string };
    'checkpoint:reached': { id: string; label?: string };
  }
}

export function createConservatoryEncounter(): SetPiece {
  return {
    id: 'conservatory_encounter',
    attach(level) {
      const room = level.roomGroup('C01_conservatory');
      if (!room) return null;
      const { events } = level;
      const bench = level.anchor?.('cons_bench_player')?.pos ?? { x: 2.75, y: 30.812, z: -38.1 };
      let actors: SetPieceActors | null = null;
      let walking = false;
      let departed = false;
      let leaving = false;
      let standTime = 0;
      let waiting = false;
      let wait = 0;
      const start = () => {
        if (departed || walking) return;
        walking = true;
        events.emit('door:unlock', { id: 'D_C01_B01' });
        events.emit('conservatory:calm_music', { on: true });
        events.emit('conservatory:sanctuary', { beat: 'walk' });
      };
      const leaveBench = () => {
        if (!walking || leaving) return;
        leaving = true;
        standTime = 0;
        waiting = false;
        events.emit('conservatory:sanctuary', { beat: 'leave_bench' });
      };
      const restore = ({ state }: ConservatoryRestorePayload) => {
        walking = waiting = leaving = false;
        wait = 0;
        departed = state === 'cleared';
        events.emit('conservatory:calm_music', { on: false });
        events.emit('conservatory:state', { state, silent: true });
        level.setDoor?.('D_C01_B01', 'locked');
      };
      const reset = () => restore({ state: 'breather' });
      const off = [
        events.on('conservatory:entered', start),
        events.on('conservatory:clearing_reached', start),
        events.on('conservatory:sanctuary', ({ beat }) => {
          if (!walking || leaving) return;
          if (beat === 'giles_at_bench') waiting = true;
          if (beat === 'directions') leaveBench();
        }),
        events.on('conservatory:airlock_entered', () => {
          if (departed || !walking) return;
          leaveBench();
          departed = true;
          walking = waiting = false;
          events.emit('conservatory:calm_music', { on: false });
          events.emit('conservatory:state', { state: 'cleared' });
          events.emit('checkpoint:reached', { id: 'cp_skybridge_airlock', label: 'Signals · Airlock' });
        }),
        events.on('conservatory:restore', restore),
        events.on('level:reset', reset),
      ];
      return {
        setActors(next) { actors = next; },
        update(dt, feet) {
          const p = actors?.playerFeet?.() ?? feet;
          // Past the north edge of the clearing, give him the whole path to catch up.
          if (p && p.z < -46) leaveBench();
          if (leaving && standTime >= 0) {
            standTime += dt;
            if (standTime > 0.1) {
              standTime = -1;
              events.emit('conservatory:sanctuary', { beat: 'follow' });
            }
          }
          if (!waiting) return;
          wait += dt;
          const giles = actors?.feet('giles');
          const seat = level.anchor?.('cons_bench')?.pos;
          if (giles && seat && Math.hypot(giles.x - seat.x, giles.z - seat.z) > 0.5) return;
          if (wait < 8 && (!p || Math.hypot(p.x - bench.x, p.z - bench.z) > 3.5)) return;
          waiting = false;
          events.emit('conservatory:sanctuary', { beat: 'bench' });
        },
        reset,
        dispose() {
          for (const fn of off) fn();
        },
      };
    },
  };
}

export const conservatoryEncounter = createConservatoryEncounter();
