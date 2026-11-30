# Proposal

## Why

The post-credits scene ("Two weeks before", archived change `post-credits-two-weeks-before`) shows Director Hale agreeing
to the deal that put the warm core in Lab B. Players can mostly guess that already, and its dialogue is long and on the
nose (the trench vent, "three were mud"). The scene should be a real reveal instead: the outbreak was the point. At TAG
headquarters, the masked man takes Hale's panicked call from the station while watching the same CAM 04 feed the player
just saw, Priya getting up. Three stations before Thalassa died outright, and Thalassa is the first where the dead got
up. To TAG, that is a success, and Hale is left on the station.

## What Changes

- **BREAKING (story):** the scene moves from two weeks before the outbreak to the end of the slice. The card becomes
  "TAG HEADQUARTERS" over "TOKYO". The loft is now a room at TAG's headquarters.
- Hale is **no longer on screen**. He is a voice on a phone call, through a phone filter. His body, mocap, jaw acting,
  the reverse shot onto him (shot B) and its rack focus all leave the scene.
- A **phone** and a **tablet** stand on the coffee table. The phone rings, goes on speaker and ends the call on screen.
  The tablet plays the stinger's CAM 04 feed of Priya rising, as a short video recorded from the game.
- A new shot list of about 14 shots, led by shallow focus: a macro of the ringing phone, slow side-to-side slides and
  pans, close-ups of his hand with the room blurred behind it, and an over-the-shoulder shot onto the tablet. The scene
  still ends on the close-up of the mask, the head tilt and the bass hit. Its last beat has no words: on the tablet,
  Priya turns her face to the camera, and he tilts his head back at her.
- A new, shorter script (about 13 lines). It names three earlier stations that died, Kessler Deep, Anvil and Meridian,
  and ends with the masked man hanging up on Hale with "Thank you, Director. TAG appreciates you."
- New VO: Hale's lines in his existing voice and the masked man's new lines through the existing mask bake. The current
  20 lines and their clips are retired. The sign-off take is kept if its words stay the same.
- New poses for the masked man (leaning to the table), switched in on cuts so no reach is ever animated on screen, and a
  finger tap among his set movements.
- Phone sounds: a buzz, the speaker click and the call-end tone.
- The scene's module, data and dialogue files are renamed from "two weeks before" to "topside call".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `post-credits-scene`: the card, setting, cast, shots, dialogue, props, the tablet's feed, the phone voice, and the
  reduced-motion and memory rules for them. Hale's staging, shot B and the over-the-shoulder speaker rule are removed.
- `end-credits`: the scenario naming the "TWO WEEKS BEFORE" card is updated for the new card.

## Impact

- **Code:** `src/cinematic/` (renamed module; stage without Hale; props; a video texture for the tablet; a phone bus in
  the scene's audio graph; new move kind), `src/data/types/cinematic.ts` (card second line, props, feed and phone cues,
  tap moves), `src/app/shell.ts` and `src/app/creditsRun.ts` (renamed import), `src/ui/styles/twoWeeks.css` (renamed).
- **Data:** `src/data/cinematic/` and `src/data/dialogue/` scene files rewritten and renamed; new poses in
  `src/data/cast/topside/poses.json`; sounds in `src/audio/sounds/cinematic.ts`.
- **Assets:** the CAM 04 clip (`public/assets/cinematic/`), new VO clips and plain takes, phone sounds; the retired VO
  clips and takes are deleted.
- **Scripts:** a capture step for the CAM 04 clip; `scripts/lib/voCast.ts` and `scripts/topside-voice-bake.ts` for the
  new lines.
- **Docs:** `docs/characters.md` (new amendment: the call, the three stations, Topside at TAG headquarters in Tokyo),
  `docs/voice-casting-standard.md` (Topside's line count, Hale's phone lines), `CREDITS.md` if a new asset needs it.
- **Tests:** the scene's timeline, data validator and module tests, `src/ui/credits.dom.test.ts`, and
  `src/actors/topsideBody.test.ts` for the new poses.
