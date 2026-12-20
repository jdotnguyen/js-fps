import type { SessionHooks, SessionModuleBody, SessionServices, SessionStart } from '../../episodeSession.ts';
import { objectivePosition, storyVisit, upperVisit, type Visit } from '../../../game/upperDeck.ts';
import { wireUpperDeck, WATCH_MODELS } from './upperDeck.ts';

/** Per-load state, including Continue on a URL that still names an earlier debug jump. */
export function create(start: SessionStart): SessionModuleBody {
  const saved = start.flags?.ud_visit;
  const jump = start.jump ?? (start.launch.autoLoad && new URLSearchParams(start.search).has('rifle') ? 'ud_armfight' : null);
  const visit = upperVisit(start.levelId, start.launch.debug.enabled, typeof saved === 'string' ? saved : jump);
  if (!visit) throw new Error('An Upper Deck session needs an Upper Deck visit');
  const story = storyVisit(visit);
  if (visit !== 'ud_armfight') start.events.emit('upper:visit', { active: true });
  return {
    models: story ? ['priya', 'heins', ...WATCH_MODELS, 'priya_arm', 'priya_chest', 'priya_head'] : ['priya'],
    profiles: visit === 'ud_bunks' ? [] : story ? ['priya', 'heins'] : ['priya'],
    noRevives: story,
    wire: services => wire(services, visit),
  };
}

type Services = Pick<SessionServices, 'events' | 'level' | 'game' | 'camera' | 'interactions' | 'player' | 'npcs' | 'speech' |
  'sceneEnemies' | 'score' | 'viewmodel' | 'rifleModel' | 'enemies' | 'toasts' | 'audio' | 'hud' | 'prepareCredits' |
  'ending' | 'voicePlayer' | 'dialogue'>;

function wire(s: Services, visit: Visit): SessionHooks {
  const { events, level, game, camera, interactions, player, audio, hud } = s;
  const artReview = visit !== 'ud_armfight' && !storyVisit(visit);
  let upper: ReturnType<typeof wireUpperDeck> | undefined;
  const offSay = events.on('armfight:say', ({ id, at }) => void s.speech?.say(id, { at }));
  const offDone = events.on('armfight:done', () => { game.flags.ep04_armfight_done = true; });

  return {
    gates: {
      squad: () => level.source.rooms.some(r => r.id === 'U14') ? 'hidden' : 'with',
      sidearm: () => !artReview && level.currentRoomId() !== 'U10',
      tutorials: () => !(game.flags.ud_split && !game.flags.ud_defeated),
      markers: () => !(level.currentRoomId() === 'U10' && player.body.z > 8.8),
    },
    objectivePosition,
    scenesReady() {
      upper = wireUpperDeck({
        level, visit, game, events, interactions, player, npcs: s.npcs!, speech: s.speech!, enemies: s.sceneEnemies,
        toast: (title, detail) => s.toasts?.show(title, detail),
        camera,
        score: cue => s.score.cue('upperDeck', cue),
        rifleModel: s.rifleModel,
        equipRifles() {
          if (s.viewmodel!.owns('rifle')) return;
          game.flags['weapon:rifle'] = true;
          events.emit('weapon:given' as never, { weapon: 'rifle' } as never);
          s.viewmodel!.equip('rifle');
        },
        guardBones: id => s.enemies?.director.list.find(e => e.id === id)?.body.bones,
        assistGuard: (id, amount) => { s.enemies?.director.list.find(e => e.id === id && e.alive)?.body.hurt('torso', amount); },
        giveAmmo: amount => s.viewmodel!.addReserve('rifle', amount),
        ensureAmmo(weapon, minimum) {
          const { loaded, reserve } = s.viewmodel!.ammoOf(weapon);
          if (loaded + reserve < minimum) s.viewmodel!.addReserve(weapon, minimum - loaded - reserve);
        },
        prepareCredits: s.prepareCredits,
        ending: s.ending,
        fade: (value, duration) => hud.setFade(value, duration),
        sound: (name, position, gain = 1, rate = 1) => {
          const cue = audio.hasSound(name) ? name : audio.hasSound('metalKnock') ? 'metalKnock' : null;
          if (cue) audio.play(cue, { bus: 'sfx', position, gain, rate, refDistance: 5, reverb: 0.32 });
        },
      });
      s.score.load('upperDeck');
    },
    async preload() {
      await s.voicePlayer!.loadLines(s.dialogue.allLines().filter(l => l.id.startsWith('ud_') || l.id.startsWith('armfight_priya_')), 3);
    },
    beforeGame: () => upper?.placeOnEntry(),
    update: dt => upper?.update(dt),
    warmProp: () => upper?.warmProp,
    debug: () => ({ upper }),
    dispose() {
      offSay();
      offDone();
      upper?.dispose();
    },
  };
}
