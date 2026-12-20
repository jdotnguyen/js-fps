import * as THREE from 'three';
import type { SessionHooks, SessionServices } from '../../episodeSession.ts';
import { PLAYER_TUNING } from '../../../actors/player.ts';
import { squadEnemySource } from '../../../ai/squadEnemies.ts';
import { wireSignalsWing } from './signalsWiring.ts';
import { WoundScene } from '../../woundScene.ts';

type Services = Pick<SessionServices, 'events' | 'audio' | 'settings' | 'game' | 'level' | 'player' | 'squad' | 'npcs' |
  'speech' | 'input' | 'toasts' | 'dialogue' | 'enemies' | 'flashlight' | 'viewmodel' | 'sequences' | 'reducedGore' | 'guidance'>;

export function wire(s: Services): SessionHooks {
  const { events, audio, game, player, settings, flashlight, level } = s;
  // The Signals wing (ep03-left-outside D1): its voices, people, risen staff, doors and Okafor's pistol.
  const signals = wireSignalsWing({
    events,
    audio,
    isPlaying: () => game.mode === 'playing',
    flags: () => game.flags,
    say: (id, opts) => (s.dialogue.hasLine(id) && s.dialogue.line(id).speaker === 'engineer' && !opts?.at ? s.speech?.say(id, { ...opts, at: () => s.npcs?.head('giles') ?? null }) : s.speech?.say(id, opts)),
    stopLine: (id) => void s.speech?.stop(id),
    setDoor: (id, state) => void level.setDoor(id, state),
    anchor: (id) => level.anchor(id),
    npc: {
      command: (action, step) => s.npcs?.command(action, step) ?? Promise.resolve(),
      has: (id) => s.npcs?.has(id) ?? false,
      head: (id) => s.npcs?.head(id) ?? null,
      body: (id) => {
        const a = s.npcs?.actor(id, false);
        return a ? { pos: a.position, yaw: a.body.heading } : null;
      },
      bandage: (id, on) => s.npcs?.actor(id, false)?.body.setBandage(on),
    },
    enemies: {
      spawnGroup: (g, from) => s.enemies?.director.spawnGroup(g, from) ?? false,
      despawnGroup: (g) => s.enemies?.director.despawnGroup(g) ?? false,
      hold: (g, face, charge) => void s.enemies?.director.holdGroup(g, face, charge),
      list: () => s.enemies?.director.list ?? [],
      finish: (id, from) => void (s.enemies && squadEnemySource(s.enemies.director).shoot(id, 'torso', 1e4, from)),
    },
    giles: {
      post: (p) => s.squad?.setPost('engineer', p),
      watch: (at) => s.squad?.setAim(['engineer'], at ? () => at : null),
      position: () => s.squad!.mate('engineer').position,
      fireAt: (target, bursts) => s.squad?.scriptedFire({ ids: ['engineer'], target, bursts, interval: 0.24, boost: 1.4, positional: true }),
      light: (on) => s.squad?.setFlashlight(['engineer'], on),
      beam: () => {
        const m = s.squad?.mate('engineer');
        if (!m || m.weaponLight.intensity <= 0) return null;
        const o = m.weaponLight.position;
        const dir = m.weaponLightTarget.position.clone().sub(o).normalize();
        return { origin: { x: o.x, y: o.y, z: o.z }, dir: { x: dir.x, y: dir.y, z: dir.z } };
      },
    },
    player: {
      feet: () => player.body,
      health: () => player.vitals.hp / 100,
      place: (id) => {
        const a = level.anchor(id);
        if (a) player.placeAtEye(new THREE.Vector3(a.pos.x, a.pos.y + PLAYER_TUNING.eyeHeight, a.pos.z), a.yaw);
      },
      lookAt: (at, seconds) => player.lookAt(new THREE.Vector3(at.x, at.y, at.z), { duration: settings.get().reducedMotion ? seconds * 1.6 : seconds, weight: 1 }),
      beam: () => {
        if (!flashlight.on || flashlight.stutterScale < 0.5) return null;
        const o = player.eyePosition();
        const dir = player.viewDirection();
        return { origin: { x: o.x, y: o.y, z: o.z }, dir: { x: dir.x, y: dir.y, z: dir.z } };
      },
    },
    rounds: () => {
      const a = s.viewmodel?.ammoOf('pistol');
      return a ? a.loaded + a.reserve : 0;
    },
    onScreen: (at, radius) => level.playerView()?.frustum.intersectsSphere(new THREE.Sphere(new THREE.Vector3(at.x, at.y, at.z), radius)) ?? false,
    blocked: (a, b) => s.enemies?.director.blocked(a, b) ?? false,
    room: () => level.currentRoomId() ?? null,
    startSequence: (id) => void s.sequences?.start(id),
    toast: (title, detail) => s.toasts?.show(title, detail),
  });
  const woundScene = new WoundScene({
    events,
    parent: document.getElementById('ui') ?? document.body,
    input: s.input!,
    control: player.control,
    reducedGore: () => s.reducedGore,
    reducedMotion: () => settings.get().reducedMotion,
    usingController: () => s.input?.controllerActive ?? false,
  });
  return {
    afterEnemies(dt) {
      signals.update(dt);
      woundScene.update(dt);
    },
    afterGameRender: () => woundScene.render(),
    sayHint(id) {
      if (!id.startsWith('sig_hint_')) return false;
      s.speech?.say(id, {
        at: () => s.npcs?.head('giles') ?? null,
        stillValid: () => s.guidance?.tracker.active().some(o => o.hints?.some(t => t.includes(id))) ?? true,
      });
      return true;
    },
    dispose() {
      signals.dispose();
      woundScene.dispose();
    },
  };
}
