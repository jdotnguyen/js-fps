import type { SessionHooks, SessionServices } from '../../episodeSession.ts';
import { validate } from '../../../core/validate.ts';
import { OverheardDirector } from '../../../ai/overheard.ts';
import { ConversationMurmur } from '../../../audio/murmur.ts';
import { COMMONS_OPEN_FLAG, CommonsSounds } from '../../../audio/commonsSounds.ts';
import { COOK_BREW_TUNING, CookBrew } from '../../../ai/cookBrew.ts';
import { commonsStage, restoreCommons } from '../../../game/commonsStage.ts';
import { GrowHall } from '../../../game/growHall.ts';
import { setCommonsLunch } from '../../../world/commonsLunch.ts';
import commonsDepartures from '../../../data/episodes/ep01/commonsDepartures.json' with { type: 'json' };
import overheardJson from '../../../data/episodes/ep01/overheard.json' with { type: 'json' };
import { validateOverheard } from '../../../data/types/overheard.ts';
import { voiceAudibility } from '../../../audio/occlusion.ts';
import { wireTagDesks } from '../../../world/setpieces/tagDesks.ts';
import { land, prepareLanding } from './landing.ts';

const overheardData = validate(validateOverheard, overheardJson, 'data/episodes/ep01/overheard.json');
export const ambientRoom = overheardData.room;
export const stage = 'speech';

type Services = Pick<SessionServices, 'game' | 'level' | 'audio' | 'events' | 'camera' | 'speech' | 'voicePlayer' |
  'npcs' | 'dialogue' | 'sequences' | 'say' | 'freeControl' | 'hud' | 'player' | 'squad'>;

