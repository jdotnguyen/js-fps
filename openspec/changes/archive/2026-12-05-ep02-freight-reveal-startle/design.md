# Design

## Context

Cutscene 2 is timed in `src/world/setpieces/freightStorage.ts` in seconds from the lever. The shutters start rolling at
`R_SHUTTERS` (1.1 s) and take `MEZZANINE.shutterRoll` (1.6 s), so they are fully up at 2.7 s. The face-clear hit
(`R_HIT`) plays at about 2.23 s, the stare runs to `R_HOIST` (about 5.03 s), and Josh is freed at `R_FREE` (about 6.1 s).
After that, `freight_storage_cutscene2` (sequence) runs: wait 0.3 s, `pa_freight_partial` with `wait: true` (3.5 s minimum),
wait 0.5 s, `freight_josh_unseen_01`, a crouch hint, wait 0.8 s, then `freight_josh_release_01`. The release line therefore
starts about 7.5 s after Josh is freed.

During the reveal the camera is the player's own view (`freight:camera` `{ freeLook: true }`). Session sets `freightCam`
to null on that path, so the free-look camera does not use the `freight:camera` `shake` field. The `cameraShake` script
action only reaches the water effect. The player's hit flinch (`HitFlinch`, player-hit-feedback D2) springs the view
without moving the aim for good, and it applies to the player's own camera.

## Goals / Non-Goals

**Goals:** Josh visibly and audibly jumps when the shutters are fully up. His gate line comes about 3 s after he is
freed. Nothing else in the reveal changes.

**Non-Goals:** No change to the Stalker's reveal motion, its sounds, or the group 5 audio from `ep02-breach-hide-polish`.
No change to `pa_freight_denied` or `pa_freight_power_down`. No ducking of one dialogue line under another.

## Decisions

### D1. Drop the partial-capacity PA rather than duck it

`StoryDucker` ducks only music and ambience under story lines. No mechanism ducks one dialogue line under another, so
keeping the PA under Josh would mean new per-line gain automation for one line. With Josh's "Power's on." already
telling the player what changed, the line carries nothing the player needs. Remove `pa_freight_partial` from the
sequence and the dialogue file, and delete its clip. Its entry in `scripts/vo-takes.json` stays as history, the same way
`freight_josh_blind_01` was retired. The user offered ducking as the alternative; this one is simpler and gets the lines
there sooner.

### D2. The startle beat is a set-piece beat at shutters-fully-up, and its line is a sequence

Add `R_SHUTTERS_UP = R_SHUTTERS + MEZZANINE.shutterRoll` to `revealBeats`, emitting `freight:startle`. A new sequence,
`freight_storage_startle` (triggered by `freight:startle`), says `freight_josh_startle_01` with `wait: false`, `local`
channel, `story` priority. The set piece owns the timing, as it does for every reveal beat. The line lives in data,
like his other freight lines. Restores never reach this beat, because the reveal runs only from the lever, so the line
cannot replay (spec: restored after the reveal).

### D3. The jump is a hit-flinch motion without a hit

Add a `startle` motion beside `FLINCH`: the head snaps back and up, with no turn or roll and no aim share, plus a short
tremor. Starting values are pitch +6°, push -0.1 m, dip 0.03 m, shake 1.4° over 0.3 s, and aim 0. Add
`HitFlinch.startle(reducedMotion)` (full strength, `REDUCED` share with reduced motion) and `Player.startle()`. Session
calls it on `freight:startle`. With no aim share the aim cannot drift, so the scenario holds by construction.

The alternative was a `freight:camera` shake. It only exists on the scripted-camera path, and switching to that path
would take free look away from the player mid-reveal.

### D4. The line and its VO

`freight_josh_startle_01`: speaker `josh`, text "Jesus—", emote `whisper`. Its direction: a sharp involuntary intake of
breath as he flinches back from the glass, then the word half-swallowed under his breath, clamped down at once because
it is a metre away; no scream. It is recorded per `docs/voice-casting-standard.md` (Iapetus, `gemini-3.1-flash-tts-preview`),
one request, `vo-generate.ts --ids freight_josh_startle_01 --apply`. The clip should be at most about 1.4 s, so that,
starting at 2.7 s, it is over before the hoist motor at about 5.0 s; trim it with `vo-recuts.json` if it runs long. Set
`minDuration` about 1.0 s.

### D5. The tightened lines

`freight_storage_cutscene2` becomes: wait 0.3 s, `freight_josh_unseen_01` (wait), the crouch hint, wait 0.4 s,
`freight_josh_release_01`. With a 2.4 s first line, the gate line starts about 3.1 s after Josh is freed.

## Risks / Trade-offs

- The PA no longer says that power is only partial. Josh's line and the dark hall carry it. → Acceptable; the spec drops
  the PA scenario.
- A loud take would make the Stalker's not reacting feel wrong. → The direction says stifled; listen to the take before
  shipping it.
- The flinch is spring-based, and its feel at these values is a guess. → Tune by eye in the browser check.
