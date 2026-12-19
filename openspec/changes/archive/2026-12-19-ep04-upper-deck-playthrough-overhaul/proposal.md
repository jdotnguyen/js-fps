# Proposal

## Why

Episode 4 lets Jay miss the moment his friends turn, lose Katie without hearing why and restore a lift with little sense of what his switches powered. The walk to that lift then cuts through a conversation, and the credits repeat distress calls the player has already heard.

## What Changes

- Repair the shared Platform A sign and ceiling supports in Episodes 1 and 4. Let Katie walk and talk with Jay on the way to the reader, then call ahead from the stairs.
- Give the watch Jay’s security uniform, distinct identities and continuous movement from the floor. Stage Ellis’s convulsions in a real power failure. Let Katie freeze when Danny rises and leave the shot to Jay.
- Prepare scripted sound effects on every entry path. Give infected audible wakes, pursuit and attack warnings across the game. Let shots distinguish glass, steel, concrete and wood.
- Align the Crew Quarters signs. Let Katie try to answer Giles, joke about the ship and book, and hear Jay’s account of Priya. Make the bulkhead failure and their plan to reunite unmistakable.
- **BREAKING** Replace the instant Laundry headshot kill with one three-stage fight. Keep the twisted score, one echoing memory, Jay’s remorse, a severable blade and a final mutated head under Priya’s hair. Require at least three effective shotgun blasts on Story.
- Make the drain, motor, Cable Return and Operations readable by sight and sound. Preserve the high route, power trade-offs and workshop shortcut.
- **BREAKING** Replace the railway blackout and repeated corridor with one continuous walk. Bring Katie back in person, leave space for the window-seat conversation and give it a much softer score.
- Establish the surface connection through all four survivors before Jay requests evacuation. Replace the seven-call replay with a short scene of Nick receiving the packets and failing to reach Josh.

## Capabilities

### New Capabilities

- `bullet-impacts` distinguishes the material struck by a firearm and its visible and audible response.

### Modified Capabilities

- `audio-assets` covers recordings needed by scripted encounters and controls.
- `in-world-audio` covers infected voices from waking through attack.
- `upper-deck-departure` covers the shared platform and Katie’s approach.
- `upper-deck-opening` covers Muster, Ellis and Danny.
- `crew-quarters` covers signs, keepsakes and separation.
- `upper-deck-continuity` connects Giles’s hail, the sighting, the intercom and the reunion.
- `upper-hunt` covers the three forms, combat rules and single card drop.
- `upper-service-works` covers machinery feedback and the return doorway.
- `upper-operations-theatre` covers legible switches, power consequences and access.
- `adaptive-music` covers the scare cues and the quiet railway arrangement.
- `upper-deck-rail-transfer` covers the unbroken walk, lift sequence and legacy saves.
- `upper-deck-landing` covers the reunion, TAG refusal and Nick’s scene.

## Impact

Build on `ep04-the-window-seat`, then `ep04-laundry-and-crew-quarters`, then `ep04-upper-deck-power`. The deltas target that combined baseline. See [design](design.md) for overlapping requirements, proposed performances and migration. Leave those changes intact.

Work spans episode data and session controllers, the shared station kit, enemy damage and animation, gameplay audio planning, voice recordings, score, firearm impacts, checkpoints, credits and playtest documentation. Keep existing saves playable, the standalone arm prototype isolated, Episode 3’s transmissions intact and Episode 5’s starting situation unchanged. No new runtime dependency is planned.
