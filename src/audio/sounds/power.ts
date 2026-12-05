/** The station blackout and the R11 power bay. Part of the sound registry (./index.ts). */

/** Station-wide sounds (spec audio-mix): the whole station's power failing or its alarm; always heard at the player, never at a position. */
export const stationWide = ['lockdownAlarm', 'powerDown', 'stationShutdownSlam'] as const;

export const samples = {
  // The station blackout (station-power spec; ElevenLabs, scripts/ambience-generate.ts). Recorded only, no procedural fallback.
  lockdownAlarm: 'assets/audio/ambience/oneshot-lockdown-alarm.mp3',
  powerDown: 'assets/audio/ambience/oneshot-power-down.mp3',
  // The warehouse blackout's shutdown: a heavy relay slam, a dying whine and a transformer thunk (openspec ep02-freight-followups D5).
  stationShutdownSlam: 'assets/audio/ambience/oneshot-station-shutdown-slam.mp3',
  backupHum: 'assets/audio/ambience/emitter-backup-hum.mp3',
  // R11 Power Bay (detail-r11-power-bay / r11-power-bay-narrative): switchgear breaker throw, phased generator rumbles, and hum loop.
  breakerClunk: 'assets/audio/ambience/oneshot-breaker-clunk.mp3',
  generatorHum: 'assets/audio/ambience/emitter-generator-hum.mp3',
  generatorPhase1: 'assets/audio/ambience/oneshot-generator-phase-1.mp3',
  generatorPhase2: 'assets/audio/ambience/oneshot-generator-phase-2.mp3',
  generatorPhase3: 'assets/audio/ambience/oneshot-generator-phase-3.mp3',
  heavyBulkheadOpen: 'assets/audio/ambience/oneshot-heavy-bulkhead-open.mp3',
  powerBayHum: 'assets/audio/ambience/emitter-power-bay-hum.mp3',
  // Terminal circuit-routing puzzle & physical power-cell dock (r11-terminal-puzzle-and-battery-swap).
  terminalBoot: 'assets/audio/ambience/oneshot-terminal-boot.mp3',
  terminalSolved: 'assets/audio/ambience/oneshot-terminal-solved.mp3',
  batteryLeverPull: 'assets/audio/ambience/oneshot-battery-lever-pull.mp3',
  batteryDrop: 'assets/audio/ambience/oneshot-battery-drop.mp3',
  batteryPickup: 'assets/audio/ambience/oneshot-battery-pickup.mp3',
  batteryInsert: 'assets/audio/ambience/oneshot-battery-insert.mp3',
  batteryLeverLock: 'assets/audio/ambience/oneshot-battery-lever-lock.mp3',
} as const satisfies Record<string, string | readonly string[]>;
