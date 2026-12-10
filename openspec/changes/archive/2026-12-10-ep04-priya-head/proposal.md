# Proposal

## Why

In Episode 4's last encounter Priya's brown eye clouds white while she looks at Jay, and then her head becomes the creature's (`docs/episode-roadmap.md`, Episode 4). Her first two bodies, the arm and the torn chest, are built and approved (archived changes `ep04-priya-blade-arm` and `ep04-priya-torn-chest`). This change builds the last body and the eye's change, and has both approved in the sandbox before the fight is planned around them.

## What Changes

- Priya gets a fourth body, `priya_head`: everything the chest stage has, with the blade creature's neck, skull and jaw in place of her own neck, face and jaw.
- **Her hair stays.** Her own scalp and hair sit on the creature's skull, torn along the hairline and matted with blood. Nothing else of her head is left (user, 2026-12-09, from mock-ups).
- **The creature's hump breaks out through the back of her shirt**, behind her left shoulder only, and low enough that her head stands clear of it from the front (same).
- Torn flesh fills her collar and the tear in her back, and fresh blood runs from both into the stains she already has.
- Her jaw hangs open and gapes when she slashes. She stands more bent than in the chest stage. Her walk and slash stay.
- Her right eye can cloud from brown to the same white as her left, over a set time or at once, on a body already in play. Until now an eye's colour was fixed when the body was made.
- The review page shows the third stage, alone or beside the other two, with a close camera on the head and a control for the eye.
- The change ends with the user's decision, recorded in its design.

Out of scope, each its own later change: the moment her head tears open in the fight, how she moves once only rage is left (a faster gait, lunges), her AI, her sounds, and the Upper Deck rooms. The creature's belly arms and right arm are not used.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `priya-turned`: adds the third stage (the creature's head under her hair, the hump, what closes the gaps, its blood, jaw and stance, hits, and how it loads and frees beside the others). The eye requirement changes: her right eye stays brown until it is made to cloud. The review page's requirement grows to cover three stages.

## Impact

- **Body pipeline:** a new module beside `src/actors/chestOpening.ts` for the neck, hump and hair, called by `src/actors/graftBody.ts`, which learns to take pieces that follow the creature's extra neck and chest bones. Helpers shared with `chestOpening.ts` and `graftSeam.ts`.
- **Body materials:** one new uniform on imported surfaces in `src/actors/bodyMaterial.ts`, for every imported body (0 unless an eye clouds), and a method on `src/actors/humanoid.ts`.
- **Motion and hits:** `src/actors/blade/armLayer.ts` moves the jaw. A joined body can add a hit shape, so that shots into the hump land.
- **Data:** a third entry in `src/data/cast/priya/turned.json`, its shape in `src/data/types/turnedBody.ts`, and one stance in `src/data/cast/priya/poses.json`.
- **Sandbox:** `src/sandbox/priyaTurnedSandbox.ts`.
- **Assets:** none. Memory is one more set of body geometry and up to two new texture copies (about 11 MB), only while this body is loaded.
- **Docs:** `docs/blade-creature.md` and the Episode 4 section of `docs/episode-roadmap.md`.
- **Unchanged:** her normal body, both approved stages and the blade creature.
