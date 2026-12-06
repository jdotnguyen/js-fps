# Design

## Context

- **The scene** (`src/cinematic/securityRoom.ts`, archived `ep02-ending-and-credits` D1–D8) draws on its own canvas inside `#credits`.
  - **The prelude:** the card on black (3.5 s today), then the shots from `security_room.json`:

    | Shot | Time |
    |---|---|
    | Desk track | 0–12 s |
    | Hold on the hand | 12–15 s |
    | Rise to the monitor | 15–20 s |
    | Screen | 20–22.8 s |
    | Zoom on the feed | 22.8–25.8 s |

    Then black for one bar, then the first headline card. The shots run on the radio's audio clock, and `fitPrelude` stretches only the last shot.
  - **The mid-roll:** the overlay (`src/ui/credits.ts`) calls `midRoll.play` when the roll reaches `midRoll.at` (0.35 of the roll). Priya walks in from `[6.5,0,0.05]`, turns and holds. `fitMidRoll` puts the cut back to the roll on a bar line (D8).
  - **Between the two,** the scene object lives on and its radio keeps playing, but nothing of it is drawn.
- **The platform ending** (`wing_ep02_ending` in `ep02/sequences/wing_jay_pass.json`):
  - Heins walks to `heins_r16a_board`, and 0.9 s later `endEpisode { leadIn: 0.5 }` runs.
  - `leadIn` starts the carried radio (`carry.start`) before the shell fades the platform to black.
  - TAG FM 1 starts from 0 s, so the cut does not fall on a bar (`OFFICE_RADIO_BARS = { first: 0, bar: 2 }`).
- **Car B in Episode 2** is `r16a_train`. Its door is scripted with `transit:train_door { carId: 'r16a_train', open }`, and its cabin lights are `r16a_train_cabin_a`/`_b`. Episode 1's ride sells departure the same way: platform lights `off`, cabin lights steady amber, `trainPullout` and a camera shake (`action_climax.json`, `r15a_train_ride`).
- **Heins** has no pose for holding a handset (`src/data/cast/heins/` has no `poses.json`).
- **The radio voice** comes from `WebAudioVoicePlayer`: radio chain, squelch (`renderSquelch`) and static bed. It is wrapped by `createHailVoice` at `HAIL_VOICE_LEVEL` 0.5.
- **The recordings already made:**
  - `secroom_heins_01` (1.91 s)
  - `secroom_heins_02` (3.14 s)
  - `secroom_heins_03` (3.0 s, now retired)
  - `secroom_heins_04` (0.56 s)

## Goals / Non-Goals

**Goals:**
- One call followed from the cab, to the desk, to over the credits. Each step is quieter than the one before, and none is answered.
- No fade anywhere in the ending: every cut is hard, and every cut lands on a downbeat of TAG FM 1.
- The roll keeps the room live in sound: "...Danny?" and the door, with no picture of the room until the snap-cut.

**Non-Goals:**
- Showing the car travel. There is no reversed ride, no tunnel and no arrival at Departure.
- A handset pose for Heins. She faces the cab's console. A pose can come later without changing the timing.
- Priya turning her head toward the desk radio.
- Episode 3 or 4 content. Episode 4's route already starts at Departure.

## Decisions

### D1. The lines
- **The cab call (new):**
  - `wing_heins_cab_01` "Novak, it's Heins. Pick up." goes in `ep02/dialogue/wing_jay_pass.json`, with `speaker: chief`, `channel: local`, `priority: story`.
  - Its `audio` is `assets/vo/secroom_heins_01.mp3`. That take is direct speech and gets its radio sound only from the filter at playback.
  - If it sounds like a radio unfiltered, or a test forbids two lines sharing a file, it is retaken dry under its own id (`vo-generate.ts --ids wing_heins_cab_01`).
- **The desk radio (`ep02/dialogue/security_room.json`):**
  - `secroom_heins_02` "We're on Car B, coming to you. Get the spare card out of the safe."
  - `secroom_heins_04` "...Danny?"
  - `secroom_heins_01` and `_03` stay in the chapter, unused. They are kept so the recordings and the takes log stay valid.
- **Line 03 is retired.** "We're at Departure" a few seconds after "we're on Car B" would make the ride take no time.

### D2. Cues in the staging data, checked against the chapter
`security_room.json` has three cue lists.
- **`prelude.lines`** is timed in prelude shot time:
  - `secroom_heins_02` at 20.6 s, as the picture cuts to the monitor, with `gain` 0.7.
  - It ends with its squelch by about 24.0 s, before the earliest cut to black (25.8 − 1 = 24.8 s).
- **`roll.lines`** is timed in seconds after the cut to black, on the radio clock (D9):
  - `secroom_heins_04` at 3.0 s, one second after the first card shows (black is one bar), with `gain` 0.6.
  - That leaves at least 3.8 s after the zoom's call.
- **`midRoll.lines`** is timed in snap-cut time:
  - `{ "keyUp": 0.6, "at": 1.5 }`, a 0.6 s squelch and static burst with no voice (D10), as she clears the door.
