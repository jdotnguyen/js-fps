import * as THREE from 'three';
import type { SessionHooks, SessionServices } from '../../episodeSession.ts';
import { wireStairwellChase, wireStairwellObjectives } from './stairwellWiring.ts';
import { conservatoryRestoreForCheckpoint } from './conservatoryWiring.ts';
import { signalsRestoreForCheckpoint, wireStairwellCheckpoints, stairwellJumpCheckpoint, stairwellRestoreForCheckpoint } from './stairwellCheckpoints.ts';
import { reached } from '../../stairwellOrder.ts';
import { StairwellDesk, DESK_FEED_ID } from '../../stairwellDesk.ts';
import { StairwellEncounter } from '../../stairwellEncounter.ts';
import { PressureLock } from '../../pressureLock.ts';
import { STAIRWELL_ENCOUNTER_SAMPLES } from '../../audioSamplePlan.ts';

type Services = Pick<SessionServices, 'events' | 'audio' | 'settings' | 'game' | 'level' | 'hud' | 'player' | 'squad' | 'npcs' |
  'speech' | 'input' | 'cameraFeeds' | 'playerBody' | 'toasts' | 'interactions' | 'tutorialBlocking' | 'dialogue' | 'resetController' | 'audioStreamer'>;

export function wire(s: Services): SessionHooks {
  const { events, audio, settings, game, level, hud, player, cameraFeeds, interactions } = s;
  const cleanups: Array<() => void> = [];
  let stalkerDeathOverlay: HTMLElement | null = null;
  let maintainStairwellBrace: (() => void) | null = null;
  cleanups.push(events.on('stairwell:state', () => s.audioStreamer?.promote(STAIRWELL_ENCOUNTER_SAMPLES)));
  const offStairwell = wireStairwellChase({
    events,
    audio,
    isPlaying: () => game.mode === 'playing',
    reducedFlashing: () => settings.get().reducedFlashing,
    sayLine: (lineId) => void s.speech?.say(lineId),
    stopLine: (lineId) => s.speech?.stop(lineId),
    onFall: () => showStalkerDeath('You fell through the broken stairs.'),
    aim: (target) => s.squad?.setAim(['engineer'], () => target),
    cover: (target) => {
      s.squad?.setAim(['engineer'], target ? () => target : null);
      s.squad?.scriptedFire({ ids: ['engineer'], ...(target ? { target, bursts: 1, positional: true, boost: 1.6 } : { bursts: 0 }) });
    },
    // The Stalker reached Okafor (ep03-stairwell-overhaul D5): the view whips round onto it, then the death screen.
    onCaught: (at) => {
      showStalkerDeath('The Stalker ran you down in the Main Stairwell.', new THREE.Vector3(at.x, at.y, at.z));
    },
    // Giles leads the climb, then leans over the broken flight before stepping clear of the pressure lock.
    lead: {
      set: (on) => void s.npcs?.setLead('giles', on),
      move: (m) => s.npcs?.leadMove('giles', m.track, m.speed, m.watch, m.instant),
      body: () => s.npcs?.actor('giles', false)?.body,
      hold: (pose) => { maintainStairwellBrace = pose; },
    },
    openExit: () => level.setDoor('D_S01_S02', 'open'),
    // The bulkhead's hits through the floor (D7): the player's own shake, none with reduced motion.
    rumble: (amount, seconds) => player.rumble(amount, seconds),
  });
  cleanups.push(offStairwell);
  // The garden's north door is available for the whole sanctuary walk.
  cleanups.push(events.on('door:unlock', ({ id }) => level.unlock(id, 'script')));
  // The level's checkpoints save when reached, and a death restart or a load puts the stairwell chase, the Conservatory
  // and the relay as the checkpoint had them (ep03-conservatory-overhaul D13). The cast is put back first: a restore may
  // give Giles a scripted mode of his own, which the cast's reset would end (ep03-conservatory-blackout D9).
  cleanups.push(
    wireStairwellCheckpoints({
      events,
      flags: () => game.flags,
      rearmTrigger: (id) => void level.rearmTrigger(id, { afterRelocation: true }),
      placeAtCheckpoint: (id) => {
        const spot = level.checkpointSpot(id);
        if (spot) player.placeAtEye(spot.position, spot.yaw);
      },
    }),
  );

  let releaseStalkerDead: (() => void) | null = null;

  const hideStalkerDeath = (): void => {
    if (stalkerDeathOverlay) {
      stalkerDeathOverlay.remove();
      stalkerDeathOverlay = null;
    }
    if (releaseStalkerDead) {
      releaseStalkerDead();
      releaseStalkerDead = null;
    }
  };

  /** Episode 3's death screen for a catch or a fall: `message` says where; `face` turns the view onto it first. */
  const showStalkerDeath = (message: string, face?: THREE.Vector3): void => {
    hideStalkerDeath();
    releaseStalkerDead = player.control.push(
      { move: 'locked', look: 'locked', weapons: false, interact: false, flashlight: false },
      'stalker_dead',
    );
    if (face) player.lookAt(face, { duration: settings.get().reducedMotion ? 0.6 : 0.18, weight: 1 });
    document.exitPointerLock?.();
    hud.setFade(0.88, 0.45);
    const overlay = document.createElement('div');
    overlay.id = 'stalker-death-overlay';
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:rgba(4,9,13,0.82);backdrop-filter:blur(4px);font-family:"Segoe UI",system-ui,sans-serif;color:#eef6fa;';
    overlay.innerHTML = `
      <div style="letter-spacing:0.28em;font-size:13px;color:#ff4c3b;text-transform:uppercase;">BIOMONITOR FLATLINE</div>
      <div style="font-size:38px;font-weight:700;letter-spacing:0.12em;">SIGNAL LOST</div>
      <div data-role="message" style="font-size:14px;color:#9eb5c2;margin-bottom:10px;"></div>
      <div style="display:flex;gap:14px;">
        <button data-action="restart" style="padding:12px 24px;background:#1e3a46;border:1px solid #42e4f0;color:#eef8fc;font-size:14px;letter-spacing:0.08em;text-transform:uppercase;cursor:pointer;">Restart from Checkpoint</button>
        <button data-action="title" style="padding:12px 22px;background:rgba(20,30,38,0.85);border:1px solid #5c7582;color:#c2d4de;font-size:14px;letter-spacing:0.08em;text-transform:uppercase;cursor:pointer;">Return to Title</button>
      </div>
    `;
    overlay.querySelector('[data-role="message"]')!.textContent = message;
    overlay.querySelector('[data-action="restart"]')?.addEventListener('click', () => {
      hideStalkerDeath();
      game.restartFromCheckpoint();
      s.input?.requestLock();
    });
    overlay.querySelector('[data-action="title"]')?.addEventListener('click', () => {
      hideStalkerDeath();
      hud.setFade(0, 0.25);
      game.showTitle();
    });
    document.body.appendChild(overlay);
    stalkerDeathOverlay = overlay;
    document.exitPointerLock?.();
  };
  // A restart, a load or the title takes the screen away.
  cleanups.push(events.on('game:restarted', () => hideStalkerDeath()), events.on('level:reset', hideStalkerDeath), hideStalkerDeath);

  const stairwellDesk = cameraFeeds
    ? new StairwellDesk({
        events,
        root: level.group,
        feeds: cameraFeeds,
        player,
        onKey: () => audio.play('intercomClick', { gain: 0.35 }),
        reducedMotion: () => settings.get().reducedMotion,
        playing: () => game.mode === 'playing' && !game.flying && !s.tutorialBlocking,
        keys: globalThis,
      })
    : null;
  const pressureLock = new PressureLock({
    events, level,
    flags: () => game.flags,
    operator: () => s.playerBody?.humanoid,
    light: (on) => s.squad?.setFlashlight(['engineer'], on),
    giles: () => s.npcs?.actor('giles', false) ?? null,
    toast: (title, detail) => s.toasts?.show(title, detail),
    press: () => {
      const release = player.control.push({ move: 'locked', look: 'clamped', weapons: false, interact: false }, 'pressure_lock');
      void player.walkTo(new THREE.Vector3(3.42, 32, -7.34), 2.65);
      player.frameView(new THREE.Vector3(2.72, 33.17, -7.41), { duration: 0.47, give: 10 });
      return () => {
        player.cancelWalk();
        player.frameView(null);
        release();
      };
    },
  });
  // A manual save can put Okafor inside a leaf which the Deck 9 restore is about to shut.
  const offLanding = events.on('game:restarted', ({ checkpoint }) => {
    if (checkpoint !== 'cp_stairwell_top' || player.body.z > -5.6) return;
    const spot = level.checkpointSpot(checkpoint);
    if (spot) player.placeAtEye(spot.position, spot.yaw);
  });
  cleanups.push(offLanding, () => pressureLock.dispose());
  let stairwellEncounter: StairwellEncounter | undefined;
  if (stairwellDesk) {
    stairwellEncounter = new StairwellEncounter({
      events,
      root: level.group,
      liftCar: stairwellDesk.liftCar,
      operator: () => s.playerBody?.humanoid,
      hasPicture: () => {
        const feed = cameraFeeds?.get(DESK_FEED_ID);
        return !!feed && feed.state === 'live' && feed.hasFrame && feed.meshes.length > 0;
      },
      losePicture: () => cameraFeeds?.apply(DESK_FEED_ID, { state: 'static', label: 'SIGNAL LOST', fullscreen: false, from: null, lookAt: null }),
      say: (id) => {
        if (!s.dialogue.hasLine(id)) return;
        if (s.dialogue.line(id).speaker === 'engineer') {
          events.emit('voice:project', { npc: 'giles', at: 5, clear: true });
          void s.speech?.say(id, { at: () => s.npcs?.head('giles') ?? null });
        } else void s.speech?.say(id);
      },
      toast: (title, detail) => s.toasts?.show(title, detail),
      light: (on) => s.squad?.setFlashlight(['engineer'], on),
      giles: () => s.npcs?.actor('giles', false) ?? undefined,
      onSeated: () => hud.setOperatePrompt(null),
      faceDoor: () => {
        if (!settings.get().reducedMotion) player.lookAt(new THREE.Vector3(-5.7, 1.35, -1.6), { duration: 0.72, weight: 0.95 });
      },
      beginPull: () => {
        const release = player.control.push({ move: 'locked', look: 'clamped', weapons: false, interact: false }, 'stairwell_lock');
        void player.walkTo(new THREE.Vector3(-5.05, 0, -2.64), 2.7);
        player.frameView(new THREE.Vector3(-5.57, 1.15, -2.64), { duration: 0.44, give: 12 });
        hud.setOperatePrompt(s.input?.controllerActive ? '[B]  Cancel' : '[Backspace]  Cancel');
        return () => {
          player.cancelWalk();
          player.frameView(null);
          hud.setOperatePrompt(null);
          release();
        };
      },
    });
    const offWheel = interactions.add(stairwellEncounter.interactable());
    const cancelPull = (e: KeyboardEvent): void => {
      if (e.code === 'Backspace' && !e.repeat && game.mode === 'playing' && !s.tutorialBlocking) stairwellEncounter?.cancel();
    };
    window.addEventListener('keydown', cancelPull);
    const offDesk = interactions.add(stairwellDesk.interactable());
    const offPrompt = events.on('stairwell:camera', ({ channel }) => {
      document.querySelector<HTMLElement>('#interact')!.classList.toggle('camera-desk', channel !== null);
      if (channel === null) s.resetController();
      const controls = s.input?.controllerActive ? 'D-pad  Switch    [B]  Back' : '[A/D] or wheel  Switch    [E]  Back';
      hud.setOperatePrompt(channel === null ? null : `CAM 0${channel}    ${controls}`);
    });
    const wheel = (e: WheelEvent): void => {
      if (stairwellDesk.active && game.mode === 'playing' && e.deltaY) stairwellDesk.cycle(e.deltaY > 0 ? 1 : -1);
    };
    window.addEventListener('wheel', wheel);
    cleanups.push(() => {
      window.removeEventListener('keydown', cancelPull);
      offWheel();
      stairwellEncounter?.dispose();
      offDesk();
      stairwellDesk.dispose();
      offPrompt();
      window.removeEventListener('wheel', wheel);
    });
  }

  return {
    beforeGuidance() {
      cleanups.push(wireStairwellObjectives(events, () => game.flags));
    },
    beforeActors(dt) {
      stairwellEncounter?.update(dt);
      pressureLock.update(dt, player.body);
      maintainStairwellBrace?.();
    },
    controller(frame) {
      if (frame.pressed.has('B') && stairwellEncounter?.cancel()) return true;
      return !!stairwellDesk?.active && stairwellDesk.controller(frame);
    },
    ownsPointer: () => stalkerDeathOverlay !== null,
    afterJump(jump) {
      if (jump === 'stairwell_climb') events.emit('stairwell:restore', { state: 'chase', stalkerDeck: 3 });
      // A jump on Episode 3's stairwell level counts its checkpoint as reached, so a death restarts there. Past the
      // stairs the chase is over: left running, it would end later on and pull Giles out of the service gallery.
      const jumpCheckpoint = stairwellJumpCheckpoint(jump);
      if (jumpCheckpoint && jump !== 'stairwell_climb') events.emit('stairwell:restore', stairwellRestoreForCheckpoint(jumpCheckpoint.id));
      if (jumpCheckpoint) pressureLock.restore(jumpCheckpoint.id);
      if (jump === 'relay_post_flood') events.emit('relay:restore', { state: 'relay_ready' });
      // Past the dome: its scene is over, and the Signals wing is as that checkpoint has it.
      if (jumpCheckpoint && reached(jumpCheckpoint.id, 'cp_conservatory_entry')) events.emit('conservatory:restore', conservatoryRestoreForCheckpoint(jumpCheckpoint.id));
      if (jumpCheckpoint) events.emit('signals:restore', signalsRestoreForCheckpoint(jumpCheckpoint.id));
      if (jumpCheckpoint) events.emit('checkpoint:reached', jumpCheckpoint);
      s.squad?.requestPlacement();
    },
    dispose() {
      for (const off of cleanups) off();
    },
  };
}
