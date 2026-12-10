# Design

## Context

See `proposal.md` for why the arm comes first. What shapes the approach (measured 2026-12-09 from the two shipped models, prepared headless):

- `prepareBodyModel` (`src/actors/bodyModel.ts`) already cuts every imported body into one piece per joint on the shared 21-joint skeleton, in that joint's rest space, at the 1.78 m reference height. Priya (`priya.glb`) and the blade creature (`necromorph_slasher.glb`) both go through it.

| At reference height | Priya | Blade creature |
|---|---|---|
| Median skin radius at the shoulder | 5.3 cm | 6.4 cm |
| Upper arm length | 24.0 cm | 26.8 cm |
| Forearm length | 21.0 cm | 47.8 cm |
| Left arm triangles (upper arm, forearm, hand) | about 5,800 | 464 |
| Shoulder height | 1.469 m | 1.531 m |

- At Priya's 1.63 m, the creature's arm is 1.25 m from shoulder to blade tip when straight, and her shoulder is at 1.35 m. A hanging blade ends about 9 cm above the floor.
- The creature's left arm pieces are weighted only to `shoulder_L`, `upperArm_L`, `foreArm_L` and `hand_L`. They use none of its extra neck, chest or belly bones.
- Priya's left arm pieces also use her finger and forearm-twist bones, which go with them.
- The creature's own motion (`BladeMotion`, `BladeLayer`) is switched on by `rig: 'blade'` for a whole body, and it replaces the human gait.
- Both models stay loaded for the whole session already.

## Goals / Non-Goals

**Goals:**
- Decide cheaply, on real models under real light, whether the idea holds up at close range.
- Build the joining step so the chest and head stages can reuse it.

**Non-Goals:**
- A smooth morph from one body to the next. Stages will be separate bodies, swapped inside a burst of convulsion and blood, as the Lab B kill hides its creature's arrival.
- Changing the animator for anyone else.

## Decisions

### D1: Join the prepared bodies at load, not the model files
A pure function takes the two `PreparedBodyModel`s and a graft description, and returns a third. It takes every piece and surface from Priya except the left arm's, and the arm's pieces and surface from the creature. The result is an ordinary prepared body, so `bodyGeometryFromModel`, severing, wounds and materials work on it unchanged. It copies what it changes and never writes to its inputs, which other bodies share.

*Alternatives:* a new GLB merged by a script, like the other `fix-*-glb` scripts. That would ship both models' textures twice and need a rebuild for every seam adjustment. Attaching the arm as a separate object to Priya's body would leave severing, hit shapes and wounds unaware of it.

### D2: Joint offsets and bones
- `foreArm_L` and `hand_L` take the creature's offsets. `shoulder_L` and `upperArm_L` keep Priya's, so the arm hangs from her shoulder.
- Her left finger and twist bones stay in the bone list with no skin on them, so no bone index moves. Hand physics skips the left side.
- Hit capsules for the three arm joints come from the creature's fitted ones, as does the left blade tip. `bladeTips` becomes optional per side.
- The wound cap at the shoulder uses the larger of the two radii.

### D3: Hide the seam with three layers
1. Her own sleeve above a jagged line a few centimetres below the shoulder joint stays, as a torn cuff over the creature's arm.
2. The creature's arm starts inside that cuff. It is 1.1 cm wider than hers, so it fills the sleeve. The cuff is pushed outward slightly where the two would cross.
3. A ring of torn flesh under the cuff, from the growth and cloth pieces `src/actors/bodyGeometry.ts` already makes for infected bodies, in the gore palette.

The jagged line is seeded, so she looks the same in every scene.

### D4: The graft is data, and has its own model id
`src/data/cast/priya/turned.json` names the base, the donor, the joints taken and the sleeve line. The library resolves the id `priya_arm` once both sources are ready. Scenes ask for it like any model. Later stages add entries to the same file.

If a source is missing, the library answers with the base body and warns once.

