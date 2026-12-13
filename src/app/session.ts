import * as THREE from 'three';
import { sessions } from '#episode-world';
import { ENEMY_VARIANT_IDS, type EnemyVariantId } from '../ai/enemyData.ts';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Action, Keymap } from '../data/types/keymap.ts';
import type { DifficultyId, DifficultyTable } from '../data/types/difficulty.ts';
import type { ItemTable } from '../data/types/items.ts';
import type { UiText } from '../data/types/uiText.ts';
import type { ScoreTable } from '../data/types/scores.ts';
import killsJson from '../data/kills.json';
import { validateKillTable } from '../data/types/kills.ts';
import { posesJson } from '../data/poseFiles.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { BodyModelLibrary, residentModelIds, streamedModelIds, validateBodyModelTable } from '../actors/bodyModelLibrary.ts';
import { checkObjectiveIdsUnique, objectivesValidator, type ObjectiveTable } from '../data/types/objectives.ts';
import { createDebugTools, type DebugTools } from '../core/debug.ts';
import { EventBus } from '../core/events.ts';
import { FreeCamera } from '../core/freeCamera.ts';
import { Input } from '../core/input.ts';
import { EMPTY_GAMEPAD, GamepadNavigation, gamepadUsed, XBOX_ACTIONS, type GamepadInput } from '../core/gamepad.ts';
import { Loop } from '../core/loop.ts';
import type { MemProbe } from '../core/memProbe.ts';
import { Rng } from '../core/rng.ts';
import type { Settings, SettingsStore } from '../core/settings.ts';
import { persistentStore } from '../core/storage.ts';
import { validate } from '../core/validate.ts';
import { yieldFrame } from '../core/yieldFrame.ts';
import { assetsSettled } from '../core/pendingAssets.ts';
import type { SoundName } from '../audio/sounds.ts';
import { STALKER_PURR_GAIN, STALKER_REF_DISTANCE } from '../audio/stalkerAudio.ts';
import { wireStairwellChase, wireStairwellObjectives } from './stairwellWiring.ts';
import { wireConservatory, conservatoryRestoreForCheckpoint, CONSERVATORY_JUMP_RESTORES } from './conservatoryWiring.ts';
import { signalsRestoreForCheckpoint, wireStairwellCheckpoints, stairwellJumpCheckpoint, stairwellRestoreForCheckpoint } from './stairwellCheckpoints.ts';
import { reached } from './stairwellOrder.ts';
import { wireRelayClimax } from './relayClimaxWiring.ts';
import { setHandedItem } from '../ai/carriedProps.ts';
import { wireSignalsWing, type SignalsWiring } from './signalsWiring.ts';
import { WoundScene } from './woundScene.ts';
import { freightCuePlays, freightOwnsPa } from '../world/setpieces/freight/freightCue.ts';
import { createRenderer, tierPixelRatio } from '../render/renderer.ts';
import { frameTargetMs, RenderScale } from '../render/dynamicResolution.ts';
import { GpuTimer, type TimerGl } from '../render/gpuTimer.ts';
import { compileForPlay, warmShadowPass } from '../render/warm.ts';
import { WarmBodies } from '../actors/warmBodies.ts';
import { BodyModelRange } from './bodyModelRange.ts';
import { warmSteps } from './bodyModelStreamer.ts';
import { BodyStreaming } from './bodyStreaming.ts';
import {
  AudioSamplePlan,
  CHEM_ENCOUNTER_SAMPLES,
  CONSERVATORY_ENCOUNTER_SAMPLES,
  FREIGHT_ENCOUNTER_SAMPLES,
  STAIRWELL_ENCOUNTER_SAMPLES,
  TERMINAL_MENU_SAMPLES,
  resolveSandboxAudio,
  type AudioPlanState,
} from './audioSamplePlan.ts';
import { AudioSampleStreamer } from './audioSampleStreamer.ts';
import { ProgramWatch, programWarning } from '../render/programWatch.ts';
import { createMaterialsAsync, disposeMaterials, textureSizeFor, type Materials } from '../render/materials.ts';
import { collectTextures } from '../render/textures.ts';
import { VisorBlood } from '../render/visorBlood.ts';
import { HitMarks } from '../render/hitMarks.ts';
import { createPost, loadHitMarkAtlas, setHitMarks, type Post } from '../render/post.ts';
import type { RoomCaptures } from '../render/roomCaptures.ts';
import { anisotropyFor, clampTier, materialTextureUnits, RENDER_TIERS, type GpuLimits, type RenderTier } from '../render/tiers.ts';
import { applyAnisotropy, clearTrackedAnisotropy, currentAnisotropy, setAnisotropy } from '../render/anisotropy.ts';
import { setCharacterShadowDistance, type FootstepEvent } from '../actors/humanoid.ts';
import { Flashlight } from '../render/flashlight.ts';
import { beamProbe } from '../render/flashlightRange.ts';
import { LIGHT_PATTERNS } from '../render/lights.ts';
import { CameraFeeds } from '../render/cameraFeed.ts';
import { createFeedGl, type FeedGl } from '../render/cameraFeedGl.ts';
import { disposeSeabedCache, preloadSeabed } from '../render/fx/seabed.ts';
import { disposeSubModelCache, preloadSubModel } from '../render/fx/subModel.ts';
import { Pacers } from './pacers.ts';
import { JUGGERNAUT_HIDE_ANCHOR, JUGGERNAUT_REVEAL_ANCHOR, loadJuggernaut, type Juggernaut } from '../render/fx/juggernaut.ts';
import type { DemoRoom } from '../world/demoRoom.ts';
import type { Level } from '../world/level.ts';
import type { KitRegistry } from '../world/registry.ts';
import { disposeMergeCaches } from '../world/kit/merge.ts';
import { WaterSystem } from '../render/water/system.ts';
import { WaterSplashes } from '../render/water/splashes.ts';
import { Sparks } from '../render/fx/sparks.ts';
import { DebrisBurst } from '../render/fx/debrisBurst.ts';
import { WaterDisturbances, type SplashEvent, type StepKind } from '../world/waterDisturbances.ts';
import { lightBudgetOf, type World } from '../world/world.ts';
import type { DemoRoomAudio } from '../world/demoRoomAudio.ts';
import { AMBIENCE_PRESETS, AmbienceDirector, type StationPhase } from '../audio/ambience.ts';
import { DoorAudio } from '../audio/doorAudio.ts';
import { playFlashlightClick } from '../audio/flashlightClick.ts';
import type { AudioEngine } from '../audio/engine.ts';
import { CasingAudio, ejectOnWeaponEvents } from '../audio/casings.ts';
import { playPickupSounds } from '../audio/pickupSounds.ts';
import { ImpactAudio } from '../audio/impacts.ts';
import { wireSquadShots } from './squadShots.ts';
import { wireSquadHurtAudio } from './squadHurtAudio.ts';
import { SquadMuzzleLight } from '../render/squadMuzzleLight.ts';
import { FootstepAudio } from '../audio/footsteps.ts';
import { StageTimer } from './stageTimer.ts';
import { levelFileLoader } from './levelFiles.ts';
import { buildStationWorld, createStationScene, prepareStationAssets, type StationAssets, type WorldBundle } from './worldBundle.ts';
import { cachedGpuLimits, gpuKey } from '../render/gpuProbe.ts';
import type { LevelData } from '../data/types/level.ts';
import { ITEMS } from './titlePrepare.ts';
import type { TitlePreload } from './titlePreload.ts';
import { TransitRideController } from '../game/transitRide.ts';
import type { MenuMusic } from '../audio/menuMusic.ts';
import { PropAudioController } from '../audio/propAudio.ts';
import { slamKick } from './slamKick.ts';
import { EARSHOT_LEVEL, throughWallVoice, voiceAudibility, wallOccluder } from '../audio/occlusion.ts';
import { loadPhysics } from '../physics/load.ts';
import { anyPhysics, resolvePhysicsSwitches } from '../physics/switches.ts';
import { CreatureRagdoll } from '../physics/creatureRagdoll.ts';
import { PhysicsWorld } from '../physics/world.ts';
import { physicsDebris, type PhysicsDebrisBackend } from '../physics/debris.ts';
import { BodyPusher, PhysicsProps, PlayerPusher } from '../physics/interaction.ts';
import type { FreightThrows } from '../world/setpieces/freight/freightThrows.ts';
import type {} from '../world/setpieces/freightStorage.ts';
import { DEFAULT_MOTOR } from '../actors/motor.ts';
import { ScorePlayer, type RenderedScore } from '../audio/scorePlayer.ts';
import { engineScoreAudio } from '../audio/scoreAudio.ts';
import type { ScoreWorkerReply } from '../audio/scoreWorker.ts';
import { CollisionWorld } from '../world/collision.ts';
import { Game } from '../game/game.ts';
import { pauseWhenHidden, SceneFreeze } from '../game/sceneFreeze.ts';
import { SceneTimers } from '../core/sceneTimers.ts';
import { CutsceneController, INTRO_SEQUENCE } from '../game/cutscene.ts';
import { CutsceneUi } from '../ui/hud/cutsceneUi.ts';
import { TitleCard } from '../ui/titleCard.ts';
import { TerminalPuzzleScreen } from '../ui/terminalPuzzle.ts';
import { TerminalSwitchboardScreen } from '../ui/terminalSwitchboard.ts';
import { SignalLockScreen } from '../ui/signalTerminal.ts';
import { DocumentScreen } from '../ui/documentScreen.ts';
import { mergeDocuments } from '../data/types/documents.ts';
import { ChemOperate } from './chemOperate.ts';
import { ExamineController, type ExamineKey, type ExamineStepInput } from '../game/examine/controller.ts';
import { ExamineHeld } from '../render/examine/held.ts';
import { ExamineVerb } from '../ui/hud/examineVerb.ts';
import { EXAMINE_SOUNDS } from '../audio/examineSounds.ts';
import { EXAMINE_OBJECTS } from '../data/examine/index.ts';
import { resetSpecimenScreenStates, setSpecimenScreenState } from '../world/kit/specimenScreen.ts';
import { DomOpeningCreditsView, OpeningCredits } from '../ui/openingCredits.ts';
import { Interactions } from '../actors/interaction.ts';
import { Player, PLAYER_TUNING } from '../actors/player.ts';
import { WeaponAccuracy } from '../actors/accuracy.ts';
import { HitStop } from '../game/hitStop.ts';
import { createGameHost } from '../script/gameHost.ts';
import { loadSequences } from '../script/load.ts';
import { SequenceManager } from '../script/runtime.ts';
import { PlayerHud, keyLabel } from '../ui/hud/playerHud.ts';
import { CrosshairHud } from '../ui/hud/crosshairHud.ts';
import type { SaveData, SaveStore } from '../game/save.ts';
import { recoverOldCommonsEye, recoverStationEye, type RecoveredEye } from '../game/commonsRecovery.ts';
import { recoverObservationEye } from '../game/wingRecovery.ts';
import { clearSharedMocapLibrary, loadSharedMocapLibrary } from '../actors/mocap.ts';
import { loadMocapPacks } from '../actors/mocapPacks.ts';
import { sharedMotionProfiles } from '../actors/motionProfiles.ts';
import { motionScene } from '../actors/motionScene.ts';
import { Toasts } from '../ui/toast.ts';
import { TutorialPrompts } from '../ui/tutorialPrompts.ts';
import { TutorialProfile } from '../ui/tutorials.ts';
import { loadRifleModel, loadWeaponModels, rifleInReach } from '../render/viewmodel/glbWeapons.ts';
import { Viewmodel } from '../render/viewmodel/viewmodel.ts';
import { PLAYER_EYE_NOD, PlayerBody } from '../actors/playerBody.ts';
import { CAST } from '../actors/castLooks.ts';
import { loadSquadPistolModel } from '../actors/squadPistol.ts';
import { Squad } from '../ai/squad.ts';
import { REVIVE_TASK } from '../ai/squadBrain.ts';
import { NpcDirector } from '../ai/npcs.ts';
import { cameraForwardXZ } from '../ai/ambientLife.ts';
import { npcCandidatesForSpeaker, npcIdForSpeaker, wireListenLook, wireSpeechActing } from '../ai/speakerBodies.ts';
import { squadEnemySource, wireSquadToEnemies } from '../ai/squadEnemies.ts';
import { setupEnemies, spawnPointsOf } from '../ai/enemyGame.ts';
import type { SpawnPointData } from '../ai/spawner.ts';
import { GoreSystem } from '../actors/gore.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { Inventory } from '../game/inventory.ts';
import { buildMapModel, MapState, type MapModel } from '../ui/mapModel.ts';
import { Guidance } from '../game/guidance.ts';
import { sidearmAllowed } from '../game/sidearm.ts';
import { actBodies, actFlashlight, currentAct } from '../game/playerActs.ts';
import { loadDialogueLibrary } from '../dialogue/load.ts';
import { subtitleDuration } from '../dialogue/library.ts';
import { SpeechManager, type Hearing, type SayOptions } from '../dialogue/speech.ts';
import { projectionGain } from '../dialogue/projection.ts';
import type { DialogueLine } from '../data/types/dialogue.ts';
import type { ScriptSpeechOptions } from '../script/host.ts';
import { WebAudioVoicePlayer } from '../dialogue/voicePlayer.ts';
import { PlayerHurtAudio } from '../audio/playerHurt.ts';
import { StoryDucker } from '../audio/storyDuck.ts';
import { OverheardDirector } from '../ai/overheard.ts';
import { AmbientPaDirector } from '../ai/ambientPa.ts';
import { ConversationMurmur } from '../audio/murmur.ts';
import { COMMONS_OPEN_FLAG, CommonsSounds } from '../audio/commonsSounds.ts';
import { RoomFoleyDirector } from '../audio/roomFoley.ts';
import { COOK_BREW_TUNING, CookBrew } from '../ai/cookBrew.ts';
import overheardJson from '../data/episodes/ep01/overheard.json';
import creditsJson from '../data/episodes/ep01/credits.json';
import { validateCredits } from '../data/types/credits.ts';
import { ActLoadout } from '../game/actLoadout.ts';
import { episodeStart, stockLoadout, weaponsFromFlags } from '../game/loadout.ts';
import { EPISODES, episode as episodeManifest, episodeAfter, episodeForLevel } from './episodes.ts';
import { OpeningRun, openingCinematicFor } from './openingCinematic.ts';
import { createOpeningBlack, createOpeningSkip } from './openingCinematicDom.ts';
import type { CreditsRun, CreditsShowOptions } from './creditsRun.ts';
import type { ProfileStore } from '../game/profile.ts';
import { DEFAULT_EPISODE } from '../game/game.ts';
import roomFoleyJson from '../data/roomFoley.json';
import { validateOverheard } from '../data/types/overheard.ts';
import { validateRoomFoley } from '../data/types/roomFoley.ts';
import { Subtitles } from '../ui/hud/subtitles.ts';
import type { LoadingScreen } from '../ui/loadingScreen.ts';
import { DEFAULT_LEVEL, type AutoLoadPlan, type LaunchPlan } from './launch.ts';
import { ContactShadows, contactBodies } from '../render/contactShadows.ts';
import { snap as snapPauseLook, step as stepPauseLook } from '../ui/pauseLook.ts';

/** Episode 1's credits: the intro shows its headline cards (episode-content-folders D4). */
const episodeCredits = validate(validateCredits, creditsJson, 'data/episodes/ep01/credits.json');
const GRAIN = 0.035;
const TEXTURE_UPLOAD_BATCH = 8;

export type SessionIntent =
  /**
   * `coldOpen`: started from the title menu, so the cold open plays over the load (cold-open spec). `held`: the session
   * loads with nothing shown or heard and waits for `PlaySession.start` (openspec intro-cold-open D6).
   */
  | { kind: 'newGame'; slot: number; difficulty: DifficultyId; episode?: string; levelParam?: string | null; coldOpen?: boolean; held?: boolean }
  | { kind: 'load'; save: SaveData }
  /** Continue into the episode after a finished one (`save.next`), from its end-of-episode autosave (D7). */
  | { kind: 'nextEpisode'; save: SaveData }
  | { kind: 'autoLoad'; plan: AutoLoadPlan };

export interface SessionShellDeps {
  settings: SettingsStore;
  saves: SaveStore;
  keymap: Keymap;
  gamepad?: GamepadInput;
  difficulties: DifficultyTable;
  itemTable: ItemTable;
  uiText: UiText;
  scores: ScoreTable;
  /** The scene's audio, held while the game is frozen (game-pause). */
  audio: AudioEngine;
  /** The menu theme and interface sounds, never held. */
  menuAudio: AudioEngine;
  /** Bytes of decoded audio the shell holds, for the memory probe. */
  audioBytes: () => number;
  menuMusic: MenuMusic;
  shellEvents: EventBus;
  memProbe: MemProbe | null;
  launch: LaunchPlan;
  loading: LoadingScreen;
  showCredits: (opts?: CreditsShowOptions) => Promise<void>;
  /** The credits' scenes, prepared and started ahead of an episode's end (ep02-ending-and-credits D5, D6). */
  credits?: Pick<CreditsRun, 'prepare' | 'startCarry' | 'discard'>;
  /** The player's episode record (add-episode-select D4), shared with the title menu. */
  profile?: Pick<ProfileStore, 'complete'>;
  onQuitToTitle: () => void;
  setActiveScore: (score: ScorePlayer | null) => void;
  /** Called on session dispose; returns true if the shell keeps the score looping under end credits. */
  releaseActiveScore: (score: ScorePlayer) => boolean;
}

export interface PlaySession {
  readonly game: Game;
  readonly levelId: string | null;
  /** A held session (`held` intent) starts its render loop, sound and opening scene here; otherwise already started. */
  start?(): void;
  /** Prepare destination-scoped gameplay audio before an in-place save restore on this level. */
  prepareLoad?(save: SaveData): Promise<void>;
  /** The episode names an opening cinematic: the session waits held for `start`, even without a cold open (opening-cinematic spec). */
  readonly opening?: boolean;
  resetTutorials(): void;
  dispose(): void;
}

function el<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`index.html is missing ${selector}`);
  return found;
}

/** Top-level empty flags provider so resetting `motionScene.flags` never retains `createPlaySession`'s V8 closure context. */
const EMPTY_FLAGS = (): Record<string, boolean | number> => ({});

/** Top-level shell memProbe attachment so post-dispose probes never retain `createPlaySession`'s V8 closure context. */
function attachShellMemProbe(memProbe: MemProbe | null, audioBytes: () => number): void {
  memProbe?.attach({ threeInfo: () => ({ geometries: 0, textures: 0 }), audioBytes });
}

/** Replace `#game` with a clean canvas after forcing WebGL context loss so the next session gets a fresh context. */
function resetGameCanvas(oldCanvas: HTMLCanvasElement): void {
  const fresh = document.createElement('canvas');
  fresh.id = 'game';
  oldCanvas.replaceWith(fresh);
}

/** Remove DOM elements appended to `#ui` during a session, keeping the static `#prompt`, `#interact`, `#crosshair`. */
function clearSessionUi(uiRoot: HTMLElement): void {
  const keep = new Set(['prompt', 'interact', 'crosshair']);
  for (const child of [...uiRoot.children]) {
    if (!keep.has(child.id)) child.remove();
  }
  const prompt = uiRoot.querySelector<HTMLElement>('#prompt');
  if (prompt) prompt.hidden = true;
  const interact = uiRoot.querySelector<HTMLElement>('#interact');
  if (interact) interact.hidden = true;
  const crosshair = uiRoot.querySelector<HTMLElement>('#crosshair');
  if (crosshair) crosshair.hidden = true;
}

/**
 * Create, asynchronously load, GPU pre-warm, and start a full 3D `PlaySession`.
 * If any step fails, partially allocated resources are disposed before rethrowing.
 */
/**
 * The debug jumps (`?jump=<key>`): where each lands (a checkpoint id, or `anchor:<id>`), the story flags it sets on top
 * of the ones before it and, for a jump into the middle of a scene, the sequence to start at a tagged step (scene-jumps).
 */
const DEBUG_JUMPS: ReadonlyArray<readonly [string, string, Record<string, boolean | number | string>, { seq: string; at: string }?]> = [
    ['r05', 'cp_first_contact', {}],
    ['r06_entry', 'anchor:r06_entry_start', { contact_done: true }],
    ['r06', 'cp_cover_me', { contact_done: true }],
    ['r07', 'cp_security', { cover_done: true }],
    // One beat before the surgery latch in R08 (openspec priya-backstab-at-glass D11): the rescue fast-forwarded to its
    // end state, Jay holding the armory's shotgun.
    ['r08_attack', 'anchor:r07_glass_jay', { 'weapon:shotgun': true }, { seq: 'sec_glass', at: 'r08_creature_in' }],
    ['r09', 'cp_flooded', { armory_open: true, glass_near: true, sec_done: true, medlab_open: true, 'weapon:shotgun': true }],
    // Just before the valve and the flood cutscene (overhaul-flooded-tunnel): an anchor, not a checkpoint.
    ['r10_flood', 'anchor:r10_valve_stand', { tunnel_started: true }],
    // Right after the valve slam, facing the R09/R11 doors just outside trig_r10_ambush.
    ['r10_ambush', 'anchor:r10_run_stop', { valve_done: true }],
    ['r11', 'cp_climax', { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, 'weapon:shotgun': true }],
    // Just after the Power Bay: Jay at its exit with the squad, `r11:walk_to_train` started so the R13d banter and the boarding play.
    ['r13d', 'anchor:r11_jay_end', { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, r11_powered: true, climax_done: true, 'weapon:shotgun': true }],
    ['r15a', 'anchor:r15a_platform', { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, r11_powered: true, 'weapon:shotgun': true }],
    ['transit_ride', 'anchor:r15a_train_inside', { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, r11_powered: true, r15a_ready_to_depart: true, 'weapon:shotgun': true }],
    ['r16', 'anchor:r16_train_exit', { tunnel_started: true, valve_done: true }],
    ['r16b', 'anchor:r16_concourse', { tunnel_started: true, valve_done: true }],
    ['r16_finale', 'anchor:r16_train_inside', { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, r11_powered: true, r15a_ready_to_depart: true, r15a_boarded: true, transit_ride_done: true, 'weapon:shotgun': true }],
    ['stinger_priya', 'anchor:r16_train_inside', { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, r11_powered: true, r15a_ready_to_depart: true, r15a_boarded: true, transit_ride_done: true, r16_finale_done: true, 'weapon:shotgun': true }],
    ['stairwell_secured', 'cp_stairwell_secured', {}],
    // Both jumps restart at the secured foot. This one goes straight into the Deck 4 pursuit.
    ['stairwell_climb', 'anchor:stair_d4_chase', {}],
    ['stairwell_top', 'cp_stairwell_top', {}],
    ['conservatory', 'cp_conservatory_entry', {}],
    // The lift climb starts at once (ep03-conservatory-overhaul D8), at Giles's bench.
    ['conservatory_lift', 'anchor:cons_bench_player', {}],
    // The stealth at the start of each step (ep03-conservatory-blackout D14): at the bench, at the console with the dome dark, at the tank.
    ['conservatory_stealth', 'cp_conservatory_stealth', {}],
    ['conservatory_dark', 'cp_conservatory_dark', {}],
    ['rootworks', 'cp_rootworks', {}],
    ['rootworks_filter', 'cp_rootworks_filter', {}],
    ['conservatory_tank', 'cp_conservatory_tank', {}],
    ['conservatory_clear', 'cp_conservatory_clear', {}],
    // The Signals wing at each of its checkpoints (ep03-left-outside D12); from the patient on Okafor has the guard's pistol.
    ['signals', 'cp_signals_entry', {}],
    ['signals_patient', 'cp_signals_patient', { signals_pistol: true }],
    ['signals_friend', 'cp_signals_friend', {}],
    ['signals_breakers', 'cp_signals_breakers', {}],
    ['skybridge', 'cp_skybridge_entry', { signals_pistol_down: true }],
    ['relay_door', 'cp_relay_door', {}],
    ['relay_climax', 'cp_relay_gallery', {}],
    ['relay_post_flood', 'cp_relay_post_flood', {}],
];

/** The freight encounter's jumps (ep02-freight-storage): the anchor each lands at and the encounter flags it sets. */
const FREIGHT_JUMPS: Readonly<Record<string, { anchor: string; flags: Record<string, boolean> }>> = {
  freight_entry: { anchor: 'freight_entry', flags: {} },
  freight_dark: { anchor: 'freight_drag_view', flags: { freight_blackout: true } },
  freight_booth: { anchor: 'freight_booth', flags: { freight_blackout: true } },
  freight_open: { anchor: 'freight_booth', flags: { freight_blackout: true, freight_hoist_parked: true, freight_grille_open: true } },
  freight_cover: { anchor: 'freight_cover', flags: { freight_blackout: true, freight_hoist_parked: true, freight_grille_open: true } },
};

/** The research wing's jumps (ep02-research-wing D7): the anchor each lands at, inside its room facing into it. */
const WING_JUMPS: Readonly<Record<string, string>> = {
  wing_dock: 'wing_dock_jump',
  wing_lab: 'wing_lab_jump',
  wing_offices: 'wing_offices_jump',
  wing_vaults: 'wing_vaults_jump',
  wing_lobby: 'wing_lobby_jump',
  wing_service: 'wing_service_jump',
  wing_comms: 'wing_comms_jump',
  wing_decon: 'wing_decon_jump',
  wing_dock_decon: 'wing_dock_decon_jump',
  wing_r16c: 'r16_dispatch',
  // The keeper perimeter, the cold feed room, the south track tunnel and the track maintenance room (ep02-keeper-and-track-escape D1).
  wing_keeper: 'wing_keeper_jump',
  wing_prep: 'wing_prep_jump',
  wing_tunnel: 'wing_tunnel_jump',
  wing_maint: 'wing_maint_jump',
};

/**
 * The doors a wing jump opens, so the whole blockout can be walked from any landing. The vault doors, the comms post's
 * perimeter door and the concourse door stay shut (ep02-heins-call-and-josh-end D6).
 */
const WING_DOORS = [
  'D_R16c_W0', 'D_W0_W1', 'D_W0_W6', 'D_W1_W2', 'D_W2_W4', 'D_W2_W3', 'D_W2_W9', 'D_W9_W8', 'D_W2_freight', 'D_freight_entry', 'D_W6_freight', 'D_W6_W7',
  // The keeper perimeter's service doors; the vault hatch and the platform door stay shut (D_W5b_keeper, D_maint_R16a).
  'D_W5c_keeper', 'D_keeper_prep', 'D_keeper_tunnel', 'D_tunnel_maint',
];

/**
 * Episode 2's story flags in play order (the shared vocabulary of the Episode 2 story changes; ep02-josh-arrival D7).
 * A story jump clears them all, then sets those of everything before its landing.
 */
const WING_STORY_FLAGS = [
  'wing_docked', 'wing_case_given', 'wing_voss_called', 'wing_hale_gone', 'wing_decon_done', 'wing_lab_met', 'wing_batch47_done',
  'wing_vaults_stopped', 'wing_vaults_done', 'wing_breach', 'wing_hid', 'wing_office_dead', 'wing_spine_wrecked', 'wing_trails', 'wing_lobby_burning', 'wing_fire', 'wing_service', 'wing_heins_out', 'wing_comms_done', 'wing_josh_dead', 'act_jay',
  // Jay's pass (ep02-jay-pass D11): his goal, the badge read, the spine entered (the archive search starts, ep02-w4-story-archives D7),
  // the directive read, the dock reached; then the optional archive search done, which no jump's `upTo` reaches.
  'wing_jay_goal', 'wing_jay_badge', 'wing_jay_spine', 'wing_case_found', 'wing_jay_dock',
  // The escape (ep02-keeper-and-track-escape D3): the pass taken, Kerrigan risen and dealt with on the way back up the spine
  // (ep02-jay-encounters D3), the tunnel entered, the switchboard done, the W13 workers dealt with (D4), Heins met.
  'wing_jay_pass_taken', 'wing_kerrigan_ambush', 'wing_kerrigan_done', 'wing_jay_tunnel', 'wing_jay_switched', 'wing_jay_w13_cued', 'wing_jay_w13_revealed', 'wing_jay_w13_done', 'wing_jay_heins', 'wing_jay_archives',
] as const;
/**
 * The flags a wing or freight jump sets: the arrival and the lab meeting count as played, so neither replays where it
 * lands, Neil is at his bench and the bio-synthesizer is ready (ep02-josh-arrival D7, ep02-synth-lab D8).
 */
