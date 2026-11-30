# Proposal

## Why

The topside call's shots, framing and dialogue are approved (change `post-credits-topside-call`), but the masked man's
body is not. In a playtest capture of every shot:

- **`sitArmsOut` is a T-pose on a couch.** Both upper arms stand out level, 55-60° from his sides. The hands float in
  the air instead of resting on the couch back, and the suit's shoulders bunch up to his ears. He looks rigid, not at
  ease.
- **His head is aimed badly for the camera.** His look target is the phone or the tablet, so the look layer pitches his
  head down by its full 34° limit on top of the pose. In every single the camera, at mask height, sees the top of his
  skull and the mask's chin tucked into his collar. In the lean shots his head also cants to one side and his hair
  shows through above the mask.
- **His hands pass through things.** In the lean (`sitLeanTable`), his left hand hangs in the air with the fingers
  spread, his right hand cuts into the tablet in the over-the-shoulder shot, and in the hang-up close-up two fingers
  sink into the phone while the index lies flat on it.

Only the last shot (the close-up on the mask, `sitUpright`) reads well.

## What Changes

- A **scene sandbox** page (`/sandbox/topside-call.html`) that loads the real scene and draws any moment of it, with a
  capture script that saves a frame per shot. It replaces a four-minute playthrough of the slice's end for each check.
- **New poses for the masked man:**
  - `sitArmsOut`: arms laid along the couch back with the elbows bent and the hands resting on its top. The shoulders
    stay down, and the chest is open and settled.
  - `sitLeanTable`: elbows on the knees, forearms hanging forward, the right hand resting on the table by the phone
    with its fingers relaxed, and the left hand loose over the left knee. Nothing floats.
- **A calmer head:** in the scene, his look turns the head toward the phone or tablet but pitches it at most about
  15° on top of the pose, so his singles show the mask, not his crown. Data sets the limit per scene, and the default
  for every other NPC stays as it is.
- **Contact with the props:** the hand over the phone keeps its other fingers curled off the phone's top, so only the
  index touches it. In the tablet shot, his hand stays clear of the tablet's body.
- Tests pinning each fix: fingertip and palm heights against the table top and the phone, the hand's distance from the
  tablet, the arms resting on the couch back, and the head's pitch in each single.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `post-credits-scene`: an added requirement says the masked man sits naturally: relaxed and resting on what he
  touches, with no part of him passing into the couch, the table, the phone or the tablet, and his mask turned toward
  the lens in his singles. It is a new requirement, so it needs no rewrite of the requirements that the unarchived
  `post-credits-topside-call` change still modifies.

## Impact

- **Data:** `src/data/cast/topside/poses.json`; `src/data/cinematic/topside_call.json` (look limit, look marks), where
  needed `src/data/types/cinematic.ts` and its validator.
- **Code:** `src/cinematic/topsideCallStage.ts` (head pitch limit, finger contact), `src/actors/animator.ts` (an
  optional per-body look pitch limit, defaulting to the current 0.6 rad), `src/actors/humanoid.ts` if the limit is
  passed through it.
- **Tools:** `sandbox/topside-call.html`, `src/sandbox/topsideCallSandbox.ts`, `scripts/topside-call-frames.mjs`.
- **Tests:** `src/cinematic/topsideCall.test.ts` or a new stage test for the contact and head checks,
  `src/actors/topsideBody.test.ts` for the poses.
- **No change** to camera, shots, timing, focus, dialogue, VO or sound.
- **Depends on** `post-credits-topside-call`, which should be archived first. This change adds a requirement and
  modifies none of the ones that change modifies.
