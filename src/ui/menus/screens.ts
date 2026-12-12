import type { EventBus } from '../../core/events.ts';
import { FRAME_RATE_CAPS, SETTING_RANGES, TUTORIAL_MODES, type FrameRateCap, type Settings, type SettingsStore } from '../../core/settings.ts';
import { DIFFICULTY_IDS, type DifficultyId, type DifficultyTable } from '../../data/types/difficulty.ts';
import { formatPlayTime, type SaveData, type SaveEntry, type SaveStore, type SlotSummary } from '../../game/save.ts';
import { button, h } from '../dom.ts';
import { Menu, type Screen } from './menu.ts';
import { createTitleWordmark } from './titleWordmark.ts';
import { comingSoonWithCall, creditsListScreen, episodeListScreen, resumeChoice, titleCreditsChoice, type CallDeps, type EpisodeRecord } from './episodeScreens.ts';
import type { EpisodeManifest } from '../../data/types/episode.ts';

/** Narrow game surface the menus need (satisfied by `Game` and by `AppShell`'s lazy proxy). */
export interface MenuGameAdapter {
  readonly slot: number;
  readonly difficulty: DifficultyId;
  readonly playTime: number;
  readonly location: string;
  /** Start `episode` at its beginning in `slot` (episode-select spec). */
  newGame(episode: string, slot: number, difficulty: DifficultyId): void;
  load(save: SaveData): void;
  /** Start the episode after a finished one (`save.next`) in its slot, with the loadout it ended with (D7). */
  continueEpisode(save: SaveData): void;
  resume(): void;
  setDifficulty(id: DifficultyId): void;
  manualSave(): void;
  quitToTitle(): void;
}

export interface MenuDeps {
  game: MenuGameAdapter;
  saves: SaveStore;
  settings: SettingsStore;
  difficulties: DifficultyTable;
  events: EventBus;
  /** Settings > Accessibility "Reset tutorials" (ADR-0025). */
  resetTutorials?: () => void;
  /** Opens the end-credits overlay from the title menu, for `episode` (Episode 1 when absent). */
  showCredits?: (episode?: string) => void;
  /** Every episode, in number order (add-episode-select D1), and the player's record of them (D4). */
  episodes: readonly EpisodeManifest[];
  profile: EpisodeRecord;
  /** Plays a Coming soon episode's radio call with no game (see `CallDeps`); absent, the entries show their screen only. */
  playCall?: CallDeps['playCall'];
}

type NumKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];
type BoolKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

