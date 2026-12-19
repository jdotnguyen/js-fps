/**
 * The research wing's synthesis hide (ep02-wing-breach; episode-session-contract task 3.2): while the hide holds Josh in
 * cover (`wing:hide_view`) his view is locked and eased from where he found cover to the hide's own point and look, and
 * his breathing (`wing:hide_breath`) plays close. Moved here unchanged from `session.ts`.
 */
import * as THREE from 'three';
import type { AudioEngine } from '../../../audio/engine.ts';
import type { HideView } from '../../../world/setpieces/synthesisHide.ts';
import type { SessionHooks, SessionServices } from '../../episodeSession.ts';

export function wire({ events, audio, game, player, camera, settings }: Pick<SessionServices, 'events' | 'audio' | 'game' | 'player' | 'camera' | 'settings'>): SessionHooks {
  let coverView: HideView | null = null;
  const coverStart = new THREE.Vector3();
  let releaseCover: (() => void) | null = null;
  let breath: ReturnType<AudioEngine['play']> | null = null;
  const endCover = (): void => {
    breath?.stop(0.03);
    breath = null;
    releaseCover?.();
    releaseCover = null;
    coverView = null;
  };
  const offs = [
    events.on('wing:hide_breath', ({ sound, ...opts }) => {
      if (!coverView || game.mode !== 'playing') return;
      breath?.stop(0.03);
      breath = audio.play(sound, { ...opts, bus: 'voice', reverb: 0.025 });
    }),
    events.on('wing:hide_view', (view) => {
      if (!view) return endCover();
      if (!coverView) player.eyePosition(coverStart);
      releaseCover ??= player.control.push(
        { move: 'locked', look: 'locked', interact: false, weapons: false, flashlight: false }, 'synthesis_cover',
      );
      coverView = view;
    }),
  ];
  return {
    view: ({ dt, flying }) => {
      if (!coverView || flying) return;
      // Ease from the actual point and stance where Josh found cover.
      const { at, look, entry } = coverView;
      player.body.x = THREE.MathUtils.lerp(coverStart.x, at.x, entry);
      player.body.z = THREE.MathUtils.lerp(coverStart.z, at.z, entry);
      const eyeY = THREE.MathUtils.lerp(coverStart.y, at.y, entry);
      const dx = look.x - player.body.x, dz = look.z - player.body.z;
      const blend = 1 - Math.exp(-5 * entry * dt);
      const turn = Math.atan2(-dx, -dz) - player.yaw;
      const maxTurn = 1.4 * dt;
      player.yaw += THREE.MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)) * blend, -maxTurn, maxTurn);
      player.pitch += (Math.atan2(look.y - eyeY, Math.hypot(dx, dz)) - player.pitch) * blend;
      const bob = settings.get().reducedMotion ? null : coverView;
      const sway = bob?.sway ?? 0;
      camera.position.set(player.body.x + Math.cos(player.yaw) * sway,
        eyeY + (bob?.rise ?? 0), player.body.z - Math.sin(player.yaw) * sway);
      camera.rotation.set(player.pitch, player.yaw, bob?.roll ?? 0);
    },
    // The hide takes the camera away from his eye: no body under it.
    gates: { playerBody: () => !coverView },
    dispose: () => {
      for (const off of offs) off();
      endCover();
    },
  };
}
