import type { UpperSession } from './episodes/ep04/upperDeck.ts';
import type { SetPieceEnemy } from '../world/setpieces/types.ts';

export const plantPosts = ['ud_plant_fitter', 'ud_plant_welder', 'ud_plant_tech'] as const;

/** Visible from the west fork. Taking the perimeter should not pull a horde into Mina's call. */
export function plantCrew(o: UpperSession) {
  const { level, game, enemies, events, player } = o;
  const crew = new Map<string, SetPieceEnemy>();
  let hunting = false;

  function deploy() {
    for (const id of plantPosts) {
      if (crew.has(id) || game.flags[id + '_dead']) continue;
      const { pos, yaw } = level.anchor(id)!;
      const enemy = enemies.spawn('shambler', pos, yaw, { id });
      if (!enemy) continue;
      crew.set(id, enemy);
      enemy.errand(pos);
    }
  }

  function engage(active: boolean) {
    if (active === hunting) return;
    hunting = active;
    for (const [id, enemy] of crew) {
      if (!enemy.alive) continue;
      if (active) {
        enemy.errand(null);
        enemy.hunt();
      } else enemy.errand(level.anchor(id)!.pos);
    }
  }

  const hit = events.on('enemy:hit', ({ id }) => {
    if (crew.has(id)) engage(true);
  });
  const died = events.on('enemy:died', ({ id }) => {
    if (crew.has(id)) game.flags[id + '_dead'] = true;
  });
  return {
    deploy,
    update(room: string | null) {
      const { x, z } = player.body;
      if (room === 'U14') engage(true);
      else if (room !== 'U13' || x > 50 || Math.abs(z + 20) > 3) engage(false);
    },
    cleared: () => plantPosts.every(id => game.flags[id + '_dead']),
    dispose() {
      hit();
      died();
      for (const enemy of crew.values()) if (enemy.alive) enemy.remove();
      crew.clear();
    },
  };
}