### D5: Human motion with a left-arm layer on top
She keeps Priya's animator, gait and clips. After they run, a small layer replaces the rotations of `shoulder_L`, `upperArm_L`, `foreArm_L` and `hand_L` with a blade pose, plus a damped lag driven by her body's turn and step, so the weight reads. A few degrees of lean in the spine carry the load.

The stance bends the elbow enough to keep the tip clear of the floor. The slash is three poses (wind-up, strike, recover) for the whole upper body, in `src/data/cast/priya/poses.json`, starting from the left-arm values of the creature's own attack poses. They stay inside the arm envelope in `docs/blade-creature.md` (140 degrees sideways, 100 forward).

*Alternative:* `rig: 'blade'`. It would give her the creature's gait and stance, and she would stop being Priya at the first stage. It remains the natural motion for her last stage.

### D6: Review page
`sandbox/priya-turned.html` is a page of its own, modelled on the blade creature's. It stands the three bodies in a row with two light presets: neutral, and one dim lamp with the player's flashlight. The second matters most, because that is how she will be met.

### D7: The decision this change ends on
The user judges four things on that page: the shoulder close up, the arm's coarse mesh beside her detailed one, her walk, and the slash. The result is written here as one of:
- **Go:** plan the chest stage (both chests cut down the middle), then neck and head together.
- **Fallback:** her chest stays whole. The creature's ribs and one small belly arm burst through the left side of her shirt. The head stage is judged separately.
- **Stop:** rethink her design before any Episode 4 fight is planned.

**Outcome: go** (user, 2026-12-09, from the page and its captures: "the arm looks GREAT"). The chest stage is planned next, then neck and head together. The user also asked for three additions to this stage (D8).

### D8: One white eye, long fingers, and her death wounds
Asked for by the user after seeing the arm. All three are data in `turned.json` and are made when the bodies are joined, so her normal body never changes.

- **Left eye white:** the same clouded white as the infected (`Humanoid.setWhiteEyes`), on one eyeball surface. Left, because the creature is taking her from that side; the right eye stays human.
- **Long right fingers:** each finger bone's offset and the skin weighted to it grow along the finger, and thin toward the tip. The bones keep their names and bend axes, so her hand motion still drives them. 1.6 times their length hardly showed, because her own fingers are short and curled, so they are 2.6 times; the stance holds that arm 9 degrees out to keep them clear of the skirt.
- **Two stab wounds:** Episode 1's kill (`mauled`) drives the blade through her back at the waist twice, so each wound is a torn hole in the front of her shirt and one in the back, with flesh behind it. The blood soaks the shirt and runs down the skirt and both legs. Her legs have no wound of their own (the user's choice, to match her death).

The blood and the holes are painted into copies of the stained surfaces' textures, by each texel's place on the body, so a run crosses from shirt to skirt to leg unbroken. *Alternative:* vertex colours, as the sleeve's stain uses. The skirt's vertices are about 2 cm apart, too coarse for a run of blood a few millimetres wide.

The long runs go down over the thighs. The middle of the skirt follows both legs, and a stride broke a run there into steps. Painting takes about 0.25 s, so the library joins the body as part of loading it, not at its first use.

## Risks / Trade-offs

- **The creature's arm looks crude beside Priya's** (464 triangles against about 5,800) → Judge it under the dim light first. If it fails there, smooth its normals and add a detail normal map before considering a denser model.
- **The blade cuts through her skirt or legs while she walks** → Hold the arm out from the body in the stance. The limb contact solve stays off for that arm, since it would push the blade off its poses.
- **Two animation systems fight over the left arm** (talk gestures, mocap, hand physics) → The layer runs last and owns the four joints. Sources that reach for the left hand are skipped for this body.
- **`src/actors/humanoid.ts` is shared by every body and by other agents' work** → Keep the change there to one hook, and run the blade creature's and Priya's existing tests.
- **Severing drops a 1.25 m arm** → It uses the existing debris path. Check it in the sandbox.
