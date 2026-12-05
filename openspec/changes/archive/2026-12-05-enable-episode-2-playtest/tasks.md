# Tasks

## 1. Episode selection and completion

- [x] 1.1 Remove completion gating from the episode list. Update the episode menu DOM tests to show that a fresh profile can choose any playable episode and that Coming Soon still opens its teaser.
- [x] 1.2 Keep completion badges, title credits, and end saves working with the existing profile and save formats. Verify with the menu, profile, and episode progression tests, including an existing profile with completed episodes and a scratch profile with none.

## 2. Episode 2 entry and playtest documentation

- [x] 2.1 Make the Episode 2 manifest playable with the working title, description, existing card art, `research_wing` start, title card, and stock loadout. Place its `episodeCard` cue at the dock and run the manifest, episode card, dock arrival, and opening cinematic tests.
- [x] 2.2 Update `docs/PLAYTEST.md` with menu entry, the existing train checkpoint as the endpoint, and the distinction between New Game and Continue from Episode 1. Verify those instructions against the production playtest build and keep the room jumps available for scene review.

## 3. Integration playtest

- [x] 3.1 On the private playtest server, start from New Game on a fresh `?slot=scratch` profile and reach the platform reunion through normal gameplay. Verify the cold open, Sub Descent, Josh's dock entry, the Josh-to-Jay handoff, the track switchboard, and `cp_wing_jay_train`. Record pacing or continuity issues, including the optional offices clue.
- [x] 3.2 Check Continue through both Episode 1's credits and its end-of-episode save, using scratch state. Verify the dock arrival, carried difficulty and loadout, and omission of both opening scenes.
- [x] 3.3 Reload a Josh checkpoint, the first Jay checkpoint, and the train checkpoint from the title. Verify the correct character, door and objective state, and that completed scenes stay played. Run `npm run typecheck` and the affected sequence and progression tests.

## Playtest findings

- The private production playtest reached `cp_wing_jay_train` from New Game through regular movement, puzzle controls, and interactions. The title menu restored Jay in Dispatch with the concourse door locked, and restored him on the platform with the maintenance door open and the reunion already played.
- Jay says he saw the relay lockout on an offices console even when the player walks past the offices. That line played in a run with no documents read.
- The Batch 47 checkpoint was missing the northbound objective on reload. The Freight hall also marked both later Freight checkpoints on room entry. The revised build restored the Batch 47 objective and left the later Freight checkpoints unset on first reaching the hall. The Freight encounter tests verified that blackout and grille release still take their scripted saves.
- Both Episode 1 Continue paths reached Josh's dock with the same slot, Survival difficulty, 71 health, pistol and shotgun ammo, and Level 2 card. The browser test used a scratch Episode 1 ending fixture.
- The existing breach test expects a `propMetal` cue before the first duct impact. That cue is absent in the checked-in breach sequence.
