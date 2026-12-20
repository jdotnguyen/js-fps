import { Vector3 } from 'three';
import { firstUse } from '../game/upperDeck.ts';
import { showUpperPower } from './upperPower.ts';
import type { SetPieceEnemy } from '../world/setpieces/types.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';

declare module '../core/events.ts' {
  interface EventMap {
    'upper:services': { off: boolean; override: boolean };
  }
}

const extractorLights = ['ud_u24_fan', 'ud_u24_pass', 'ud_u24_prep', 'ud_u24_line', 'ud_u25_door', 'ud_u25_aisle'];

function access({ flags }: UpperSession['game']) {
  return !!(flags.ud_extractor_off || flags.ud_workshop_open || flags.ud_override);
}

export function restoreServices({ game, level, events }: UpperSession) {
  const off = !!game.flags.ud_extractor_off;
  const override = !!game.flags.ud_override;
  for (const id of extractorLights) level.setLight(id, off ? 'off' : 'steady');
  level.setDoor('D_U25_U26', access(game) ? 'open' : 'locked');
  level.setDoor('D_U06_U26', override ? 'open' : 'locked');
  events.emit('upper:services', { off, override });
}

/** Shared by the residential search and solo backtracking. The key can force the interlock,
 * but a quiet route through the dark is always available before finding it. */
export function wireUpperServices(o: UpperSession, squadTargets?: SetPieceEnemy[]) {
  const { level, events, interactions, game, player } = o;
  const crew = new Map<string, SetPieceEnemy>();
  const door = new Vector3(10, 5.4, 8);
  const fan = level.anchor('u24_extractor')!.pos;
  const panel = level.anchor('u26_override')!.pos;
  const inside = () => ['U24', 'U25', 'U26'].includes(level.currentRoomId() ?? '');
  restoreServices(o);

  const wireman = 'u26_wireman';
  let onWatch = false;

  function deploy(id: string, watching = false) {
    if (game.flags[id + '_dead']) return;
    const present = crew.get(id);
    if (present) {
      if (id === wireman && onWatch && !watching && present.alive) {
        onWatch = false;
        present.errand(null);
        squadTargets?.push(present);
        present.hunt();
      }
      return;
    }
    const { pos, yaw } = level.anchor(id)!;
    const enemy = o.enemies.spawn('shambler', pos, yaw, { id });
    if (!enemy) return;
    crew.set(id, enemy);
    if (watching) {
      // The same infected is visible through the inspection glass before
      // entry. Do not give Katie a target behind the sealed pane.
      onWatch = true;
      enemy.errand(pos);
      return;
    }
    squadTargets?.push(enemy);
    enemy.hunt();
  }

  const cleanup = [
    events.on('enemy:died', ({ id }) => {
      if (crew.has(id)) game.flags[id + '_dead'] = true;
    }),
    interactions.add({
      id: 'ud_extractor',
      box: { min: [fan.x - 0.2, fan.y - 0.55, fan.z - 0.59], max: [fan.x + 0.3, fan.y + 0.64, fan.z + 0.59] },
      enabled: () => level.currentRoomId() === 'U24',
      get prompt() {
        if (game.flags.ud_override || game.flags.ud_workshop_open)
          return game.flags.ud_extractor_off ? 'Restore extractor and lights' : 'Cut extractor and lights';
        return game.flags.ud_extractor_off ? 'Restore lights and lock workshop' : 'Cut extractor and lights to open workshop';
      },
      use() {
        game.flags.ud_extractor_off = !game.flags.ud_extractor_off;
        restoreServices(o);
        o.sound('relayClick', fan);
        if (game.flags.ud_extractor_off && !game.flags.ud_override)
          o.toast?.('Workshop unlocked', 'Through the Cold Store, bay 2');
      },
    }),
    interactions.add({
      id: 'ud_workshop_bypass',
      // Stand just ahead of the pressure door's default locked prompt (0.44 m).
      box: { min: [9.49, 4.12, 6.94], max: [10.1, 6.35, 9.06] },
      enabled: () => level.currentRoomId() === 'U25' && !access(game),
      get prompt() {
        return game.flags.ud_key ? 'Force workshop with maintenance key (loud)' : 'Cut the kitchen extractor to release';
      },
      use() {
        if (!game.flags.ud_key) return o.sound('signalsDeadButton', door);
        game.flags.ud_workshop_open = true;
        o.sound('floodDoorSlam', door);
        restoreServices(o);
      },
    }),
    interactions.add({
      id: 'ud_reserve_override',
      box: { min: [panel.x - 0.58, panel.y - 0.55, panel.z - 0.26], max: [panel.x + 0.58, panel.y + 0.62, panel.z + 0.19] },
      enabled: () => level.currentRoomId() === 'U26' && !game.flags.ud_override,
      prompt: 'Link Operations reserve and open crew exit',
      use() {
        if (!firstUse(game.flags, 'ud_override')) return;
        restoreServices(o);
        o.sound('relayClick', panel);
        if (game.flags.ud_split) {
          const state = showUpperPower(o);
          o.toast?.('Operations reserve +1', state.ready ? 'Overload cleared · Return to the duty desk' : 'Crew Quarters exit open');
        } else o.checkpoint('cp_ud_workshop', 'Workshop · Operations reserve +1');
      },
    }),
  ];

  return {
    inside,
    update(_dt: number) {
      if (!player.alive) return;
      const room = level.currentRoomId();
      if (room === 'U06' && player.body.x < 29 && player.body.z < 2) deploy(wireman, true);
      if (!inside()) return;
      if (room === 'U24') {
        if (firstUse(game.flags, 'ud_services_seen') && !game.flags.ud_override)
          o.toast?.('Crew Services', 'The workshop beyond Cold Store has a spare Operations circuit.');
        deploy('u24_cook');
      }
      if (room === 'U25' || (room === 'U24' && player.body.x < 11)) deploy('u25_loader');
      if (game.flags.ud_workshop_open) deploy('u25_stockman');
      if (access(game) && (room === 'U25' || room === 'U26')) {
        deploy('u26_fitter');
        deploy(wireman);
      }
    },
    dispose() {
      for (const off of cleanup) off();
      // The quarters squad owns its targets. Only solo returns have a private list.
      for (const [id, actor] of crew) {
        if ((!squadTargets || (id === wireman && onWatch)) && actor.alive) actor.remove();
      }
      crew.clear();
    },
  };
}