- **`gain`** is optional, default 1, and multiplies `HAIL_VOICE_LEVEL`.
- **`validateSecurityRoom` checks:**
  - The ids exist and are `chief` on `radio`.
  - Each cue has either an `id` or a `keyUp`, never both.
  - The cue times rise.
  - Prelude cues fall inside the shots, and mid-roll cues inside the shot.
  - Roll cues fall within 0–20 s.
- **Tests with the real MP3 lengths check:**
  - The zoom call ends before the earliest cut to black.
  - "...Danny?" starts at least 3 s after it ends.
  - The key-up ends before Priya turns.

### D3. One `WebAudioVoicePlayer` on the menu engine's voice bus
- **Unchanged:** one player at `HAIL_VOICE_LEVEL` (0.5) on `menuAudio.buses.voice`, which plays recorded lines only.
- **New:** `play(line, gain)` scales that line's level through a per-line gain. That is a `gain` option on `WebAudioVoicePlayer.play`, or a gain node in `createHailVoice`, whichever is smaller.
- **Loading:** `prepare()` loads the two lines it plays. The other recordings are not fetched.

### D4. Cues fire from the shot loop, and from the roll clock
- **During the shots:** `shoot()` fires the prelude and mid-roll cues as it does now. A cue more than 0.25 s late is skipped, and stopping the shot stops every voice and clears the caption.
- **Between the shots:** see D9.

### D5. Captions in the credits overlay
- **Unchanged:** `div.credits-scene-subtitles` and "Heins [radio]: …" with subtitles on.
- **New:**
  - It also shows over the headline cards for "...Danny?". It sits in `#credits` above the cards, and the scene keeps it visible while the canvas is hidden.
  - The key-up has no caption.
  - The cab call is captioned by the game's HUD subtitles, as a local line.

### D6. A `station_radio` dressing kit
Built and placed (`[1.12,0.825,-1.37]`, rot 170) and framed in the hold shot. This is unchanged.

### D7. Docs
- **`docs/episode-roadmap.md`:** Episode 2 beats 1, 2 and 4 are rewritten (boarding, cab call, zoom call, "...Danny?", door, snap-cut squelch). Episode 4's note becomes "Heins has called Security from Car B, unanswered".
- **`docs/voice-casting-standard.md`:** Heins's row covers the cab call and the retired line 03.
- **`docs/PLAYTEST.md`:** the `jay_ending` row.

### D8. The cut back to the roll lands on a downbeat
Built. `fitMidRoll` moves the hold by up to half a bar, and the shot runs on the radio's audio clock. This is unchanged.

### D9. Roll cues run on the radio clock between the shots
- **When they start:** when the prelude's last shot ends (the cut to black), the scene starts a roll timer on `ctx.currentTime`.
- **Every frame:**
  - It fires the cues in `roll.lines` by the same once-only, 0.25 s-late rules.
  - It ends a playing line at its length.
  - It runs until the last cue is done.
- **Driving it:** the scene runs its own `requestAnimationFrame` loop while it lasts, through the same `raf` dependency the shots use, so the tests drive it with their fake clock.
- **Stopping:** an abort or `dispose` stops it, along with the voice and the caption.
- **Alternative rejected: scheduling the voice ahead with `AudioBufferSourceNode.start(when)`.** The caption needs a timer anyway, and an abort must cancel a line that has not started.

### D10. The key-up
- `WebAudioVoicePlayer` gains `keyUp(seconds, gain)`, which plays the opening squelch, the static bed for `seconds`, then the closing squelch, with no voice. It reuses `blip` and the static generator.
- `HailVoice` exposes it, and the scene plays it from a `keyUp` cue with no caption.
- **Alternative rejected: a silent recording.** It would need a fake line and a fake caption skip.

### D11. The door before the snap-cut
- **The sound:** a station door opening.
  - It starts as the existing `doorPressureOpen` (`assets/audio/doors/door-pressure-open.mp3`). If it doesn't sound like an office door at a distance, a new sound is added per `docs/audio-assets.md`.
  - The scene fetches and decodes it in `prepare()`, beside TAG FM 1, and frees it in `dispose()`.
- **The chain:** a low-pass near 2.2 kHz and a level near 0.35 (both tuned by ear), on the menu engine's sfx bus, with no radio filter. It is heard in the room, not over the radio.
- **The timing:**
  - `CreditsMidRoll` in `src/ui/credits.ts` gains an optional `lead: { seconds, cue() }`.
  - The overlay calls `cue()` once, when the roll's remaining distance to `midRoll.at`, at its current scroll speed, is `seconds` or less.
  - The scene passes `seconds: 2` (one bar) and plays the door. `creditsRun.ts` passes the lead through with `at` and `play`.
  - A close before the lead fires cancels it.
- **The first frame:** the snap-cut opens with Priya already through the door. If the room's door model stands closed in the first frame, it is set open in `security_room.json`.

