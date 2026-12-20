import { powerState } from '../game/upperPower.ts';
import { jogMotor, motorState, type Jog, type MotorState } from '../game/upperMotor.ts';
import type { SetPieceEnemy } from '../world/setpieces/types.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';

const bridge = ['ud_span_mechanic', 'ud_span_crane'];
const gallery = ['ud_gallery_diver', 'ud_gallery_minder'];
const drive = 'ud_drive_oiler';
export const annexPosts = [...bridge, ...gallery, drive];

declare module '../core/events.ts' {
  interface EventMap {
    'upper:drive': MotorState;
  }
}

export function restoreDrive({ game: { flags }, level, events }: UpperSession) {
  const running = !!flags.ud_motor;
  level.setDoor('D_U13_U21', flags.ud_driven ? 'open' : 'locked');
  level.setDoor('D_U21_U22', flags.ud_driven ? 'open' : 'locked');
  level.setDoor('D_U21_U23', running ? 'open' : 'locked');
  level.setDoor('D_U23_U15', running ? 'open' : 'locked');
  events.emit('upper:drive', motorState(flags));
  level.setLight('ud_hall_door', 'steady', running ? '#91ffcc' : '#ffa355');
  level.setLight('ud_hall_return', 'steady', running ? '#99efde' : '#ffbc85');
}

/** The motor opens the return irrespective of the pump. Only the lower crossing
 * takes power from the Operations board, so shedding load cannot maroon Jay. */
export function wireUpperAnnex(o: UpperSession, onDrain: () => void, onMotor: () => void) {
  const { level, interactions, events, enemies } = o;
  const f = o.game.flags;
  const crew = new Map<string, SetPieceEnemy>();
  const awake = new Set<string>();
  // Simulation-time foley. Pause and disposal also pause or release all pending detents.
  const cues: { remaining: number; play(): void }[] = [];
  const after = (remaining: number, play: () => void) => cues.push({ remaining, play });

  function control(pump: boolean) {
    const id = pump ? 'ud_drain' : 'ud_motor';
    const flag = pump ? 'ud_sump' : 'ud_motor';
    const at = level.anchor(id + '_start')!.pos;
    const { x, y, z } = at;
    const w = pump ? 0.54 : 0.25;
    const d = pump ? 0.25 : 0.248;
    const enabled = () => !!f.ud_driven && !!f.ud_card && !f[flag] && !powerState(f).committed &&
      level.currentRoomId() === (pump ? 'U22' : 'U21');
    return interactions.add({
      id, enabled,
      get prompt() {
        if (pump) return 'Drain lower crossing (1 unit)';
        return motorState(f).mark ? 'Align the pointer with the top mark' : 'Start lift motor';
      },
      box: { min: [x - w, y - 0.44, z - d], max: [x + w, y + 0.44, z + d] },
      use() {
        if (!enabled()) return;
        if (!pump && motorState(f).mark) {
          o.sound('conservatoryBreakerTrip', at, 1, 0.76);
          o.toast?.('Drive out of alignment', 'Turn left three marks or right two. Line up the arrows.');
          return;
        }
        f[flag] = true;
        if (pump) {
          o.sound('conservatoryBreakerThrow', at);
          o.sound('generatorPhase1', at, 0.85);
          events.emit('camera:shake', { amount: 0.14, seconds: 0.45 });
          after(0.45, () => o.sound('waterSplashBody', at, 1, 0.65));
          after(1.35, () => o.sound('waterSplashBody', at, 0.9, 0.87));
          after(1.86, () => o.sound('winchClunk', at));
          onDrain();
          if (f.ud_motor) o.toast?.('Sump running', 'Lower crossing open in Drive Hall');
        } else {
          o.sound('generatorPhase2', at, 1.15, 0.94);
          after(0.7, () => o.sound('doorUnlocked', at));
          restoreDrive(o);
          onMotor();
        }
      },
    });
  }

  function jogControl(side: Jog) {
    const id = 'ud_jog_' + side;
    const at = level.anchor(id)!.pos;
    const enabled = () => !!f.ud_card && !!f.ud_driven && !!motorState(f).mark &&
      !powerState(f).committed && level.currentRoomId() === 'U21';
    return interactions.add({
      id, enabled,
      get prompt() {
        const move = side === 'left' ? 'Turn left 3 marks' : 'Turn right 2 marks';
        return motorState(f).guide === side ? move + ' (guide)' : move;
      },
      box: { min: [at.x - 0.21, at.y - 0.36, at.z - 0.222], max: [at.x + 0.16, at.y + 0.46, at.z + 0.222] },
      use() {
        if (!enabled()) return;
        const state = jogMotor(f, side);
        if (!state) return;
        events.emit('upper:drive', state);
        const marks = side === 'left' ? 3 : 2;
        for (let i = 0; i < marks; i++) after(i * 0.115, () => o.sound('batteryLeverLock', at, 0.85, 1.18 + i * 0.09));
        if (!state.mark) after(0.4, () => o.sound('winchClunk', at, 1.25));
        o.toast?.(state.mark ? 'Motor index ' + state.mark : 'Aligned', state.mark ? 'Line up the arrows' : 'Start the motor');
      },
    });
  }

  function deploy() {
    for (const id of annexPosts) {
      if (crew.has(id) || f[id + '_dead']) continue;
      const { pos, yaw } = level.anchor(id)!;
      const actor = enemies.spawn('shambler', pos, yaw, { id });
      if (!actor) continue;
      crew.set(id, actor);
      actor.errand(pos);
    }
  }

  function wake(id: string) {
    const actor = crew.get(id);
    if (!actor?.alive || awake.has(id)) return;
    awake.add(id);
    actor.errand(null);
    actor.hunt();
  }

  const cleanup = [
    control(true),
    control(false),
    jogControl('left'),
    jogControl('right'),
    events.on('upper:power', ({ override }) => {
      if (override && !f.ud_motor) events.emit('upper:drive', motorState(f));
    }),
    events.on('enemy:hit', ({ id, killed }) => { if (!killed) wake(id); }),
    events.on('enemy:died', ({ id }) => { if (crew.has(id)) f[id + '_dead'] = true; }),
  ];

  return {
    restore: () => restoreDrive(o),
    update(dt: number, room: string | null) {
      for (const cue of cues) cue.remaining -= dt;
      for (let i = 0; i < cues.length;) {
        if (cues[i]!.remaining <= 0) cues.splice(i, 1)[0]!.play();
        else i++;
      }
      if (!f.ud_driven || (room !== 'U21' && room !== 'U22')) return;
      // No new guards on an old save that has already passed this checkpoint.
      if (!f.ud_motor || f.ud_drive_crew) {
        f.ud_drive_crew = true;
        deploy();
      }
      const p = o.player.body;
      for (const [id, actor] of crew) {
        if (!actor.alive || awake.has(id)) continue;
        const feet = actor.feet();
        const distance = Math.hypot(p.x - feet.x, p.z - feet.z);
        // The bridge pack stays above a drained crossing. Give Mina the radio
        // unless the player pushes right into an infected or fires first.
        const sameRoute = gallery.includes(id) ? room === 'U22' :
          room === 'U21' && (id === drive ? p.x >= 82 : p.z < -28.5 && p.x >= 58);
        if (sameRoute && distance < (f.ud_patch ? 8 : 2.75)) wake(id);
      }
    },
    dispose() {
      for (const off of cleanup) off();
      for (const actor of crew.values()) if (actor.alive) actor.remove();
      cues.length = 0;
      crew.clear();
    },
  };
}
