/**
 * Freight Storage's session module (ep02-research-wing D5; episode-session-contract task 3.1): the glue between the
 * encounter (`src/world/setpieces/freightStorage.ts`, `freight/`) and the session's audio, camera, HUD and input. The
 * throws, the sound cues and their echo copies, the Stalker's idle loop, the cutscene camera and its zoom, the death
 * overlay and its controller buttons, the interlock toast, the startle, restart and reset handling, and the voice and
 * sample preloading. Moved here unchanged from `session.ts`.
 */
import * as THREE from 'three';
import { PLAYER_TUNING } from '../../../actors/player.ts';
import type { AudioEngine } from '../../../audio/engine.ts';
import { STALKER_PURR_GAIN, STALKER_REF_DISTANCE } from '../../../audio/stalkerAudio.ts';
import { freightCuePlays, freightOwnsPa } from '../../../world/setpieces/freight/freightCue.ts';
import { FreightThrows } from '../../../world/setpieces/freight/freightThrows.ts';
import type {} from '../../../world/setpieces/freightStorage.ts';
import { FREIGHT_ENCOUNTER_SAMPLES } from '../../audioSamplePlan.ts';
import type { SessionHooks, SessionServices } from '../../episodeSession.ts';

type FreightServices = Pick<
  SessionServices,
  | 'events' | 'audio' | 'level' | 'camera' | 'player' | 'game' | 'hud' | 'settings' | 'interactions' | 'flashlight'
  | 'collisionWorld' | 'physicsProps' | 'debugJump' | 'input' | 'toasts' | 'ambience' | 'voicePlayer' | 'dialogue' | 'audioStreamer'
>;