### D12. Car B departs
`wing_ep02_ending`'s steps change. They are all existing actions:
1. Lock the player (as now).
2. `npcMoveTo heins → anchor:heins_carb_cab`, a new `R16a.json` anchor inside `r16a_train` at its north end, facing the console.
3. `wait 0.8`, then `playerWalkTo anchor:jay_carb_cab` (new, two metres behind her), with `playerLookAt npc:heins`.
4. When both are in:
   - `emit transit:train_door { carId: 'r16a_train', open: false }`
   - `sfx trainDoorClose`
   - `light r16a_train_cabin_a/_b steady #ffb974`
5. `lightState R16a off` (`black`), `sfx trainPullout`, `cameraShake 0.025 / 1.2 s`.
6. About 1 s later, `say wing_heins_cab_01`, with `wait`.
7. `wait 1.0`, then `endEpisode { leadIn: 0.5 }`. That gives about 1.5 s of hum after the line, the last 0.5 s with TAG FM 1 underneath.

The checkpoint restore (`wing_ep02_ending_restore`) still emits `wing:ending` from Heins's turn, so a load plays the whole departure. The anchors stand inside the car's walkable shell. If Jay cannot fit beside Heins, `playerWalkTo` ends where he can stand, and a level test checks both anchors are inside the car's floor and clear of its walls.

### D13. No fade, and a downbeat at the cut
- **The shell:** it drops the platform fade for this scene. `endEpisode` with `leadIn` already asks for `instant`, and the overlay's prelude cut goes straight to the scene's black.
- **The carried radio:** `carry.start(leadIn)` starts TAG FM 1 at `bar − leadIn` (1.5 s into the track), so that at the cut it is on a bar line (2.0 s).
- **The card:**
  - It reads SECURITY ROOM over UPPER DECK (`card.sub` in `security_room.json`). Upper Deck is the area behind `D_R15a_R15c`, Upper Deck Access, where the Security Room is; the name is recorded in `docs/episode-roadmap.md` for Episode 4.
  - It is fitted to two bars: a 4 s fade-in, hold and fade-out.
  - The room's first shot starts on the next downbeat, by the radio clock.
  - `fitPrelude`'s black and the shots after it are unchanged.
- **The game's clock and the radio's** start together at `leadIn`. The cut can be a frame off the bar, which is accepted; the room's first shot is placed on the bar by the radio clock.

## Risks / Trade-offs

- **The cab call reused from a radio take sounds wrong unfiltered.** Then retake it dry under `wing_heins_cab_01`. That costs one 3.1 TTS request.
- **The platform dark with Car B standing still reads as a power cut, not a departure.** The pull-out sound and the shake carry it, as in Episode 1. Check it in the browser.
- **The door's lead depends on the roll's scroll speed being steady.** The overlay scrolls at a fixed rate. If the roll is paused or skipped, the lead fires when the distance condition is met, or not at all, and the snap-cut still plays.
- **"...Danny?" over the headline card may be missed under the music.** It plays at gain 0.6 of the voice level, with a caption. Tune by ear.
- **The calls crowd a scene whose mood is silence.** There are three short calls and one key-up. The desk track, the hold, the black after "...Danny?" and Priya's hold are left with the music alone.

## Migration Plan

Data, code and assets only. A save at `cp_wing_jay_train` plays the new departure, and no save format changes. To roll back, revert the change; the old platform fade comes back with it.

## Open Questions

- The cue times and gains, the door's filter and level, and whether the cab call needs a dry retake. These are tuned by ear.
- Whether the room's door model needs to be set open for the snap-cut's first frame.

## Playtest Follow-ups (2026-12-05)

Settled by playtest after the tasks were done. The main specs (`security-room-scene`, `camera-feeds`) were edited
directly, so this change is archived without re-syncing its delta.

- **The snap-cut comes right after the cards.** `midRoll.at` may now be 0: the scene cuts in as the last headline card
  goes, before a line of the roll has come up. The door (D11) then plays over that card, a bar and a half (about 3 s)
  before the cut, instead of a bar before it.
- **It is seen through the office camera.** `midRoll.cctv` draws the corner's view through the camera feeds' CCTV pass
  at 12 fps, in a new `surveillance` look, darker than `fullscreen`, with less colour.
- **It ends like Episode 1's CAM 04 stinger.** Over its last 0.45 s the camera's own feed goes to its pale green static
  in place of the grey overlay, the picture cuts to black on the downbeat, and after 1.5 s of black the roll fades up
  over 1.2 s.
- **Blood lies flat on the desk.** `blood_decal` gains `flush`: a 1 mm standoff, 0.2 mm between stamps and a constant
  depth offset. The slope-scaled offset drew the marks over the guard's fingers at the desk shot's grazing angle.
- **Heins runs for Car B in one move.** `npcMoveTo` gains `decel` for braking, beside `accel`. Her run is 5.95 m/s
  with accel 8.5 and decel 5.1. At a walk's rates the dash never got past about 2.3 m/s.
