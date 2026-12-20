import * as THREE from 'three';
import { PLAYER_TUNING } from '../../../actors/player.ts';
import { restoreCommons } from '../../../game/commonsStage.ts';
import type { SessionServices } from '../../episodeSession.ts';

type Services = Pick<SessionServices, 'events' | 'level' | 'sequences' | 'player' | 'hud' | 'squad' | 'npcs' | 'game'>;

export function prepareLanding(s: Services, jump: string, syncCommons: (instant: boolean) => void): void {
  const { level, events, sequences, game } = s;
  if (jump === 'hydro') return;
  if (jump === 'drop') {
    restoreCommons(game.flags);
    // Use the same settled room, TV, blinds and Voss as a third-errand checkpoint.
    sequences?.start('quiet_restore');
    syncCommons(true);
    return;
  }
  sequences?.start('action_restore');
  if (jump === 'r11' && new URLSearchParams(location.search).get('power') === 'on') {
    events.emit('r11:power_up' as never, {} as never);
  }
  if (jump === 'r16' || jump === 'r16b') {
    const r16mode = new URLSearchParams(location.search).get('r16mode');
    if (r16mode === 'blackout') {
      level.tintRoomLights('R16a', 'black');
      level.tintRoomLights('R16b', 'black');
      events.emit('transit:r16_beacons' as never, { on: false } as never);
    } else if (r16mode === 'emergency') {
      level.tintRoomLights('R16a', 'black');
      level.tintRoomLights('R16b', 'black');
      for (const id of ['r16a_beacon_n', 'r16a_beacon_s']) {
        level.setLight(id, 'alarm', '#ff2218', 1);
      }
      events.emit('transit:r16_beacons' as never, { on: true } as never);
    }
  }
}

export function land(s: Services, jump: string): void {
  const { level, events, player, sequences, npcs, squad, hud } = s;
  if (jump === 'hydro') return;
  if (jump === 'drop') {
    const at = level.anchor('kitchen_stand');
    const door = level.anchor('gallery_door');
    if (!at || !door) return console.warn('[debug] jump=drop: no anchor kitchen_stand or gallery_door');
    const yaw = Math.atan2(-(door.pos.x - at.pos.x), -(door.pos.z - at.pos.z));
    player.placeAtEye(new THREE.Vector3(at.pos.x, at.pos.y + PLAYER_TUNING.eyeHeight, at.pos.z), yaw);
    return;
  }
  if (jump === 'r06_entry') level.setDoor('D_R05_R06', 'open');
  if (jump === 'r13d') {
    level.setDoor('D_R13d_R11', 'open');
    level.setDoor('D_R13d_R15a', 'closed');
    // Scripted walks take ownership before the squad's first placement tick.
    // Start at the same marks as the end of the Power Bay scene.
    void npcs?.command('npcMoveTo', { npc: 'giles', to: 'anchor:r11_giles_task', instant: true });
    void npcs?.command('npcMoveTo', { npc: 'okafor', to: 'anchor:r11_okafor_end', instant: true });
    events.emit('r11:walk_to_train' as never, {} as never);
  }
  if (jump === 'r15a') {
    void npcs?.command('npcMoveTo', { npc: 'giles', to: 'anchor:r15a_giles_console', instant: true });
    void npcs?.command('npcMoveTo', { npc: 'okafor', to: 'anchor:r15a_okafor_console', instant: true });
  }
  if (jump === 'r10_ambush') {
    // Face west toward D_R09_R10 & D_R10_R11 with the post-valve alarm active so walking forward triggers r10_ambush immediately.
    player.placeAtEye(player.eyePosition(), Math.PI / 2);
    sequences?.start('flood_alarm_restore');
  }
  if (jump !== 'r16_finale' && jump !== 'stinger_priya') squad!.requestPlacement();
  if (jump === 'stinger_priya') {
    hud.setFade(1, 0);
    sequences?.start('stinger_priya');
  }
  // The same scene a load at `cp_r16_arrived` plays: the squad in Car B, R16 dark, then the finale.
  if (jump === 'r16_finale') sequences?.start('r16_restore');
  // The Power Bay scene starts from its door, which this jump lands beyond.
  if (jump === 'r11' && new URLSearchParams(location.search).get('power') !== 'on') sequences?.start('r11_power_bay');
  if (jump === 'transit_ride') {
    if (new URLSearchParams(location.search).get('raw') === '1' || !sequences) {
      events.emit('transit:start_ride' as never, {} as never);
    } else {
      events.emit('trigger:r15a_boarded' as never, {} as never);
    }
  }
}
