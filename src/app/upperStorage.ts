import * as THREE from 'three';
import { firstUse } from '../game/upperDeck.ts';
import { residentialFixtures } from '../world/kit/upperResidentialParts.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';

/** The same doors, contents and lights remain interactive on the solo return from Service. */
export function wireStorage(o: UpperSession, story: boolean, wake: () => void, found: () => void) {
  const { game, level, player, interactions } = o;
  const cleanup: (() => void)[] = [];
  const fixtures = ['U06', 'U07', 'U08', 'U09', 'U19', 'U20'].flatMap((room) => {
    const group = level.roomGroup(room)!;
    return residentialFixtures(group).map((f) => {
      const pos = f.node.getWorldPosition(new THREE.Vector3());
      const key = 'ud_' + f.id;
      const power = f.kind === 'lamp' || f.kind === 'tv';
      const curtain = f.kind === 'curtain' || f.kind === 'shower';
      const keyLocker = f.id === 'maintenance_locker';
      const ammo = f.id === 'bunk_a_locker' || f.id === 'security_locker';
      const access = f.id === 'security_locker' ? 'ud_card' : 'ud_key';
      const locked = () => ammo && !game.flags[access];
      const radius = curtain ? 0.22 : f.kind === 'lamp' ? 0.065 : keyLocker || ammo ? 0.32 : 0.17;
      const targetBox = { min: pos.toArray(), max: pos.toArray() };
      const bounds = () => {
        f.node.getWorldPosition(pos);
        for (const axis of [0, 1, 2] as const) {
          targetBox.min[axis] = pos.getComponent(axis) - radius;
          targetBox.max[axis] = pos.getComponent(axis) + radius;
        }
      };
      bounds();
      const contents = keyLocker ? group.getObjectByName('ud_maintenance_key') : group.getObjectByName('supplies:' + f.id);
      const taken = keyLocker ? 'ud_key' : key + '_taken';
      const item = { f, pos, key, power, value: f.initial, contents, taken, bounds, curtain };
      if (!story) return item;
      cleanup.push(
        interactions.add({
          id: key,
          get prompt() {
            if (locked()) return access === 'ud_card' ? 'Requires full-access card' : 'Requires maintenance key';
            if (keyLocker && !game.flags[key]) return 'Open maintenance locker';
            return (
              (power ? (game.flags[key] ? 'Switch off ' : 'Switch on ') : game.flags[key] ? 'Close ' : 'Open ') +
              (curtain ? 'curtain' : f.kind)
            );
          },
          box: targetBox,
          enabled: () => level.currentRoomId() === room && (f.id !== 'jay_lamp' || !!game.flags.ud_jay_curtain),
          use() {
            if (locked()) return o.sound('signalsDeadButton', pos);
            game.flags[key] = !game.flags[key];
            if (!power && !curtain) o.sound('metalKnock', pos);
            if (f.id === 'infected_curtain' && !game.flags.ud_split && firstUse(game.flags, 'ud_infected_seen')) wake();
          },
        }),
      );
      if (contents || keyLocker || ammo) {
        cleanup.push(
          interactions.add({
            id: taken,
            prompt: keyLocker ? 'Take Laundry maintenance key' : ammo ? 'Take rifle ammunition' : 'Take medical supplies',
            box: { min: [pos.x - 0.4, pos.y - 0.4, pos.z - 0.4], max: [pos.x + 0.4, pos.y + 0.4, pos.z + 0.4] },
            enabled() {
              if (level.currentRoomId() !== room || game.flags[taken] || !game.flags[key] || locked()) return false;
              if (!keyLocker && !ammo && player.vitals.hp >= 100) return false;
              // Keep the animated value last. The production bundler previously
              // folded conditions after this comparison using the closed pose.
              return item.value > 0.95;
            },
            use() {
              if (!firstUse(game.flags, taken)) return;
              if (keyLocker) {
                o.sound('relayClick', pos);
                found();
              } else {
                const amount = ammo ? 15 : 40;
                if (ammo) o.giveAmmo(amount);
                else player.heal(amount);
                o.events.emit('pickup:taken', { id: taken, kind: ammo ? 'ammo_rifle' : 'medkit', amount, dropped: false });
              }
            },
          }),
        );
      }
      return item;
    });
  });
  function updateFixtures(dt: number, snap = false) {
    game.flags.ud_jay_closed = !game.flags.ud_jay_curtain;
    for (const item of fixtures) {
      const { f, key } = item;
      if (item.contents) item.contents.visible = !game.flags[item.taken];
      const on = game.flags[key] ?? item.power;
      const swingPending = f.id === 'hall_locker' && game.flags.ud_swing && !game.flags.ud_hinge;
      const target = on && !swingPending ? 1 : 0;
      if (snap || target !== item.value) {
        item.value = snap ? target : THREE.MathUtils.clamp(target, item.value - dt * 1.8, item.value + dt * 1.8);
        f.apply(item.value, true);
        if (item.curtain) item.bounds();
      }
    }
  }

  return {
    start() {
      for (const { key, f } of fixtures) game.flags[key] ??= f.initial > 0.5;
      updateFixtures(0, true);
    },
    update: updateFixtures,
    dispose() { for (const off of cleanup) off(); },
  };
}