export function wire(s: Services): SessionHooks {
  const { level, game, audio, events, camera, dialogue, freeControl, say } = s;
  const npcs = s.npcs!, speech = s.speech!, voicePlayer = s.voicePlayer!;
  let cookBrew: CookBrew | null = null;
  let tagDesks: ReturnType<typeof wireTagDesks> | undefined;
  /** A line is audible or a Commons pair is saying an exchange. */
  const commonsTalk = (): boolean => speech.speaking() !== null || overheard.current !== null;
  /** The intro is over, so the Commons is Jay's to walk round. */
  const commonsOpen = (): boolean => !!game.flags[COMMONS_OPEN_FLAG];
  // Live departures wait for an occluded view. A load or jump starts with the room already settled.
  let breakfast: number | null = null;
  const commonsQuiet = (): boolean => breakfast === 3 || !!game.flags.drop_started;
  const syncCommons = (instant = false): void => {
    const stage = commonsStage(game.flags);
    if (stage === breakfast && !instant) return;
    for (let i = instant ? 0 : breakfast ?? 0; i < stage; i++) {
      for (const npc of commonsDepartures[i]!) {
        void npcs.command('despawn', { npc, whenUnseen: !instant });
      }
    }
    if (stage === 3) cookBrew?.interrupt(COOK_BREW_TUNING.npc);
    if (instant) level.setFlagSource(() => game.flags);
    setCommonsLunch(level, stage === 3);
    breakfast = stage;
  };
  // The Grow Hall pair can leave their posts after the catch screen, between exchanges.
  const growHall = level.anchor('hydro_log') ? new GrowHall() : null;
  if (growHall) {
    events.on('hydro:inspect', ({ focus }) => growHall.inspect(npcs.actor('botanist_2', false), focus));
    events.on('level:reset', () => growHall.reset());
  }

  // The voiced station pairs/groups and solo ambient speakers (in-world-audio: Multi-room overheard).
  npcs.keepInPlace(
    overheardData.exchanges.map((x) => x.chat).filter((c): c is string => c !== undefined),
    chat => !game.flags['drop_started'] && (chat !== 'hydro_grow' || !!growHall?.gathered ||
      overheard.speakingChat === chat || !!s.sequences?.runningIn('R12b')),
  );
  const overheard = new OverheardDirector(overheardData, {
    say: (id, channel) => void say(id, { channel }),
    stop: (id) => speech.stop(id),
    ready: (id) => voicePlayer.hasRecorded(dialogue.line(id)),
    flag: (name) => !!game.flags[name],
    setFlag: (name) => void (game.flags[name] = true),
    playerRoom: () => level.roomAt(camera.position)?.data.id ?? null,
    freeControl,
    sceneRunning: (room) => s.sequences?.runningIn(room) ?? false,
    higherSpeech: () => speech.speaking() !== null,
    pair: (chat) => {
      const g = npcs.chatGroup(chat);
      return g ? { distance: g.position.distanceTo(camera.position), free: g.free } : null;
    },
    solo: (npcId) => {
      const actor = npcs.soloSpeaker(npcId);
      return actor ? { distance: actor.position.distanceTo(camera.position), free: actor.free } : null;
    },
    suspend: (chat, on) => npcs.suspendChat(chat, on),
  });
  events.on('speech:ended', (e) => overheard.lineOver(e.id, e.reason));
  events.on('speech:dropped', (e) => overheard.lineOver(e.id, 'dropped'));
  events.on('game:restarted', () => overheard.reset());

  // The other Commons conversations, and the pairs between exchanges (in-world-audio: Conversation murmur).
  const murmur = new ConversationMurmur(audio, (at) => (level ? voiceAudibility(level.voicePath(at, camera.position)).gain : 1));
  // The room itself (in-world-audio: Chairs scrape, Cups and cutlery, Kitchen sounds, Bram makes a brew).
  const commonsSounds = new CommonsSounds(audio, { room: overheardData.room, counter: level.anchor('counter')?.pos ?? null });
  npcs.watchSpots((_, spot) => commonsSounds.chair(spot));
  const cookStand = level.anchor('cook_stand');
  const cookCoffee = level.anchor('cook_coffee');
  const machine = level.anchor('coffee_machine')?.pos;
  if (cookStand && cookCoffee && machine) {
    cookBrew = new CookBrew(
      {
        cook: npcs.routineBody(COOK_BREW_TUNING.npc),
        introOver: commonsOpen,
        over: commonsQuiet,
        playerFree: () => level.roomAt(camera.position)?.data.id === overheardData.room && freeControl(),
        talking: commonsTalk,
        sceneRunning: () => s.sequences?.runningIn(overheardData.room) ?? false,
        soundReady: () => audio.hasSample('coffeeBrew'),
        playSound: () => audio.play('coffeeBrew', { bus: 'sfx', position: machine, ...COOK_BREW_TUNING.sound }),
      },
      cookStand,
      cookCoffee,
    );
    npcs.onScripted((id) => cookBrew?.interrupt(id));
  }
  events.on('game:restarted', () => {
    commonsSounds.reset();
    cookBrew?.reset();
    // The quiet restore sequence reads the reconciled flags when it replays.
    restoreCommons(game.flags);
  });
  // A new game or a title load puts the level back without a death restart.
  events.on('level:reset', () => {
    breakfast = null;
    overheard.reset();
    murmur.reset();
    commonsSounds.reset();
    cookBrew?.reset();
  });
  events.on('game:mode', ({ mode }) => {
    murmur.setMode(mode);
    if (mode === 'title') {
      commonsSounds.reset();
      cookBrew?.reset();
    }
  });

  return {
    scenesReady() {
      tagDesks = wireTagDesks(level, npcs, events);
    },
    sequencesReady() {
      events.on('game:restarted', () => syncCommons(true));
    },
    beforeJump: (jump) => prepareLanding(s, jump, syncCommons),
    afterJump: jump => land(s, jump),
    beforeActors(dt) {
      syncCommons();
      growHall?.update(dt, level.currentRoomId() === 'R12b', !!game.flags.round_hydro_done);
      tagDesks?.update(dt, game.flags, camera.position);
    },
    afterActors: () => tagDesks?.afterActors(),
    beforePa: dt => overheard.update(dt),
    talking: () => overheard.current !== null,
    afterPa(dt) {
      murmur.update(npcs.conversations(), overheard.speakingChat, !!game.flags['drop_started']);
      cookBrew?.update(dt);
      commonsSounds.update(dt, {
        listener: camera.position,
        over: commonsQuiet(),
        talking: commonsTalk(),
        seats: npcs.seated(overheardData.room, 'sit_chair'),
        introOver: commonsOpen(),
        cookAtStation: cookBrew?.atStation() ?? false,
        sceneRunning: s.sequences?.runningIn(overheardData.room) ?? false,
      });
    },
    dispose() {
      tagDesks?.dispose();
      murmur.dispose();
      commonsSounds.reset();
      cookBrew?.reset();
    },
  };
}