const WING_ARRIVAL_FLAGS = ['wing_docked', 'wing_case_given', 'wing_voss_called', 'wing_hale_gone', 'wing_decon_done', 'wing_lab_met'] as const;
/** The story's items and hand-off flags, cleared by every story jump and given back by those past them. */
const WING_ARRIVAL_ITEMS = ['tag_case', 'station_radio', 'batch47', 'track_maint_pass'] as const;
/** The wing story's objectives, cleared by every story jump and set again by the jump that lands on one. */
const WING_OBJECTIVES = [
  'obj_wing_synth_lab', 'obj_wing_batch47', 'obj_wing_to_lab_b', 'obj_wing_vault_wait', 'obj_wing_hide', 'obj_wing_stay', 'obj_wing_trail', 'obj_wing_freight', 'obj_wing_comms', 'obj_wing_dispatch', 'obj_wing_jay_dock', 'obj_wing_jay_console', 'obj_wing_jay_pass', 'obj_wing_jay_tunnel', 'obj_wing_jay_switch', 'obj_wing_jay_train', 'opt_wing_archives',
] as const;
/** The wing's readable papers (ep02-vault-checkpoint D4): story jumps forget they were read. */
const WING_DOCUMENTS = [
  'wing_vault_signin', 'wing_vault_b_record', 'wing_josh_badge', 'wing_batch47_label', 'wing_hale_directive',
  'wing_vault_transfers', 'wing_core_segregation', 'wing_b47_acquisition', 'wing_tokyo_uplink', 'wing_dock_routes',
] as const;
/** Seconds after a story line ends before a tutorial pop-up may open (none between the lines of one exchange). */
const TUTORIAL_STORY_GAP = 1.5;
/** Freight storage played through to its escape (ep02-josh-death D9): the jumps out of freight set its four flags. */
const FREIGHT_DONE = { freight_blackout: true, freight_hoist_parked: true, freight_grille_open: true, freight_escaped: true } as const;
const upTo = (flag: (typeof WING_STORY_FLAGS)[number]): Record<string, boolean> =>
  Object.fromEntries(WING_STORY_FLAGS.slice(0, WING_STORY_FLAGS.indexOf(flag) + 1).map((f) => [f, true]));

/**
 * The story jumps of Episode 2's acts (ep02-josh-arrival D7): `josh_*` in Josh's act, `jay_*` in Jay's. `anchor: null`
 * restarts `restart` from its first step, which places the player itself; `then` starts a sequence (or several, in order) once he has landed
 * (ep02-wing-breach D9: the breach's restore puts the wing as it was, doors included; ep02-josh-death D6, D9).
 */
const STORY_JUMPS: Readonly<Record<string, { anchor: string | null; flags: Record<string, boolean>; items?: readonly string[]; objectives?: readonly string[]; restart?: string; then?: string | readonly string[] }>> = {
  josh_dock: { anchor: null, flags: {}, restart: 'wing_arrival' },
  josh_spine: { anchor: 'josh_spine_jump', flags: upTo('wing_decon_done'), items: ['station_radio'], objectives: ['obj_wing_synth_lab'] },
  josh_lab: { anchor: 'josh_lab_jump', flags: upTo('wing_decon_done'), items: ['station_radio'], objectives: ['obj_wing_synth_lab'] },
  josh_batch47: { anchor: 'josh_batch47_jump', flags: upTo('wing_batch47_done'), items: ['station_radio', 'batch47'], objectives: ['obj_wing_to_lab_b'] },
  // Batch 47 made, walking up the spine to the vault desk, whose guards stop him (ep02-vault-checkpoint D8).
  josh_vaults: { anchor: 'josh_vaults_jump', flags: upTo('wing_batch47_done'), items: ['station_radio', 'batch47'], objectives: ['obj_wing_to_lab_b'] },
  // The breach (ep02-wing-breach D9): just inside the synthesis lab as the hiding starts, and on the spine once the trails are there.
  josh_breach: { anchor: 'josh_breach_jump', flags: upTo('wing_breach'), items: ['station_radio', 'batch47'], objectives: ['obj_wing_hide'], then: 'wing_breach_restore' },
  josh_trails: { anchor: 'josh_trails_jump', flags: upTo('wing_trails'), items: ['station_radio', 'batch47'], objectives: ['obj_wing_trail'], then: 'wing_breach_restore' },
  // Out of freight (ep02-josh-death D9): the service corridor as he comes out of the vestibule; just inside the comms
  // post, where Heins's scene starts as he lands; and R16c in the dark as he steps in, his light off and held off
  // (ep02-heins-call-and-josh-end D6).
  josh_service: { anchor: 'wing_service_jump', flags: { ...upTo('wing_fire'), ...FREIGHT_DONE }, items: ['station_radio', 'batch47'], then: 'wing_breach_restore' },
  josh_comms: { anchor: 'josh_comms_jump', flags: { ...upTo('wing_service'), ...FREIGHT_DONE }, items: ['station_radio', 'batch47'], objectives: ['obj_wing_comms'], then: 'wing_breach_restore' },
  josh_r16c: { anchor: 'josh_r16c_jump', flags: { ...upTo('wing_comms_done'), ...FREIGHT_DONE }, items: ['station_radio', 'batch47'], objectives: ['obj_wing_dispatch'], then: 'wing_breach_restore' },
  // The restore's `wing:jay_state` opens the wing's doors and lays down Josh's body, as the cut to Jay does (ep02-josh-death D6).
  jay_r16c: { anchor: 'jay_act_start', flags: upTo('act_jay'), then: 'wing_breach_restore' },
  // Jay's pass (ep02-jay-pass D11): the burnt lobby, the spine outside the open Specimen Vault, and the dock's
  // decontamination room with the directive read; the restore's `wing:jay_state` puts the wing as a load would.
  jay_lobby: { anchor: 'jay_lobby_jump', flags: upTo('wing_jay_goal'), objectives: ['obj_wing_jay_dock'], then: 'wing_breach_restore' },
  // The spine has been entered by then, so the optional archive search is open (ep02-w4-story-archives D7).
  jay_vaults: { anchor: 'jay_vaults_jump', flags: upTo('wing_jay_spine'), objectives: ['obj_wing_jay_dock', 'opt_wing_archives'], then: 'wing_breach_restore' },
  // The escape (ep02-keeper-and-track-escape D3): the keeper's hall and the tunnel's switchboard with the pass in hand, and
  // the maintenance room facing the unlocked platform door with the train lit; the restore's `wing:jay_state` puts the wing as a load would.
  jay_keeper: { anchor: 'jay_keeper_jump', flags: { ...upTo('wing_kerrigan_done'), 'read:wing_hale_directive': true }, items: ['track_maint_pass'], objectives: ['obj_wing_jay_tunnel', 'opt_wing_archives'], then: 'wing_breach_restore' },
  jay_tunnel: { anchor: 'jay_tunnel_jump', flags: { ...upTo('wing_jay_tunnel'), 'read:wing_hale_directive': true }, items: ['track_maint_pass'], objectives: ['obj_wing_jay_switch', 'opt_wing_archives'], then: 'wing_breach_restore' },
  jay_r16a: { anchor: 'jay_r16a_jump', flags: { ...upTo('wing_jay_w13_done'), 'read:wing_hale_directive': true }, items: ['track_maint_pass'], objectives: ['obj_wing_jay_train', 'opt_wing_archives'], then: 'wing_breach_restore' },
  // The ending (ep02-ending-and-credits D7): on the platform after the reunion, as a load at its checkpoint lands; the wing's state first.
  jay_ending: { anchor: 'jay_ending_jump', flags: { ...upTo('wing_jay_heins'), 'read:wing_hale_directive': true, 'cp:cp_wing_jay_train': true }, items: ['track_maint_pass'], then: ['wing_breach_restore', 'wing_ep02_ending_restore'] },
  jay_dock: { anchor: 'jay_dock_jump', flags: { ...upTo('wing_case_found'), 'read:wing_hale_directive': true }, objectives: ['obj_wing_jay_dock', 'opt_wing_archives'], then: 'wing_breach_restore' },
};

/** The anchor a freight or wing jump lands at, or null for any other jump. */
const anchorJump = (jump: string): string | null => FREIGHT_JUMPS[jump]?.anchor ?? WING_JUMPS[jump] ?? STORY_JUMPS[jump]?.anchor ?? null;

/** Recover old saves stranded by a layout or access change. */
function recoveredSaveEye(level: Level, save: SaveData): RecoveredEye | null {
  const at = new THREE.Vector3();
  const roomAt = (x: number, y: number, z: number) => level.roomAt(at.set(x, y - PLAYER_TUNING.eyeHeight + 0.5, z))?.data.id ?? null;
  const query = {
    roomAt,
    solids: level.collision.forPlayer,
    anchor: (id: string) => level.anchor(id),
    eyeHeight: PLAYER_TUNING.eyeHeight,
  };
  return recoverStationEye(save, query) ?? recoverObservationEye(save, roomAt, PLAYER_TUNING.eyeHeight) ?? recoverOldCommonsEye(save, query);
}

/**
 * The room a session starts in (body-model-streaming "A session loads only what is near its start", openspec
 * stream-cast-body-models D8): a loaded save's position, a debug jump's landing, or the level's player start.
 */
function sessionStartRoom(level: Level, intent: SessionIntent, jump: string | null): string | null {
  const at = new THREE.Vector3();
  const roomOf = (x: number, y: number, z: number): string | null => level.roomAt(at.set(x, y + 0.5, z))?.data.id ?? null;
  if (intent.kind === 'load') {
    const [x, y, z] = recoveredSaveEye(level, intent.save)?.position ?? intent.save.player.position;
    return roomOf(x, y, z) ?? level.source.playerStart.room;
  }
  if (jump) {
    const landing = anchorJump(jump);
    const ref = landing
      ? `anchor:${landing}`
      : jump === 'drop' ? 'anchor:kitchen_stand' : jump === 'hydro' ? (level.anchor('cp_round_hydro') ? 'anchor:cp_round_hydro' : 'anchor:hydro_entry') : DEBUG_JUMPS.find(([k]) => k === jump)?.[1];
    if (ref?.startsWith('anchor:')) {
      const anchor = level.anchor(ref.slice(7));
      if (anchor) return roomOf(anchor.pos.x, anchor.pos.y, anchor.pos.z);
    } else if (ref) {
      const cp = level.source.checkpoints?.find((c) => c.id === ref);
      if (cp) return cp.room ?? roomOf(cp.pos[0], cp.pos[1], cp.pos[2]);
    }
  }
  return level.source.playerStart.room;
}

/**
 * Resolve the destination audio state for any session entry point (new game, next episode, save restore, or
 * debug jump / `?seq=` / `?enemies=`), matching the start room, restore flags, and immediately active scenes.
 */
function resolveEntryAudioState(
  level: Level,
  intent: SessionIntent,
  opts: { jump: string | null; seq: string | null; hasDebugEnemies: boolean; episodeStartWeapons?: readonly string[] | undefined; search: string },
): AudioPlanState {
  const room = sessionStartRoom(level, intent, opts.jump);
  const flags: Record<string, string | number | boolean> = {};
  const pendingScenes: string[] = [];
  const doorStates = new Map<string, string>();
  const hasShotgunPickup = (level.source.pickups ?? []).some((p) => p.kind === 'weapon_shotgun');
  let ownsShotgun = !hasShotgunPickup;

  if (intent.kind === 'load') {
    Object.assign(flags, intent.save.flags);
    ownsShotgun = intent.save.loadout.weapons.includes('shotgun') || flags['weapon:shotgun'] === true;
  } else if (intent.kind === 'nextEpisode') {
    ownsShotgun = intent.save.loadout.weapons.includes('shotgun');
  } else if (intent.kind === 'newGame') {
    if (opts.episodeStartWeapons) ownsShotgun = opts.episodeStartWeapons.includes('shotgun');
  }

  const jump = opts.jump;
  const freightOn = level.source.rooms.some((r) => r.id === 'freight_hall');
  if (jump) {
    const landing = freightOn ? anchorJump(jump) : null;
    const story = freightOn ? STORY_JUMPS[jump] : undefined;
    const freight = freightOn ? FREIGHT_JUMPS[jump] : undefined;
    if (jump === 'drop') {
      Object.assign(flags, { introSeen: true, briefingSeen: true, rounds_done: true });
    } else if (jump === 'hydro') {
      Object.assign(flags, { introSeen: true, briefingSeen: true });
    } else if (landing || story) {
      Object.assign(flags, { introSeen: true, briefingSeen: true, rounds_done: true, drop_started: true, drop_done: true });
      if (story) {
        Object.assign(flags, story.flags);
        if (story.restart) pendingScenes.push(story.restart);
        for (const id of typeof story.then === 'string' ? [story.then] : (story.then ?? [])) pendingScenes.push(id);
      } else {
        for (const f of WING_ARRIVAL_FLAGS) flags[f] = true;
        if (freight) {
          Object.assign(flags, freight.flags);
          pendingScenes.push('freight_storage_sync');
        } else {
          for (const id of WING_DOORS) doorStates.set(id, 'open');
        }
      }
    } else {
      const upto = DEBUG_JUMPS.findIndex(([key]) => key === jump);
      if (upto >= 0) {
        Object.assign(flags, { introSeen: true, briefingSeen: true, rounds_done: true, drop_started: true, drop_done: true });
        for (const [, , add] of DEBUG_JUMPS.slice(0, upto + 1)) Object.assign(flags, add);
        pendingScenes.push('action_restore');
        const into = DEBUG_JUMPS[upto]![3];
        if (into) pendingScenes.push(into.seq);
        if (jump === 'r10_ambush') pendingScenes.push('flood_alarm_restore');
        if (jump === 'stinger_priya') pendingScenes.push('stinger_priya');
        if (jump === 'r16_finale') pendingScenes.push('r16_restore');
        if (jump === 'r11' && new URLSearchParams(opts.search).get('power') !== 'on') pendingScenes.push('r11_power_bay');
      }
    }
    if (flags['weapon:shotgun'] === true) ownsShotgun = true;
  }

  if (opts.seq) pendingScenes.push(opts.seq);
  return {
    room,
    flags,
    pendingScenes,
    ...(doorStates.size > 0 ? { doorStates } : {}),
    ownsShotgun,
    hasDebugEnemies: opts.hasDebugEnemies,
  };
}