/** Wires the title, pause, save-station, load, new-game and settings screens (ADR-0016). */
export function createMenus(root: HTMLElement, deps: MenuDeps): Menu {
  const { game, saves, settings, difficulties, events } = deps;
  const menu = new Menu(root, {
    reducedMotion: () => settings.get().reducedMotion,
    reducedFlashing: () => settings.get().reducedFlashing,
  });

  const diffLabel = (id: DifficultyId): string => difficulties[id].label;
  const episodeDone = (s: SaveData): string => {
    const e = deps.episodes.find((x) => x.id === s.episode);
    return s.next && e ? `Episode ${e.number} complete · ` : '';
  };
  const describe = (s: SaveData): string =>
    `${episodeDone(s)}${s.location} · ${diffLabel(s.difficulty)} · ${formatPlayTime(s.playTime)} · ${new Date(s.savedAt).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })}`;
  const slotLine = (s: SlotSummary): string => {
    if (s.latest) return describe(s.latest);
    if (!s.empty) return 'Damaged save';
    return 'Empty';
  };

  const confirmScreen = (title: string, message: string, confirmLabel: string, onConfirm: () => void): Screen => ({
    title,
    ownBack: true,
    build: (m) => [
      h('p', { class: 'menu-text', text: message }),
      button(confirmLabel, onConfirm, { class: 'menu-btn danger' }),
      button('Cancel', () => m.back(), { autofocus: true }),
    ],
  });

  const difficultyScreen = (title: string, current: DifficultyId | null, onPick: (id: DifficultyId) => void): Screen => ({
    title,
    build: () =>
      DIFFICULTY_IDS.map((id) =>
        button(
          difficulties[id].label + (id === current ? '  (current)' : ''),
          () => onPick(id),
          { autofocus: id === (current ?? 'standard') },
          h('small', { text: difficulties[id].description }),
        ),
      ),
  });

  const newGameScreen = (episode: EpisodeManifest): Screen => ({
    title: `Episode ${episode.number}: ${episode.title}`,
    subtitle: 'Choose a slot for this playthrough.',
    build: (m) =>
      saves.summaries().map((s) => {
        const pickDifficulty = (): void =>
          m.push(difficultyScreen('Difficulty', null, (id) => game.newGame(episode.id, s.slot, id)));
        return button(
          `Slot ${s.slot + 1}`,
          () =>
            s.empty
              ? pickDifficulty()
              : m.push(
                  confirmScreen(
                    `Overwrite slot ${s.slot + 1}?`,
                    `This deletes the playthrough in slot ${s.slot + 1} (${slotLine(s)}).`,
                    'Overwrite',
                    pickDifficulty,
                  ),
                ),
          { autofocus: s.slot === (saves.firstEmptySlot() ?? 0) },
          h('small', { text: slotLine(s) }),
        );
      }),
  });

  /**
   * Pick a save up (Continue, Load game). An end-of-episode save never goes back into the finished episode: it continues
   * into the next one when that is playable, or shows its Coming soon screen (add-episode-select D7, D11).
   */
  const resumeSave = (s: SaveData): void => {
    const c = resumeChoice(s, deps.episodes);
    if (c.kind === 'continue') game.continueEpisode(s);
    else if (c.kind === 'comingSoon') menu.push(comingSoonWithCall(c.episode, menu, deps));
    else game.load(s);
  };

  const entryButton = (label: string, entry: SaveEntry): Node => {
    if (entry.data) {
      const data = entry.data;
      return button(label, () => resumeSave(data), {}, h('small', { text: describe(data) }));
    }
    if (entry.error) return h('p', { class: 'menu-damaged', text: `${label}: damaged save (${entry.error})` });
    return h('p', { class: 'menu-empty', text: `${label}: none` });
  };

  const loadScreen = (): Screen => ({
    title: 'Load game',
    build: (m) =>
      saves.summaries().map((s) =>
        h(
          'div',
          { class: 'menu-slot' },
          h('h2', { text: `Slot ${s.slot + 1}` }),
          s.empty
            ? h('p', { class: 'menu-empty', text: 'Empty' })
            : h(
                'div',
                {},
                entryButton('Station save', s.manual),
                entryButton('Autosave', s.auto),
                button(
                  'Delete slot',
                  () =>
                    m.push(
                      confirmScreen(`Delete slot ${s.slot + 1}?`, 'Both the autosave and the station save will be removed.', 'Delete', () => {
                        saves.clearSlot(s.slot);
                        m.back();
                      }),
                    ),
                  { class: 'menu-btn small danger' },
                ),
              ),
        ),
      ),
  });

  const range = (label: string, key: NumKey, min: number, max: number, step: number, fmt: (v: number) => string): Node => {
    const id = `set-${key}`;
    const out = h('output', { for: id, text: fmt(settings.get()[key]) });
    const input = h('input', { id, type: 'range', min, max, step, value: settings.get()[key] });
    input.addEventListener('input', () => {
      const v = Number(input.value);
      settings.set(key, v);
      out.textContent = fmt(v);
    });
    return h('div', { class: 'menu-field' }, h('label', { for: id, text: label }), input, out);
  };

  const toggle = (label: string, key: BoolKey, hint = ''): Node => {
    const id = `set-${key}`;
    const input = h('input', { id, type: 'checkbox', checked: settings.get()[key] });
    input.addEventListener('change', () => settings.set(key, input.checked));
    return h(
      'div',
      { class: 'menu-field toggle' },
      input,
      h('label', { for: id, text: label }),
      hint ? h('small', { text: hint }) : null,
    );
  };

  const quality = (): Node => {
    const id = 'set-quality';
    const select = h(
      'select',
      { id },
      ...(['low', 'medium', 'high'] as const).map((q) =>
        h('option', { value: q, text: q[0]!.toUpperCase() + q.slice(1), selected: settings.get().quality === q }),
      ),
    );
    select.addEventListener('change', () => settings.set('quality', select.value as Settings['quality']));
    return h('div', { class: 'menu-field' }, h('label', { for: id, text: 'Graphics quality' }), select);
  };

  const frameRateCap = (): Node => {
    const id = 'set-frameRateCap';
    const labels: Record<FrameRateCap, string> = { 0: 'Off', 60: '60 fps', 30: '30 fps' };
    const select = h(
      'select',
      { id },
      ...FRAME_RATE_CAPS.map((c) => h('option', { value: String(c), text: labels[c], selected: settings.get().frameRateCap === c })),
    );
    select.addEventListener('change', () => settings.set('frameRateCap', Number(select.value) as FrameRateCap));
    return h('div', { class: 'menu-field' }, h('label', { for: id, text: 'Frame rate cap' }), select);
  };

  // Tutorial pop-ups (ADR-0025): mode plus a reset of the profile's "seen" list.
  const tutorials = (): Node[] => {
    const id = 'set-tutorialPrompts';
    const labels: Record<Settings['tutorialPrompts'], string> = { first: 'First time only', always: 'Always', off: 'Off' };
    const select = h(
      'select',
      { id },
      ...TUTORIAL_MODES.map((m) => h('option', { value: m, text: labels[m], selected: settings.get().tutorialPrompts === m })),
    );
    select.addEventListener('change', () => settings.set('tutorialPrompts', select.value as Settings['tutorialPrompts']));
    const status = h('small', { role: 'status', 'aria-live': 'polite' });
    const reset = button(
      'Reset tutorials',
      () => {
        deps.resetTutorials?.();
        status.textContent = 'Tutorials will show again.';
      },
      { class: 'menu-btn small' },
    );
    return [h('div', { class: 'menu-field' }, h('label', { for: id, text: 'Tutorial pop-ups' }), select), h('div', { class: 'menu-field' }, reset, status)];
  };

  const pct = (v: number): string => `${Math.round(v * 100)}%`;

  /** One category of Settings, opened from the Settings list; the menu adds its Back button. */
  const settingsPage = (title: string, subtitle: string, build: () => Node[]): Screen => ({ title, subtitle, build });

  const controlsPage = (): Screen =>
    settingsPage('Controls', 'Look and aiming.', () => [
      range('Mouse sensitivity', 'mouseSensitivity', 0.2, 3, 0.05, (v) => v.toFixed(2)),
      toggle('Invert vertical look', 'invertY'),
      range('Field of view', 'fov', 70, 95, 1, (v) => `${v}°`),
    ]);

  const graphicsPage = (): Screen =>
    settingsPage('Graphics', 'Quality and picture.', () => [
      quality(),
      frameRateCap(),
      toggle('Dynamic resolution', 'dynamicResolution', 'Renders the scene slightly softer in heavy moments to hold the frame rate.'),
      toggle('Film grain', 'filmGrain'),
      toggle('Eye adaptation', 'eyeAdaptation', 'Exposure adjusts slowly when you move between dark and bright rooms.'),
    ]);

  const audioPage = (): Screen =>
    settingsPage('Audio', 'Volume levels.', () => [
      range('Master volume', 'masterVolume', 0, 1, 0.01, pct),
      range('Music volume', 'musicVolume', 0, 1, 0.01, pct),
      range('SFX volume', 'sfxVolume', 0, 1, 0.01, pct),
      range('Voice volume', 'voiceVolume', 0, 1, 0.01, pct),
    ]);

  const hudPage = (): Screen =>
    settingsPage('HUD', 'The on-screen panels.', () => [
      range('HUD opacity', 'hudOpacity', ...SETTING_RANGES.hudOpacity, 0.05, pct),
      range('HUD scale', 'hudScale', ...SETTING_RANGES.hudScale, 0.05, pct),
      toggle('Calm HUD', 'calmHud', 'The panels dim when nothing is happening.'),
      toggle('Objective markers', 'objectiveMarkers', 'Off: the list, compass and glow stay.'),
    ]);

  const accessibilityPage = (): Screen =>
    settingsPage('Accessibility', 'Subtitles, motion, cutscene skipping and tutorials.', () => [
      toggle('Subtitles', 'subtitles', 'Subtitles show what is being said.'),
      toggle('Reduced flashing', 'reducedFlashing', 'Limits flickering and strobing lights.'),
      toggle('Reduced motion', 'reducedMotion', 'Less camera bob and shake.'),
      range('Cutscene skip hold time', 'skipHoldSeconds', 0.75, 3, 0.25, (v) => `${Number(v.toFixed(2))} s`),
      toggle('Skip assist', 'skipAssist', 'Press the skip key once to start the countdown, again to cancel, instead of holding it.'),
      ...tutorials(),
    ]);

  const settingsScreen = (): Screen => ({
    title: 'Settings',
    subtitle: 'Changes apply and save immediately.',
    build: (m) => [
      button('Controls', () => m.push(controlsPage()), { autofocus: true }, h('small', { text: 'Mouse sensitivity, look inversion, field of view' })),
      button('Graphics', () => m.push(graphicsPage()), {}, h('small', { text: 'Quality, frame rate, film grain, eye adaptation' })),
      button('Audio', () => m.push(audioPage()), {}, h('small', { text: 'Master, music, effects and voice volume' })),
      button('HUD', () => m.push(hudPage()), {}, h('small', { text: 'Opacity, scale, calm HUD, markers' })),
      button('Accessibility', () => m.push(accessibilityPage()), {}, h('small', { text: 'Subtitles, reduced flashing and motion, skipping, tutorials' })),
    ],
  });

  const titleScreen = (): Screen => {
    const latest = saves.latest();
    const any = saves.summaries().some((s) => !s.empty);
    const art = button('Concept Art', async () => {
      try {
        const { conceptArtScreen } = await import('./conceptArt.ts');
        if (art.isConnected) menu.push(conceptArtScreen(deps.episodes));
      } catch {
        art.textContent = 'Retry loading concept art';
      }
    });
    return {
      title: 'THALASSA',
      variant: 'title-screen',
      titleArt: () =>
        createTitleWordmark({
          reducedFlashing: () => settings.get().reducedFlashing,
          reducedMotion: () => settings.get().reducedMotion,
        }),
      build: (m) => [
        latest ? button('Continue', () => resumeSave(latest), { autofocus: true }, h('small', { text: describe(latest) })) : null,
        button('New game', () => m.push(episodeListScreen({ episodes: deps.episodes, profile: deps.profile, playCall: deps.playCall, choose: (e, menu) => menu.push(newGameScreen(e)) })), {
          autofocus: !latest,
        }),
        button('Load game', () => m.push(loadScreen()), { disabled: !any }),
        button('Settings', () => m.push(settingsScreen())),
        art,
        button('Credits', () => {
          const c = titleCreditsChoice(deps.episodes, deps.profile);
          if (c.kind === 'play') deps.showCredits?.(c.episode);
          else m.push(creditsListScreen(c.episodes, (id) => deps.showCredits?.(id)));
        }),
        h('p', { class: 'menu-foot', text: 'Headphones recommended.' }),
      ],
    };
  };

  const pauseScreen = (): Screen => ({
    title: 'Paused',
    subtitle: `${game.location || 'Section 07'} · Slot ${game.slot + 1} · ${formatPlayTime(game.playTime)}`,
    onBack: () => game.resume(),
    build: (m) => [
      button('Resume', () => game.resume(), { autofocus: true }),
      button(
        'Difficulty',
        () =>
          m.push(
            difficultyScreen('Difficulty', game.difficulty, (id) => {
              game.setDifficulty(id);
              m.back();
            }),
          ),
        {},
        h('small', { text: diffLabel(game.difficulty) }),
      ),
      button('Settings', () => m.push(settingsScreen())),
      button('Load game', () => m.push(loadScreen())),
      button('Quit to title', () =>
        m.push(confirmScreen('Quit to title?', 'Progress since your last save or checkpoint will be lost.', 'Quit', () => game.quitToTitle())),
      ),
    ],
  });

  const saveStationScreen = (): Screen => {
    const existing = saves.read(game.slot, 'manual').data;
    return {
      title: 'Save station',
      subtitle: `Slot ${game.slot + 1} · ${diffLabel(game.difficulty)} · ${formatPlayTime(game.playTime)}`,
      onBack: () => game.resume(),
      build: () => [
        h('p', {
          class: 'menu-text',
          text: existing ? `Replaces your station save: ${describe(existing)}` : 'Records your progress. Autosaves at checkpoints are kept separately.',
        }),
        button(
          'Save',
          () => {
            game.manualSave();
            game.resume();
          },
          { autofocus: true },
        ),
        button('Back', () => game.resume()),
      ],
    };
  };

  // The pause menu and save station arrive from gameplay with the visor entrance, and leave over the resumed game
  // (pause-transitions).
  events.on('game:mode', ({ mode, from }) => {
    if (mode === 'title') menu.show(titleScreen());
    else if (mode === 'paused') menu.show(pauseScreen(), { entrance: 'visor' });
    else menu.hide({ leave: from === 'paused' });
  });
  events.on('game:saveStation', () => menu.show(saveStationScreen(), { entrance: 'visor' }));
  // The map, terminal and document overlays pause the game but draw their own screens.
  events.on('game:map', () => menu.hide());
  events.on('game:terminal', () => menu.hide());
  events.on('game:switchboard', () => menu.hide());
  events.on('game:signal', () => menu.hide());
  events.on('game:document', () => menu.hide());
  return menu;
}