export function wire(services: FreightServices): SessionHooks {
  const { events, audio, level, camera, player, game, hud, settings, interactions, flashlight, collisionWorld, physicsProps } = services;
  // Freight & Stalker samples stream when freight becomes reachable or active (openspec stream-gameplay-audio).
  const offPromote = [
    events.on('freight:restore' as never, (() => services.audioStreamer?.promote(FREIGHT_ENCOUNTER_SAMPLES)) as never),
    events.on('freight:sync' as never, (() => services.audioStreamer?.promote(FREIGHT_ENCOUNTER_SAMPLES)) as never),
  ];
  const preload = async (): Promise<void> => {
    // A direct Freight start can hit the shutter before idle decoding reaches Josh.
    if (!services.debugJump?.startsWith('freight_') || !services.voicePlayer) return;
    const dialogue = services.dialogue;
    await services.voicePlayer.loadLines([...dialogue.allLines()].filter(l => l.id.startsWith('freight_') || l.id.startsWith('pa_freight_')), 3);
  };
  // The hall's own announcements play; the station's background PA keeps out of it.
  const gates = { paFree: () => !freightOwnsPa(level.currentRoomId()) };
  if (!collisionWorld) {
    return { preload, gates, dispose: () => { for (const off of offPromote) off(); } };
  }

  const freightThrows = new FreightThrows(level, collisionWorld, physicsProps, events, interactions, camera);
  let freightCam: { at: THREE.Vector3; lookAt: THREE.Vector3; shake: number; fov: number | null } | null = null;
  let releaseFreightCam: (() => void) | null = null;
  let freightDeathOverlay: HTMLElement | null = null;
  let stalkerPurrLoop: ReturnType<AudioEngine['loop']> | null = null;

  let releaseFreightDead: (() => void) | null = null;
  const hideDeathOverlay = (): void => {
    if (freightDeathOverlay) {
      freightDeathOverlay.remove();
      freightDeathOverlay = null;
    }
    if (releaseFreightDead) {
      releaseFreightDead();
      releaseFreightDead = null;
    }
  };

  const showDeathOverlay = (): void => {
    hideDeathOverlay();
    releaseFreightDead = player.control.push(
      { move: 'locked', look: 'locked', weapons: false, interact: false, flashlight: false },
      'freight_dead',
    );
    hud.setFade(0.88, 0.45);
    const overlay = document.createElement('div');
    overlay.id = 'freight-death-overlay';
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:rgba(4,9,13,0.82);backdrop-filter:blur(4px);font-family:"Segoe UI",system-ui,sans-serif;color:#eef6fa;';
    overlay.innerHTML = `
      <div style="letter-spacing:0.28em;font-size:13px;color:#ff4c3b;text-transform:uppercase;">BIOMONITOR FLATLINE</div>
      <div style="font-size:38px;font-weight:700;letter-spacing:0.12em;">SIGNAL LOST</div>
      <div style="font-size:14px;color:#9eb5c2;margin-bottom:10px;">The Stalker tracked your sound in Freight Storage.</div>
      <div style="display:flex;gap:14px;">
        <button data-action="restart" style="padding:12px 24px;background:#1e3a46;border:1px solid #42e4f0;color:#eef8fc;font-size:14px;letter-spacing:0.08em;text-transform:uppercase;cursor:pointer;">Restart from Checkpoint</button>
        <button data-action="title" style="padding:12px 22px;background:rgba(20,30,38,0.85);border:1px solid #5c7582;color:#c2d4de;font-size:14px;letter-spacing:0.08em;text-transform:uppercase;cursor:pointer;">Return to Title</button>
      </div>
    `;
    overlay.querySelector('[data-action="restart"]')?.addEventListener('click', () => {
      hideDeathOverlay();
      game.restartFromCheckpoint();
      services.input?.requestLock();
    });
    overlay.querySelector('[data-action="title"]')?.addEventListener('click', () => {
      hideDeathOverlay();
      hud.setFade(0, 0.25);
      game.showTitle();
    });
    document.body.appendChild(overlay);
    freightDeathOverlay = overlay;
  };

  const stopIdleLoop = (): void => {
    stalkerPurrLoop?.stop(0.25);
    stalkerPurrLoop = null;
  };

  const releaseCam = (): void => {
    if (releaseFreightCam) {
      releaseFreightCam();
      releaseFreightCam = null;
    }
  };

  // Bound retained handles even during an indefinitely long hunt. The oldest transients have ended.
  const freightVoices: ReturnType<AudioEngine['play']>[] = [];
  const cancelFreight = (): void => {
    stopIdleLoop();
    for (const voice of freightVoices.splice(0)) voice.stop(0.04);
  };
  const offFreight = [
    events.on('freight:cancel', cancelFreight),
    events.on('freight:sound', (cue) => {
      if (game.mode !== 'playing' || !audio.hasSound(cue.sound)) return;
      // The direct sound, then its echo copies off the hall's own walls (ep02-freight-followups D6). A cue with no place
      // (a station-wide sound) plays at the player. One take for the hit and its copies, and each cue's own distance:
      // machinery from `FREIGHT_REF_DISTANCES`, the Stalker's `STALKER_REF_DISTANCE`, or the cue's `refDistance`
      // (ep02-freight-sound-and-escape D4).
      const takes = audio.variantCount(cue.sound);
      const variant = takes > 1 ? Math.floor(Math.random() * takes) : undefined;
      for (const p of freightCuePlays({ ...cue, listener: camera.position, ...(variant !== undefined ? { variant } : {}) })) {
        if (freightVoices.length >= 96) freightVoices.shift();
        freightVoices.push(audio.play(cue.sound, {
          bus: cue.sound.startsWith('freightJosh') ? 'voice' : 'sfx',
          ...(p.at ? { position: new THREE.Vector3(p.at.x, p.at.y, p.at.z) } : {}),
          reverb: p.reverb,
          gain: p.gain,
          ...(p.cutoff !== undefined ? { cutoff: p.cutoff } : {}),
          ...(p.delay !== undefined ? { delay: p.delay } : {}),
          ...(p.refDistance !== undefined ? { refDistance: p.refDistance } : {}),
          ...(p.variant !== undefined ? { variant: p.variant } : {}),
          ...(cue.rate !== undefined ? { rate: cue.rate * (p.rateScale ?? 1) } : {}),
          ...(cue.duration !== undefined ? { duration: cue.duration } : {}),
          ...(p.occlude !== undefined ? { occlude: p.occlude } : cue.occlude !== undefined ? { occlude: cue.occlude } : {}),
        }));
      }
    }),
    events.on('freight:power', ({ on }) => {
      level.setPower(on ? 'mains' : 'backup');
    }),
    events.on('freight:ambience', ({ preset }) => {
      services.ambience?.setOverride(preset);
    }),
    events.on('freight:stalker_pose', ({ active, at, quiet }) => {
      if (!active || quiet || game.mode !== 'playing') {
        if (stalkerPurrLoop) stopIdleLoop();
        return;
      }
      // Only its purr: the wet ooze bed sounded like a leak (ep02-audit-fixes D9).
      if (!stalkerPurrLoop && audio.hasSound('stalkerIdlePurr')) {
        stalkerPurrLoop = audio.loop('stalkerIdlePurr', {
          bus: 'sfx',
          position: new THREE.Vector3(at.x, at.y + 1.25, at.z),
          gain: STALKER_PURR_GAIN * 0.5,
          reverb: 0.88,
          occlude: false,
          refDistance: STALKER_REF_DISTANCE,
        });
      } else if (stalkerPurrLoop) {
        stalkerPurrLoop.setPosition?.(at.x, at.y + 1.25, at.z);
      }
    }),
    events.on('freight:camera', (dir) => {
      // Look only (the cabin reveal, ep02-freight-storage design 16): the player's own view, no movement.
      if (dir.active && dir.freeLook && !dir.lookAt) {
        if (!releaseFreightCam) {
          // The cabin reveal is lit by the catwalk's own lamps: his flashlight goes out and stays out until it ends.
          if (flashlight.on) {
            flashlight.on = false;
            events.emit('player:flashlight', { on: false });
          }
          releaseFreightCam = player.control.push(
            { move: 'locked', look: 'free', weapons: false, interact: false, flashlight: false },
            'freight_cutscene',
          );
        }
        freightCam = null;
      } else if (dir.active && dir.lookAt) {
        if (!releaseFreightCam) {
          releaseFreightCam = player.control.push(
            { move: 'locked', look: 'locked', weapons: false, interact: false, flashlight: true },
            'freight_cutscene',
          );
        }
        // No `at`: the camera stays where the player stands (their eye when the scene took it) and only turns.
        const at = dir.at
          ? new THREE.Vector3(dir.at.x, dir.at.y, dir.at.z)
          : freightCam?.at ?? new THREE.Vector3(player.body.x, player.body.y + PLAYER_TUNING.eyeHeight, player.body.z);
        freightCam = {
          at,
          lookAt: new THREE.Vector3(dir.lookAt.x, dir.lookAt.y, dir.lookAt.z),
          shake: dir.shake ?? 0,
          fov: dir.fov ?? null,
        };
      } else {
        freightCam = null;
        releaseCam();
      }
    }),
    events.on('freight:interlock_denied', () => {
      services.toasts?.show('Interlock active', 'Restore power & park the hoist first');
    }),
    // The shutters are up on the Stalker a metre away: his view jolts back, his aim stays (freight-reveal-startle D3).
    events.on('freight:startle', () => player.startle()),
    events.on('freight:catch_finish', () => {
      stopIdleLoop();
      releaseCam();
      freightCam = null;
      showDeathOverlay();
    }),
    events.on('game:restarted', () => {
      hideDeathOverlay();
      stopIdleLoop();
      events.emit('freight:sync', {});
    }),
    events.on('level:reset', () => {
      hideDeathOverlay();
      stopIdleLoop();
    }),
  ];

  return {
    preload,
    physics: (dt) => {
      const input = services.input;
      if (!input) return;
      freightThrows.update(dt, player.alive && player.control.state.interact && (input.locked || input.controllerActive) && input.wasPressed('fire'), input.isDown('fire'));
    },
    propImpact: (impact) => freightThrows.impact(impact),
    view: (frame) => {
      if (!freightCam || frame.flying) return;
      const dx = freightCam.lookAt.x - freightCam.at.x;
      const dy = freightCam.lookAt.y - freightCam.at.y;
      const dz = freightCam.lookAt.z - freightCam.at.z;
      const horiz = Math.hypot(dx, dz);
      const targetYaw = Math.atan2(-dx, -dz);
      const targetPitch = Math.max(-1.4, Math.min(1.4, Math.atan2(dy, Math.max(1e-4, horiz))));
      const blend = Math.min(1, 1 - Math.exp(-8 * Math.max(frame.dt, 1 / 60)));
      const dyaw = ((targetYaw - player.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      player.yaw += dyaw * blend;
      player.pitch += (targetPitch - player.pitch) * blend;
      player.body.x += (freightCam.at.x - player.body.x) * blend;
      player.body.z += (freightCam.at.z - player.body.z) * blend;
      player.body.y += (freightCam.at.y - PLAYER_TUNING.eyeHeight - player.body.y) * blend;
      const shake = freightCam.shake > 0 && !settings.get().reducedMotion ? freightCam.shake : 0;
      const jx = shake ? (Math.sin(frame.time * 57) * 0.6 + Math.cos(frame.time * 91) * 0.4) * shake : 0;
      const jy = shake ? (Math.cos(frame.time * 63) * 0.6 + Math.sin(frame.time * 83) * 0.4) * shake : 0;
      camera.position.set(player.body.x + jx, player.body.y + PLAYER_TUNING.eyeHeight + jy, player.body.z);
      camera.rotation.set(player.pitch + jy * 0.8, player.yaw + jx * 0.8, jx * 0.6);
      return freightCam.fov !== null ? { fov: freightCam.fov } : undefined;
    },
    gates: { ...gates, sidearm: () => !freightThrows.blocksWeapon },
    menuButtons: () => (freightDeathOverlay ? Array.from(freightDeathOverlay.querySelectorAll('button')) : null),
    dispose: () => {
      hideDeathOverlay();
      cancelFreight();
      releaseCam();
      freightCam = null;
      for (const off of offFreight) off();
      for (const off of offPromote) off();
      freightThrows.dispose();
    },
  };
}

