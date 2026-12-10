# Proposal

## Why

Episode 4's main enemy is Priya, turning step by step into the creature that killed her (`docs/episode-roadmap.md`, Episode 4). Every fight with her depends on whether the creature's arm on her body looks right up close, so this change builds that first and alone, before any room, AI or fight is planned around it.

## What Changes

- Priya gets a second body: her own, with the blade creature's left upper arm, forearm and blade in place of her left arm. Her normal body, used in Episodes 1 and 2, does not change.
- The join at the shoulder is hidden under what is left of her torn sleeve and a ring of torn flesh.
- She gets one-bladed motion: she stands, walks, turns and slashes with the blade arm hanging and swinging on her left, while the rest of her still moves like Priya.
- Her left eye is white, the fingers of her right hand are long and stretched, and she carries the two stab wounds she died of, with blood down her skirt and legs.
- Shots, severing and blade reach follow the arm that is drawn.
- A sandbox page shows her beside her normal self and the blade creature, close up and under game lighting.
- The change ends with a decision by the user, recorded in its design: whether the later stages (left chest, then neck and head) go ahead as planned, use the fallback, or stop.

Out of scope: the chest and head stages, her AI, her voice as bait, the Upper Deck rooms, and any fight. Each gets its own change after the decision.

## Capabilities

### New Capabilities

- `priya-turned`: Priya's changed bodies in Episode 4, starting with the bladed left arm: what is replaced, how the join looks, how she moves, what shots hit, and how she is reviewed.

### Modified Capabilities

None. `sandbox-smoke` keeps its requirements; the new page is reviewed by hand.

## Impact

- **Body pipeline:** a step that joins pieces of two prepared bodies (new module beside `src/actors/bodyModel.ts`), and the model table and library that load them (`src/actors/bodyModelLibrary.ts`, `src/data/bodyModelFiles.ts`).
- **Motion:** `src/actors/humanoid.ts` and a small left-arm layer; new poses in `src/data/cast/priya/poses.json`.
- **Data:** `src/data/cast/priya/`.
- **Sandbox:** a new page in `sandbox/` with its module in `src/sandbox/`.
- **Assets:** none. Both models already ship and are credited. No new download. Memory is one more set of body geometry and bloodstained copies of her clothes' and legs' textures, made only when this body is used.
- **Docs:** `docs/blade-creature.md` gets a short section on her.