export async function createPlaySession(shell: SessionShellDeps, intent: SessionIntent, preload: TitlePreload | null = null): Promise<PlaySession> {
  const { settings, saves, keymap, difficulties, itemTable, uiText, scores, audio, menuAudio, audioBytes, menuMusic, shellEvents, memProbe, launch, loading } = shell;
  const canvas = el<HTMLCanvasElement>('#game');
  const uiRoot = el<HTMLElement>('#ui');
  const prompt = el<HTMLElement>('#prompt');

  const stages = new StageTimer();
  // Loading under the cold open (openspec intro-cold-open D6): nothing is drawn or heard until the shell's start call.
  // The scene counts as frozen, so its sound is held and no delay or scene advances, and the loop does not run.
  // An episode's opening cinematic (opening-cinematic spec): played from `start`, over the held session, on its own renderer.
  const openingId = openingCinematicFor(intent, (id) => EPISODES.find((e) => e.id === id) ?? null, DEFAULT_EPISODE);
  let opening: OpeningRun | null = null;
  /** The Signals wing and its stitching screen, on the one level that has them. */
  let signals: SignalsWiring | null = null;
  let woundScene: WoundScene | null = null;
  let held = intent.kind === 'newGame' && (intent.held === true || openingId !== null);
  if (held) audio.setHeld(true);
  /** A prepared item when the title made one (title-preload spec), otherwise the session's own load. Shared items ignore the key. */
  const adopt = <T>(item: string, own: () => Promise<T>): Promise<T> => {
    if (!preload) return own();
    const key = { levelId: '', quality: settings.get().quality, gpu: '' };
    if (preload.available(item, key)) stages.markPrepared();
    return preload.take(item, key, own);
  };

  // The level this load targets, from the intent.
  const levelParam =
    intent.kind === 'autoLoad'
      ? intent.plan.levelParam
      : intent.kind === 'newGame'
        ? (intent.levelParam ?? null)
        : intent.kind === 'nextEpisode'
          ? (episodeManifest(intent.save.next ?? '').level ?? null)
          : intent.save.level;
  const levelId = levelParam === 'demo' || levelParam === 'lab' || levelParam === 'corner' ? null : (levelParam ?? DEFAULT_LEVEL);
  // The episode this load plays (the game is told the same one further down) and the body its player has (player-body-in-game
  // D4). `?body=off` plays with no body and no eye nod, to compare against the old view (D10).
  const sessionEpisode =
    intent.kind === 'newGame'
      ? (intent.episode ?? DEFAULT_EPISODE)
      : intent.kind === 'nextEpisode'
        ? (intent.save.next ?? DEFAULT_EPISODE)
        : intent.kind === 'load'
          ? intent.save.episode
          : (levelId ? episodeForLevel(levelId)?.id : undefined) ?? DEFAULT_EPISODE;
  // A level's acts may name another body, act by act (first-person-body spec; openspec ep02-josh-arrival D1, D2).
  const bodyOff = new URLSearchParams(location.search).get('body') === 'off';
  const episodeBodyId = bodyOff ? undefined : EPISODES.find((e) => e.id === sessionEpisode)?.playerBody;

  // A world built at the title is adopted whole, with the bus, inventory, scene and materials it was built against
  // (title-preload design D9); a miss, a mismatch or a failure gives null and the normal load runs.
  const probe = cachedGpuLimits();
  let bundle: WorldBundle | null = null;
  if (preload && levelId && probe && !launch.checker && !launch.reducedGore) {
    // (The UV checker debug material is applied at build time, so a checker load always builds its own world.)
    const key = { levelId, quality: settings.get().quality, gpu: gpuKey(probe) };
    if (preload.available(ITEMS.world, key)) loading.setProgress(0.02, 'Finishing the station…');
    bundle = await preload.take<WorldBundle | null>(ITEMS.world, key, async () => null);
  }

  const events = bundle?.events ?? new EventBus();
  const cleanups: Array<() => void> = [];
  let disposed = false;

  // Resources tracked for deterministic teardown (both on Quit to title and on mid-load error).
  let renderer: THREE.WebGLRenderer | null = null;
  let envTexture: THREE.Texture | null = null;
  /** Per-room reflections and bounce light, station level only (room-light-response). */
  let roomCaptures: RoomCaptures | null = null;
  let post: Post | null = null;
  let materials: Materials | null = null;
  let registry: KitRegistry | null = null;
  let level: Level | null = null;
  let world: World | null = null;
  let bodyModels: BodyModelLibrary | null = null;
  if (bundle) {
    // Owned by this session from here, so an early failure disposes them like any other.
    materials = bundle.materials;
    registry = bundle.registry;
    level = bundle.level;
  }
  let squad: Squad | null = null;
  let npcs: NpcDirector | null = null;
  let enemies: ReturnType<typeof setupEnemies> | null = null;
  let viewmodel: Viewmodel | null = null;
  /** The player's own body under the camera (first-person-body spec); null when the episode names none, or with `?body=off`. */
  let playerBody: PlayerBody | null = null;
  let juggernaut: Juggernaut | null = null;
  let pacers: Pacers | null = null;
  /** Sample bodies whose materials keep their shader programs alive for the session. */
  let warmBodies: WarmBodies | null = null;
  /** Streamed body models (body-model-streaming); null with `?bodyStream=off`, where every model is resident. */
  let bodyStreaming: BodyStreaming | null = null;
  /** Destination-scoped gameplay audio streamer (openspec stream-gameplay-audio). */
  let audioStreamer: AudioSampleStreamer | null = null;
  let gore: GoreSystem | null = null;
  let waterSystem: WaterSystem | null = null;
  let sparks: Sparks | null = null;
  let debris: DebrisBurst | null = null;
  let splashes: WaterSplashes | null = null;
  let feedGl: FeedGl | null = null;
  let cameraFeeds: CameraFeeds | null = null;
  let physicsWorld: PhysicsWorld | null = null;
  let roomAudio: DemoRoomAudio | null = null;
  let ambience: AmbienceDirector | null = null;
  let propAudio: PropAudioController | null = null;
  let doorAudio: DoorAudio | null = null;
  let footsteps: FootstepAudio | null = null;
  let casings: CasingAudio | null = null;
  let impacts: ImpactAudio | null = null;
  let squadMuzzleLight: SquadMuzzleLight | null = null;
  let voicePlayer: WebAudioVoicePlayer | null = null;
  let storyDucker: StoryDucker | null = null;
  let score: ScorePlayer | null = null;
  let speech: SpeechManager | null = null;
  let overheard: OverheardDirector | null = null;
  let ambientPa: AmbientPaDirector | null = null;
  let murmur: ConversationMurmur | null = null;
  let commonsSounds: CommonsSounds | null = null;
  let roomFoley: RoomFoleyDirector | null = null;
  let cookBrew: CookBrew | null = null;
  let sequences: SequenceManager | null = null;
  let cutscene: CutsceneController | null = null;
  let guidance: Guidance | null = null;
  let toasts: Toasts | null = null;
  let titleCard: TitleCard | null = null;
  let openingCredits: OpeningCredits | null = null;
  let freeze: SceneFreeze | null = null;
  let input: Input | null = null;
  let loop: Loop | null = null;
  let debug: DebugTools | null = null;
  /** The performance overlay (`?perf` or `?debug`; performance-overlay spec). */
  let perf: import('../render/perfOverlay.ts').PerfOverlay | null = null;
  let physicsView: import('../physics/debugView.ts').PhysicsDebugView | null = null;
  let activeFlashlight: Flashlight | null = null;
  let overlayRaf: number | null = null;
  const timers: Array<ReturnType<typeof setTimeout>> = [];

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    // Before the renderer goes: what the cinematic loaded is freed on every way out (quit, a load error, skip, the end).
    opening?.dispose();
    opening = null;
    for (const id of timers) clearTimeout(id);
    timers.length = 0;
    if (overlayRaf !== null) cancelAnimationFrame(overlayRaf);
    overlayRaf = null;
    for (const fn of cleanups) {
      try {
        fn();
      } catch {
        /* ignore cleanup error */
      }
    }
    cleanups.length = 0;
    loop?.stop();
    loop = null;
    input?.dispose();
    input = null;
    cutscene?.dispose();
    cutscene = null;
    sequences?.cancelAll();
    sequences = null;
    speech?.stopAll();
    speech = null;
    overheard = null;
    ambientPa = null;
    murmur?.dispose();
    murmur = null;
    commonsSounds?.reset();
    commonsSounds = null;
    roomFoley?.dispose();
    roomFoley = null;
    cookBrew?.reset();
    cookBrew = null;
    if (score && !shell.releaseActiveScore(score)) score.stopAll();
    score = null;
    // A credits scene prepared for an end this session never reached (ep02-ending-and-credits D6). One the credits
    // have taken is theirs now, and is kept.
    shell.credits?.discard();
    storyDucker?.dispose();
    storyDucker = null;
    roomAudio?.stop();
    roomAudio = null;
    ambience?.dispose();
    ambience = null;
    propAudio?.dispose();
    propAudio = null;
    doorAudio?.stopAll();
    doorAudio = null;
    footsteps?.stopSloshes();
    footsteps = null;
    casings?.stopAll();
    casings = null;
    impacts?.stopAll();
    impacts = null;
    squadMuzzleLight?.dispose();
    squadMuzzleLight = null;
    voicePlayer?.dispose();
    voicePlayer = null;
    audioStreamer?.dispose();
    audioStreamer = null;
    audio.releaseGameplayBuffers();
    audio.setOccluder(null);
    audio.clearIntercoms();
    // Last of the audio: every stop above was immediate if held. Drop what is left of it and release.
    freeze?.dispose();
    freeze = null;
    motionScene.reset();
    motionScene.flags = EMPTY_FLAGS;
    const g = globalThis as Record<string, unknown>;
    delete g['__enemies'];
    delete g['__water'];
    delete g['__scene'];
    level?.setDebris(null);
    physicsWorld?.destroy();
    physicsWorld = null;
    physicsView?.dispose();
    physicsView = null;
    debug?.gui.destroy();
    debug = null;
    perf?.dispose();
    perf = null;
    guidance?.dispose?.();
    guidance = null;
    toasts?.dispose();
    toasts = null;
    titleCard?.dispose();
    titleCard = null;
    openingCredits?.dispose();
    openingCredits = null;
    cameraFeeds?.dispose();
    cameraFeeds = null;
    feedGl?.dispose();
    feedGl = null;
    waterSystem?.dispose();
    waterSystem = null;
    sparks?.dispose();
    sparks = null;
    debris?.dispose();
    debris = null;
    splashes?.dispose();
    splashes = null;
    viewmodel?.dispose();
    viewmodel = null;
    playerBody?.dispose();
    playerBody = null;
    enemies?.director.dispose();
    enemies = null;
    npcs?.dispose();
    npcs = null;
    squad?.dispose();
    squad = null;
    gore?.dispose();
    gore = null;
    juggernaut?.dispose();
    juggernaut = null;
    pacers?.dispose();
    pacers = null;
    warmBodies?.dispose();
    warmBodies = null;
    bodyStreaming?.dispose();
    bodyStreaming = null;
    bodyModels?.dispose();
    bodyModels = null;
    clearSharedMocapLibrary();
    roomCaptures?.dispose();
    roomCaptures = null;
    delete (globalThis as { __roomCaptures?: unknown }).__roomCaptures;
    delete (globalThis as { __post?: unknown }).__post;
    level?.dispose();
    if (!level) world?.dispose?.();
    level = null;
    world = null;
    registry?.dispose();
    registry = null;
    disposeSeabedCache();
    disposeSubModelCache();
    if (materials) disposeMaterials(materials);
    materials = null;
    disposeMergeCaches();
    clearTrackedAnisotropy();
    post?.dispose();
    post = null;
    envTexture?.dispose();
    envTexture = null;
    activeFlashlight?.light.dispose();
    activeFlashlight = null;
    clearSessionUi(uiRoot);
    events.clear();
    if (renderer) {
      renderer.dispose();
      renderer.forceContextLoss();
      renderer = null;
      memProbe?.ledger.reset();
      resetGameCanvas(canvas);
    }
    attachShellMemProbe(memProbe, audioBytes);
  };

  let maxProgress = 0;
  const setProgress = (fraction: number, label: string): void => {
    if (disposed) return;
    maxProgress = Math.max(maxProgress, fraction);
    loading.setProgress(maxProgress, label);
  };

  try {
    const t0 = performance.now();
    stages.begin('renderer');
    // The shared clip library is its own chunk (startup-bundle spec); fetch it alongside every other stage.
    const mocapPromise = loadSharedMocapLibrary();
    mocapPromise.catch(() => undefined); // awaited with the cast assets below; avoids an unhandled rejection if an earlier stage throws
    setProgress(0.02, 'Initializing renderer…');
    await yieldFrame();

    const physics = resolvePhysicsSwitches(settings.get().physics, location.search);
    if (physics.unknown.length) console.warn(`[physics] unknown features in ?physics=: ${physics.unknown.join(', ')}`);

    renderer = createRenderer(canvas, settings.get());
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    if (bundle && probe && gpuKey({ maxTextures: renderer.capabilities.maxTextures, maxFragmentUniforms: renderer.capabilities.maxFragmentUniforms, maxAnisotropy }) !== gpuKey(probe)) {
      console.warn('[session] the renderer reports other GPU limits than the title probe; the light pools are re-checked below');
    }
    const gpu: GpuLimits = { maxTextures: renderer.capabilities.maxTextures, maxFragmentUniforms: renderer.capabilities.maxFragmentUniforms, materialUnits: 0 };
    const tierWarnings = new Set<string>();
    const activeTier = (quality: Settings['quality']): RenderTier => {
      const { tier, warnings } = clampTier(RENDER_TIERS[quality], gpu);
      for (const w of warnings)
        if (!tierWarnings.has(w)) {
          tierWarnings.add(w);
          console.warn(`[render] ${quality}: ${w}`);
        }
      return tier;
    };
    const scene = bundle?.scene ?? createStationScene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    scene.environment = envTexture;
    scene.environmentIntensity = 0.12;
    pmrem.dispose();

    const measureMaterialUnits = (mats: Iterable<THREE.Material>): void => {
      for (const m of mats) gpu.materialUnits = Math.max(gpu.materialUnits, materialTextureUnits(m, scene.environment !== null));
    };
    setAnisotropy(anisotropyFor(RENDER_TIERS[settings.get().quality], maxAnisotropy));

    const camera = new THREE.PerspectiveCamera(settings.get().fov, innerWidth / innerHeight, 0.05, 120);

    stages.begin('textures+audio');
    setProgress(0.06, 'Preparing textures and audio…');
    await yieldFrame();

    const texSize = textureSizeFor(settings.get().quality);
    const inventory = bundle?.inventory ?? new Inventory(itemTable, events);

    // Start independent cast, physics, and station GLB loads concurrently with textures+audio so cold loads avoid a waterfall.
    // The resident body models load here; the streamed ones near the start room once the level says where that is (D8).
    const bodyModelsReady = adopt(ITEMS.bodyModels, async () => {
      const lib = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'data/bodyModelFiles.ts'));
      lib.baseUrl = import.meta.env.BASE_URL;
      await lib.loadSet(residentModelIds(lib.table));
      return lib;
    }).then((lib) => {
      if (disposed) lib.dispose(); // the load failed elsewhere while this was in flight
      if (launch.bodyModels === 'all') lib.forceShare = 1;
      if (launch.bodyModels === 'off') lib.forceShare = 0;
      return lib;
    });
    bodyModelsReady.catch(() => undefined);

    const physicsPromise = levelId && anyPhysics(physics.switches) ? loadPhysics(physics.switches) : Promise.resolve(null);
    physicsPromise.catch(() => undefined);

    const castAssetsPromise = Promise.all([
      bodyModelsReady,
      adopt(ITEMS.mocap, () => mocapPromise.then((lib) => loadMocapPacks(lib, Object.keys(sharedMotionProfiles().profiles)))),
      adopt(ITEMS.weapons, loadWeaponModels),
      loadSquadPistolModel(),
    ]);
    castAssetsPromise.catch(() => undefined);

    const SESSION_SLICE_MS = 20;
    const stationAssetsPromise: Promise<StationAssets> | null =
      !bundle && levelId
        ? prepareStationAssets({
            levelId,
            loadLevelJson: levelFileLoader(levelId),
            itemTable,
            uiText,
            sliceMs: SESSION_SLICE_MS,
            onProgress: (f, label) => setProgress(0.24 + f * 0.36, label),
          }).then((assets) => {
            if (disposed) {
              assets.registry.dispose();
            } else {
              registry = assets.registry;
            }
            return assets;
          })
        : null;
    stationAssetsPromise?.catch(() => undefined);

    // Stage 1 (0.06..0.24): Materials, exterior models & chunked procedural SFX in parallel.
    // Recorded gameplay samples are resolved once the target level and entry state are known (stream-gameplay-audio).
    const [loadedMaterials] = await Promise.all([
      adopt(ITEMS.materials, () => createMaterialsAsync(texSize, currentAnisotropy())),
      preloadSeabed(import.meta.env.BASE_URL),
      preloadSubModel(import.meta.env.BASE_URL),
      adopt(ITEMS.audioSounds, () => audio.renderSoundsAsync(undefined, { batchSize: 4 })),
    ]);
    materials = loadedMaterials;
    applyAnisotropy(); // prepared materials may predate the GPU's maximum
    measureMaterialUnits(Object.values(materials).filter((m): m is THREE.Material => m instanceof THREE.Material));
    setProgress(0.24, 'Loading station assets…');
    await yieldFrame();

    // Stage 2 (0.24..0.60): Finish station GLB preload (if still in flight) & chunk-build the level.
    stages.begin('level');
    let room: DemoRoom | null = null;
    let levelSpawns: SpawnPointData[] = [];
    let mapModel: MapModel | null = null;
    let mapState: MapState | null = null;

    if (levelId) {
      let loaded: { registry: KitRegistry; level: Level; data: LevelData };
      if (bundle) {
        // Built at the title: nothing to load or build here, only the light pools to confirm for this renderer.
        stages.markPrepared();
        loaded = bundle;
        setProgress(0.6, 'Station ready…');
        const actual = lightBudgetOf(activeTier(settings.get().quality));
        if (JSON.stringify(actual) !== JSON.stringify(bundle.lightBudget)) {
          console.warn('[session] the prepared world used other light pools than this renderer allows; resizing', bundle.lightBudget, actual);
          bundle.level.setLightBudget(actual);
        }
      } else {
        const preparedAssets = await stationAssetsPromise!;
        loaded = await buildStationWorld({
          levelId,
          loadLevelJson: levelFileLoader(levelId),
          preparedAssets,
          materials,
          events,
          scene,
          inventory,
          itemTable,
          uiText,
          debugChecker: launch.checker,
          reducedGore: launch.reducedGore,
          lightBudget: lightBudgetOf(activeTier(settings.get().quality)),
          sliceMs: SESSION_SLICE_MS,
          onProgress: (f, label) => {
            setProgress(0.24 + f * 0.36, label);
          },
        });
      }
      registry = loaded.registry;
      level = loaded.level;
      const data = loaded.data;
      levelSpawns = spawnPointsOf(data);
      world = level;
      mapModel = buildMapModel(level.source);
      mapState = new MapState(mapModel);
      console.info(`[session] level '${levelId}' built in ${(performance.now() - t0).toFixed(0)} ms`);
    } else if (levelParam === 'lab') {
      loading.setProgress(0.4, 'Loading laboratory sandbox…');
      const { loadLabWorld } = await import('../world/labWorld.ts');
      world = await loadLabWorld(import.meta.env.BASE_URL, scene, materials, activeTier(settings.get().quality).fillLights);
    } else if (levelParam === 'corner') {
      loading.setProgress(0.4, 'Building texture corner test…');
      const { loadCornerWorld } = await import('../world/cornerTest.ts');
      world = await loadCornerWorld(scene, materials, new URLSearchParams(location.search));
    } else {
      loading.setProgress(0.4, 'Building demo room…');
      const [{ buildDemoRoom }, { demoRoomWorld }] = await Promise.all([import('../world/demoRoom.ts'), import('../world/demoWorld.ts')]);
      room = buildDemoRoom(materials, new Rng('demo-room'));
      world = demoRoomWorld(room);
    }

    // The station's rooms reflect and bounce their own light once captured; the generic environment holds until then,
    // and the lab world and sandboxes keep it (room-light-response D7).
    const { RoomCaptures: Captures, isCaptureWorld } = await import('../render/roomCaptures.ts');
    if (isCaptureWorld(world)) {
      const host = world;
      const capturePmrem = new THREE.PMREMGenerator(renderer);
      roomCaptures = new Captures({
        renderer,
        scene,
        host,
        generic: envTexture,
        filter: (cube, target) => capturePmrem.fromCubemap(cube, target),
        onIrradiance: (room, sh) => host.setRoomIrradiance(room, sh),
        onDispose: () => capturePmrem.dispose(),
      });
      if (launch.debug.enabled) (globalThis as { __roomCaptures?: unknown }).__roomCaptures = roomCaptures;
    }

    scene.add(world.group);
    const worldMaterials = new Set<THREE.Material>();
    world.group.traverse((o) => {
      if (o instanceof THREE.Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) worldMaterials.add(m);
    });
    measureMaterialUnits(worldMaterials);
    renderer.shadowMap.autoUpdate = false;

    stages.begin('navmesh+cast');
    // Stage 3 (0.60..0.72): Build Recast NavMesh in Web Worker + await cast assets & Rapier physics.
    loading.setProgress(0.62, 'Generating navigation mesh…');
    await yieldFrame();
    const navPromise = level ? level.buildNavAsync() : Promise.resolve(world.navGraph());
    // A level with a finale creature loads it now, so its textures and shaders are ready long before its scene.
    const juggernautPromise = level?.anchor(JUGGERNAUT_REVEAL_ANCHOR)
      ? loadJuggernaut(import.meta.env.BASE_URL).then((j) => {
          if (disposed) j?.dispose(); // the load failed elsewhere while this was in flight
          else juggernaut = j;
        })
      : Promise.resolve();
    // A level's scenery creatures (spec scenery-creatures, openspec ep02-vault-checkpoint D5) load now too; a level
    // without any loads nothing.
    const pacersPromise = level
      ? Pacers.load({ level, events, audio, flags: () => game.flags, speaking: () => speech?.speaking() != null }, import.meta.env.BASE_URL).then((p) => {
          if (disposed) p?.dispose();
          else pacers = p;
        })
      : Promise.resolve();
    const [, [bodyLibrary, , weaponModels], physicsFactory] = await Promise.all([navPromise, castAssetsPromise, physicsPromise, juggernautPromise, pacersPromise]);
    // The rifle's model only where it can be held (ep04-scar-rifle D2): its pickup or rounds in the level, a loadout carrying it,
    // or `?debug&rifle`.
    const carriedWeapons: readonly string[] =
      intent.kind === 'load' || intent.kind === 'nextEpisode'
        ? intent.save.loadout.weapons
        : intent.kind === 'newGame'
          ? (episodeManifest(intent.episode ?? DEFAULT_EPISODE).startLoadout?.weapons ?? [])
          : [];
    if (level && rifleInReach(level.source.pickups ?? [], carriedWeapons, launch.debug.enabled && new URLSearchParams(location.search).has('rifle'))) {
      weaponModels.rifle = await loadRifleModel(weaponModels.pistol);
    }
    bodyModels = bodyLibrary;
    level?.setBodyModels(bodyModels);
    const sequenceDefs = loadSequences();
    const validatedKills = validate(validateKillTable, killsJson, 'data/kills.json');
    const validatedRoomFoley = validate(validateRoomFoley, roomFoleyJson, 'data/roomFoley.json');
    const validatedOverheard = validate(validateOverheard, overheardJson, 'data/episodes/ep01/overheard.json');
    // Continue starts a new session on the same URL. A previous stairwell jump
    // must not reposition the player after the saved checkpoint has restored.
    const restoringStairwell = intent.kind === 'load' && intent.save.level === 'stairwell';
    const entryJump = launch.debug.enabled && !restoringStairwell ? new URLSearchParams(location.search).get('jump') : null;
    const savedVisit = intent.kind === 'load' ? intent.save.flags.ud_visit : null;
    const upperJump = entryJump ?? (launch.autoLoad && new URLSearchParams(location.search).has('rifle') ? 'ud_armfight' : null);
    const visit = sessions.upper?.upperVisit(level?.source.id ?? '', launch.debug.enabled, typeof savedVisit === 'string' ? savedVisit : upperJump);
    if (visit && visit !== 'ud_armfight') events.emit('upper:visit', { active: true });
    // Keep the same clips through the booth actor's handoff and checkpoint respawns.
    if (visit && visit !== 'ud_bunks') {
      const motion = await mocapPromise;
      const profiles = sessions.upper.storyVisit(visit) ? ['priya', 'heins'] : ['priya'];
      await loadMocapPacks(motion, profiles);
      for (const profile of profiles) {
        motion.retainPack(profile);
        cleanups.push(() => motion.releasePack(profile));
      }
    }
    const visitModels = visit ? ['priya', ...(sessions.upper.storyVisit(visit) ? ['heins', 'guard1', 'priya_arm', 'priya_head', 'priya_chest'] :
      visit === 'ud_operations' ? ['priya_chest'] : visit === 'ud_laundry' ? ['priya_arm'] : [])] : [];
    const hasDebugEnemies = Boolean(new URLSearchParams(location.search).get('enemies'));

    // Destination-scoped gameplay audio (openspec stream-gameplay-audio): prepare immediate player, room,
    // and scene recordings in parallel with navmesh/cast, then stream adjacent/approach rooms in the background.
    let immediateAudioReady: Promise<unknown> = Promise.resolve();
    const liveDoorStates = (): Map<string, string> => new Map(Object.entries(level?.doorStates() ?? {}));
    if (level) {
      const lvl = level;
      const levelSolo = lvl.source.rooms.some((r) => r.id === 'freight_hall');
      const epManifest = intent.kind === 'newGame' ? episodeManifest(intent.episode ?? DEFAULT_EPISODE) : null;
      const entryAudioState = resolveEntryAudioState(lvl, intent, {
        jump: entryJump,
        seq: launch.debug.seq,
        hasDebugEnemies,
        episodeStartWeapons: epManifest?.startLoadout?.weapons,
        search: location.search,
      });
      const plan = new AudioSamplePlan({
        level: lvl.source,
        sequences: sequenceDefs,
        kills: validatedKills,
        roomFoley: validatedRoomFoley,
        soundLoops: lvl.soundLoops(),
        hasSquad: !levelSolo,
        overheardRoom: validatedOverheard.room,
      });
      audioStreamer = new AudioSampleStreamer({
        audio,
        menuAudio,
        plan,
        state: () => ({
          room: lvl.currentRoomId(),
          flags: game ? game.flags : entryAudioState.flags,
          runningScenes: sequences?.running().map((r) => r.id) ?? [],
          doorStates: liveDoorStates(),
          ownsShotgun: viewmodel ? viewmodel.owns('shotgun') : entryAudioState.ownsShotgun === true,
          ownsRifle: viewmodel?.owns('rifle') === true,
          hasDebugEnemies,
        }),
      });
      immediateAudioReady = audioStreamer.prepareImmediate(entryAudioState);
    } else {
      const sandboxKind = levelParam === 'lab' || levelParam === 'corner' ? levelParam : 'demo';
      const sandboxRes = resolveSandboxAudio({ kind: sandboxKind, hasDebugEnemies });
      immediateAudioReady = audio.loadSamples({ names: sandboxRes.immediate, concurrency: 4 });
    }
    immediateAudioReady.catch(() => undefined);
    // Streamed body models (body-model-streaming, openspec stream-cast-body-models): the loading screen loads those in
    // range of the start room, and a streamer takes over after the fade. `?bodyStream=off` makes every model resident.
    const bodyStream = new URLSearchParams(location.search).get('bodyStream') !== 'off';
    if (level && bodyStream) {
      const lib = bodyLibrary;
      const lvl = level;
      const streamed = streamedModelIds(lib.table);
      const streamedSet = new Set(streamed);
      const range = new BodyModelRange(lvl.source, sequenceDefs, (m) => streamedSet.has(m));
      const roomPoint = new THREE.Vector3();
      const surfaceTextures = (id: string): THREE.Texture[] => {
        const out = new Set<THREE.Texture>();
        for (const surf of Object.values(lib.get(id)?.surfaces ?? {})) {
          if (surf.map) out.add(surf.map);
          if (surf.normalMap) out.add(surf.normalMap);
        }
        return [...out];
      };
      const streaming = new BodyStreaming({
        library: lib,
        range,
        streamed,
        doors: lvl.source.doors,
        playerRoom: () => lvl.currentRoomId(),
        roomOf: (p) => lvl.roomAt(roomPoint.set(p.x, p.y + 0.5, p.z))?.data.id ?? null,
        runningScenes: () => sequences?.running().map((r) => r.id) ?? [],
        // The player's body is loaded before the fade and held for the session (D8).
        // Every body the level's acts can put there, so an act change never waits for a download (ep02-josh-arrival D2).
        pinned: bodyOff ? [] : [...visitModels, ...actBodies(lvl.source.acts, episodeBodyId).map((look) => CAST[look]?.model).filter((m): m is string => !!m)],
        npcs: {
          bodyPlaces: () => npcs?.bodyPlaces() ?? [],
          modelPinned: (m) => npcs?.modelPinned(m) ?? false,
          dropBodies: (m) => npcs?.dropBodies(m),
          buildWaiting: (m) => npcs?.buildWaiting(m) ?? false,
        },
        // D5: upload a few textures a frame, compile a sample under the scene's lights out of view, keep its materials.
        warm: (id) =>
          warmSteps(id, {
            renderer: renderer!,
            textures: surfaceTextures,
            sample: (m) => {
              warmBodies?.addModel(m);
              warmBodies?.group.position.set(camera.position.x, camera.position.y - 20, camera.position.z);
              warmBodies?.group.updateMatrixWorld(true);
              return warmBodies?.group ?? new THREE.Group();
            },
            compile: (root) => {
              const linked = compileForPlay(renderer!, root, camera, scene);
              // Built before any body using them is visible: not the first-use compiles the report is for.
              programWatch?.accept(renderer!.info.programs ?? []);
              return linked;
            },
            releaseSample: () => warmBodies?.release(),
            buildOne: () => false,
            // One 1024 px texture (and its mipmaps) a frame.
            texturesPerStep: 1,
          }),
      });
      bodyStreaming = streaming;
      const jump = entryJump;
      const startRoom = sessionStartRoom(lvl, intent, jump);
      const start = streaming.startSet(startRoom);
      if (launch.debug.seq) for (const m of range.scenes.get(launch.debug.seq) ?? []) start.add(m);
      for (const model of visitModels) start.add(model);
      await lib.loadSet(start);
      // Warmed with the rest by the loading screen below.
      streaming.streamer.adoptWarmed(start);
      lvl.setDoorHold(streaming.holds);
      events.on('room:entered', () => streaming.roomChanged());
      console.info(`[body-models] start room ${startRoom ?? 'unknown'}: ${start.size} of ${streamed.length} streamed models loaded${start.size ? ` (${[...start].join(', ')})` : ''}`);
      if (launch.debug.enabled) (globalThis as { __bodyStreaming?: unknown }).__bodyStreaming = streaming;
    } else {
      await bodyLibrary.loadSet(Object.keys(bodyLibrary.table));
    }
    stages.begin('simulation');
    loading.setProgress(0.7, 'Initializing simulation…');
    await yieldFrame();

    // Adaptive scores (music bus).
    const renderScore = (id: string): Promise<RenderedScore> =>
      new Promise((resolve, reject) => {
        const s0 = performance.now();
        const worker = new Worker(new URL('../audio/scoreWorker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = (e: MessageEvent<ScoreWorkerReply>): void => {
          worker.terminate();
          if ('error' in e.data) return reject(new Error(e.data.error));
          console.info(`[audio] score ${id} rendered in ${(performance.now() - s0).toFixed(0)} ms`);
          resolve(e.data.score);
        };
        worker.onerror = (e): void => {
          worker.terminate();
          reject(new Error(e.message));
        };
        worker.postMessage({ id });
      });
    score = new ScorePlayer(engineScoreAudio(audio), scores, renderScore);
    shell.setActiveScore(score);

    if (room) {
      const { DemoRoomAudio } = await import('../world/demoRoomAudio.ts');
      roomAudio = new DemoRoomAudio(audio, room, new Rng('room-audio'));
      roomAudio.start();
    } else {
      ambience = new AmbienceDirector(audio, new Rng('level-ambience'));
      if (!level) ambience.enterRoom('hull_hum');
      if (level) propAudio = new PropAudioController(audio, level.soundLoops());
    }

    camera.position.copy(world.spawn.position);
    input = new Input(canvas, keymap, events, shell.gamepad);
    const freeCam = new FreeCamera(camera, input, () => settings.get());
    freeCam.yaw = world.spawn.yaw;
    freeCam.speed = 2.5;
    freeCam.bounds = world.bounds;

    // The player's body is left out of the feeds (D7): seen from outside it has no head.
    feedGl = createFeedGl({
      renderer,
      scene,
      view: (eye, draw, cam) => {
        const body = playerBody?.group;
        const was = body?.visible ?? false;
        if (body) body.visible = false;
        try {
          if (level) level.renderFromEye(eye, draw, cam);
          else draw();
        } finally {
          if (body) body.visible = was;
        }
      },
    });
    cameraFeeds = new CameraFeeds({ root: world.group, draw: feedGl });
    events.on('level:reset', () => cameraFeeds!.reset());

    const flashlight = new Flashlight(scene, camera);
    activeFlashlight = flashlight;
    // The flashlight lights what the player sees (ep02-freight-followups D9: a creature is never moved in his view).
    level?.setViewLight(flashlight.light);
    const interactions = new Interactions();
    let currentPreset = (): (typeof difficulties)['standard'] => difficulties.standard;
    const player = new Player({
      camera,
      input,
      events,
      settings: () => settings.get(),
      flashlight,
      // An act without a flashlight (Josh's, ep02-audit-fixes D6): the key does nothing.
      flashlightAllowed: (): boolean => actFlashlight(level?.source.acts, game.flags),
      interactions,
      // The Upper Deck party has no field medic. Never prompt Jay to wait for a remote voice.
      difficulty: () => visit && sessions.upper.storyVisit(visit)
        ? { ...currentPreset(), revivesPerCheckpoint: 0 }
        : currentPreset(),
      world: world.playerWorld,
    });
    post = createPost(renderer, scene, camera, settings.get().quality, {
      pistol: weaponModels.pistol.model,
      shotgun: weaponModels.shotgun.model,
      ...(weaponModels.rifle ? { rifle: weaponModels.rifle.model } : {}),
    });
    if (level) post.volumetricFog.setVolumes(level.fogVolumes());
    if (launch.debug.enabled) (globalThis as { __post?: unknown }).__post = post;
    // The claw marks a hit leaves on the view (player-hit-feedback); until the atlas is in, a hit leaves none.
    const hitMarks = new HitMarks();
    const visorBlood = new VisorBlood();
    const marked = post;
    void loadHitMarkAtlas(import.meta.env.BASE_URL).then(
      (atlas) => {
        if (post !== marked) return; // shared with the body shaders (hitMarkAtlas.ts): never disposed here
        marked.grade.uMarks.value.dispose();
        marked.grade.uMarks.value = atlas;
        renderer?.initTexture(atlas);
      },
      (error) => console.warn('[hit marks] atlas not loaded', error),
    );
    waterSystem = level ? new WaterSystem(level) : null;
    const splashSize = new THREE.Vector2();

    toasts = new Toasts(document.body);
    // Delays counted in play time: stepped by the fixed loop, so a frozen scene holds them (game-pause).
    const sceneTimers = new SceneTimers();
    const hud = new PlayerHud(uiRoot, el<HTMLElement>('#interact'), keymap.interact[0] ?? 'KeyE', sceneTimers, XBOX_ACTIONS.interact);
    hud.connect({ events, camera, settings, reloadKey: `${keyLabel(keymap.reload[0] ?? 'KeyR')} / ${XBOX_ACTIONS.reload}` });
    cleanups.push(() => hud.dispose());
    // The visor boots up when play starts: after the opening, a load or a checkpoint restore (visor-hud D11).
    events.on('sequence:ended', ({ id, cancelled }) => {
      if (id === INTRO_SEQUENCE && !cancelled) hud.boot();
    });
    events.on('game:restarted', () => hud.boot());
    cutscene = new CutsceneController({
      sequences: () => sequences,
      input,
      settings,
      player,
      hud,
      ui: new CutsceneUi(uiRoot),
      timers: sceneTimers,
      skipKeyLabel: () => `${keyLabel(keymap.skipCutscene[0] ?? 'Space')} / ${XBOX_ACTIONS.skipCutscene}`,
      hasIntro: () => level?.anchor('post_front') != null,
    });

    // The weapons in hand. An act with weapons of its own sets what is carried aside (ep03-left-outside D7).
    const actLoadout = new ActLoadout(
      {
        capture: () => {
          const vm = viewmodel;
          const weapons = weaponsFromFlags(game.flags);
          if (!vm) return stockLoadout(weapons);
          return { weapons, ammo: Object.fromEntries(weapons.map((w) => [w, { mag: vm.ammoOf(w).loaded, reserve: vm.ammoOf(w).reserve }])) };
        },
        apply: (l) => {
          for (const w of l.weapons) {
            const a = l.ammo[w];
            if (a) viewmodel?.setAmmo(w, a.mag, a.reserve);
          }
        },
      },
      () => currentAct(level?.source.acts, game.flags),
    );
    let stalkerDeathOverlay: HTMLElement | null = null;
    const game: Game = new Game({
      ownsPointer: () => stalkerDeathOverlay !== null,
      events,
      settings,
      saves,
      difficulties,
      input,
      camera,
      player,
      interactions,
      freeCam,
      flashlight,
      world,
      audio,
      menuAudio,
      toasts,
      hud,
      cutscene,
      timers: sceneTimers,
      inventory,
      map: mapState,
      // Weapons and ammo for saves and episode handoffs (add-episode-select D5). The viewmodel is made further down.
      loadout: actLoadout,
      recoverEye: (save) => (level && save.level === level.source.id ? recoveredSaveEye(level, save) : null),
    });
    currentPreset = () => game.preset;
    // All endings record progress before the roll can be skipped or the session torn down.
    const finishEpisode = (): string => {
      const id = game.episode;
      const next = episodeAfter(id)?.id ?? null;
      shell.profile?.complete(id, next);
      game.writeEpisodeEnd(next);
      return id;
    };
    // Props shown by a flag read the game's flags (level-kit "Props shown by a flag", openspec ep02-wing-breach D5).
    level?.setFlagSource(() => game.flags);
    // A scene's `screen:state { id, state }` puts an identified specimen screen in a fault, or back (openspec ep02-wing-pacing D5).
    resetSpecimenScreenStates();
    events.on('screen:state', ({ id, state }) => setSpecimenScreenState(String(id), String(state)));

    let setWayfindingSpotlight: ((on: boolean) => void) | null = null;
    /** When a story line last played (game time, s): tutorial pop-ups wait TUTORIAL_STORY_GAP after it. */
    let lastStoryLineAt = -Infinity;
    const tutorials = new TutorialPrompts({
      parent: uiRoot,
      events,
      settings,
      input,
      profile: new TutorialProfile(persistentStore(launch.scratch)),
      bindings: (a) => keymap[a],
      mode: () => game.mode,
      playTime: () => game.playTime,
      // A pop-up pauses the game: never over a story line, nor in the short gap between two (a radio call's lines).
      onRails: (): boolean => {
        if (speech?.speaking()?.priority === 'story') lastStoryLineAt = game.playTime;
        // The bio-synthesizer's close-up locks the body but is the very moment its card is for (ep02-wing-pacing D3).
        return (player.onRails && !chemOperate?.operating) || (sequences?.skippable ?? false) || game.playTime - lastStoryLineAt < TUTORIAL_STORY_GAP;
      },
      sequenceRunning: (id) => sequences?.isRunning(id) ?? false,
      // No flashlight in the act counts as on: the prompt never teaches a light the player does not have.
      flashlightOn: () => flashlight.on || !actFlashlight(level?.source.acts, game.flags),
      focusId: () => interactions.focus?.target.id ?? null,
      onSpotlight: (on) => setWayfindingSpotlight?.(on),
      onControllerDismiss: () => {
        shell.gamepad?.quarantine();
        input?.setGamepad(EMPTY_GAMEPAD);
      },
    });

    gore = new GoreSystem(new Rng('game-gore'), level ? (x, z) => level!.floorAt(x, z) : undefined);
    if (launch.reducedGore) gore.mode = 'reduced';
    if (level) gore.setColliderWorld(level.collision);
    const waterFx = level && level.water.all().length ? new WaterDisturbances(level.water) : null;
    if (waterFx && level) {
      for (const r of level.source.rooms) for (const e of r.water?.emitters ?? []) waterFx.addEmitter({ kind: e.kind, x: e.at[0], z: e.at[1], rate: e.rate, radius: e.radius, strength: e.strength });
    }
    if (waterFx) gore.onLand = (x, y, z, size) => waterFx.land(x, y, z, size);
    if (level && level.water.all().length) gore.waterLevelAt = (x, z) => level!.water.at(x, z)?.level ?? null;

    sparks = level
      ? new Sparks((x, z) => {
          const body = level!.water.at(x, z);
          return body ? { y: body.level, water: true } : { y: level!.floorAt(x, z), water: false };
        })
      : null;
    if (sparks) {
      scene.add(sparks.points);
      sparks.onWater = (x, _y, z) => waterFx?.spark(x, z);
      events.on('light:sparks', (e) => {
        if (game.mode !== 'playing') return;
        sparks!.burst(e.x, e.y, e.z, e.strong);
        if (!e.strong && audio.hasSound('tubeStrike')) audio.play('tubeStrike', { bus: 'ambience', position: new THREE.Vector3(e.x, e.y, e.z), gain: 0.45, reverb: 0.3 });
      });
    }
    // Debris blown out of a doorway (ep02-audit-audio-vo D4): cosmetic, drawn only while playing.
    debris = level ? new DebrisBurst((x, z) => level!.floorAt(x, z)) : null;
    if (debris) {
      scene.add(debris.points);
      events.on('fx:debris', (e) => {
        if (game.mode !== 'playing') return;
        debris!.burst({ x: e.x, y: e.y, z: e.z }, { x: e.dx, y: e.dy, z: e.dz }, e.count, e.speed, e.embers ?? true);
      });
    }
    if (level) {
      // Warm a room's shaders ahead of its door (D40): reveal it for the compile's synchronous pass only; with
      // KHR_parallel_shader_compile the links finish off the main thread while the scene plays.
      const uploadedTextures = new WeakSet<THREE.Texture>();
      const TEX_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap', 'bumpMap'] as const;
      events.on('render:warm', ({ room }) => {
        const g = level!.roomGroup(room);
        const r = renderer;
        if (!g || !r) return;
        const wasVisible = g.visible;
        g.visible = true;
        // Pre-upload any loaded textures (e.g. R16a/R16b blood decals) so first draw does not stall on texImage2D.
        g.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!mat || typeof mat !== 'object') continue;
            const rec = mat as unknown as Record<string, unknown>;
            for (const slot of TEX_SLOTS) {
              const tex = rec[slot];
              if (tex instanceof THREE.Texture && tex.image && !uploadedTextures.has(tex)) {
                uploadedTextures.add(tex);
                r.initTexture(tex);
              }
            }
          }
        });
        void compileForPlay(r, g, camera, scene).catch(() => undefined);
        g.visible = wasVisible;
      });
      // Armoured glass (medbay-attack "Shooting the glass"): a round chips the face it struck, sparks and thunks, and stops.
      const glassHit = new THREE.Vector3();
      const glassFace = new THREE.Vector3();
      events.on('weapon:impact', (e) => {
        if (!level!.glassAt(e)) return;
        glassHit.set(e.x, e.y, e.z);
        // The panes are axis-aligned: the struck face looks back along the shot's dominant horizontal axis.
        if (Math.abs(e.dx) >= Math.abs(e.dz)) glassFace.set(-Math.sign(e.dx), 0, 0);
        else glassFace.set(0, 0, -Math.sign(e.dz));
        gore?.glassMark(glassHit.clone().addScaledVector(glassFace, 0.01), glassFace, 'crack', 0.14);
        sparks?.burst(e.x, e.y, e.z, false);
        audio.play('glassThud', { bus: 'sfx', position: glassHit.clone(), gain: 0.9, rate: 0.7, reverb: 0.25 });
        events.emit('weapon:glass', { weapon: e.weapon, x: e.x, y: e.y, z: e.z });
      });
    }
    splashes = waterFx ? new WaterSplashes() : null;
    if (waterFx && splashes) {
      scene.add(splashes.points);
      const SPLASH_SOUND: Partial<Record<SplashEvent['kind'], { name: SoundName; gain: number; reverb?: number; yOff?: number }>> = {
        bullet: { name: 'waterSplashBullet', gain: 0.55 },
        body: { name: 'waterSplashBody', gain: 0.9 },
        part: { name: 'waterSplashBullet', gain: 0.4 },
        spark: { name: 'sparkHiss', gain: 0.35 },
        // Heavy creature charging splashes: high gain carries down the 18 m R09 flooded hall past inverse distance rolloff.
        stomp: { name: 'waterSplashStomp', gain: 24, reverb: 0.45, yOff: 0.6 },
        kick: { name: 'waterSplashKick', gain: 18, reverb: 0.4, yOff: 0.5 },
      };
      waterFx.onSplash = (e) => {
        splashes!.burst(e);
        const snd = SPLASH_SOUND[e.kind];
        if (snd && game.mode === 'playing' && audio.hasSound(snd.name)) {
          audio.play(snd.name, {
            bus: 'sfx',
            position: new THREE.Vector3(e.x, e.y + (snd.yOff ?? 0.1), e.z),
            gain: snd.gain * (0.6 + 0.4 * e.size),
            reverb: snd.reverb ?? 0.3,
            rate: 0.94 + Math.random() * 0.12,
          });
        }
      };
    }
    scene.add(gore.group);
    // Soft contact shadows under every character, on every tier (render-lighting "Characters are grounded").
    const contactShadows = new ContactShadows();
    scene.add(contactShadows.mesh);
    cleanups.push(() => contactShadows.dispose());

    // Initialize Rapier physics during loading (when enabled) so mirroring never pops in mid-game.
    const collisionWorld = world.playerWorld.colliders instanceof CollisionWorld ? world.playerWorld.colliders : null;
    let pusher: PlayerPusher | null = null;
    let physicsProps: PhysicsProps | null = null;
    let freightThrows: FreightThrows | null = null;
    let wakeDebris: PhysicsDebrisBackend | null = null;
    if (collisionWorld && physicsFactory) {
      loading.setProgress(0.73, 'Initializing physics world…');
      await yieldFrame();
      physicsWorld = await PhysicsWorld.create(physicsFactory, collisionWorld);
      console.info(`[physics] ${physicsWorld.engine.name}: ${physicsWorld.staticCount} level colliders mirrored`);
      // Loose props and severed pieces are heard when they hit something (adopt-physics-engine D16).
      const hits = new ImpactAudio({ audio, listener: () => camera.position });
      impacts = hits;
      const debris = physics.switches.debris
        ? physicsDebris(physicsWorld, ({ piece, point, speed }) => void hits.play({ id: piece.object.uuid, material: 'flesh', x: point.x, y: point.y, z: point.z, speed }))
        : null;
      if (debris) gore.setDebrisBackend(debris);
      if (physics.switches.debris) {
        level?.setDebris(physicsDebris(physicsWorld, ({ piece, point, speed }) =>
          void hits.play({ id: piece.object.uuid, material: 'metal', x: point.x, y: point.y, z: point.z, speed })));
      }
      if (physics.switches.interact) {
        pusher = new PlayerPusher(physicsWorld, DEFAULT_MOTOR.radius);
        if (level) physicsProps = new PhysicsProps(physicsWorld, level, (impact) => {
          if (!freightThrows?.impact(impact)) void hits.play(impact);
        });
        // A prop a scene throws lands under the scene's own designed crash (ep02-breach-hide-polish D4).
        cleanups.push(events.on('prop:thrown', ({ id }) => hits.duck(id)));
        wakeDebris = debris;
        // Set pieces' creatures shove and throw props too (stalker-weight-and-clearance D7).
        const setPieceWorld = physicsWorld;
        level?.setPhysics({
          bodyPusher: (radius, height) => new BodyPusher(setPieceWorld, radius, height),
          knock: (from, travel, reach, strength, done, style) => void physicsProps?.knock(from, travel, reach, strength, done, style),
        });
      }
      // A creature's death falls as a ragdoll (ep03-conservatory-blackout D18); without the switch the set piece poses it.
      if (physics.switches.ragdoll) {
        const ragdollWorld = physicsWorld;
        level?.setRagdolls({ creature: (rig, root, spec, start) => new CreatureRagdoll(ragdollWorld, rig, root, spec, start) });
      }
    }
    // Freight storage (ep02-research-wing D5): its encounter runs wherever the level has the hall. A level with the hall is
    // Episode 2's research wing, where Josh walks alone: the squad stays out of the whole level.
    let coverView: import('../world/setpieces/synthesisHide.ts').HideView | null = null;
    const coverStart = new THREE.Vector3();
    let releaseCover: (() => void) | null = null;
    if (level?.source.id === 'research_wing') {
      let breath: ReturnType<AudioEngine['play']> | null = null;
      const endCover = () => {
        breath?.stop(0.03);
        breath = null;
        releaseCover?.();
        releaseCover = null;
        coverView = null;
      };
      cleanups.push(events.on('wing:hide_breath', ({ sound, ...opts }) => {
        if (!coverView || game.mode !== 'playing') return;
        breath?.stop(0.03);
        breath = audio.play(sound, { ...opts, bus: 'voice', reverb: 0.025 });
      }), events.on('wing:hide_view', (view) => {
        if (!view) return endCover();
        if (!coverView) player.eyePosition(coverStart);
        releaseCover ??= player.control.push(
          { move: 'locked', look: 'locked', interact: false, weapons: false, flashlight: false }, 'synthesis_cover',
        );
        coverView = view;
      }), endCover);
    }
    const freightOn = level?.source.rooms.some((r) => r.id === 'freight_hall') ?? false;
    // Episode 4's Upper Deck (ep04-priya-arm-fight D1): Jay is alone there too.
    const solo = freightOn || (level?.source.rooms.some((r) => r.id === 'U14') ?? false);
    /** A restart: the cast back where the level has it, and the squad beside the player. */
    const resetCast = (): void => {
      npcs?.reset();
      if (!solo) squad?.requestPlacement();
    };
    /** Hide the mates' bodies, never the squad's group: a hidden body keeps its weapon light in the scene, dark,
     *  so the count of scene lights, and with it every lit material's program, stays as the loading screen built it. */
    const hideMates = (): void => {
      for (const m of squad?.mates ?? []) m.body.group.visible = false;
    };
    // A short reverse angle through the gallery pane keeps the silent sign
    // readable from anywhere in the clearing. The player's feet stay put.
    let galleryInsert: THREE.Vector3 | null = null;
    let freightCam: { at: THREE.Vector3; lookAt: THREE.Vector3; shake: number; fov: number | null } | null = null;
    /** A freight cutscene has zoomed the camera (`fov`): it eases back to the player's setting once the scene lets go. */
    let freightFovOn = false;
    let releaseFreightCam: (() => void) | null = null;
    let freightDeathOverlay: HTMLElement | null = null;
    let stalkerPurrLoop: ReturnType<AudioEngine['loop']> | null = null;

    if (freightOn && level && collisionWorld) {
      const freightLevel = level;
      // Freight & Stalker samples stream when freight becomes reachable or active (openspec stream-gameplay-audio).
      const { FreightThrows } = await import('../world/setpieces/freight/freightThrows.ts');
      freightThrows = new FreightThrows(freightLevel, collisionWorld, physicsProps, events, interactions, camera);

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
          input?.requestLock();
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
          freightLevel.setPower(on ? 'mains' : 'backup');
        }),
        events.on('freight:ambience', ({ preset }) => {
          ambience?.setOverride(preset);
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
            if (releaseFreightCam) {
              releaseFreightCam();
              releaseFreightCam = null;
            }
          }
        }),
        events.on('freight:interlock_denied', () => {
          toasts?.show('Interlock active', 'Restore power & park the hoist first');
        }),
        // The shutters are up on the Stalker a metre away: his view jolts back, his aim stays (freight-reveal-startle D3).
        events.on('freight:startle', () => player.startle()),
        events.on('freight:catch_finish', () => {
          stopIdleLoop();
          if (releaseFreightCam) {
            releaseFreightCam();
            releaseFreightCam = null;
          }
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
      cleanups.push(() => {
        hideDeathOverlay();
        cancelFreight();
        if (releaseFreightCam) {
          releaseFreightCam();
          releaseFreightCam = null;
        }
        freightCam = null;
        for (const off of offFreight) off();
        freightThrows?.dispose();
      });
    }
    let releaseCollapseFrame: (() => void) | null = null;
    let maintainStairwellBrace: (() => void) | null = null;
    if (level && level.source.id === 'stairwell') {
      // The death screen is built below with the Conservatory's wiring; the chase's catch reaches it through here.
      const stalkerDeath: { show: (message: string, face?: THREE.Vector3) => void } = { show: () => {} };
      const offStairwell = wireStairwellChase({
        events,
        audio,
        isPlaying: () => game.mode === 'playing',
        reducedFlashing: () => settings.get().reducedFlashing,
        sayLine: (lineId) => void speech?.say(lineId),
        stopLine: (lineId) => speech?.stop(lineId),
        // The Stalker reached Okafor (ep03-stairwell-overhaul D5): the view whips round onto it, then the death screen.
        onCaught: (at) => {
          stalkerDeath.show('The Stalker ran you down in the Main Stairwell.', new THREE.Vector3(at.x, at.y, at.z));
        },
        // Giles leads the climb, then leans over the broken flight before stepping clear of the pressure lock.
        lead: {
          set: (on) => void npcs?.setLead('giles', on),
          move: (m) => npcs?.leadMove('giles', m.track, m.speed, m.watch, m.instant),
          body: () => npcs?.actor('giles', false)?.body,
          hold: (pose) => { maintainStairwellBrace = pose; },
        },
        openExit: () => level!.setDoor('D_S01_S02', 'open'),
        // The bulkhead's hits through the floor (D7): the player's own shake, none with reduced motion.
        rumble: (amount, seconds) => player.rumble(amount, seconds),
        // The Flight 8B collapse shot (ep03-conservatory-overhaul D12): a short lock with the view eased onto the flight.
        onCollapseFrame: (target) => {
          if (!target) {
            if (releaseCollapseFrame) player.cancelWalk();
            releaseCollapseFrame?.();
            releaseCollapseFrame = null;
            return;
          }
          // A runner can be against the door. Take a step to the safe lip so the landing doesn't hide the drop.
          if (!releaseCollapseFrame && (!settings.get().reducedMotion || player.body.z < -3.6 || player.body.x < 3.7)) {
            void player.walkTo(new THREE.Vector3(4.36, 32, -3.39), settings.get().reducedMotion ? 1.4 : 1.8);
          }
          // Sent again as the span falls: one lock, the view eased onto each new target.
          releaseCollapseFrame ??= player.control.push(
            { move: 'locked', look: 'locked', weapons: false, interact: false, flashlight: true },
            'stairwell_collapse',
          );
          // With reduced motion the turn is slow and gentle, never a whip.
          const reduced = settings.get().reducedMotion;
          player.lookAt(new THREE.Vector3(target.x, target.y, target.z), { duration: reduced ? 0.9 : 0.35, weight: reduced ? 0.6 : 1 });
        },
      });
      cleanups.push(offStairwell);
      cleanups.push(() => {
        releaseCollapseFrame?.();
        releaseCollapseFrame = null;
      });
      // Giles releases the reunion door on the third knock.
      cleanups.push(events.on('door:unlock' as never, ((e: { id: string }) => level!.unlock(e.id, 'script')) as never));
      // The level's checkpoints save when reached, and a death restart or a load puts the stairwell chase, the Conservatory
      // and the relay as the checkpoint had them (ep03-conservatory-overhaul D13). The cast is put back first: a restore may
      // give Giles a scripted mode of his own, which the cast's reset would end (ep03-conservatory-blackout D9).
      cleanups.push(events.on('game:restarted', resetCast));
      cleanups.push(
        wireStairwellCheckpoints({
          events,
          flags: () => game.flags,
          rearmTrigger: (id) => void level!.rearmTrigger(id),
          placeAtCheckpoint: (id) => {
            const spot = level!.checkpointSpot(id);
            if (spot) player.placeAtEye(spot.position, spot.yaw);
          },
        }),
      );

      let releaseStalkerDead: (() => void) | null = null;
      let releaseConservatoryCutscene: (() => void) | null = null;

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

      /** Episode 3's death screen for a Stalker catch, in the stairwell or the dome: `message` says where; `face` turns the view onto it first. */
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
          input?.requestLock();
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
      stalkerDeath.show = showStalkerDeath;
      // A restart, a load or the title takes the screen away.
      cleanups.push(events.on('game:restarted', () => hideStalkerDeath()), events.on('level:reset' as never, (() => hideStalkerDeath()) as never), hideStalkerDeath);

      // Giles's lines in the dome come from where he is (ep03-conservatory-blackout D9, D10), however far that is, as loud
      // as from a few steps off; Okafor's are the player's own.
      const sayFromGiles = (lineId: string, opts?: SayOptions) => {
        if (!dialogue.hasLine(lineId) || dialogue.line(lineId).speaker !== 'engineer') return speech?.say(lineId, opts);
        events.emit('voice:project', { npc: 'giles', at: 5, clear: true });
        return speech?.say(lineId, { ...opts, at: () => npcs?.head('giles') ?? null });
      };
      let rushing = false;
      cleanups.push(events.on('conservatory:rush', ({ at, instant }) => {
        if (!instant) {
          rushing = true;
          void player.walkTo(new THREE.Vector3(at.x, at.y, at.z), 4.9);
          return;
        }
        player.cancelWalk();
        rushing = false;
        // Only a skip or a blocked walk needs a correction at the cut.
        if (Math.hypot(player.body.x - at.x, player.body.z - at.z) > 0.65)
          player.placeAtEye(new THREE.Vector3(at.x, at.y + PLAYER_TUNING.eyeHeight, at.z), -Math.PI / 2);
      }));
      const offConservatory = wireConservatory({
        events,
        audio,
        isPlaying: () => game.mode === 'playing',
        sayLine: (lineId, opts) => sayFromGiles(lineId, opts)?.done,
        // Giles's handheld on his chest (as a sequence's `say from npc:` places it): radio sound plays only from there.
        radioAt: () => {
          const head = npcs?.head('giles');
          return head ? head.setY(head.y - 0.35) : null;
        },
        onCutsceneChange: (active) => {
          if (active) {
            if (!releaseConservatoryCutscene) {
              releaseConservatoryCutscene = player.control.push(
                { move: 'locked', look: 'free', weapons: false, interact: false, flashlight: true },
                'conservatory_cutscene',
              );
            }
          } else if (releaseConservatoryCutscene) {
            if (rushing) player.cancelWalk();
            rushing = false;
            input?.discardMovement();
            releaseConservatoryCutscene();
            releaseConservatoryCutscene = null;
          }
        },
        // The walk-past's shot stays on the Stalker as it goes by (the framing slows itself with reduced motion).
        onWalkpastFrame: (target, ease) => {
          player.frameView(target ? new THREE.Vector3(target.x, target.y, target.z) : null, { duration: ease, give: 0 });
        },
        onCaught: () => showStalkerDeath('The blind Stalker tracked your sound in the Conservatory.'),
        onReset: () => {
          hideStalkerDeath();
          if (releaseConservatoryCutscene) {
            releaseConservatoryCutscene();
            releaseConservatoryCutscene = null;
          }
        },
        onToast: (title, detail) => toasts?.show(title, detail),
        hearingScale: () => game.preset.stalkerHearing,
        onGallery: (phase, at, watch) => {
          galleryInsert = phase === 'quiet' ? new THREE.Vector3(at.x, at.y + 1.46, at.z) : null;
          npcs?.setGallery('giles', phase, at, galleryInsert ? { x: at.x - 2.8, y: at.y, z: at.z } : watch, level?.anchor('cons_descent')?.pos);
        },
        onRadio: (bars) => {
          galleryInsert = null;
          if (bars === 'lower') viewmodel?.setHeldProp(null);
          else if (bars === null) viewmodel?.setHeldProp(null, true);
          else {
            viewmodel?.setRadioVolume(bars);
            if (bars === 5) viewmodel?.setHeldProp('station_radio');
          }
        },
      });
      cleanups.push(offConservatory);

      const offRelay = wireRelayClimax({
        events,
        audio,
        isPlaying: () => game.mode === 'playing',
        sayLine: (lineId) => speech?.say(lineId)?.done,
        // A line nobody can say holds the scene as long as its subtitle (ep03-relay-finale-polish D2).
        lineSeconds: (lineId) => (dialogue.hasLine(lineId) ? subtitleDuration(dialogue.line(lineId).text, dialogue.line(lineId).minDuration) : 0),
        npc: (action, step) => npcs?.command(action, step),
        hasNpc: (id) => npcs?.has(id) ?? false,
        // Okafor's notebook in Mina's hand (ep03-left-outside D10).
        carry: (id, item, held) => {
          const body = npcs?.actor(id, false)?.body;
          if (body) setHandedItem(body, item, held);
        },
        onShake: (intensity, duration) => {
          events.emit('camera:shake', { amount: intensity, seconds: duration });
        },
        onToast: (title, detail) => toasts?.show(title, detail),
        prepareCredits: () => gameHost.prepareCredits?.(),
        onEpisodeComplete: () => {
          // The game host saves before the roll and releases the session once the credits cover it.
          gameHost.leadOut?.(1.2);
          gameHost.endEpisode?.({ instant: true });
        },
      });
      cleanups.push(offRelay);

      // The Signals wing (ep03-left-outside D1): its voices, people, risen staff, doors and Okafor's pistol.
      signals = wireSignalsWing({
        events,
        audio,
        isPlaying: () => game.mode === 'playing',
        flags: () => game.flags,
        say: (id, opts) => (dialogue.hasLine(id) && dialogue.line(id).speaker === 'engineer' && !opts?.at ? speech?.say(id, { ...opts, at: () => npcs?.head('giles') ?? null }) : speech?.say(id, opts)),
        stopLine: (id) => void speech?.stop(id),
        setDoor: (id, state) => void level!.setDoor(id, state),
        anchor: (id) => level!.anchor(id),
        npc: {
          command: (action, step) => npcs?.command(action, step) ?? Promise.resolve(),
          has: (id) => npcs?.has(id) ?? false,
          head: (id) => npcs?.head(id) ?? null,
          body: (id) => {
            const a = npcs?.actor(id, false);
            return a ? { pos: a.position, yaw: a.body.heading } : null;
          },
          bandage: (id, on) => npcs?.actor(id, false)?.body.setBandage(on),
        },
        enemies: {
          spawnGroup: (g, from) => enemies?.director.spawnGroup(g, from) ?? false,
          despawnGroup: (g) => enemies?.director.despawnGroup(g) ?? false,
          hold: (g, face, charge) => void enemies?.director.holdGroup(g, face, charge),
          list: () => enemies?.director.list ?? [],
          finish: (id, from) => void (enemies && squadEnemySource(enemies.director).shoot(id, 'torso', 1e4, from)),
        },
        giles: {
          post: (p) => squad?.setPost('engineer', p),
          position: () => squad!.mate('engineer').position,
          fireAt: (target, bursts) => squad?.scriptedFire({ ids: ['engineer'], target, bursts, interval: 0.24, boost: 1.4, positional: true }),
          light: (on) => squad?.setFlashlight(['engineer'], on),
          beam: () => {
            const m = squad?.mate('engineer');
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
            const a = level!.anchor(id);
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
          const a = viewmodel?.ammoOf('pistol');
          return a ? a.loaded + a.reserve : 0;
        },
        onScreen: (at, radius) => level!.playerView()?.frustum.intersectsSphere(new THREE.Sphere(new THREE.Vector3(at.x, at.y, at.z), radius)) ?? false,
        blocked: (a, b) => enemies?.director.blocked(a, b) ?? false,
        room: () => level?.currentRoomId() ?? null,
        startSequence: (id) => void sequences?.start(id),
        toast: (title, detail) => toasts?.show(title, detail),
      });
      cleanups.push(() => signals?.dispose());
      woundScene = new WoundScene({
        events,
        parent: document.getElementById('ui') ?? document.body,
        input: input!,
        control: player.control,
        reducedGore: () => gore?.mode === 'reduced',
        reducedMotion: () => settings.get().reducedMotion,
        usingController: () => input?.controllerActive ?? false,
      });
      cleanups.push(() => woundScene?.dispose());
    }
    // The level's bio-synthesizers, played in a 3D close-up (chem-synthesizer spec; openspec ep02-synth-lab D3-D4).
    const chemOperate = level
      ? new ChemOperate(level.group, {
          events,
          flags: () => game.flags,
          // A tutorial card over the close-up holds it: its dismissing [E] must not also step back.
          playing: () => game.mode === 'playing' && !game.flying && !tutorials.blocking,
          locked: () => input?.locked ?? false,
          controllerActive: () => input?.controllerActive ?? false,
          player,
          camera,
          setPrompt: (text) => hud.setOperatePrompt(text),
        })
      : null;
    if (chemOperate) {
      cleanups.push(() => chemOperate.dispose());
    }
    // Episode 3's Deck 1 camera desk (ep03-main-stairwell-refinement D4): four channels on the desk's own screen.
    const stairwellDesk =
      level && level.source.id === 'stairwell' && cameraFeeds
        ? new (await import('./stairwellDesk.ts')).StairwellDesk({
            events,
            root: level.group,
            feeds: cameraFeeds,
            player,
            onKey: () => audio.play('intercomClick', { gain: 0.35 }),
            reducedMotion: () => settings.get().reducedMotion,
            playing: () => game.mode === 'playing' && !game.flying && !tutorials.blocking,
            keys: globalThis,
          })
        : null;
    const pressureLock = level?.source.id === 'stairwell'
      ? new (await import('./pressureLock.ts')).PressureLock({
          events, level,
          flags: () => game.flags,
          operator: () => playerBody?.humanoid,
          light: (on) => squad?.setFlashlight(['engineer'], on),
          giles: () => npcs?.actor('giles', false) ?? null,
          toast: (title, detail) => toasts?.show(title, detail),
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
        })
      : null;
    if (pressureLock) {
      // A manual save can put Okafor inside a leaf which the Deck 9 restore is about to shut.
      const offLanding = events.on('game:restarted', ({ checkpoint }) => {
        if (checkpoint !== 'cp_stairwell_top' || player.body.z > -5.6) return;
        const spot = level?.checkpointSpot(checkpoint);
        if (spot) player.placeAtEye(spot.position, spot.yaw);
      });
      cleanups.push(offLanding, () => pressureLock.dispose());
    }
    let stairwellEncounter: import('./stairwellEncounter.ts').StairwellEncounter | undefined;
    if (stairwellDesk && level) {
      const { DESK_FEED_ID } = await import('./stairwellDesk.ts');
      stairwellEncounter = new (await import('./stairwellEncounter.ts')).StairwellEncounter({
        events,
        root: level.group,
        liftCar: stairwellDesk.liftCar,
        operator: () => playerBody?.humanoid,
        hasPicture: () => {
          const feed = cameraFeeds?.get(DESK_FEED_ID);
          return !!feed && feed.state === 'live' && feed.hasFrame && feed.meshes.length > 0;
        },
        losePicture: () => cameraFeeds?.apply(DESK_FEED_ID, { state: 'static', label: 'SIGNAL LOST', fullscreen: false, from: null, lookAt: null }),
        say: (id) => {
          if (!dialogue.hasLine(id)) return;
          if (dialogue.line(id).speaker === 'engineer') {
            events.emit('voice:project', { npc: 'giles', at: 5, clear: true });
            void speech?.say(id, { at: () => npcs?.head('giles') ?? null });
          } else void speech?.say(id);
        },
        toast: (title, detail) => toasts?.show(title, detail),
        light: (on) => squad?.setFlashlight(['engineer'], on),
        giles: () => npcs?.actor('giles', false) ?? undefined,
        onSeated: () => hud.setOperatePrompt(null),
        faceDoor: () => {
          if (!settings.get().reducedMotion) player.lookAt(new THREE.Vector3(-5.7, 1.35, -1.6), { duration: 0.72, weight: 0.95 });
        },
        beginPull: () => {
          const release = player.control.push({ move: 'locked', look: 'clamped', weapons: false, interact: false }, 'stairwell_lock');
          void player.walkTo(new THREE.Vector3(-5.05, 0, -2.64), 2.7);
          player.frameView(new THREE.Vector3(-5.57, 1.15, -2.64), { duration: 0.44, give: 12 });
          hud.setOperatePrompt(input?.controllerActive ? '[B]  Cancel' : '[Backspace]  Cancel');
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
        if (e.code === 'Backspace' && !e.repeat && game.mode === 'playing' && !tutorials.blocking) stairwellEncounter?.cancel();
      };
      window.addEventListener('keydown', cancelPull);
      const offDesk = interactions.add(stairwellDesk.interactable());
      const offPrompt = events.on('stairwell:camera', ({ channel }) => {
        el<HTMLElement>('#interact').classList.toggle('camera-desk', channel !== null);
        const controls = input?.controllerActive ? 'D-pad  Switch    [B]  Back' : '[A/D] or wheel  Switch    [E]  Back';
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
    const stepPhysics = (dt: number): void => {
      freightThrows?.update(dt, player.alive && player.control.state.interact && (input!.locked || input!.controllerActive) && input!.wasPressed('fire'), input!.isDown('fire'));
      if (!physicsWorld) return;
      if (pusher) {
        wakeDebris?.wakeNear(player.body, DEFAULT_MOTOR.radius + 0.8);
        pusher.update(player.body);
      }
      physicsWorld.step(dt);
      physicsProps?.sync(dt);
    };
    const resetPhysics = (): void => {
      impacts?.stopAll();
      void physicsWorld?.reset();
    };
    events.on('level:reset', resetPhysics);
    events.on('game:restarted', resetPhysics);

    const occluder = collisionWorld ? wallOccluder((...ray) => collisionWorld.raycast(...ray)) : null;
    footsteps = new FootstepAudio({
      audio,
      rng: new Rng('footsteps'),
      listener: () => camera.position,
      later: (fn, ms) => void sceneTimers.after(ms / 1000, fn),
      surfaceAt: (x, y, z) => (world!.surfaceAt ? world!.surfaceAt(x, y, z) : collisionWorld ? collisionWorld.surfaceAt(x, y, z) : world!.playerWorld.surfaceAt(x, z)),
      ...(level && level.water.all().length ? { waterDepth: (x: number, y: number, z: number) => level!.water.depthAt(x, y, z) } : {}),
      ...(occluder ? { isOccluded: occluder } : {}),
    });
    audio.setOccluder(occluder);

    const waterDepthCtx =
      level && level.water.all().length
        ? {
            waterDepth: (x: number, y: number, z: number) => level!.water.depthAt(x, y, z),
            onWade: (actor: string, x: number, y: number, z: number, speed: number, dt: number) => {
              if (game.mode === 'playing') footsteps!.slosh(actor, x, y, z, speed, dt);
            },
          }
        : {};
    const onCharacterFootstep = (step: FootstepEvent): void => {
      waterFx?.footstep(step.x, step.y, step.z, step.kind as StepKind, step.actor, step.splash);
      if (game.mode === 'playing' && !game.flying) footsteps!.playCharacter(step);
    };

    // Stage 4 (0.75..0.85): Build squad, enemies, batched cast NPCs, viewmodel.
    loading.setProgress(0.75, 'Deploying crew and squad…');
    await yieldFrame();
    const actorContext = { poses: new PoseLibrary(loadPoseFile(posesJson)), gore, bodyModels, colliders: world.playerWorld.colliders, onFootstep: onCharacterFootstep, ...waterDepthCtx };
    squad = new Squad({
      ctx: actorContext,
      nav: world.navGraph(),
      player,
      difficulty: () => game.preset,
      emit: (name, payload) => events.emit(name, payload as never),
      flags: () => game.flags,
      gameOver: () => player.damage(1e6),
    });
    scene.add(squad.group);
    // Where the player is Okafor (Episode 3), the AI Okafor is left out of the level (ep03-stairwell-overhaul D2).
    if (level?.source.acts?.some((a) => a.body === 'okafor')) squad.bench('medic');
    motionScene.flags = () => game.flags;
    const SQUAD_PROFILE: Record<string, string> = { engineer: 'giles', medic: 'okafor' };
    events.on('sequence:started', ({ id }) => motionScene.startSequence(id));
    events.on('sequence:ended', ({ id }) => motionScene.endSequence(id));
    events.on('squad:taskStarted', ({ id, task }) => SQUAD_PROFILE[id] && motionScene.setTask(SQUAD_PROFILE[id], task));
    events.on('squad:taskDone', ({ id, task }) => {
      const profile = SQUAD_PROFILE[id];
      if (!profile) return;
      const job = task === REVIVE_TASK ? squad!.mate(id).task : null;
      motionScene.setTask(profile, job && !job.done ? job.kind : null);
    });

    const accuracy = new WeaponAccuracy();
    // A player shot that bursts a living head holds the game nearly still for 40 ms of real time (visceral-gore-overhaul D13).
    const hitStop = new HitStop({
      clock: () => loop?.clock ?? null,
      state: () => ({
        playing: game.mode === 'playing' && !game.flying,
        paused: sceneFreeze.frozen,
        dead: !player.alive,
        reducedGore: actorContext.gore.mode === 'reduced',
      }),
    });
    events.on('player:died', () => hitStop.cancel());
    events.on('game:restarted', () => {
      hitStop.cancel();
      hitStop.reset();
    });
    events.on('game:mode', ({ mode }) => {
      if (mode !== 'playing') hitStop.cancel();
    });
    enemies = setupEnemies({
      events,
      ctx: actorContext,
      world,
      player,
      camera,
      flashlightOn: () => flashlight.on,
      game,
      audio,
      spawns: levelSpawns,
      squad,
      accuracy,
      hitStop,
      search: location.search,
    });
    scene.add(enemies.director.group);
    wireSquadToEnemies(squad, enemies.director, events);

    const npcFeet = new THREE.Vector3();
    const npcHead = new THREE.Vector3();
    npcs = new NpcDirector({
      ctx: actorContext,
      nav: world.navGraph(),
      colliders: world.playerWorld.colliders,
      squad,
      player: () => ({ feet: npcFeet.set(player.body.x, player.body.y, player.body.z), head: player.eyePosition(npcHead), wish: player.wish }),
      interact: (item) => interactions.add(item),
      emit: (name, payload) => events.emit(name as never, payload as never),
      sequenceRunning: () => (sequences?.running().length ?? 0) > 0,
      ...(bodyStreaming ? { bodyReady: bodyStreaming.bodyReady } : {}),
      walk: (id) => level?.walk(id) ?? null,
      setPropTransform: (id, pos, yaw) => level?.setPropTransform(id, pos, yaw) ?? false,
      setPropVisible: (id, visible) => level?.setPropVisible(id, visible) ?? false,
      propState: (id) => level?.propState(id) ?? null,
      panelDevice: (panel, near) => level?.panelDevice(panel, near) ?? null,
      kills: validatedKills,
      knock: (from, travel, reach, strength, done) => void physicsProps?.knock(from, travel, reach, strength, done),
      // The R08 slam (livelier-cart-slam): what it throws, the cart it rocks, and the aftermath a skip lays out. The Lab B
      // sweep and cart (voss-death-scene D8-D10) throw the same way; what they throw is heard quieter under their crash.
      burst: (at, reach, strength, opts) => {
        level?.fogImpulse(at.x, at.z, Math.max(0.8, reach * 0.65), Math.min(1.5, 0.7 + strength * 0.2));
        if (!physicsProps) return false;
        const { duck, ...rest } = opts;
        const out: string[] = [];
        physicsProps.burst(at, reach, strength, { ...rest, out });
        if (duck) for (const id of out) impacts?.duck(id);
        return true;
      },
      propPose: (id) => level?.propPose(id) ?? null,
      afterPose: (id) => level?.afterPose(id) ?? null,
      moveProp: (id, pos, rotation) => {
        level?.setPropPose(id, pos, rotation);
        physicsProps?.drive(id, pos, rotation);
      },
      layOut: (group) => {
        for (const a of level?.layOut(group) ?? []) physicsProps?.place(a.id, a.pos, a.rotation);
      },
      listen: (name, fn) => events.on(name as never, fn as never),
      sfx: (ids, at, gain, variant, seconds) => {
        const id = ids.find((n) => audio.hasSound(n as SoundName));
        if (!id) return false;
        // Kill sounds play as authored, except behind sealed observation glass (in-world-audio: World sound occlusion).
        audio.play(id as SoundName, { position: new THREE.Vector3(at.x, at.y, at.z), occlude: 'sealed', ...(gain !== undefined ? { gain } : {}), ...(variant !== undefined ? { variant } : {}), ...(seconds !== undefined ? { duration: seconds } : {}) });
        return true;
      },
      growl: (at) => {
        if (!audio.hasSound('zombieVoice')) return;
        // A slice of the two long groan clips, pitched down: a low growl, never the same one twice.
        audio.play('zombieVoice', {
          bus: 'sfx', gain: 1.2, rate: 0.7 + Math.random() * 0.2, variant: Math.random() < 0.5 ? 0 : 1,
          offset: Math.random() * 5, duration: 1.4 + Math.random() * 1.4,
          position: new THREE.Vector3(at.x, at.y, at.z), reverb: 0.2, occlude: 'sealed',
        });
      },
    });
    scene.add(npcs.group, npcs.fx);
    // Creature kill attackers a set piece owns (the freight Stalker, stalker-motion-and-kills D8).
    for (const a of level?.killAttackers() ?? []) npcs.registerAttacker(a.id, a.get);
    // Where people stand, for set pieces that watch them (the Conservatory keeps Giles near its Stalker, D10).
    level?.setSetPieceActors({
      playerFeet: () => player.body,
      feet: (id) => {
        if (npcs?.isSquad(id)) return npcs.squadFeet(id === 'engineer' ? 'giles' : id === 'medic' ? 'okafor' : (id as 'giles' | 'okafor'));
        const p = npcs?.actor(id, false)?.position;
        return p ? { x: p.x, y: p.y, z: p.z } : null;
      },
    });
    // Enemies a set piece runs itself: turned Priya in her Episode 4 arm fight (ep04-priya-arm-fight D4).
    const sceneEnemies: import('../world/setpieces/types.ts').SetPieceEnemies = {
      spawn: (variant, at, yaw, opts = {}) => {
        if (!enemies || !(ENEMY_VARIANT_IDS as readonly string[]).includes(variant)) return null;
        // Her joined body first: nothing until it is ready (the set piece asks again next frame).
        const model = opts.model;
        if (model && bodyModels && bodyModels.state(model) !== 'ready' && bodyModels.state(model) !== 'failed') {
          if (bodyModels.state(model) === 'absent') void bodyModels.ensure(model);
          return null;
        }
        const dir = enemies.director;
        const e = dir.spawn(variant as EnemyVariantId, at, yaw, opts);
        const head = new THREE.Vector3();
        return {
          id: e.id,
          get alive() {
            return e.alive && dir.list.includes(e);
          },
          feet: () => ({ x: e.position.x, y: e.position.y, z: e.position.z }),
          head: () => {
            e.headPos(head);
            return { x: head.x, y: head.y, z: head.z };
          },
          attacking: () => e.state === 'windup',
          errand: (goal, speed = 1.4, face) => e.setErrand(goal ? { goal: new THREE.Vector3(goal.x, goal.y, goal.z), speed, ...(face ? { face } : {}) } : null),
          hunt: (charge) => {
            if (charge) e.chargeOnSpawn(charge);
            e.sense({ x: player.body.x, y: player.body.y, z: player.body.z }, 'sound', 'player', dir);
          },
          remove: () => void dir.despawn(e),
        };
      },
    };
    level?.setSetPieceEnemies(sceneEnemies);
    events.on('armfight:say', ({ id, at }) => void speech?.say(id, { at }));
    events.on('armfight:done', () => {
      game.flags['ep04_armfight_done'] = true;
    });
    // Let the player's gunshots spurt blood and flinch the scripted R10 door-pry creature (with arms locked to the door).
    enemies.director.laidBodies = () => npcs?.laidBodies() ?? [];
    enemies.director.setCosmeticTargets(() => {
      if (!level || level.currentRoomId() !== 'R10' || (level.doorOpenness('D_R09_R10') ?? 0) <= 0.08) return [];
      const elite = npcs?.actor('r09_flood_shambler', false);
      if (!elite || !elite.body.group.visible) return [];
      return [{ body: elite.body, lockArms: true, pastDoorM: 2.2 }];
    });
    // Giles and Okafor's scripted covering fire during the R10 pry also lands cosmetic blood & head-flinch hits.
    const sqOrigin = new THREE.Vector3();
    const sqTarget = new THREE.Vector3();
    const sqDir = new THREE.Vector3();
    events.on('squad:fired', (shot) => {
      if (shot.enemy !== 'scripted' || !level || level.currentRoomId() !== 'R10' || (level.doorOpenness('D_R09_R10') ?? 0) <= 0.08) return;
      const elite = npcs?.actor('r09_flood_shambler', false);
      if (!elite || !elite.body.group.visible || !elite.body.alive) return;
      sqOrigin.set(shot.muzzle.x, shot.muzzle.y, shot.muzzle.z);
      elite.body.jointWorld('chest', sqTarget);
      sqTarget.y += (Math.random() - 0.35) * 0.35;
      sqDir.subVectors(sqTarget, sqOrigin).normalize();
      const hit = elite.body.raycast(sqOrigin, sqDir, 15);
      if (hit) elite.body.applyCosmeticHit(hit, 12, sqDir, { lockArms: true });
    });
    player.setNav(world.navGraph());
    player.setBodies(() => npcs!.solidBodies());
    // The beam dims on a near wall, door or squadmate (player-flashlight; ep01-playthrough-audit D17).
    if (collisionWorld) {
      const cw = collisionWorld;
      flashlight.setRangeProbe(
        beamProbe(
          flashlight.light,
          {
            raycast: (...ray) => cw.raycast(...ray),
            bodies: () => npcs!.solidBodies(),
            floorY: () => player.body.y,
          },
          flashlight.light.distance,
        ),
      );
    }
    if (level) {
      await npcs.spawnFromLevelAsync(level.npcSpawns(), (frac) => {
        loading.setProgress(0.76 + frac * 0.06, 'Deploying station crew…');
      });
      npcs.enableAmbientLife(level.spots());
    }
    level?.setActors(function* () {
      for (const e of enemies!.director.list) if (e.alive && e.state !== 'dormant' && e.state !== 'playDead') yield e.position;
      if (!solo) {
        for (const m of squad!.active) yield m.position;
      }
      for (const id of npcs!.ids()) {
        if (npcs!.isSquad(id)) continue;
        const a = npcs!.actor(id, false);
        if (a) yield a.position;
      }
    });
    if (level?.source.id !== 'stairwell') events.on('game:restarted', resetCast);

    // The level's act in force (first-person-body spec; openspec ep02-josh-arrival D1): null in a level with no acts.
    const actNow = () => currentAct(level?.source.acts, game.flags);
    // An unarmed act keeps the gun away the way the Episode 1 holster does (D4); the loadout still carries the pistol.
    const artReview = visit && visit !== 'ud_armfight' && !sessions.upper.storyVisit(visit);
    const sidearmUp = (): boolean => !artReview && !(visit && interactions.focus?.target.id.startsWith('ud_pull_')) && actNow()?.armed !== false && !freightThrows?.blocksWeapon && sidearmAllowed(game.flags, level?.anchor('duct_r04') != null);
    viewmodel = new Viewmodel({
      scene,
      camera,
      input,
      player,
      events,
      models: weaponModels,
      enabled: () => game.mode === 'playing' && !game.flying && player.alive && player.control.state.weapons && !tutorials.blocking && sidearmUp(),
      visible: () => game.mode !== 'title' && !game.flying,
      // Before the drop's first duct bang the pistol is not in view at all (the flashlight is); it is drawn when it comes up.
      armed: sidearmUp,
      reducedMotion: () => settings.get().reducedMotion,
      owns: (id) => actNow()?.loadout ? actNow()!.loadout!.weapons.includes(id) : id === 'pistol' || !(level?.source.pickups ?? []).some((p) => p.kind === `weapon_${id}`) || game.flags[`weapon:${id}`] === true,
    });
    // The player's body under the camera (first-person-body spec, player-body-in-game D1-D6): the act's named look, or
    // the episode's, driven in the render step. Its eye nods over it. The act can change in play (a sequence sets its
    // flag, a load or jump restores it): `syncPlayerBody` then builds the new body (ep02-josh-arrival D2).
    const bodyPoses = new PoseLibrary(loadPoseFile(posesJson));
    const bodyWorld = world;
    const bodyGore = gore;
    let playerBodyLookId: string | undefined;
    const syncPlayerBody = (): void => {
      const want = bodyOff ? undefined : (actNow()?.body ?? episodeBodyId);
      if (want === playerBodyLookId) return;
      playerBodyLookId = want;
      if (playerBody) {
        scene.remove(playerBody.group);
        playerBody.dispose();
        playerBody = null;
      }
      const look = want ? (CAST[want] ?? null) : null;
      if (look) {
        playerBody = new PlayerBody(look, {
          poses: bodyPoses,
          gore: bodyGore,
          bodyModels: bodyLibrary,
          colliders: bodyWorld.playerWorld.colliders,
          // Wet legs in standing water; the player's own slosh and footsteps are already heard, so none from the body.
          ...(level && level.water.all().length ? { waterDepth: (x: number, y: number, z: number) => level!.water.depthAt(x, y, z) } : {}),
        });
        scene.add(playerBody.group);
      }
      player.eyeNod = playerBody ? PLAYER_EYE_NOD : 0;
    };
    syncPlayerBody();
    // Neither the viewmodel nor the player's body is in the water's mirror (D7).
    if (waterSystem) {
      waterSystem.hideFromReflection = () => {
        const hide = viewmodel!.group.children.filter((c) => !(c instanceof THREE.Light));
        if (playerBody) hide.push(playerBody.group);
        return hide;
      };
    }
    hud.setAmmoSource(() => {
      if (!sidearmUp()) return null;
      const id = viewmodel!.weapon;
      return { name: id, ...viewmodel!.ammoOf(id), mag: viewmodel!.magSize(id), reloading: viewmodel!.reloading };
    });

    // Dialogue & voice player (throttled background VO decoding starts after pre-warm).
    const dialogue = loadDialogueLibrary();
    voicePlayer = new WebAudioVoicePlayer({ ctx: audio.ctx, master: audio.buses.voice, reverbIn: audio.voiceReverbIn, hold: audio });
    memProbe?.attach({
      threeInfo: () => renderer!.info.memory,
      audioBytes: () => audioBytes() + (voicePlayer?.decodedBytes() ?? 0),
    });

    // Room intercoms (overhaul-priya-r08-death D25): each grille relays its source rooms while live.
    audio.clearIntercoms();
    const intercomGrilles = level?.intercoms() ?? [];
    for (const g of intercomGrilles) {
      const sources = new Set(g.sources);
      audio.addIntercom(g.id, g.position, (p) => sources.has(level!.roomAt(p)?.data.id ?? ''), g.level);
    }
    const tapAt = new THREE.Vector3();
    voicePlayer.setIntercomTap((p) => audio.intercomInputs(tapAt.set(p.x, p.y, p.z)));
    /** Whether the player hears a live grille relaying `from`: in the grille's room or a room opening onto it. */
    const relayedToPlayer = (from: THREE.Vector3): boolean => {
      if (!level || intercomGrilles.length === 0) return false;
      const here = level.roomAt(camera.position)?.data.id;
      if (!here) return false;
      for (const g of intercomGrilles) {
        if (!audio.intercom(g.id)?.relays(from)) continue;
        if (here === g.room || level.neighbours(g.room).includes(here)) return true;
      }
      return false;
    };
    // voiceProject steps (voice-playback: A scene can project a voice), by NPC id.
    const projectedVoices = new Map<string, number>();
    // A "clear" projection also lifts the wall muffling and attenuation (the voice carries as if in the open).
    const clearVoices = new Set<string>();
    events.on('voice:project', ({ npc, at, clear }) => {
      if (at === null) {
        projectedVoices.delete(npc);
        clearVoices.delete(npc);
      } else {
        projectedVoices.set(npc, at);
        if (clear) clearVoices.add(npc);
        else clearVoices.delete(npc);
      }
    });

    const voiceFrom = new THREE.Vector3();
    const hearing = (line: DialogueLine, at: SayOptions['at'], opts: SayOptions): Hearing => {
      if (line.channel === 'pa') {
        if (line.priority !== 'background' || !at || !level) return 'everywhere';
        const p = at();
        if (!p) return 'everywhere';
        voiceFrom.set(p.x, p.y, p.z);
        const a = voiceAudibility(level.voicePath(voiceFrom, camera.position));
        const distance = voiceFrom.distanceTo(camera.position);
        return { gain: a.gain, cutoffHz: a.cutoffHz, distance, audible: a.level >= EARSHOT_LEVEL };
      }
      if ((line.channel !== 'local' && !opts.handset) || !at || !level) return 'everywhere';
      const p = at();
      if (!p) return 'everywhere';
      voiceFrom.set(p.x, p.y, p.z);
      // A scene's "through a wall": one fixed muffle, the same as a sound effect's, from the straight-line distance (D8).
      if (opts.through === 'wall') {
        const distance = voiceFrom.distanceTo(camera.position);
        const w = throughWallVoice(distance);
        return { gain: w.gain, cutoffHz: w.cutoffHz, distance, audible: true };
      }
      const a = voiceAudibility(level.voicePath(voiceFrom, camera.position));
      const distance = voiceFrom.distanceTo(camera.position);
      const speakerId = projectedVoices.size > 0 ? (speakerNpcId(line.speaker) ?? '') : '';
      const projectAt = projectedVoices.size > 0 ? projectedVoices.get(speakerId) : undefined;
      const clear = projectAt !== undefined && clearVoices.has(speakerId);
      const gain = projectAt !== undefined ? (clear ? Math.max(a.gain, 1) : a.gain) * projectionGain(distance, projectAt) : a.gain;
      const relayed = relayedToPlayer(voiceFrom);
      return { gain, cutoffHz: clear ? 20000 : a.cutoffHz, distance, audible: a.level >= EARSHOT_LEVEL, ...(relayed ? { relayed } : {}) };
    };
    speech = new SpeechManager(events, dialogue, voicePlayer, { hearing });
    const speakerHead = new THREE.Vector3();
    const pooledVoice = new Map<string, string>();
    const speakerNpcId = (speaker: string): string | null => {
      const held = pooledVoice.get(speaker);
      if (held && npcs!.has(held)) return held;
      const options = npcCandidatesForSpeaker(speaker).filter((id) => npcs!.has(id));
      if (options.length <= 1) return options[0] ?? null;
      let best: string | null = null;
      let bestD = Infinity;
      for (const id of options) {
        const a = npcs!.actor(id, false);
        if (!a || !a.body.alive) continue;
        const d = a.position.distanceToSquared(camera.position);
        if (d < bestD) {
          bestD = d;
          best = id;
        }
      }
      if (best) pooledVoice.set(speaker, best);
      return best;
    };
    const speakerHeadAt = (speaker: string): { x: number; y: number; z: number } | null => {
      const id = speakerNpcId(speaker);
      const body = id ? npcs!.actor(id, false)?.body : null;
      if (!body) return null;
      const h = body.jointWorld('head', speakerHead);
      return { x: h.x, y: h.y, z: h.z };
    };
    wireSpeechActing(events, (speaker) => {
      const id = speakerNpcId(speaker);
      return id ? (npcs!.actor(id, false)?.body ?? null) : null;
    });
    const talkerId = (speaker: string): string | null => (speaker === 'player' ? 'player' : speakerNpcId(speaker));
    const addresseeId = (to: string | undefined): string | null => {
      if (!to) return null;
      if (to === 'player') return 'player';
      const stripped = to.startsWith('npc:') ? to.slice(4) : to;
      if (npcs!.has(stripped)) return stripped;
      const mapped = npcIdForSpeaker(stripped);
      return mapped && npcs!.has(mapped) ? mapped : null;
    };
    wireListenLook(events, npcs!, talkerId, addresseeId);
    events.on('speech:ended', (e) => pooledVoice.delete(e.speaker));
    new Subtitles(uiRoot, events, settings);
    storyDucker = new StoryDucker(events, audio);

    const say = (id: string, opts?: SayOptions & ScriptSpeechOptions) => {
      if (!dialogue.hasLine(id)) {
        console.warn(`[speech] unknown line "${id}"`);
        return null;
      }
      if (dialogue.line(id).channel === 'pa') {
        const onboardTrainPa = id === 'r16_pa_01' || id === 'r16_pa_02';
        const pinnedGrille = onboardTrainPa ? null : (level?.paSpeakerAt(camera.position, opts?.fixture)?.clone() ?? null);
        return speech!.say(id, {
          ...opts,
          // The train's own announcements stay overhead of Jay, wherever the ride carries him (voice-playback: Station PA).
          ...(onboardTrainPa ? { follow: true } : {}),
          at: () =>
            onboardTrainPa
              ? new THREE.Vector3(camera.position.x, camera.position.y + 0.8, camera.position.z)
              : pinnedGrille,
        });
      }
      const line = dialogue.line(id);
      // Someone else's radio: heard out of that speaker, where it stands.
      const from = opts?.from;
      if (from && line.channel === 'radio') return speech!.say(id, { ...opts, handset: from.device, at: () => from });
      const isSquadVoice = line.speaker === 'engineer' || line.speaker === 'medic';
      if (line.channel === 'local' && !isSquadVoice && !opts?.at && speakerHeadAt(line.speaker)) {
        const speaker = line.speaker;
        return speech!.say(id, { ...opts, at: () => speakerHeadAt(speaker) });
      }
      return speech!.say(id, opts);
    };
    const killLines = new Map<string, string>();
    events.on('kill:say', ({ npc, line }) => {
      if (say(line, { overlap: true })) killLines.set(npc, line);
    });
    // Whatever she is still saying ends the moment she splits open (a scream longer than the beats before it is cut, not finished).
    events.on('kill:burst' as never, (({ npc }: { npc: string }) => {
      const line = killLines.get(npc);
      if (line === undefined) return;
      killLines.delete(npc);
      speech!.stop(line);
    }) as never);
    events.on('kill:cut', ({ npc }) => {
      const line = killLines.get(npc);
      if (line === undefined) return;
      killLines.delete(npc);
      speech!.stop(line);
    });
    events.on('game:restarted', () => {
      speech!.stopAll();
      storyDucker!.reset();
    });

    // Jay can act: not on rails or in a cutscene.
    const freeControl = (): boolean => player.alive && !player.onRails && !(sequences?.skippable ?? false);
    /** A line is audible or a Commons pair is saying an exchange. */
    const commonsTalk = (): boolean => speech!.speaking() !== null || overheard!.current !== null;
    /** The intro is over, so the Commons is Jay's to walk round. */
    const commonsOpen = (): boolean => !!game.flags[COMMONS_OPEN_FLAG];
    const currentStationPhase = (): StationPhase =>
      game.flags['station_power'] === 'backup' ? 'blackout' : game.flags['drop_started'] ? 'lockdown' : 'morning';

    // The voiced station pairs/groups and solo ambient speakers (in-world-audio: Multi-room overheard).
    const overheardData = validatedOverheard;
    npcs!.keepInPlace(
      overheardData.exchanges.map((x) => x.chat).filter((c): c is string => c !== undefined),
      () => !game.flags['drop_started'],
    );
    overheard = new OverheardDirector(overheardData, {
      say: (id, channel) => void say(id, { channel }),
      stop: (id) => speech!.stop(id),
      ready: (id) => voicePlayer!.hasRecorded(dialogue.line(id)),
      flag: (name) => !!game.flags[name],
      setFlag: (name) => void (game.flags[name] = true),
      playerRoom: () => level?.roomAt(camera.position)?.data.id ?? null,
      freeControl,
      sceneRunning: (room) => sequences?.runningIn(room) ?? false,
      higherSpeech: () => speech!.speaking() !== null,
      pair: (chat) => {
        const g = npcs!.chatGroup(chat);
        return g ? { distance: g.position.distanceTo(camera.position), free: g.free } : null;
      },
      solo: (npcId) => {
        const s = npcs!.soloSpeaker(npcId);
        return s ? { distance: s.position.distanceTo(camera.position), free: s.free } : null;
      },
      suspend: (chat, on) => npcs!.suspendChat(chat, on),
    });
    events.on('speech:ended', (e) => overheard?.lineOver(e.id, e.reason));
    events.on('speech:dropped', (e) => overheard?.lineOver(e.id, 'dropped'));
    events.on('game:restarted', () => overheard!.reset());

    // Periodic ambient Station PA announcements (in-world-audio & dialogue-channels specs).
    const allPaLines = dialogue.allLines().filter((l) => l.channel === 'pa' && l.priority === 'background');
    ambientPa = new AmbientPaDirector(
      {
        morning: allPaLines.filter((l) => l.id.startsWith('amb_pa_morning_')).map((l) => l.id),
        dark: allPaLines.filter((l) => l.id.startsWith('amb_pa_dark_')).map((l) => l.id),
      },
      {
        say: (id, channel) => void say(id, { channel }),
        stop: (id) => speech!.stop(id),
        ready: (id) => voicePlayer!.hasRecorded(dialogue.line(id)),
        phase: currentStationPhase,
        introOver: commonsOpen,
        // Pause the background director and cut off a notice already playing. Scripted PA lines use say() directly.
        freeControl: () => freeControl() && !(freightOn && freightOwnsPa(level?.currentRoomId())),
        inCombat: () => guidance?.barks.inCombat ?? false,
        playerRoom: () => level?.roomAt(camera.position)?.data.id ?? null,
        sceneRunning: (room) => sequences?.runningIn(room) ?? false,
        higherSpeech: () => speech!.speaking() !== null,
        overheardRunning: () => overheard!.current !== null,
        grilleDistance: () => {
          const g = level?.paSpeakerAt(camera.position);
          return g ? g.distanceTo(camera.position) : null;
        },
      },
    );
    events.on('speech:ended', (e) => ambientPa?.lineOver(e.id));
    events.on('speech:dropped', (e) => ambientPa?.lineOver(e.id));
    events.on('game:restarted', () => ambientPa?.reset());
    events.on('level:reset', () => ambientPa?.reset());
    // The other Commons conversations, and the pairs between exchanges (in-world-audio: Conversation murmur).
    murmur = new ConversationMurmur(audio, (at) => (level ? voiceAudibility(level.voicePath(at, camera.position)).gain : 1));
    // The room itself (in-world-audio: Chairs scrape, Cups and cutlery, Kitchen sounds, Bram makes a brew).
    commonsSounds = new CommonsSounds(audio, { room: overheardData.room, counter: level?.anchor('counter')?.pos ?? null });
    roomFoley = new RoomFoleyDirector(audio, validatedRoomFoley);
    npcs!.watchSpots((_, spot) => commonsSounds?.chair(spot));
    const cookStand = level?.anchor('cook_stand');
    const cookCoffee = level?.anchor('cook_coffee');
    const machine = level?.anchor('coffee_machine')?.pos;
    if (cookStand && cookCoffee && machine) {
      cookBrew = new CookBrew(
        {
          cook: npcs!.routineBody(COOK_BREW_TUNING.npc),
          introOver: commonsOpen,
          over: () => !!game.flags['drop_started'],
          playerFree: () => level?.roomAt(camera.position)?.data.id === overheardData.room && freeControl(),
          talking: commonsTalk,
          sceneRunning: () => sequences?.runningIn(overheardData.room) ?? false,
          soundReady: () => audio.hasSample('coffeeBrew'),
          playSound: () => audio.play('coffeeBrew', { bus: 'sfx', position: machine, ...COOK_BREW_TUNING.sound }),
        },
        cookStand,
        cookCoffee,
      );
      npcs!.onScripted((id) => cookBrew?.interrupt(id));
    }
    events.on('game:restarted', () => {
      commonsSounds?.reset();
      roomFoley?.reset();
      cookBrew?.reset();
    });
    // A new game or a title load puts the level back without a death restart.
    events.on('level:reset', () => {
      overheard?.reset();
      murmur?.reset();
      commonsSounds?.reset();
      roomFoley?.reset();
      cookBrew?.reset();
    });

    const episodeObjectiveFiles = import.meta.glob<Record<string, unknown>>('../data/episodes/*/objectives.json', { eager: true, import: 'default' });
    checkObjectiveIdsUnique(episodeObjectiveFiles);
    const mergedObjectives: ObjectiveTable = {};
    const dialogueLineIds = new Set(dialogue.allLines().map((l) => l.id));
    for (const [path, raw] of Object.entries(episodeObjectiveFiles)) {
      Object.assign(mergedObjectives, validate(objectivesValidator(dialogueLineIds), raw, path.replace('../', '')));
    }
    if (level?.source.id === 'stairwell') cleanups.push(wireStairwellObjectives(events, () => game.flags));
    guidance = new Guidance({
      events,
      objectiveMarkers: () => settings.get().objectiveMarkers,
      input,
      ui: uiRoot,
      scene,
      camera,
      materials,
      interactions,
      toasts,
      level,
      model: mapModel,
      mapState,
      objectives: mergedObjectives,
      // Giles's and Okafor's barks, hints, room remarks and hurt grunts are Episode 1's (data/episodes/ep01/dialogue); no other
      // episode has them, so a later episode plays without those voices. A level the squad stays out of (the research wing, even
      // from a developer URL) has none either: its risen crew are met alone (ep02-jay-encounters).
      barkLines:
        sessionEpisode === DEFAULT_EPISODE && !solo
          ? dialogue.allLines().filter((l) => l.id.startsWith('bark_') || l.id.startsWith('hint_') || l.id.startsWith('room_comm_') || l.id.startsWith('hurt_'))
          : [],
      sceneRunning: (room) => sequences?.runningIn(room) ?? false,
      mateScripted: (id) => (id === 'engineer' || id === 'medic') && (squad?.mate(id).scripted ?? false),
      speech: { speaking: () => speech!.speaking(), say, stop: (id) => speech!.stop(id) },
      // The Signals wing's hints are Giles talking beside the player, not on a radio.
      sayHint: (id) => (signals && id.startsWith('sig_hint_') ? (speech?.say(id, { at: () => npcs?.head('giles') ?? null, stillValid: () => guidance?.tracker.active().some((o) => (o.hints ?? []).some((t) => t.includes(id))) ?? true }), true) : false),
      speakerAt: (sp) => {
        if (sp === 'engineer' || sp === 'medic') {
          const p = squad!.mate(sp).position;
          return { x: p.x, y: p.y + 1.6, z: p.z };
        }
        return speakerHeadAt(sp);
      },
      nav: () => world!.navGraph(),
      difficulties,
      preset: () => game.preset,
      flags: () => game.flags,
      mode: () => game.mode,
      busy: () => game.flying || player.onRails || (sequences?.skippable ?? false) || tutorials.blocking,
      paused: () => game.flying || tutorials.blocking,
      onRails: () => player.onRails,
      openMap: () => game.openMap(),
      resume: () => game.resume(),
      player: {
        feet: () => ({ x: player.body.x, y: player.body.y, z: player.body.z }),
        yaw: () => player.yaw,
        hp: () => player.vitals.hp,
        alive: () => player.alive,
        grabbed: () => player.isGrabbed,
        heal: (n) => {
          const before = player.vitals.hp;
          player.heal(n);
          return player.vitals.hp > before;
        },
      },
      ammo: () => ({
        pistol: { ...viewmodel!.ammoOf('pistol'), mag: viewmodel!.magSize('pistol') },
        ...(viewmodel!.owns('shotgun') ? { shotgun: { ...viewmodel!.ammoOf('shotgun'), mag: viewmodel!.magSize('shotgun') } } : {}),
        ...(viewmodel!.owns('rifle') ? { rifle: { ...viewmodel!.ammoOf('rifle'), mag: viewmodel!.magSize('rifle') } } : {}),
      }),
      // An act with its own weapons has only the rounds it names (ep03-left-outside D7).
      dropsAmmo: () => !actLoadout.active,
      addAmmo: (w, n) => viewmodel!.addReserve(w, n),
      propModel: (id) => registry?.model(id) ?? null,
      giveWeapon: (w) => {
        if (viewmodel!.owns(w)) return false;
        game.flags[`weapon:${w}`] = true;
        events.emit('weapon:given' as never, { weapon: w } as never);
        viewmodel!.equip(w);
        return true;
      },
      itemName: (id) => inventory.name(id),
      holds: (id) => inventory.satisfies(id),
      keys: (a) => keymap[a],
    });
    setWayfindingSpotlight = (on) => guidance!.setSpotlight(on);

    // Bridge session game modes & menu overlays to AppShell (`title` disposal is registered last, after all session listeners).
    events.on('game:mode', ({ mode, from }) => {
      menuMusic.setMode(mode);
      ambience?.setMode(mode);
      propAudio?.setMode(mode);
      murmur?.setMode(mode);
      roomFoley?.setMode(mode);
      if (mode === 'title') {
        commonsSounds?.reset();
        cookBrew?.reset();
      }
      if (mode !== 'title') {
        shellEvents.emit('game:mode', from === undefined ? { mode } : { mode, from });
      }
    });
    // One switch for a frozen scene (game-pause): picture, delays and scene sound all follow it. Registered after the
    // tutorial prompts, whose own mode listener decides whether a pop-up is still open, and before the title disposal.
    const sceneFreeze = (freeze = new SceneFreeze({ frozen: () => held || game.mode === 'paused' || tutorials.blocking, audio }));
    events.on('game:mode', () => sceneFreeze.sync());
    cleanups.push(pauseWhenHidden(document, game));
    // The paused world's look (pause-transitions, openspec animate-pause-menu D4): it runs on real frame time over the
    // held picture, and never outlives the playthrough.
    let pauseLook = snapPauseLook(0);
    const applyPauseLook = (): void => {
      if (!post) return;
      post.grade.uPause.value = pauseLook.amount;
      post.grade.uPauseFringe.value = pauseLook.fringe;
    };
    const resetPauseLook = (): void => {
      pauseLook = snapPauseLook(0);
      applyPauseLook();
    };
    events.on('game:mode', ({ mode }) => {
      if (mode === 'title') resetPauseLook();
    });
    // A hidden tab has no frames to play the change over, so it is already finished on return (D8). Registered after
    // `pauseWhenHidden`, which pauses first.
    const snapHiddenPause = (): void => {
      if (document.hidden && game.mode === 'paused') pauseLook = snapPauseLook(1);
    };
    document.addEventListener('visibilitychange', snapHiddenPause);
    cleanups.push(() => {
      document.removeEventListener('visibilitychange', snapHiddenPause);
      resetPauseLook();
    });
    events.on('game:saveStation', () => shellEvents.emit('game:saveStation', {}));
    events.on('game:map', () => shellEvents.emit('game:map', {}));
    events.on('game:terminal', (p) => shellEvents.emit('game:terminal', p));
    events.on('terminal:open', ({ id, puzzleId }) => {
      audioStreamer?.promoteMenu(TERMINAL_MENU_SAMPLES);
      game.openTerminal(id, puzzleId);
    });
    const terminalScreen = new TerminalPuzzleScreen({
      parent: uiRoot,
      events,
      playSound: (name, gain) => {
        menuAudio.play(name, { bus: 'ui', ...(gain !== undefined ? { gain } : {}) });
      },
      close: () => game.resume(),
    });
    cleanups.push(() => terminalScreen.dispose());
    // Command switchboards (terminal-switchboard spec) share the terminal's pause, fades and sounds.
    events.on('game:switchboard', (p) => shellEvents.emit('game:switchboard', p));
    events.on('switchboard:open', ({ id, switchboardId }) => {
      audioStreamer?.promoteMenu(TERMINAL_MENU_SAMPLES);
      game.openSwitchboard(id, switchboardId);
    });
    const switchboardScreen = new TerminalSwitchboardScreen({
      parent: uiRoot,
      events,
      playSound: (name, gain) => {
        menuAudio.play(name, { bus: 'ui', ...(gain !== undefined ? { gain } : {}) });
      },
      close: () => game.resume(),
    });
    cleanups.push(() => switchboardScreen.dispose());
    // Oscilloscope Signal Lock terminal (signal-lock-terminal spec, ep03-skybridge-and-relay D3).
    events.on('game:signal', (p) => shellEvents.emit('game:signal', p));
    events.on('signal:open', ({ id, lockId }) => game.openSignal(id, lockId));
    const signalScreen = new SignalLockScreen({
      parent: uiRoot,
      events,
      playSound: (name, gain) => {
        menuAudio.play(name, { bus: 'ui', ...(gain !== undefined ? { gain } : {}) });
      },
      close: () => game.resume(),
    });
    cleanups.push(() => signalScreen.dispose());

    // Readable papers (readable-documents spec, openspec ep02-vault-checkpoint D4): a `document` prop's [E] pauses and
    // opens the page, as the terminal does; putting it down remembers it as `read:<id>`.
    events.on('document:open', ({ id }) => game.openDocument(id));
    events.on('game:document', (p) => shellEvents.emit('game:document', p));
    events.on('document:read', ({ id }) => {
      game.flags[`read:${id}`] = true;
    });
    const documentScreen = new DocumentScreen({
      parent: uiRoot,
      events,
      documents: mergeDocuments(import.meta.glob<unknown>(['../data/documents.json', '../data/episodes/*/documents.json'], { eager: true, import: 'default' })),
      playSound: (name, gain) => {
        menuAudio.play(name, { bus: 'ui', ...(gain !== undefined ? { gain } : {}) });
      },
      close: () => game.resume(),
    });
    cleanups.push(() => documentScreen.dispose());

    events.on('level:reset', () => {
      ambience?.reset();
      propAudio?.reset();
      viewmodel?.setHeldProp(null, true);
    });
    events.on('cell:held' as never, (p: { held?: boolean }) => {
      viewmodel?.setHeldProp(p?.held === true ? 'power_cell' : null);
    });
    // `player:hold` { item } (a scene's emit): that item rises into view from the bottom of the screen, without hands; an
    // empty item lowers it away (the station radio on the dock, ep02 arrival). Reset, restart and death clear it as above.
    events.on('player:hold' as never, (p: { item?: string }) => {
      const item = p?.item === 'station_radio' ? p.item : null;
      viewmodel?.setHeldProp(item);
    });
    events.on('player:died', () => viewmodel?.setHeldProp(null, true));
    // Examining an object in the hands (examine-objects D1-D9, task 5.3): `examine:open { object, id? }` (an examinable's
    // use, or `?examine=` under ?debug) raises it in the viewmodel's slot; its part states live in the save flags (D7).
    // The controller runs in the loop: `step` before the player's step, `frame` before the player's look.
    const examineHeld = new ExamineHeld({
      camera,
      viewmodel: viewmodel!,
      baseUrl: import.meta.env.BASE_URL,
      anisotropy: maxAnisotropy,
      look: () => ({ sensitivity: settings.get().mouseSensitivity, invertY: settings.get().invertY }),
    });
    const examineVerb = new ExamineVerb(uiRoot);
    let examineSoundsAsked = false;
    const examine = new ExamineController({
      stage: examineHeld,
      flags: () => game.flags,
      difficulty: () => game.difficulty,
      say: (line) => say(line) !== null,
      give: (item) => {
        inventory.give(item, 'examine');
      },
      sound: (s) => {
        audio.play(EXAMINE_SOUNDS[s], { bus: 'sfx', gain: 0.8 });
      },
      control: player.control,
      setVerb: (verb) => examineVerb.set(verb),
      focus: (zoom) => {
        player.focusZoom = zoom;
      },
      reducedMotion: () => settings.get().reducedMotion,
      events,
    });
    events.on('examine:open', ({ object, id }) => {
      if (game.mode !== 'playing' || game.flying || !player.alive) return;
      // A room with an examinable plans its foley; one opened by `?examine=` anywhere else is fetched on first use.
      if (!examineSoundsAsked) {
        examineSoundsAsked = true;
        void audio.loadSamples({ names: Object.values(EXAMINE_SOUNDS), concurrency: 2 });
      }
      input?.consumeWheel();
      examine.open(object, id !== undefined ? { id } : {});
    });
    // While examining he sees nothing (D8).
    events.on('examine:opened', () => {
      if (level) level.examining = true;
    });
    events.on('examine:closed', () => {
      if (level) level.examining = false;
    });
    events.on('player:died', () => examine.close({ instant: true }));
    // A hit startles him: the object goes down and the weapon comes back up.
    events.on('player:damaged', () => examine.hurt());
    // A restore has just set the flags, so the object in hand must not write its older state over them.
    events.on('game:restarted', () => examine.close({ instant: true, silent: true, discard: true }));
    events.on('level:reset', () => examine.close({ instant: true, silent: true, discard: true }));
    // Pause (Esc, Menu, the map) puts it away; leaving to the title drops it.
    events.on('game:mode', ({ mode }) => {
      if (mode !== 'playing') examine.close({ instant: mode === 'title', silent: true });
    });
    cleanups.push(() => {
      examine.dispose();
      examineHeld.dispose();
      examineVerb.dispose();
    });
    /** The step's presses as examining reads them: keyboard and mouse by action, the controller's by button (D3). */
    const examinePressed = new Set<ExamineKey>();
    const examineStepInput = (): ExamineStepInput => {
      const i = input!;
      examinePressed.clear();
      const key = (a: Action): boolean => i.wasPressed(a) && !i.controllerWasPressed(a);
      const pad = (a: Action): boolean => i.controllerWasPressed(a);
      const add = (on: boolean, k: ExamineKey): void => {
        if (on) examinePressed.add(k);
      };
      add(key('fire') && i.locked, 'fire');
      add(key('aim'), 'aim');
      add(key('interact'), 'interact');
      add(key('pause'), 'pause');
      add(key('moveForward') || key('moveBack') || key('moveLeft') || key('moveRight'), 'move');
      add(key('jump'), 'jump');
      add(key('crouch'), 'crouch');
      add(key('sprint'), 'sprint');
      add(key('reload'), 'reload');
      add(key('weapon1') || key('weapon2') || key('weapon3'), 'weapon');
      add(key('shove'), 'shove');
      add(pad('fire'), 'padRT');
      add(pad('jump'), 'padA');
      add(pad('crouch'), 'padB');
      add(pad('aim'), 'padLT');
      add(pad('shove'), 'padLB');
      add(pad('interact'), 'padRB');
      add(pad('pause'), 'padMenu');
      add(pad('reload'), 'padX');
      // A stick pushed from rest; one held since before examining does not count until it has been let go.
      add(pad('moveForward') || pad('moveBack') || pad('moveLeft') || pad('moveRight'), 'padMove');
      return { pressed: examinePressed, wheel: examine.active ? i.consumeWheel() : 0 };
    };
    events.on('world:sfx', (ev) => propAudio?.onWorldSfx(ev, camera.position));
    events.on('game:restarted', () => {
      menuMusic.cue(null);
      viewmodel?.setHeldProp(null, true);
    });
    events.on('game:restarted', () => {
      score!.stopAll();
      score!.resume(game.flags);
    });
    for (const name of score.events()) events.on(name as never, () => score!.onEvent(name));
    events.on('score:stinger' as never, (p: { id?: string }) => {
      if (typeof p?.id === 'string') score!.stinger(p.id);
    });
    // The demo room's audio plays the click itself; in a level there is none, so the engine does (ep01-playthrough-audit D24).
    events.on('player:flashlight', (e) => (roomAudio ? roomAudio.flashlightClick(e.on) : playFlashlightClick(audio, e.on)));
    events.on('player:footstep', (f) => {
      waterFx?.footstep(f.x, f.y, f.z, f.landing ? 'land' : f.sprint ? 'sprint' : 'walk', 'player');
      if (game.mode === 'playing' && !game.flying) footsteps!.playPlayer(f);
    });
    // The blow and, at low health, the heartbeat and breathing (player-hit-feedback D7).
    const hurtAudio = new PlayerHurtAudio(audio);
    cleanups.push(() => hurtAudio.dispose());
    events.on('player:damaged', (hit) => {
      audio.muffle(0.4);
      hurtAudio.hit(hit.kind, hit.severity);
      viewmodel?.knock(hit, hit.severity);
      hitMarks.add(hit, camera.aspect);
    });
    // Death, a restart or load, and leaving to the title clear the marks at once; a pause only stops their clock.
    const burstPoint = new THREE.Vector3();
    events.on('gore:burst', (hit) => {
      if (game.mode !== 'playing' || !player.alive) return;
      const strength = visorBlood.splash(camera, burstPoint.set(hit.x, hit.y, hit.z), hit.intensity, camera.aspect, hit.kind !== 'shot');
      if (strength > 0) viewmodel?.splashBlood(strength, gore?.mode === 'reduced');
    });
    const clearMarks = (): void => {
      hitMarks.clear();
      visorBlood.clear();
      viewmodel?.clearBlood();
    };
    events.on('player:died', clearMarks);
    events.on('game:restarted', clearMarks);
    events.on('game:mode', ({ mode }) => {
      if (mode === 'title') {
        clearMarks();
        // The squad's wounds, carriage and any hold on them (squad-hit-reactions D11).
        squad?.clearHurt();
      }
    });

    const crosshair = el<HTMLElement>('#crosshair');
    const crosshairHud = new CrosshairHud(crosshair);
    cleanups.push(() => crosshairHud.dispose());
    crosshair.hidden = true;
    let accPrevYaw = player.yaw;
    let accPrevPitch = player.pitch;
    events.on('game:mode', ({ mode }) => {
      crosshair.hidden = mode !== 'playing';
      if (mode === 'title') accuracy.reset('pistol');
      accPrevYaw = player.yaw;
      accPrevPitch = player.pitch;
    });
    events.on('game:restarted', () => {
      accuracy.reset(viewmodel?.weapon ?? 'pistol');
      accPrevYaw = player.yaw;
      accPrevPitch = player.pitch;
    });

    events.on('weapon:dryFire', ({ weapon }) => audio.play('dryFire', { bus: 'sfx', gain: 0.8, rate: weapon === 'shotgun' ? 0.88 : 1 }));
    events.on('weapon:cue', ({ weapon, cue }) => {
      const rifle = weapon === 'rifle';
      switch (cue) {
        case 'magOut':
          audio.play(rifle ? 'rifleMagOut' : 'pistolReloadOut', { bus: 'sfx', gain: 0.7, reverb: 0.2 });
          break;
        case 'magIn':
          audio.play(rifle ? 'rifleMagIn' : 'pistolReloadIn', { bus: 'sfx', gain: 0.8, reverb: 0.2 });
          break;
        case 'pump':
          audio.play('shotgunPump', { bus: 'sfx', gain: 0.8, reverb: 0.2 });
          break;
        case 'charge':
          audio.play('rifleCharge', { bus: 'sfx', gain: 0.8, reverb: 0.2 });
          break;
        case 'slide':
          audio.play('pistolReloadSlide', { bus: 'sfx', gain: 0.8, reverb: 0.2 });
          break;
      }
    });
    events.on('weapon:shellInsert', () => audio.play('shotgunShell', { bus: 'sfx', gain: 0.8, reverb: 0.2, rate: 0.96 + Math.random() * 0.08 }));
    playPickupSounds(events, audio);
    // Shots knock swinging lamps (render-lighting "Swaying lights"): a shotgun blast within 3 m, any shot passing a shade.
    events.on('weapon:fired', ({ weapon }) => {
      if (!level) return;
      const o = camera.getWorldPosition(new THREE.Vector3());
      const dir = camera.getWorldDirection(new THREE.Vector3());
      const hit = collisionWorld?.raycast(o.x, o.y, o.z, dir.x, dir.y, dir.z, 60) ?? null;
      level.joltLightsAlong(o, dir, hit ? hit.distance : 60, weapon === 'shotgun' ? 1.6 : 1.1);
      if (weapon === 'shotgun') level.joltLightsNear(o, 3, 1.4);
    });
    events.on('weapon:fired', ({ weapon }) => {
      if (waterFx && collisionWorld) {
        const o = camera.getWorldPosition(new THREE.Vector3());
        const dir = camera.getWorldDirection(new THREE.Vector3());
        const hit = collisionWorld.raycast(o.x, o.y, o.z, dir.x, dir.y, dir.z, 60);
        waterFx.shot(o, dir, hit ? hit.distance : 60);
      }
      const rate = 0.97 + Math.random() * 0.06;
      if (weapon === 'pistol') audio.play('pistolShot', { bus: 'sfx', gain: 0.6, reverb: 0.35, rate });
      else if (weapon === 'rifle') audio.play('rifleShot', { bus: 'sfx', gain: 0.7, reverb: 0.3, rate });
      else audio.play('shotgunShot', { bus: 'sfx', gain: 0.9, reverb: 0.4, rate });
    });

    // Spent brass and hulls land on whatever is to Jay's right (in-world-audio: Spent casings; src/audio/casings.ts).
    if (collisionWorld) {
      const cw = collisionWorld;
      const caseAudio = new CasingAudio({
        audio,
        listener: () => camera.position,
        later: (fn, ms) => void sceneTimers.after(ms / 1000, fn),
        world: {
          raycast: (...ray) => cw.raycast(...ray),
          surfaceAt: (x, y, z) => (world!.surfaceAt ? world!.surfaceAt(x, y, z) : cw.surfaceAt(x, y, z)),
          ...(level && level.water.all().length ? { waterDepth: (x: number, y: number, z: number) => level!.water.depthAt(x, y, z) } : {}),
        },
      });
      casings = caseAudio;
      const eye = new THREE.Vector3();
      const look = new THREE.Vector3();
      ejectOnWeaponEvents(events, (kind) => {
        if (game.mode !== 'playing' || game.flying) return;
        camera.getWorldPosition(eye);
        camera.getWorldDirection(look);
        const len = Math.hypot(look.x, look.z) || 1;
        const fx = look.x / len;
        const fz = look.z / len;
        // The port is just right of and below the sights, inside Jay's own collision radius so it is never in a wall.
        caseAudio.eject({ kind, x: eye.x - fz * 0.1 + fx * 0.15, y: eye.y - 0.2, z: eye.z + fx * 0.1 + fz * 0.15, rightX: -fz, rightZ: fx, forwardX: fx, forwardZ: fz });
      });
      events.on('game:restarted', () => caseAudio.stopAll());
    }
    // Covering fire (squad-sidearms D4): the squad gunshot from the mate's muzzle, the slide kick, and the brass.
    // The squad's muzzle flashes light the room (D7): one shared light, only in a world with a squad.
    if (squad) squadMuzzleLight = new SquadMuzzleLight(scene);
    wireSquadShots({
      events,
      audio,
      casings: () => casings,
      light: squadMuzzleLight,
      body: (id) => squad?.mate(id).body ?? null,
      active: () => game.mode === 'playing' && !game.flying,
      // Giles's misses strike the level (squad-gun-discipline D5).
      sparks: () => sparks,
      water: () => waterFx,
    });
    // A hurt mate heard from his body: the blow, the shove, the stomp, the latch (squad-hit-reactions D11).
    wireSquadHurtAudio({ events, audio, active: () => game.mode === 'playing' && !game.flying });
    if (squad) {
      const parseSquadIds = (raw: string | string[] | undefined): string[] | undefined =>
        typeof raw === 'string' ? raw.split(',').map((s) => s.trim()).filter(Boolean) : Array.isArray(raw) ? raw : undefined;
      events.on('squad:flashlight' as never, ((p: { ids?: string | string[]; on?: boolean }) => {
        squad!.setFlashlight(parseSquadIds(p?.ids), p?.on === true);
      }) as never);
      const npcAimPoint = (npcId: string, out = new THREE.Vector3()): { x: number; y: number; z: number } | null => {
        const a = npcs?.actor(npcId, false);
        if (!a) return null;
        const p = a.body.jointWorld('chest', out);
        return { x: p.x, y: p.y, z: p.z };
      };
      events.on('squad:scripted_fire' as never, ((p: { ids?: string | string[]; target?: string | [number, number, number]; bursts?: number; interval?: number; boost?: number; gain?: number; positional?: boolean; unlimited?: boolean }) => {
        if (p?.bursts === 0) {
          const ids = parseSquadIds(p.ids);
          squad!.scriptedFire({ bursts: 0, ...(ids !== undefined ? { ids } : {}) });
          return;
        }
        if (!p?.target) return;
        let target: { x: number; y: number; z: number } | null = null;
        if (typeof p.target === 'string' && p.target.startsWith('anchor:')) {
          const a = level?.anchor(p.target.slice(7));
          if (a) target = { x: a.pos.x, y: a.pos.y, z: a.pos.z };
        } else if (typeof p.target === 'string' && p.target.startsWith('npc:')) {
          target = npcAimPoint(p.target.slice(4));
        } else if (Array.isArray(p.target) && p.target.length === 3) {
          target = { x: p.target[0], y: p.target[1], z: p.target[2] };
        }
        if (target) {
          const ids = parseSquadIds(p.ids);
          squad!.scriptedFire({
            target,
            ...(ids !== undefined ? { ids } : {}),
            ...(p.bursts !== undefined ? { bursts: p.bursts } : {}),
            ...(p.interval !== undefined ? { interval: p.interval } : {}),
            ...(p.boost !== undefined ? { boost: p.boost } : {}),
            ...(p.gain !== undefined ? { gain: p.gain } : {}),
            ...(p.positional === true ? { positional: true } : {}),
            ...(p.unlimited === true ? { unlimited: true } : {}),
          });
        }
      }) as never);
      events.on('squad:aim' as never, ((p: { ids?: string | string[]; target?: string | null }) => {
        const ids = parseSquadIds(p?.ids);
        const ref = p?.target;
        if (!ref) {
          squad!.setAim(ids, null);
          return;
        }
        if (ref.startsWith('npc:')) {
          const npcId = ref.slice(4);
          const scratch = new THREE.Vector3();
          squad!.setAim(ids, () => npcAimPoint(npcId, scratch));
        } else if (ref.startsWith('anchor:')) {
          const a = level?.anchor(ref.slice(7));
          squad!.setAim(ids, a ? () => ({ x: a.pos.x, y: a.pos.y, z: a.pos.z }) : null);
        }
      }) as never);
      events.on('level:reset' as never, (() => {
        squad!.setFlashlight(undefined, false);
        squad!.setAim(undefined, null);
      }) as never);
    }

    // The finale creature's CAM 10 entrance: loaded and hidden since the loading screen.
    const loadedCreature = juggernaut as Juggernaut | null; // assigned in the load's callback, which TS cannot follow
    const upper = level && visit ? (await sessions.upper.load()).wireUpperDeck({
      level, visit, game, events, interactions, player, npcs: npcs!, speech: speech!, enemies: sceneEnemies,
      equipRifles() {
        if (viewmodel!.owns('rifle')) return;
        game.flags['weapon:rifle'] = true;
        events.emit('weapon:given' as never, { weapon: 'rifle' } as never);
        viewmodel!.equip('rifle');
      },
      assistGuard: (id, amount) => { enemies?.director.list.find(e => e.id === id && e.alive)?.body.hurt('torso', amount); },
      cloudEye: (id, seconds) => { enemies?.director.list.find(e => e.id === id && e.alive)?.body.cloudEye('R', seconds); },
      burst: pos => gore?.burst(pos, new THREE.Vector3(0, 1, 0)),
      prepareCredits: () => shell.credits?.prepare('ep04'),
      ending() {
        const id = finishEpisode();
        shell.credits?.startCarry(id, 1.2);
        const covered = () => { if (game.mode !== 'title') game.quitToTitle(); };
        void shell.showCredits({ instant: true, fromSlice: true, episode: id }).then(covered, covered);
      },
      operator: () => playerBody?.humanoid,
      fade: (value, duration) => hud.setFade(value, duration),
      sound: (name, position) => { audio.play(name, { bus: 'sfx', position, gain: 0.8, reverb: 0.3 }); },
    }) : null;
    if (upper) {
      cleanups.push(() => upper.dispose());
      await Promise.all([
        voicePlayer.loadLines([...dialogue.allLines()].filter(l => l.id.startsWith('ud_')), 3),
        audio.loadSamples({ names: ['coldOpenStatic', 'metalKnock', 'floodDoorSlam', 'squadPistolShot', 'signalsPowerUp', 'signalsHaleLock', 'signalsDeadButton'], concurrency: 2 }),
      ]);
    }
    // A direct Freight start can hit the shutter before idle decoding reaches Josh.
    if (freightOn && launch.debug.enabled && new URLSearchParams(location.search).get('jump')?.startsWith('freight_')) {
      await voicePlayer.loadLines([...dialogue.allLines()].filter(l => l.id.startsWith('freight_') || l.id.startsWith('pa_freight_')), 3);
    }
    if (loadedCreature) {
      scene.add(loadedCreature.root);
      // Its footfalls and knuckle thuds (openspec juggernaut-walk-and-roar D6, D8), heard through the CCTV feed like its roars.
      loadedCreature.onFootfall = (kind) => {
        const name = kind === 'foot' ? 'juggernautStep' : 'juggernautKnuckle';
        if (audio.hasSound(name)) audio.play(name, { bus: 'sfx', gain: kind === 'foot' ? 1.4 : 1.0, rate: 0.92 + Math.random() * 0.12 });
      };
    }
    for (const root of (pacers as Pacers | null)?.roots ?? []) scene.add(root);
    const juggernautAim = new THREE.Vector3();
    events.on('transit:juggernaut_reveal' as never, ((p: { show?: boolean }) => {
      if (!juggernaut || typeof p?.show !== 'boolean') return;
      if (!p.show) {
        juggernaut.hide();
        return;
      }
      // It walks out looking at Giles and Okafor (their midpoint, at chest height).
      const mates = squad?.mates ?? [];
      const look = mates.length ? mates.reduce((s, m) => s.add(m.position), new THREE.Vector3()).divideScalar(mates.length).add(new THREE.Vector3(0, 1.4, 0)) : null;
      juggernaut.reveal(level?.anchor(JUGGERNAUT_HIDE_ANCHOR) ?? null, level?.anchor(JUGGERNAUT_REVEAL_ANCHOR) ?? null, look);
      squad?.setAim(['giles', 'okafor'], () => juggernaut?.aimPoint(juggernautAim) ?? null);
    }) as never);
    // Its acted roars (`roar_walk`, `roar_full`), cued by the finale's sequence.
    events.on('transit:juggernaut_act' as never, ((p: { sequence?: string }) => {
      if (juggernaut && p?.sequence) juggernaut.act(p.sequence);
    }) as never);
    events.on('level:reset' as never, (() => juggernaut?.hide()) as never);

    // A slam lands (livelier-cart-slam D8): the view dips a little for anyone in that room or one beside it.
    events.on('kill:impact', (e) => {
      if (!level || !e.at) return;
      level.fogImpulse(e.at.x, e.at.z, 1.15, 1.1);
      const there = level.roomAt(new THREE.Vector3(e.at.x, e.at.y, e.at.z))?.data.id;
      const kick = slamKick(e, level.roomAt(camera.position)?.data.id, there, (r) => level!.neighbours(r));
      if (kick !== 0) player.addKick(kick);
    });

    let ambienceRoom: string | null = null;
    const syncAmbiencePhase = (fadeSeconds?: number): void => {
      ambience?.setPhase(currentStationPhase(), fadeSeconds);
      ambience?.setPowerRestored(!!game.flags['r11_powered'], fadeSeconds);
    };
    events.on('room:entered', (r) => {
      ambienceRoom = r.id;
      syncAmbiencePhase(0);
      audio.setRoomReverb(r.reverb);
      ambience?.enterRoom(r.ambience, level?.roomLights(r.id) ?? []);
      audioStreamer?.refresh();
    });
    if (audioStreamer) {
      const refreshAudio = (): void => {
        if (!disposed) audioStreamer?.refresh();
      };
      events.on('sequence:started', refreshAudio);
      events.on('sequence:ended', refreshAudio);
      events.on('door:unlocked', refreshAudio);
      events.on('door:state', refreshAudio);
      events.on('weapon:given' as never, refreshAudio as never);
      events.on('item:given', refreshAudio);
      events.on('objective:set', refreshAudio);
      events.on('power:changed', refreshAudio);
      events.on('game:restarted', refreshAudio);
      events.on('level:reset', refreshAudio);
      events.on('freight:restore' as never, (() => audioStreamer?.promote(FREIGHT_ENCOUNTER_SAMPLES)) as never);
      events.on('freight:sync' as never, (() => audioStreamer?.promote(FREIGHT_ENCOUNTER_SAMPLES)) as never);
      events.on('chem:operate' as never, (() => audioStreamer?.promote(CHEM_ENCOUNTER_SAMPLES)) as never);
      events.on('stairwell:state' as never, (() => audioStreamer?.promote(STAIRWELL_ENCOUNTER_SAMPLES)) as never);
      events.on('conservatory:state' as never, (() => audioStreamer?.promote(CONSERVATORY_ENCOUNTER_SAMPLES)) as never);
    }
    events.on('power:changed', () => {
      syncAmbiencePhase();
      if (ambienceRoom) ambience?.rebindLights(level?.roomLights(ambienceRoom) ?? []);
    });
    events.on('level:reset', () => syncAmbiencePhase(0));
    events.on('game:restarted', () => {
      syncAmbiencePhase(0);
      level?.resetFogVolumes();
    });

    if (waterFx) {
      events.on('camera:shake', ({ amount }) => waterFx.shake(amount));
      events.on('player:waterJump', (e) => {
        waterFx.takeoff(e.x, e.y, e.z);
        footsteps!.waterJump(e.x, e.y, e.z);
      });
      events.on('game:restarted', () => footsteps!.stopSloshes());
      events.on('game:mode', ({ mode }) => {
        if (mode === 'title') footsteps?.stopSloshes();
      });
      events.on('enemy:died', (e) => waterFx.land(e.x, e.y, e.z, 0.9, 'body'));
      events.on('enemy:spawned', (e) => waterFx.land(e.x, e.y, e.z, 0.8, 'body'));
      events.on('game:restarted', () => waterFx.reset());
    }
    events.on('item:given', (it) => toasts!.show('Picked up', it.name));

    if (level) {
      doorAudio = new DoorAudio(audio);
      level.registerInteractions(interactions);
      // The rooms' examinable objects (examine-objects D10): their world copies are built from the held object's builder
      // and textures once those load.
      if (level.hasExaminables()) {
        const lvl = level;
        void examineHeld.library().then((l) => {
          if (l !== null) lvl.attachExaminables(l.lib, l.textures);
        });
      }
      events.on('door:move', (e) => {
        if (game.mode === 'playing') doorAudio!.onMove(e);
      });
      events.on('door:denied', (d) => {
        toasts!.show('Door', d.reason);
        doorAudio!.onDenied(d.id, level!.anchorPosition('door', d.id));
      });
      events.on('door:rattle', (d) => {
        if (game.mode === 'playing') doorAudio!.onRattle(d.id, level!.anchorPosition('door', d.id));
      });
      events.on('door:unlocked', (d) => {
        toasts!.show('Door unlocked', d.id);
        doorAudio!.onUnlocked(d.id, level!.anchorPosition('door', d.id));
      });
      events.on('access:denied', (d) => {
        hud.showHint(d.hint);
        if (d.kind === 'door') doorAudio!.onDenied(d.id, level!.anchorPosition('door', d.id));
      });
      events.on('level:reset', () => doorAudio!.stopAll());
    } else {
      const { DEMO_INTERACT_BOXES } = await import('../world/demoRoomColliders.ts');
      interactions.add({ id: 'save_station', prompt: 'Use save station', box: DEMO_INTERACT_BOXES.saveStation, use: () => game.openSaveStation() });
      interactions.add({
        id: 'locker_sec07',
        prompt: 'Open locker',
        hold: 0.6,
        box: DEMO_INTERACT_BOXES.locker,
        enabled: () => !game.flags['locker_sec07'],
        use: () => {
          game.flags['locker_sec07'] = true;
          toasts!.show('Locker SEC-07', 'Empty. Someone got here first.');
        },
      });
      interactions.add({
        id: 'lab_b_monitor',
        prompt: 'Read monitor',
        box: DEMO_INTERACT_BOXES.console,
        use: () => toasts!.show('Lab B monitor', 'Specimen B-7: stable. Containment check required.'),
      });
      interactions.add({
        id: 'door_07b_panel',
        prompt: 'Override door',
        hold: 1.0,
        box: DEMO_INTERACT_BOXES.doorPanel,
        use: () => toasts!.show('Access denied', 'Pressure differential · lockdown 07-B'),
      });
    }

    /** `at`: start at the step with that tag (scene-jumps spec, `?debug&seq=<id>&at=<tag>`). */
    const runSequence = (id: string, at?: string): void => {
      void import('../actors/debugSequences.ts').then(({ DEBUG_SEQUENCES }) => {
        if (disposed) return;
        const seq = DEBUG_SEQUENCES[id];
        if (!seq) {
          if (sequences?.has(id)) sequences.start(id, at ? { debug: true, at } : { debug: true });
          else console.warn(`[debug] unknown sequence '${id}'. Known: ${[...Object.keys(DEBUG_SEQUENCES), ...(sequences?.ids() ?? [])].join(', ')}`);
          return;
        }
        seq({ player, say: (t, b) => toasts!.show(t, b ?? ''), focus: room?.anchors.door ?? world!.spawn.position }).catch((err: unknown) => console.error(err));
      });
    };

    // Dynamic resolution (render-quality spec): the tier's pixel ratio times a scale the frame times decide. The GPU's
    // own frame time, where the browser reports it, keeps frames held up elsewhere from costing resolution (the
    // performance overlay's per-pass timings stand in for it while the overlay is open: queries cannot nest).
    const frameGpu = new GpuTimer(renderer.getContext() as unknown as TimerGl);
    cleanups.push(() => frameGpu.dispose());
    const renderScale = new RenderScale({
      renderer,
      post,
      tierRatio: () => tierPixelRatio(settings.get().quality, devicePixelRatio),
      enabled: () => settings.get().dynamicResolution,
      targetMs: () => frameTargetMs(settings.get().frameRateCap),
      gpuMs: () => (perf ? perf.gpuMs() : frameGpu.available ? (frameGpu.read().get('frame') ?? null) : null),
      size: () => ({ width: innerWidth, height: innerHeight }),
    });
    const applySettings = (): void => {
      if (disposed || !renderer || !post || !world) return;
      const s = settings.get();
      camera.fov = s.fov;
      camera.updateProjectionMatrix();
      renderScale.apply();
      post.setQuality(s.quality);
      waterSystem?.setQuality(s.quality);
      const tier = activeTier(s.quality);
      world.setLightBudget?.(lightBudgetOf(tier));
      setAnisotropy(anisotropyFor(tier, maxAnisotropy));
      setCharacterShadowDistance(tier.characterShadowDistance);
      post.grade.uGrain.value = s.filmGrain ? GRAIN : 0;
      post.setEyeAdaptation(s.eyeAdaptation);
      game.applyVolume();
      perf?.reapply();
    };
    applySettings();
    cleanups.push(shellEvents.on('settings:changed', applySettings));
    if (launch.perf) {
      const { createPerfOverlay } = await import('../render/perfOverlay.ts');
      if (!disposed) {
        perf = createPerfOverlay({
          renderer,
          post,
          scene,
          quality: () => settings.get().quality,
          frameCap: () => settings.get().frameRateCap,
          water: waterSystem,
          scale: renderScale,
          timed: [
            { label: 'water', target: waterSystem, method: 'update' },
            { label: 'shadow atlas', target: world, method: 'renderShadows' },
            { label: 'room capture', target: roomCaptures, method: 'step' },
            { label: 'camera feeds', target: cameraFeeds, method: 'update' },
          ],
        });
      }
    }

    // Developer sessions report programs first compiled during play (session-loading "First-use shader compiles are
    // reported"). Set once the warm-up is done; another graphics quality and the debug fly camera are exempt.
    let programWatch: ProgramWatch | null = null;
    const loadedQuality = settings.get().quality;

    let levelStats: { drawCalls: number; pool: number } | null = null;
    let lightingOverlay: { update(): void } | null = null;
    const physicsStats = { engine: 'not loaded', stepAvgMs: 0, stepPeakMs: 0 };
    if (launch.debug.enabled) {
      debug = await createDebugTools();
      (globalThis as { __water?: unknown }).__water = { level, waterFx, waterSystem, player, camera, renderer, game, gore, splashes };
      // Scene state for headless checks of scripted scenes (scene-jumps): NPCs, running sequences, doors.
      (globalThis as { __scene?: unknown }).__scene = { upper, interactions, npcs: () => npcs, sequences: () => sequences, events, level, player, game, playerBody: () => playerBody, viewmodel: () => viewmodel, camera, cameraFeeds: () => cameraFeeds, waterSystem, squad: () => squad, chem: () => chemOperate, pacers: () => pacers, audio };
      const gui = debug.gui;
      const look = gui.addFolder('Look');
      look.add(renderer, 'toneMappingExposure', 0.1, 2.5, 0.01).name('exposure');
      look.add(scene, 'environmentIntensity', 0, 1, 0.01).name('reflections');
      const fog = scene.fog;
      if (fog instanceof THREE.FogExp2) look.add(fog, 'density', 0, 0.15, 0.001).name('fog density');
      look.add(post.grade.uGrain, 'value', 0, 0.15, 0.001).name('film grain');
      look.add(post.grade.uVignette, 'value', 0, 1, 0.01).name('vignette');
      look.add(post.grade.uAberration, 'value', 0, 0.02, 0.0005).name('aberration');
      look.add(post.grade.uDamage, 'value', 0, 1, 0.01).name('damage tint');
      const fx = gui.addFolder('Post');
      fx.add(post.ao, 'enabled').name('ambient occlusion').listen();
      fx.add(post.ao.configuration, 'intensity', 0, 8, 0.05).name('AO strength');
      fx.add(post.ao.configuration, 'aoRadius', 0.1, 5, 0.05).name('AO radius');
      fx.add(post.bloom, 'intensity', 0, 8, 0.05).name('bloom');
      fx.add(post.bloom.luminanceMaterial, 'threshold', 0, 2, 0.01).name('bloom threshold');
      fx.add(post.bloom.mipmapBlurPass, 'radius', 0, 1, 0.01).name('bloom radius');
      const lightsFolder = gui.addFolder('Lights');
      lightsFolder.add(flashlight, 'intensity', 0, 200, 1).name('flashlight');
      for (const item of world.lights.items) {
        const f = lightsFolder.addFolder(item.name);
        f.add(item, 'pattern', [...LIGHT_PATTERNS]);
        f.add(item, 'base', 0, 100, 0.5).name('intensity');
        f.close();
      }
      const sound = gui.addFolder('Audio mix');
      sound.add(audio.buses.ambience.gain, 'value', 0, 2, 0.01).name('ambience');
      sound.add(audio.buses.sfx.gain, 'value', 0, 2, 0.01).name('footsteps / sfx');
      sound.add(audio.buses.music.gain, 'value', 0, 1, 0.01).name('music');
      if (ambience) {
        const ambDebug = { preset: 'auto' };
        sound
          .add(ambDebug, 'preset', ['auto', ...Object.keys(AMBIENCE_PRESETS)])
          .name('ambience preset')
          .onChange((val: string) => ambience!.setOverride(val === 'auto' ? null : val, 1.0));
      }
      gui.addFolder('Camera').add(freeCam, 'speed', 1, 20, 0.5).name('fly speed (F1)');
      const pf = gui.addFolder('Player');
      const actions = {
        damage: () => player.damage(20, player.eyePosition().add(new THREE.Vector3(1.5, 0, 0))),
        down: () => player.damage(10000),
        revive: () => player.revive(),
        grab: () => player.grab(player.eyePosition().addScaledVector(player.viewDirection(), 0.9)),
        controlTest: () => runSequence('control-test'),
        walkTest: () => runSequence('walk-test'),
        cutsceneTest: () => runSequence('cutscene_test'),
        fly: () => game.toggleFly(),
      };
      pf.add(player.vitals, 'hp', 0, 100).name('hp').listen().disable();
      pf.add(player, 'stamina', 0, PLAYER_TUNING.sprintMax).name('sprint stamina').listen().disable();
      pf.add(actions, 'damage').name('take 20 damage');
      pf.add(actions, 'down').name('go down');
      pf.add(actions, 'revive').name('medic revive');
      pf.add(actions, 'grab').name('get grabbed');
      pf.add(actions, 'controlTest').name('run control-test');
      pf.add(actions, 'walkTest').name('run walk-test');
      pf.add(actions, 'cutsceneTest').name('run cutscene_test (skippable)');
      pf.add(actions, 'fly').name('toggle fly (F1)');
      const feel = pf.addFolder('Feel');
      for (const key of Object.keys(PLAYER_TUNING) as Array<keyof typeof PLAYER_TUNING>) feel.add(PLAYER_TUNING, key);
      feel.close();
      const onF1 = (e: KeyboardEvent): void => {
        if (e.code !== 'F1') return;
        e.preventDefault();
        if (game.mode === 'playing') game.toggleFly();
      };
      addEventListener('keydown', onF1);
      cleanups.push(() => removeEventListener('keydown', onF1));

      const seqId = launch.debug.seq;
      if (seqId) {
        const off = events.on('game:mode', ({ mode }) => {
          if (mode !== 'playing') return;
          off();
          timers.push(setTimeout(() => runSequence(seqId, launch.debug.at ?? undefined), 1200));
        });
      }
      const jump = entryJump;
      if (jump === 'drop' && level) {
        const off = events.on('game:mode', ({ mode }) => {
          if (mode !== 'playing') return;
          off();
          timers.push(
            setTimeout(() => {
              sequences?.cancelAll();
              Object.assign(game.flags, { introSeen: true, briefingSeen: true, rounds_done: true });
              // The rounds sequence raises the Lab B blinds and sets Voss hunched (`drop:approach`) as it ends; the jump
              // skips it. Jay starts in the Commons, so the walk back to the gallery (where the drop starts) is played.
              events.emit('blinds:set' as never, { id: 'labb', state: 'up', instant: true } as never);
              events.emit('drop:approach' as never, {} as never);
              hud.setFade(0, 0.4);
              const at = level!.anchor('kitchen_stand');
              const door = level!.anchor('gallery_door');
              if (!at || !door) return console.warn('[debug] jump=drop: no anchor kitchen_stand or gallery_door');
              const yaw = Math.atan2(-(door.pos.x - at.pos.x), -(door.pos.z - at.pos.z));
              player.placeAtEye(new THREE.Vector3(at.pos.x, at.pos.y + PLAYER_TUNING.eyeHeight, at.pos.z), yaw);
            }, 400),
          );
        });
      }
      if (jump === 'hydro' && level) {
        const off = events.on('game:mode', ({ mode }) => {
          if (mode !== 'playing') return;
          off();
          timers.push(
            setTimeout(() => {
              sequences?.cancelAll();
              Object.assign(game.flags, { introSeen: true, briefingSeen: true });
              hud.setFade(0, 0.4);
              const at = level!.anchor('cp_round_hydro') ?? level!.anchor('hydro_entry');
              if (!at) return console.warn('[debug] jump=hydro: no hydro anchor');
              player.placeAtEye(new THREE.Vector3(at.pos.x, at.pos.y + PLAYER_TUNING.eyeHeight, at.pos.z), at.yaw);
            }, 400),
          );
        });
      }
      const landing = jump && level && freightOn ? anchorJump(jump) : null;
      const story = jump && level && freightOn ? STORY_JUMPS[jump] : undefined;
      if (jump && level && (landing || story)) {
        // A freight or wing jump (ep02-research-wing D5, D7): Episode 1's opening counts as played so none of it starts,
        // the squad is left behind, and a wing jump opens every wing door but the vaults'. Every one of them first clears
        // Episode 2's story (the arrival has already started on the dock and spawned Hale), then a story jump sets the
        // flags before its landing, and a wing or freight jump counts the arrival as played (ep02-josh-arrival D7).
        const freight = FREIGHT_JUMPS[jump];
        const base: Record<string, boolean> = { introSeen: true, briefingSeen: true, rounds_done: true, drop_started: true, drop_done: true };
        const off = events.on('game:mode', ({ mode }) => {
          if (mode !== 'playing') return;
          off();
          timers.push(
            setTimeout(() => {
              sequences?.cancelAll();
              hud.setFade(0, 0.4);
              Object.assign(game.flags, base);
              delete game.flags['freight_blackout'];
              delete game.flags['freight_sweep'];
              delete game.flags['freight_hoist_parked'];
              delete game.flags['freight_grille_open'];
              delete game.flags['freight_escaped'];
              for (const f of WING_STORY_FLAGS) delete game.flags[f];
              for (const it of WING_ARRIVAL_ITEMS) {
                delete game.flags[`gave:${it}`];
                delete game.flags[`held:${it}`];
                inventory.take(it);
              }
              for (const id of WING_OBJECTIVES) delete game.flags[`obj:${id}`];
              for (const id of WING_DOCUMENTS) delete game.flags[`read:${id}`];
              if (npcs?.has('hale')) void npcs.command('despawn', { npc: 'hale' });
              // Heins waits at the comms post only for a story jump in Josh's act that lands before her scene.
              const heinsWaits = story !== undefined && !story.flags['wing_comms_done'] && !story.flags['act_jay'];
              if (!heinsWaits && npcs?.has('heins')) void npcs.command('despawn', { npc: 'heins' });
              if (story) {
                Object.assign(game.flags, story.flags);
                if (story.flags['wing_batch47_done'] && !story.flags['act_jay']) sequences?.start('wing_observation_restore');
                for (const it of story.items ?? []) inventory.give(it, 'debug');
                for (const id of story.objectives ?? []) {
                  game.flags[`obj:${id}`] = 'active';
                  events.emit('objective:set', { id });
                }
              } else {
                for (const f of WING_ARRIVAL_FLAGS) game.flags[f] = true;
                if (freight) Object.assign(game.flags, freight.flags);
                else for (const id of WING_DOORS) level!.setDoor(id, 'open');
              }
              const at = landing ? level!.anchor(landing) : null;
              if (at) player.placeAtEye(new THREE.Vector3(at.pos.x, at.pos.y + PLAYER_TUNING.eyeHeight, at.pos.z), at.yaw);
              if (story?.restart) sequences?.start(story.restart);
              for (const id of typeof story?.then === 'string' ? [story.then] : (story?.then ?? [])) sequences?.start(id);
              if (freight) events.emit('freight:sync', {});
              // The flags came after the landing: a creature they hide goes now, as on a load, even if it is in view.
              pacers?.snap();
            }, 200),
          );
        });
      } else if (!visit && jump && jump !== 'drop' && jump !== 'hydro' && level) {
        const base: Record<string, boolean | number> = { introSeen: true, briefingSeen: true, rounds_done: true, drop_started: true, drop_done: true };
        const steps = DEBUG_JUMPS;
        const off = events.on('game:mode', ({ mode }) => {
          if (mode !== 'playing') return;
          off();
          timers.push(
            setTimeout(() => {
              const upto = steps.findIndex(([key]) => key === jump);
              const key = upto >= 0 ? steps[upto]![1] : '';
              const anchor = key.startsWith('anchor:') ? level!.anchor(key.slice(7)) : null;
              const cp = anchor ? { pos: [anchor.pos.x, anchor.pos.y, anchor.pos.z], yaw: (anchor.yaw * 180) / Math.PI } : upto >= 0 ? level!.source.checkpoints?.find((c) => c.id === key) : undefined;
              if (!cp) return console.warn(`[debug] jump=${jump}: use ${steps.map(([k]) => k).join(', ')}`);
              sequences?.cancelAll();
              hud.setFade(0, 0.4);
              Object.assign(game.flags, base);
              for (const [, , add] of steps.slice(0, upto + 1)) Object.assign(game.flags, add);
              sequences?.start('action_restore');
              // A jump into a scene starts it at its tag before Jay is placed, so the landing wins over any place the
              // fast-forwarded steps put him.
              const into = steps[upto]![3];
              if (into) sequences?.start(into.seq, { at: into.at });
              if (jump === 'r11' && new URLSearchParams(location.search).get('power') === 'on') {
                events.emit('r11:power_up' as never, {} as never);
              }
              if (jump === 'r16' || jump === 'r16b') {
                const r16mode = new URLSearchParams(location.search).get('r16mode');
                if (r16mode === 'blackout') {
                  level!.tintRoomLights('R16a', 'black');
                  level!.tintRoomLights('R16b', 'black');
                  events.emit('transit:r16_beacons' as never, { on: false } as never);
                } else if (r16mode === 'emergency') {
                  level!.tintRoomLights('R16a', 'black');
                  level!.tintRoomLights('R16b', 'black');
                  for (const id of ['r16a_beacon_n', 'r16a_beacon_s']) {
                    level!.setLight(id, 'alarm', '#ff2218', 1);
                  }
                  events.emit('transit:r16_beacons' as never, { on: true } as never);
                }
              }
              player.placeAtEye(new THREE.Vector3(cp.pos[0], cp.pos[1] + PLAYER_TUNING.eyeHeight, cp.pos[2]), ((cp.yaw ?? 0) * Math.PI) / 180);
              if (jump === 'r06_entry') level!.setDoor('D_R05_R06', 'open');
              if (jump === 'stairwell_climb') events.emit('stairwell:restore', { state: 'chase', stalkerDeck: 3 });
              // A jump on Episode 3's stairwell level counts its checkpoint as reached, so a death restarts there. Past the
              // stairs the chase is over: left running, it would end later on and pull Giles out of the service gallery.
              const jumpCheckpoint = level!.source.id === 'stairwell' ? stairwellJumpCheckpoint(jump) : null;
              if (jumpCheckpoint && jump !== 'stairwell_climb') events.emit('stairwell:restore', stairwellRestoreForCheckpoint(jumpCheckpoint.id));
              if (jumpCheckpoint) pressureLock?.restore(jumpCheckpoint.id);
              if (jump && CONSERVATORY_JUMP_RESTORES[jump]) events.emit('conservatory:restore' as never, CONSERVATORY_JUMP_RESTORES[jump] as never);
              if (jump === 'relay_post_flood') events.emit('relay:restore', { state: 'relay_ready' });
              // Past the dome: its scene is over, and the Signals wing is as that checkpoint has it.
              if (jumpCheckpoint && reached(jumpCheckpoint.id, 'cp_signals_entry')) events.emit('conservatory:restore', conservatoryRestoreForCheckpoint(jumpCheckpoint.id));
              if (jumpCheckpoint) events.emit('signals:restore', signalsRestoreForCheckpoint(jumpCheckpoint.id));
              if (jumpCheckpoint) events.emit('checkpoint:reached', jumpCheckpoint);
              if (jump === 'r13d') {
                level!.setDoor('D_R13d_R11', 'open');
                level!.setDoor('D_R13d_R15a', 'closed');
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
                player.placeAtEye(new THREE.Vector3(cp.pos[0], cp.pos[1] + PLAYER_TUNING.eyeHeight, cp.pos[2]), Math.PI / 2);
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
            }, 400),
          );
        });
      }
      const give = new URLSearchParams(location.search).get('give');
      if (give) {
        events.on('game:mode', ({ mode }) => {
          if (mode === 'playing') for (const id of give.split(',')) inventory.give(id.trim(), 'debug');
        });
      }
      // Examine objects under ?debug (examine-objects; rooms place them from task 5.4): `?examine=<object>` opens one once
      // play starts, the Examine folder opens any of them or clears their saved states, and `window.__examine` drives it.
      const examineParam = new URLSearchParams(location.search).get('examine');
      if (examineParam) {
        let examineOpened = false;
        events.on('game:mode', ({ mode }) => {
          if (mode !== 'playing' || examineOpened) return;
          examineOpened = true;
          setTimeout(() => events.emit('examine:open', { object: examineParam }), 800);
        });
      }
      const examineFolder = gui.addFolder('Examine');
      for (const id of Object.keys(EXAMINE_OBJECTS)) examineFolder.add({ open: () => events.emit('examine:open', { object: id }) }, 'open').name(`examine ${id}`);
      examineFolder.add({ reset: () => {
        for (const k of Object.keys(game.flags)) if (k.startsWith('examine')) delete game.flags[k];
      } }, 'reset').name('reset examined states');
      examineFolder.close();
      (globalThis as { __examine?: unknown }).__examine = {
        controller: examine,
        held: examineHeld,
        level,
        open: (object: string) => events.emit('examine:open', { object }),
        close: () => examine.close(),
      };
      if (level) {
        const { LevelOverlay, OVERLAY_LAYERS } = await import('../world/levelDebug.ts');
        const overlay = new LevelOverlay(level);
        scene.add(overlay.group);
        const lf = gui.addFolder('Level');
        lf.add({ checker: level.debugCheckerEnabled }, 'checker').name('debug checkerboard').onChange((on: boolean) => level!.setDebugChecker(on));
        for (const layer of OVERLAY_LAYERS) lf.add(overlay.visible, layer).name(layer).onChange((on: boolean) => overlay.set(layer, on));
        lf.add({ unlockAll: () => level!.unlock('D2', 'script') }, 'unlockAll').name('unlock D2');
        for (const id of Object.keys(itemTable)) lf.add({ give: () => inventory.give(id, 'debug') }, 'give').name(`give ${inventory.name(id)}`);
        levelStats = { drawCalls: 0, pool: 0 };
        lf.add(levelStats, 'drawCalls').name('visible draw calls').listen().disable();
        lf.add(levelStats, 'pool').name('pooled lights bound').listen().disable();
        // Shadow and fill pools at a glance (shadow-rich-rooms D9).
        const { LightingOverlay } = await import('../world/lightingOverlay.ts');
        const lights = new LightingOverlay(level);
        lightingOverlay = lights;
        scene.add(lights.group);
        cleanups.push(() => lights.dispose());
        lf.add(lights, 'visible').name('lighting overlay');
      }
      enemies.addDebug(gui);
      const { PhysicsDebugView } = await import('../physics/debugView.ts');
      physicsView = new PhysicsDebugView();
      physicsView.visible = false;
      scene.add(physicsView.group);
      const physicsFolder = gui.addFolder('Physics');
      physicsFolder.add(physicsView, 'visible').name('show colliders');
      physicsFolder.add(physicsStats, 'engine').listen().disable();
      physicsFolder.add(physicsStats, 'stepAvgMs').name('step avg ms').listen().disable();
      physicsFolder.add(physicsStats, 'stepPeakMs').name('step peak ms').listen().disable();
      physicsFolder.close();
      gui.close();
    }

    const updatePrompt = (): void => {
      if (disposed || !input) return;
      prompt.textContent = actFlashlight(level?.source.acts, game.flags)
        ? 'Click to continue · WASD move · Shift sprint · RMB aim · F flashlight · E use · V shove · Esc pause'
        : 'Click to continue · WASD move · Shift sprint · E use · Esc pause';
      prompt.hidden = !(game.mode === 'playing' && !input.locked && !input.controllerActive);
    };
    events.on('input:pointerLock', updatePrompt);
    events.on('game:mode', updatePrompt);
    const onCanvasClick = (): void => {
      if (game.mode === 'playing') input?.requestLock();
    };
    canvas.addEventListener('click', onCanvasClick);
    cleanups.push(() => canvas.removeEventListener('click', onCanvasClick));

    // When pointer lock has not been acquired yet (e.g. immediately after async loading or during the intro),
    // pressing Escape must still open the pause menu.
    const onEscapePause = (e: KeyboardEvent): void => {
      if (e.code === 'Escape' && !e.repeat && !held && !stalkerDeathOverlay && game.mode === 'playing' && !input?.locked && !guidance?.mapOpen && !tutorials.blocking) {
        e.preventDefault();
        game.pause();
      }
    };
    addEventListener('keydown', onEscapePause);
    cleanups.push(() => removeEventListener('keydown', onEscapePause));

    if (shell.gamepad) {
      const pad = shell.gamepad;
      let lastController = input.controllerActive;
      let wasSkippable = false;
      const deathNavigation = new GamepadNavigation();
      const transition = (): void => {
        pad.quarantine();
        input?.setGamepad(EMPTY_GAMEPAD);
      };
      cleanups.push(
        events.on('game:mode', transition),
        events.on('chem:opened', transition),
        events.on('chem:closed', transition),
        events.on('stairwell:camera', ({ channel }) => { if (channel === null) transition(); }),
        events.on('sequence:ended', () => { if (wasSkippable && !sequences?.skippable) transition(); }),
        pad.onFrame((frame) => {
          if (input?.locked && gamepadUsed(frame)) document.exitPointerLock?.();
          if (lastController !== pad.active) {
            lastController = pad.active;
            updatePrompt();
          }
          if (!input || held) return;
          if (freightDeathOverlay) {
            const buttons = Array.from(freightDeathOverlay.querySelectorAll('button'));
            if (deathNavigation.read(frame)) {
              const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
              buttons[(index + 1) % buttons.length]?.focus();
            }
            if (frame.pressed.has('A')) {
              transition();
              (buttons.find((button) => button === document.activeElement) ?? buttons[0])?.click();
            }
            return;
          }
          if (game.mode === 'paused') {
            if (documentScreen.isOpen) documentScreen.controller(frame);
            else if (guidance?.mapOpen) guidance.controller(frame);
            else if (!terminalScreen.controller(frame) && !switchboardScreen.controller(frame)) signalScreen.controller(frame);
            return;
          }
          if (game.mode !== 'playing') return;
          if (frame.pressed.has('Menu')) {
            game.pause();
            return;
          }
          if (chemOperate?.active && !tutorials.blocking) {
            chemOperate.controller(frame);
            return;
          }
          if (!tutorials.blocking && frame.pressed.has('B') && stairwellEncounter?.cancel()) return;
          if (stairwellDesk?.active && !tutorials.blocking && stairwellDesk.controller(frame)) return;
          const skippable = sequences?.skippable ?? false;
          if (wasSkippable !== skippable && frame.down.has('A') && !frame.pressed.has('A')) {
            pad.quarantine();
            input.setGamepad({ ...frame, down: new Set([...frame.down].filter((button) => button !== 'A')) }, skippable);
            wasSkippable = skippable;
            return;
          }
          wasSkippable = skippable;
          input.setGamepad(frame, wasSkippable);
        }),
      );
    }

    const onResize = (): void => {
      if (!renderer || !post) return;
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(innerWidth, innerHeight);
      renderScale.apply();
    };
    addEventListener('resize', onResize);
    cleanups.push(() => removeEventListener('resize', onResize));

    const transitRide = level ? new TransitRideController({ events, level, player, squad }) : null;
    if (transitRide) cleanups.push(() => transitRide.dispose());
    let trainCruiseLoop: ReturnType<typeof audio.loop> | null = null;
    const stopTrainCruise = (fadeSeconds = 0.8): void => {
      if (!trainCruiseLoop) return;
      trainCruiseLoop.stop(fadeSeconds);
      trainCruiseLoop = null;
    };
    const offCruiseState = events.on('transit:ride_state' as never, ((p: { stage?: string }) => {
      if (p?.stage === 'sea_tunnel') {
        if (!trainCruiseLoop && audio.hasSound('trainTunnelCruise')) {
          trainCruiseLoop = audio.loop('trainTunnelCruise', { bus: 'ambience', gain: 0.01 });
          trainCruiseLoop.setGain(0.55, 0.35);
        }
      } else if (p?.stage === 'arrived' || p?.stage === 'idle') {
        stopTrainCruise(p?.stage === 'arrived' ? 1.2 : 0.15);
      }
    }) as never);
    const offCruiseReset = events.on('level:reset' as never, () => stopTrainCruise(0.1));
    cleanups.push(() => {
      offCruiseState();
      offCruiseReset();
      stopTrainCruise(0);
    });
    const npcCamFwd = { x: 0, z: -1 };
    const scoreFeet = { x: 0, y: 0, z: 0 };
    let simTime = 0;
    loop = new Loop({
      update: (dt) => {
        tutorials.update(dt);
        sceneFreeze.sync();
        // Frozen (pause menu, map, save station or tutorial pop-up): nothing in the scene advances.
        if (sceneFreeze.frozen) {
          input!.endStep();
          return;
        }
        bodyStreaming?.tick(dt);
        if (game.mode === 'playing') {
          sceneTimers.update(dt);
          speech!.update(dt);
        }
        simTime += dt;
        // Examining reads the step's presses before the player does (its control layer keeps him still meanwhile).
        if (game.mode === 'playing' && !game.flying) examine.step(examineStepInput());
        if (game.mode === 'playing') upper?.placeOnEntry();
        game.update(dt);
        if (game.mode === 'playing' && !game.flying) {
          transitRide?.update(dt);
          stepPhysics(dt);
          sequences?.update(dt);
          enemies!.update(dt);
          signals?.update(dt);
          woundScene?.update(dt);
          juggernaut?.update(dt);
          pacers?.update(dt, camera.position, camera);
          if (!solo) squad!.update(dt, camera.position);
          stairwellEncounter?.update(dt);
          pressureLock?.update(dt, player.body);
          maintainStairwellBrace?.();
          npcs!.update(dt, camera.position, cameraForwardXZ(camera, npcCamFwd), cameraFeeds?.liveCameras());
          // After the director: it moves and animates held mates, and hides the ones out of range.
          if (solo) hideMates();
          upper?.update(dt);
          squad!.syncWeaponLights();
          syncAmbiencePhase();
          overheard!.update(dt);
          ambientPa?.update(dt);
          murmur!.update(npcs!.conversations(), overheard!.speakingChat, !!game.flags['drop_started']);
          cookBrew?.update(dt);
          commonsSounds!.update(dt, {
            listener: camera.position,
            over: !!game.flags['drop_started'],
            talking: commonsTalk(),
            seats: npcs!.seated(overheardData.room, 'sit_chair'),
            introOver: commonsOpen(),
            cookAtStation: cookBrew?.atStation() ?? false,
            sceneRunning: sequences?.runningIn(overheardData.room) ?? false,
          });
          roomFoley!.update(dt, {
            listener: camera.position,
            phase: currentStationPhase(),
            talking: commonsTalk(),
            introOver: commonsOpen(),
          });
          gore!.update(dt);
          guidance!.update(dt);
          scoreFeet.x = player.body.x;
          scoreFeet.y = player.body.y;
          scoreFeet.z = player.body.z;
          score!.update(dt, scoreFeet, (t) => gameHost.resolve(t as never));
        }
        input!.endStep();
      },
      render: (_alpha, frameDt) => {
        debug?.beginFrame();
        perf?.frame(frameDt);
        renderScale.frame(frameDt, game.mode === 'playing' && !sceneFreeze.frozen);
        hitStop.tick(frameDt);
        // The scene gets no time while frozen; menus and the HUD keep the real frame time.
        const sceneDt = sceneFreeze.time(frameDt);
        if (game.mode === 'playing') cameraFeeds!.update(sceneDt, simTime);
        // One room capture face (or filter) per frame, before the level binds the player's view (room-light-response D1).
        if (roomCaptures) {
          roomCaptures.step(frameDt);
          scene.environment = roomCaptures.texture;
        }
        tutorials.render();
        // The held object takes the frame's look delta before the player's look, so none reaches the camera (D3).
        if (examine.active && game.mode === 'playing' && !game.flying) examine.frame(sceneDt, input!.consumeLook(frameDt));
        game.render(sceneDt);
        woundScene?.render();
        // The player's body (D9): after the look and the camera, before the viewmodel. It reads last step's velocity.
        syncPlayerBody();
        actLoadout.sync();
        if (playerBody) {
          // D6: hidden while downed or dead and outside play; whole (head included) in the fly camera.
          // A frozen scene (sceneDt 0) leaves it as it is, once it has been put at the feet.
          playerBody.update(sceneDt, {
            x: player.body.x,
            y: player.body.y,
            z: player.body.z,
            vx: player.velocity.x,
            vz: player.velocity.y,
            grounded: player.body.grounded,
            yaw: player.yaw,
            firstPerson: !game.flying,
            armsHidden: viewmodel!.armsShown,
            // The body has no crouch: it is hidden from the moment he crouches until his eye is back at full height,
            // so the lowered eye never sits inside it.
            // The bio-synthesizer's close-up takes the camera away from the eye: no body there (ep02-synth-lab D4).
            // During the framed fall Okafor leans over the edge. His coat would cover the shaft.
            shown: game.mode !== 'title' && player.alive && player.atFullHeight && !coverView && !releaseCollapseFrame && !(chemOperate?.active ?? false),
          });
        }
        if (coverView && !game.flying) {
          // Ease from the actual point and stance where Josh found cover.
          const { at, look, entry } = coverView;
          player.body.x = THREE.MathUtils.lerp(coverStart.x, at.x, entry);
          player.body.z = THREE.MathUtils.lerp(coverStart.z, at.z, entry);
          const eyeY = THREE.MathUtils.lerp(coverStart.y, at.y, entry);
          const dx = look.x - player.body.x, dz = look.z - player.body.z;
          const blend = 1 - Math.exp(-5 * entry * sceneDt);
          const turn = Math.atan2(-dx, -dz) - player.yaw;
          const maxTurn = 1.4 * sceneDt;
          player.yaw += THREE.MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)) * blend, -maxTurn, maxTurn);
          player.pitch += (Math.atan2(look.y - eyeY, Math.hypot(dx, dz)) - player.pitch) * blend;
          const bob = settings.get().reducedMotion ? null : coverView;
          const sway = bob?.sway ?? 0;
          camera.position.set(player.body.x + Math.cos(player.yaw) * sway,
            eyeY + (bob?.rise ?? 0), player.body.z - Math.sin(player.yaw) * sway);
          camera.rotation.set(player.pitch, player.yaw, bob?.roll ?? 0);
        }
        if (freightCam && !game.flying) {
          const dx = freightCam.lookAt.x - freightCam.at.x;
          const dy = freightCam.lookAt.y - freightCam.at.y;
          const dz = freightCam.lookAt.z - freightCam.at.z;
          const horiz = Math.hypot(dx, dz);
          const targetYaw = Math.atan2(-dx, -dz);
          const targetPitch = Math.max(-1.4, Math.min(1.4, Math.atan2(dy, Math.max(1e-4, horiz))));
          const blend = Math.min(1, 1 - Math.exp(-8 * Math.max(sceneDt, 1 / 60)));
          const dyaw = ((targetYaw - player.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          player.yaw += dyaw * blend;
          player.pitch += (targetPitch - player.pitch) * blend;
          player.body.x += (freightCam.at.x - player.body.x) * blend;
          player.body.z += (freightCam.at.z - player.body.z) * blend;
          player.body.y += (freightCam.at.y - PLAYER_TUNING.eyeHeight - player.body.y) * blend;
          const shake = freightCam.shake > 0 && !settings.get().reducedMotion ? freightCam.shake : 0;
          const jx = shake ? (Math.sin(simTime * 57) * 0.6 + Math.cos(simTime * 91) * 0.4) * shake : 0;
          const jy = shake ? (Math.cos(simTime * 63) * 0.6 + Math.sin(simTime * 83) * 0.4) * shake : 0;
          camera.position.set(player.body.x + jx, player.body.y + PLAYER_TUNING.eyeHeight + jy, player.body.z);
          camera.rotation.set(player.pitch + jy * 0.8, player.yaw + jx * 0.8, jx * 0.6);
        }
        // A cutscene's zoom eases in, and back out to the player's setting after it (never a snap).
        const fovWant = freightCam && !game.flying && freightCam.fov !== null ? freightCam.fov : settings.get().fov;
        if (fovWant !== settings.get().fov) freightFovOn = true;
        if (freightFovOn) {
          const k = Math.min(1, 1 - Math.exp(-2.2 * Math.max(sceneDt, 1 / 60)));
          camera.fov += (fovWant - camera.fov) * k;
          if (fovWant === settings.get().fov && Math.abs(camera.fov - fovWant) < 0.05) {
            camera.fov = fovWant;
            freightFovOn = false;
          }
          camera.updateProjectionMatrix();
        }
        if (galleryInsert && !game.flying) {
          camera.position.copy(galleryInsert);
          camera.position.x -= 2.64;
          camera.position.z -= 0.24;
          camera.lookAt(galleryInsert.x, galleryInsert.y, galleryInsert.z + 0.43);
        }
        if (!game.flying) chemOperate?.update(frameDt);
        // Optional screenshot view pinning (`window.__view`).
        const view = (globalThis as { __view?: { at: [number, number, number]; look: [number, number, number] } }).__view;
        if (view) {
          camera.position.set(...view.at);
          camera.lookAt(...view.look);
        }
        guidance!.render(frameDt);
        viewmodel!.update(sceneDt);
        if (game.mode === 'playing' && !game.flying) {
          const dyaw = ((player.yaw - accPrevYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          const dpitch = player.pitch - accPrevPitch;
          accPrevYaw = player.yaw;
          accPrevPitch = player.pitch;
          const turnRate = frameDt > 1e-4 ? Math.hypot(dyaw, dpitch) / frameDt : 0;
          accuracy.step({
            dt: sceneDt,
            weapon: viewmodel!.weapon,
            aimBlend: player.aimBlend,
            moveSpeed: Math.hypot(player.velocity.x, player.velocity.y),
            turnRate,
            sprinting: player.sprinting,
            reloading: viewmodel!.reloading,
            armed: sidearmUp(),
          });
          crosshairHud.update({
            dt: frameDt,
            spreadRad: accuracy.spreadRad,
            fovDeg: camera.fov,
            viewportHeight: window.innerHeight,
            focused: accuracy.focused,
            armed: accuracy.armed,
            suppressed: accuracy.suppressed,
            reducedMotion: settings.get().reducedMotion,
          });
        }
        squadMuzzleLight?.update(sceneDt);
        // An act without a flashlight keeps it off, however it was on (a load, a jump; ep02-audit-fixes D6).
        if (flashlight.on && !actFlashlight(level?.source.acts, game.flags)) flashlight.on = false;
        flashlight.update(sceneDt);
        world!.update(simTime, sceneDt, camera.position, settings.get().reducedFlashing, camera);
        if (level && levelStats) {
          levelStats.drawCalls = level.visibleDrawCalls();
          levelStats.pool = level.pool.boundCount();
        }
        lightingOverlay?.update();
        const lvl = level;
        contactShadows.update(contactBodies, {
          camera: camera.position,
          ...(lvl ? { floorY: (x: number, z: number) => lvl.floorAt(x, z), shadowed: (p: THREE.Vector3) => lvl.shadowPool.covers(p) } : {}),
        });
        audio.updateListener(camera);
        if (physicsView) {
          physicsView.update(physicsWorld?.engine ?? null);
          if (physicsWorld) {
            const s = physicsWorld.stats();
            physicsStats.engine = physicsWorld.engine.name;
            physicsStats.stepAvgMs = Math.round(s.avgMs * 1000) / 1000;
            physicsStats.stepPeakMs = Math.round(s.peakMs * 1000) / 1000;
          }
        }
        roomAudio?.update(simTime);
        ambience?.update(simTime, camera.position);
        propAudio?.update(camera.position);
        const showHurt = game.mode !== 'title' && !game.flying;
        post!.grade.uDamage.value = showHurt ? player.damageFx : 0;
        post!.grade.uHitFlash.value = showHurt ? player.hitFlash : 0;
        post!.grade.uHitDir.value.copy(player.hitDir);
        const { reducedMotion, reducedFlashing } = settings.get();
        pauseLook = stepPauseLook(pauseLook, { target: game.mode === 'paused' ? 1 : 0, dt: frameDt, reducedMotion, reducedFlashing });
        applyPauseLook();
        hurtAudio.update(showHurt && player.vitals.low);
        visorBlood.update(sceneDt);
        post!.grade.uVisorBlood.value = visorBlood.slots;
        post!.grade.uVisorDark.value = Number(gore?.mode === 'reduced');
        hitMarks.update(sceneDt);
        setHitMarks(post!.grade, showHurt ? hitMarks : null);
        // The performance overlay's shadow switch keeps every map as it is (performance-overlay spec).
        if (!perf?.shadowsFrozen) renderer!.shadowMap.needsUpdate = true;
        const coverFeed = game.mode === 'playing' && !feedGl!.failed ? cameraFeeds!.fullscreen : null;
        if (waterFx && game.mode === 'playing' && !sceneFreeze.frozen) {
          waterFx.wade('player', player.body.x, player.body.y, player.body.z);
          footsteps!.slosh('player', player.body.x, player.body.y, player.body.z, player.velocity.length(), sceneDt);
          waterFx.update(sceneDt);
        }
        splashes?.update(sceneDt, renderer!.getDrawingBufferSize(splashSize).y, camera.fov);
        sparks?.update(sceneDt, splashSize.y, camera.fov);
        debris?.update(sceneDt, splashSize.y, camera.fov);
        if (level && level.fogVolumes().length > 0) {
          if (game.mode === 'playing' && !sceneFreeze.frozen) {
            level.trackFogActor('player', player.body.x, player.body.y, player.body.z, sceneDt, 0.55, 1.0);
            npcs?.forEachActor((id, x, y, z, heavy) => level!.trackFogActor(id, x, y, z, sceneDt, heavy ? 0.72 : 0.55, heavy ? 1.4 : 1.0));
          }
          post!.volumetricFog.setLights(level.collectFogLights(flashlight?.light));
          // Smoke volumes show their stand-in layers while the pass is off (Low), switched live (volumetric-fog).
          level.setVolumetricQuality(post!.volumetricFog.getQuality());
        }
        if (!coverFeed) {
          // Shadow-atlas tiles first (High): the water reflection and the main render both sample them.
          if (!perf) frameGpu.begin('frame');
          if (!perf?.shadowsFrozen) world!.renderShadows?.(renderer!, camera);
          waterSystem?.update(renderer!, sceneDt, scene, camera);
          post!.render(simTime, viewmodel!.aimFocus);
          if (!perf) frameGpu.end();
        }
        frameGpu.poll();
        feedGl!.overlay(coverFeed, coverFeed !== null);
        if (programWatch) {
          const programs = renderer!.info.programs ?? [];
          if (game.flying || settings.get().quality !== loadedQuality) programWatch.accept(programs);
          else for (const p of programWatch.unexpected(programs)) console.warn(programWarning(p));
        }
        debug?.endFrame();
      },
    },
    undefined,
    undefined,
    // The Frame rate cap setting, read every frame so a change in the pause menu applies at once.
    () => settings.get().frameRateCap,
    );

    const gameHost = createGameHost({
      saves,
      events,
      game,
      flashlight,
      player,
      world,
      level,
      audio,
      ambience,
      music: menuMusic,
      score,
      hud,
      toasts,
      inventory,
      enemies: enemies.director,
      npcs,
      cameraFeeds,
      gore,
      titleCard: (titleCard = new TitleCard(uiRoot, sceneTimers, {
        reducedFlashing: () => settings.get().reducedFlashing,
        reducedMotion: () => settings.get().reducedMotion,
      })),
      openingCredits: (openingCredits = new OpeningCredits(
        new DomOpeningCreditsView(uiRoot, {
          reducedFlashing: () => settings.get().reducedFlashing,
          reducedMotion: () => settings.get().reducedMotion,
        }),
        sceneTimers,
        events,
        episodeCredits.headline,
      )),
      // The running episode's title card (add-episode-select D8): it waits for control and for any fight to end.
      episodeCard: {
        card: () => episodeManifest(game.episode).card ?? null,
        ready: () => freeControl() && !(enemies?.director.inCombat ?? false) && !(guidance?.barks.inCombat ?? false),
        after: (s, fn, dropped) => sceneTimers.after(s, fn, dropped),
      },
      showCredits: shell.showCredits,
      credits: shell.credits,
      finishEpisode,
      speech: {
        say,
        stop: (id) => speech!.stop(id),
        stopAll: () => speech!.stopAll(),
        stopChannels: (match, letFinish) => speech!.stopChannels(match, letFinish),
        onlySpeakers: (who) => speech!.onlySpeakers(who),
      },
      anchors: room ? { door: room.anchors.door, window: room.anchors.window, vent: room.anchors.vent, console: room.anchors.console, abyss: room.anchors.abyss } : undefined,
      setTimeScale: (scale) => {
        loop!.clock.scale = scale;
      },
    });
    sequences = new SequenceManager(gameHost, sequenceDefs);
    sequences.registerHook('jayArmed', ({ flags: f }) => {
      f['jay_armed'] = viewmodel!.owns('pistol') || viewmodel!.owns('shotgun');
    });
    if (launch.debug.enabled) {
      const { SequenceOverlay } = await import('../script/overlay.ts');
      const overlay = new SequenceOverlay(sequences);
      events.on('game:mode', () => {
        if (!disposed) overlay.update();
      });
      const tickOverlay = (): void => {
        if (disposed) return;
        overlay.update();
        overlayRaf = requestAnimationFrame(tickOverlay);
      };
      tickOverlay();
    }

    // Ensure destination-scoped immediate gameplay audio is decoded before running the opening state / releasing control.
    await immediateAudioReady;
    // Stage 5 (0.83..0.93): Apply starting game state + chunked GPU texture pre-upload.
    stages.begin('texture-upload');
    loading.setProgress(0.84, 'Uploading textures to GPU…');
    await yieldFrame();
    if (intent.kind === 'load') {
      game.load(intent.save);
    } else if (intent.kind === 'nextEpisode') {
      // The next episode from its beginning, carrying the loadout, health and items (episode-progression spec).
      game.startNextEpisode(intent.save);
    } else if (intent.kind === 'newGame') {
      // The episode starts at its beginning with its own stock loadout (episode-select spec).
      const ep = episodeManifest(intent.episode ?? DEFAULT_EPISODE);
      game.newGame(intent.slot, intent.difficulty, ep.id, ep.startLoadout ? episodeStart(ep.startLoadout) : null);
    } else {
      const slot = saves.firstEmptySlot() ?? 0;
      // A developer URL plays its level as the episode that starts there, so its ending rolls that episode's credits
      // (ep02-ending-and-credits: `jump=jay_ending`); a test level stays Episode 1's.
      game.newGame(slot, 'standard', (levelId ? episodeForLevel(levelId)?.id : undefined) ?? DEFAULT_EPISODE);
    }
    // Step sequence once at dt=0 so opening camera placement (e.g. intro_shift_change post_front) is active for warm.
    sequences.update(0);
    game.render(0);
    world.update(0, 1 / 60, camera.position, settings.get().reducedFlashing);
    viewmodel.update(1 / 60);

    // Models and textures the kit and the cast started loading on their own are all in before anything is uploaded.
    await assetsSettled();
    const goreTex = gore.prewarm();
    const allTextures = collectTextures([
      scene,
      ...Object.values(materials),
      ...goreTex,
      viewmodel.group,
      squad.group,
      npcs.group,
      enemies.director.group,
    ]);
    for (let i = 0; i < allTextures.length; i += TEXTURE_UPLOAD_BATCH) {
      const batch = allTextures.slice(i, i + TEXTURE_UPLOAD_BATCH);
      for (const tex of batch) renderer.initTexture(tex);
      const frac = Math.min(1, (i + batch.length) / Math.max(1, allTextures.length));
      loading.setProgress(0.84 + frac * 0.08, 'Uploading textures to GPU…');
      await yieldFrame();
    }

    // Stage 6 (0.93..1.00): Pre-warm shaders & render targets across all rooms, cast, enemies, water & CCTV.
    stages.begin('shaders+warm');
    loading.setProgress(0.93, 'Compiling shaders…');
    await yieldFrame();
    waterSystem?.warm(renderer);
    feedGl.warm();

    // Temporarily reveal all rooms + exterior + actors + viewmodel.
    const hiddenToRestore: THREE.Object3D[] = [];
    const reveal = (o: THREE.Object3D): void => {
      if (!o.visible) {
        o.visible = true;
        hiddenToRestore.push(o);
      }
    };
    world.group.traverse((o) => {
      if (o.name.startsWith('room:') || o.name === 'exterior' || o === world!.group) reveal(o);
    });
    reveal(squad.group);
    reveal(npcs.group);
    reveal(enemies.director.group);
    reveal(viewmodel.group);
    reveal(gore.group);
    if (juggernaut) reveal((juggernaut as Juggernaut).root);
    for (const root of (pacers as Pacers | null)?.roots ?? []) reveal(root);

    // One sample of every body, for its custom shaders in each form it is drawn in.
    warmBodies = new WarmBodies({ poses: new PoseLibrary(loadPoseFile(posesJson)), gore, bodyModels, colliders: world.playerWorld.colliders }, bodyModels);
    warmBodies.group.position.set(camera.position.x, camera.position.y - 20, camera.position.z);
    scene.add(warmBodies.group);
    // And of the gore that has no mesh until blood flies.
    const warmGore = gore.warmSamples();
    scene.add(warmGore);

    await compileForPlay(renderer, scene, camera);
    // Shadow-depth programs are built only by drawing: one pass over every caster, the samples among them.
    warmShadowPass(renderer, scene, camera, flashlight.light);
    warmGore.removeFromParent();
    warmBodies.release();
    // From here each step of a streamed model's prepare waits for a frame of its own (D3).
    if (bodyStreaming) {
      bodyModels.yieldTo = bodyStreaming.streamer.gate;
      // A step at most about this long, so a step and the frame's own work fit one 60 Hz frame: Heins' prepare is some
      // 100 steps rather than one 0.7 s frame (task 2.4).
      bodyModels.sliceMs = 4;
    }
    for (const o of hiddenToRestore) o.visible = false;

    // Warm render passes through the real post-processing + shadow + water chain while loading screen is still opaque.
    loading.setProgress(0.98, 'Starting station…');
    await yieldFrame();
    world.update(0, 1 / 60, camera.position, settings.get().reducedFlashing);
    viewmodel.update(1 / 60);
    renderer.shadowMap.needsUpdate = true;
    world.renderShadows?.(renderer, camera);
    waterSystem?.update(renderer, 1 / 60, scene, camera);
    // Warm each weapon's skinned focus mask and the composite during loading (shotgun-ads-alignment-and-focus D6): the two
    // models' skins build separate mask programs, which would otherwise compile on the first aimed frame.
    post.render(0, { weapon: 'pistol', amount: 1 });
    post.render(0, { weapon: 'shotgun', amount: 1 });
    if (viewmodel.owns('rifle')) post.render(0, { weapon: 'rifle', amount: 1 });
    // Dynamic resolution's sharpen pass, and anti-aliasing drawing into a buffer for it (mac-gpu-performance D5): both
    // programs build here, not on the first frame the scale drops.
    post.setSharpen(0.3);
    post.render(0);
    renderScale.apply();
    await yieldFrame();
    renderer.shadowMap.needsUpdate = true;
    post.render(1 / 60);
    // The spawn room's reflection and the fade to it, whose shaders play would otherwise build in its first frames.
    roomCaptures?.warm();
    if (launch.debug.enabled) {
      programWatch = new ProgramWatch();
      programWatch.accept(renderer.info.programs ?? []);
    }

    // The opening cinematic is made, built off screen and warmed on this renderer last, so no program compiles while it plays.
    if (openingId) {
      stages.begin('cinematic');
      setProgress(0.985, 'Preparing the opening…');
      await yieldFrame();
      opening = new OpeningRun({
        id: openingId,
        deps: () => {
          const s = settings.get();
          return {
            renderer: renderer!,
            audio: { ctx: menuAudio.ctx, out: menuAudio.master, volumes: { voice: s.voiceVolume, music: s.musicVolume, sfx: s.sfxVolume } },
            quality: s.quality,
            reducedMotion: () => settings.get().reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches,
            reducedFlashing: () => settings.get().reducedFlashing,
            subtitles: () => settings.get().subtitles,
          };
        },
        skip: createOpeningSkip({
          parent: document.body,
          settings: () => settings.get(),
          keys: () => keymap.skipCutscene,
          label: () => `${keyLabel(keymap.skipCutscene[0] ?? 'Space')} / ${XBOX_ACTIONS.skipCutscene}`,
          ...(shell.gamepad ? { gamepad: shell.gamepad } : {}),
        }),
        black: createOpeningBlack(document.body),
      });
      await opening.prepare();
    }

    loading.setProgress(1, 'Ready');
    updatePrompt();
    events.emit('game:booted', { at: performance.now() });
    console.info(`[session] ready in ${(performance.now() - t0).toFixed(0)} ms (${stages.summary()})`);

    // Start throttled background VO decoding (prioritizing intro lines first) after session is ready.
    void voicePlayer
      .loadLines(dialogue.allLines(), {
        concurrency: 2,
        idle: true,
        priority: (l) => l.id.startsWith('hurt_') || l.id.startsWith('bark_') || l.id.startsWith('intro_'),
      })
      .then((n) => {
        if (!disposed && n > 0) console.info(`[session] loaded ${n} VO clips in background`);
      });

    // Dispose session after all session-internal `game:mode` listeners have handled the transition to title.
    events.on('game:mode', ({ mode }) => {
      if (mode === 'title') shell.onQuitToTitle();
    });

    const release = (): void => {
      if (!held || disposed) return;
      // The film holds the game loop, so mouse movement can accumulate
      // during playback. Start at the authored heading on both skip and finish.
      if (opening) input?.consumeLook();
      held = false;
      sceneFreeze.sync();
      loop!.start();
    };
    // With a cinematic the session stays held (paused, silent, no loop) while it plays, then is released under its black.
    const begin = (): void => {
      if (!held || disposed) return;
      if (opening) void opening.play(release);
      else release();
    };
    if (!held) loop.start();
    return {
      game,
      levelId,
      start: begin,
      prepareLoad: async (save) => {
        if (!audioStreamer || !level || disposed) return;
        const nextState = resolveEntryAudioState(level, { kind: 'load', save }, {
          jump: null,
          seq: null,
          hasDebugEnemies,
          search: location.search,
        });
        await audioStreamer.prepareImmediate(nextState);
      },
      opening: openingId !== null,
      resetTutorials: () => tutorials.reset(),
      dispose,
    };
  } catch (err) {
    dispose();
    throw err;
  }
}
