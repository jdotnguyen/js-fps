/** Episode 3's Main Stairwell: the Deck 1 bulkhead countdown, the alarm and the chase's music (openspec ep03-stairwell-overhaul D7). Part of the sound registry (./index.ts). */

// Short, since every area's paths are in the startup bundle, which has a hard budget (startup-bundle spec).
const ambience = (name: string): string => `assets/audio/ambience/${name}.mp3`;

export const samples = {
  // ElevenLabs (scripts/ambience-generate.ts, `stair*` entries). Recorded only, no procedural fallback.
  /** The Stalker throwing itself against Deck 1's armoured bulkhead: a deep boom through the walls, one per hit; three variants. */
  stairwellBulkheadHit: [
    ambience('oneshot-stair-bulkhead-hit-1'),
    ambience('oneshot-stair-bulkhead-hit-2'),
    ambience('oneshot-stair-bulkhead-hit-3'),
  ],
  /** The bulkhead torn off its hinges: the biggest boom of the hold. */
  stairwellBreachBoom: ambience('oneshot-stair-breach-boom'),
  /** The bulkhead's leaf wrenched off its hinges at the breach (D10), at the door. */
  stairwellDoorRip: ambience('oneshot-stair-door-rip'),
  /** The torn-off leaf slamming into Flight 1A's side and clattering down (D10), where it lands. */
  stairwellDoorSlam: ambience('oneshot-stair-door-slam'),
  /** Flight 8B's bracket snaps and the loaded steel creaks as the Stalker jumps. */
  stairwellSpanSnap: ambience('oneshot-stair-span-snap'),
  /** Concrete and grit crumbling down the wall around the bulkhead after a hit; two variants. */
  stairwellDebrisCrumble: [
    ambience('oneshot-stair-debris-crumble-1'),
    ambience('oneshot-stair-debris-crumble-2'),
  ],
  /** A riser box faulting as the power reroutes to it (D9): a pulsing fault buzzer over arcing, a mono loop at the box. */
  stairwellBreakerFault: ambience('emitter-stair-breaker-fault'),
  /** Deck 1's alarm, a mono loop from its speaker over the bulkhead until the Stalker cuts Deck 1's power. */
  stairwellAlarm: ambience('emitter-stair-alarm'),
  /**
   * The chase cue: a 63 s stereo loop, from its head on the breach. ElevenLabs music (`POST /v1/music`, 64 s,
   * `force_instrumental`), its last second crossfaded into its head: "relentless dark sci-fi horror chase cue for a frantic
   * climb up a dark metal stairwell, 150 BPM, pounding low taiko and industrial metal percussion, aggressive staccato low
   * strings ostinato, deep sub-bass pulses, dissonant low brass stabs, tense and driving, constant high energy from the very
   * first beat with no intro, no breakdown, no fade-out, designed to loop seamlessly, instrumental".
   */
  stairwellChaseMusic: 'assets/audio/music/stairwell-chase-loop.mp3',
  /**
   * The low drone over Deck 9 after Flight 8B falls: a 32 s stereo loop. ElevenLabs music (40 s, instrumental), 2-36 s
   * kept, its last 2 s crossfaded into its head: "dark ambient horror aftermath drone after a narrow escape, very low
   * sustained cello and analog synth pad, distant metallic resonance and faint groaning steel, slow breathing swells,
   * uneasy and quiet, no percussion, no melody, constant texture with no intro and no fade, designed to loop seamlessly,
   * instrumental".
   */
  stairwellAftermathDrone: 'assets/audio/music/stairwell-aftermath-drone.mp3',
};
