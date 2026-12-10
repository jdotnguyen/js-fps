# Proposal

## Why

In Episode 4 Priya turns into the creature that killed her one stage at a time, and at the second encounter her chest tears open (`docs/episode-roadmap.md`, Episode 4). Her first stage, the bladed left arm, is built and approved (archived change `ep04-priya-blade-arm`). This change builds the second body and has it approved in the sandbox before any fight or scene is planned around it.

## What Changes

- Priya gets a third body, `priya_chest`: everything the arm stage has, with her left chest torn open as well.
- Her shirt is torn in a slanted opening from under the collar down round her left side. The creature's ribs show inside it, with a rim of torn flesh and a wet lining behind them.
- The opening bleeds into the stains she already has.
- She stands more hunched than in the first stage. Her walk and slash stay.
- The white left eye, long right fingers, both stab wounds, torn sleeve and blade arm all stay as approved.
- The review page switches between the two stages and gets a close camera on the chest.
- The change ends with the user's decision on whether to go on to the neck and head stage, recorded in its design.

This replaces the earlier idea for the stage, "both chests cut down the middle", which was tried and does not work (design D1).

Out of scope, each its own later change: the moment her chest tears open in the fight, the neck and head stage, her AI, her voice as bait, and the Upper Deck rooms. The creature's hump and its small belly arms are not used in this stage.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `priya-turned`: adds the second stage (the torn chest, what shows inside it, its blood, her stance, and how the stages load and free beside each other). The review page's requirement grows to cover both stages.

## Impact

- **Body pipeline:** a new module beside `src/actors/graftSeam.ts` for the opening, called by `src/actors/graftBody.ts`. Small changes to the blood painting in `src/actors/stabWounds.ts`.
- **Library:** `src/actors/bodyModelLibrary.ts` and `src/data/types/turnedBody.ts` let a turned body be built on another turned body.
- **Data:** a second entry in `src/data/cast/priya/turned.json`, and one stance pose in `src/data/cast/priya/poses.json`.
- **Sandbox:** `src/sandbox/priyaTurnedSandbox.ts`.
- **Assets:** none. Memory is one more set of body geometry and new copies of the shirt's and skirt's textures (about 11 MB), only while this body is loaded.
- **Docs:** `docs/blade-creature.md` and the Episode 4 section of `docs/episode-roadmap.md`.
- **Unchanged:** her normal body, the approved arm stage and the blade creature.
