import * as THREE from 'three';
import { commitTransfer, powerState, switchCircuit, type Circuit, type PowerState } from '../game/upperPower.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';

const controls: Record<Circuit, (s: PowerState) => string> = {
  ud_reserve: s => s.reserve ? 'Disconnect reserve' : 'Connect reserve',
  ud_sump: s => s.sump ? 'Stop sump and flood lower route' : 'Drain lower route (1 unit)',
  ud_transfer: s => s.lift ? 'Disconnect Lift 01' : 'Connect Lift 01 (2 units)',
  ud_lights: s => s.lights ? 'Cut theatre and rail lights' : 'Restore theatre and rail lights (1 unit)',
};

function instructions(s: PowerState) {
  if (!s.reserve) return 'North gallery • Connect the reserve';
  if (!s.lift) return 'South gallery • Connect Lift 01';
  if (!s.ready) return 'Switch off the lights or sump. The Repair Workshop has a spare circuit.';
  return 'Swipe at the duty desk';
}

export function showUpperPower(o: UpperSession) {
  const state = powerState(o.game.flags);
  o.events.emit('upper:power', state);
  for (const lamp of ['ud_hall_inlet', 'ud_hall_outlet', 'ud_gallery_first']) {
    o.level.setLight(lamp, 'steady', state.sump ? '#89ffda' : '#ffb162');
  }
  for (const id of ['nw', 'sw', 'n', 's']) {
    o.level.setLight('ud_ops_pendant_' + id, 'steady', undefined, state.lights ? 1 : 0);
  }
  for (const id of ['entry', 'first', 'service', 'far', 'home', 'exit']) {
    const emergency = id === 'entry' ? 0 : 0.24;
    o.level.setLight('ud_rail_' + id, 'steady', undefined, state.lights ? 1 : emergency);
  }
  o.level.setLight('ud_ops_board_s', 'steady', state.ready ? '#99ffdc' : 'none');
  return state;
}

/** The two offices and the reader stay live until the card actually goes through. */
export function wireUpperPower(o: UpperSession, ready: (checkpoint: string) => void, finish: () => void) {
  const { interactions, level, game } = o;
  const f = game.flags;
  const reader = new THREE.Vector3(72.75, 5.1, -4);
  const enabled = () => !!f.ud_lock && !f.ud_swiped && !f.ud_lift_power;
  const cleanup = (Object.keys(controls) as Circuit[]).map(id => {
    const at = level.anchor(id)!.pos;
    const { x, y, z } = at;
    return interactions.add({
      id, enabled,
      get prompt() {
        const s = powerState(f);
        const relief = s.reserve && s.demand > s.capacity && (id === 'ud_sump' || id === 'ud_lights');
        return controls[id](s) + (relief ? ' (clears overload)' : '');
      },
      box: { min: [x - 0.37, y - 0.39, z - 0.22], max: [x + 0.37, y + 0.39, z + 0.22] },
      use() {
        if (!switchCircuit(f, id)) return;
        const state = showUpperPower(o);
        const overloaded = state.reserve && state.demand > state.capacity;
        o.sound('conservatoryBreakerThrow', at, 1.2, state.ready ? 1.08 : 0.9);
        if (id === 'ud_sump') o.sound('waterSplashBody', at, 0.62, state.sump ? 0.91 : 0.64);
        if (overloaded) {
          o.sound('conservatoryBreakerTrip', at, 1.55);
          if (!f.ud_overload_explained && f.ud_patch && !o.speech.speaking()) {
            f.ud_overload_explained = true;
            o.speech.say('ud_overload', { channel: 'ud_hunt', at: () => o.player.body });
          }
        }
        o.toast?.(state.demand + ' requested / ' + state.capacity + ' available', instructions(state));
        if (state.ready) ready(z < 0 ? 'cp_ud_north' : 'cp_ud_south');
      },
    });
  });
  cleanup.push(interactions.add({
    id: 'ud_lift_power', enabled,
    get prompt() { return powerState(f).ready ? 'Swipe card to power LIFT 01' : 'Check lift circuit'; },
    box: { min: [72.43, 4.6, -4.68], max: [73.1, 5.68, -3.32] },
    get hold() { return powerState(f).ready ? 0.55 : undefined; },
    use() {
      if (!commitTransfer(f)) {
        o.sound('doorDenied', reader);
        o.toast?.('Lift 01 offline', instructions(powerState(f)));
        return;
      }
      o.sound('signalsPowerUp', reader);
      o.sound('doorUnlocked', reader);
      o.toast?.('Lift 01 powered', 'Muster open • North Line walkway');
      showUpperPower(o);
      finish();
    },
  }));
  return () => { for (const off of cleanup) off(); };
}
