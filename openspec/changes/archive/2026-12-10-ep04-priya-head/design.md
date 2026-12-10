# Design

## Context

See `proposal.md` for why. The two earlier stages (archived `ep04-priya-blade-arm` and `ep04-priya-torn-chest`) set the method: `graftBody` joins prepared bodies at load from `turned.json`, one seeded function of place says where a tear is, and everything round it (cloth, flesh, blood) asks that function.

Measured 2026-12-09 on the prepared models (rest pose, 1.78 m reference height, facing -Z, her left at -X):

| | Priya | Blade creature |
|---|---|---|
| Neck joint | (0, 1.525, -0.024) | (0, 1.504, +0.010) |
| Head joint | (0, 1.591, -0.048) | (0, 1.639, -0.144) |
| Skull's half width | 0.081 m | 0.064 m |
| Front of the face | z -0.160 | z -0.287 |
| Neck, head and jaw triangles | about 16,000 | 639 |
| Hair and scalp triangles | 30,734 | none |
| Back of the body at x -0.05, y 1.45 | z +0.08 | z +0.20 |

- The creature's neck piece is 87 triangles and hangs from its hump. Without the hump, its head floats about 10 cm in front of her collar.
- Its back is a shell: from the side, the room shows between hump and neck.
- Its neck and chest pieces follow segment bones (`seg_neck_0`, `seg_neck_1`, `seg_chest_0`) that carry 1/3, 2/3 and 1/2 of their joint's bend. `graftBody` refuses such pieces today, and the same slots are Priya's finger bones.
- `jaw` is one of the 21 shared joints, so a jaw on her body already follows her voice.
- Hit capsules: one per joint, and only for joints with a region. The creature's neck capsule (radius 0.144, region head) runs forward from the neck, so the hump behind it has no hit shape.
- `Humanoid.setWhiteEyes` swaps both eyes at once by dropping the iris texture, which recompiles the material. It cannot fade.

Four heads and four humps were mocked up on the real bodies (`previews/priya-turned/head-mock/`, not in git): `sheet_a.jpg` and `sheet_hump.jpg`.

## Goals / Non-Goals

**Goals:**
- Build on the approved chest body as it is, so nothing approved can drift.
- Keep the eye's change and the head's separate, so the fight can time them.

**Non-Goals:**
- Any animation from her face to the creature's head. The swap hides in a burst, like the other stages.
- New locomotion (D7).

## Decisions

### D1: The creature's head under her own hair
The user chose this from the mock-ups. The creature's head is bare meat, and at 3 m in the dark it is hard to tell from its neck and hump. The hair gives the head an outline and still says who this was.

*Alternatives, mocked up:*
- Nothing of hers: only the clothes say it is Priya.
- Her face split and peeled back like a hood: striking, but two thin sheets with a raw inside to build, and they swing through the hump.
- Half her face left on the skull: her face is wider and 13 cm farther back than the creature's, so it has to be stretched on and looks like a mask.

### D2: The third stage is built on the second
`priya_head` has `"base": "priya_chest"`, `"joints": ["neck", "head", "jaw"]`, its own stance, and a new `head` block with everything below that is tuned. The chain, the loading and the freeing from `ep04-priya-torn-chest` D2 already handle a third link.

- Taking a joint drops all the base's pieces there. `head.keep` lists the surfaces that stay: the shirt (her collar hangs from `neck`), the hair and the scalp. The validator refuses a name that is on no piece.
- Surfaces no remaining piece uses (eyes, teeth, lashes, brows, tongue) leave the result, so they cost no material. Their textures are the base's and are not freed.
- `neck` keeps her joint's place. `head` and `jaw` go where the creature's skull is drawn, so it turns about its own pivot.
- **Segment bones** are folded onto shared joints: a segment with fraction f gives f of its weight to its joint and the rest to that joint's parent. `chestOpening.ts` does this for the chest already, so the two share one function. Limb bones (the belly arms) are still refused.

### D3: The hump, low and on the left
The creature's neck, head and hump move together by about (0, -0.05, +0.02) m, so the hump sits into her back and the jaw clears her neckline. Only hump triangles left of about x +0.03 are used. Toward that edge they are drawn in under the cloth, as the arm is inside its sleeve, so the cut never shows.

The tear is a rounded patch from the base of her neck down to the left shoulder blade, with the same seeded ragged edge as the chest's. It climbs over the shoulder, where the chest's way of measuring (round her vertical axis) runs along the cloth instead of through it. So this one is measured from a point inside her upper trunk. Data gives its middle, size and edge, and a test holds it off the chest opening, the sleeve's seam and the front of the shirt.

### D4: One mass of flesh closes everything
The gaps at her collar, between hump and neck, and under the hump are one problem, so one closed lump of raw flesh fills them: a column from inside the collar up into the skull, widening into a mound under the hump. The creature's own thin pieces lie on it. A rim rolls out from under the torn cloth into it, as on the chest. Her neckline skin is cut on a ragged line inside the collar and ends in the same flesh.

- **Weights:** hump and mound follow `spine` and `chest` only. The column runs from `chest` through `neck` to `head`. Cloth and rim keep the shirt's weights.
- The column's bend is the likeliest thing to fail (a thin neck collapses or opens when the head turns), so it is checked bare before any detail or blood (task 2.3).

*Alternative:* close each gap with its own patch. Three more edges to hide, all moving against each other.

### D5: The hair
- The scalp and hair are scaled to the skull (about 0.82 across) and moved onto it. Then each scalp vertex is pushed out until it clears the skull, and the hair above it moves by the same amount. The mock-up, without that step, had a dark hole under the parting.
- The scalp's front edge gets a ragged rim of flesh where the face was torn away.
- **Blood goes in the vertex colours**, dark and heavy at the hairline and thinning down the lengths. Painting the texture, as on the clothes, does not work: hair cards share the same patch of it, so one stain would repeat all over the head.
- The hair follows the head alone, as it does now.

### D6: The eye clouds in the shader
Every imported surface material gets one more uniform, `uCloud`, 0 unless set, which blends its colour and roughness to `WHITE_EYE`. `Humanoid.cloudEye(side, seconds)` runs it on that eye's material of that body, and 0 seconds sets it at once. At 1 it equals the left eye exactly. `isWhiteEye` counts a clouded eye, so a blood coat leaves it clean.

The uniform is on all imported surfaces, not only eyes, so they keep sharing one compiled program and nothing compiles mid-scene. The program's cache key goes up by one.

*Alternatives:* repainting the iris texture each frame (an upload per frame), or an unlit white layer over the eye (it would blaze in the dark, which `WHITE_EYE` exists to avoid).

### D7: Same motion, new stance, a jaw
`priya_head_stance` bends her further, with the neck forward and the head up. The slash is the first stage's. The arm layer also drives the jaw when the body has one to drive: `arm.jaw` gives the hang and the widest opening in degrees (the creature's own are 15% and 100% of 35), added over whatever the animator gave it, so her voice still moves it.

The first stage's D5 named the creature's own gait as natural for her last stage. It is left out here: it would need a right blade arm she does not have, and how rage moves belongs with her AI. She is judged here as a body.

### D8: A hit shape for the hump
A prepared body can carry extra capsules, each naming its joint. The hump gets one on `chest`, fitted to the drawn hump. The creature's head and neck capsules come with their joints, moved by the same offset. From the front the neck's stays nearer, so a shot at her head is never taken by the hump.

Built 2026-12-10, after measuring against the drawn body: the creature's own shapes did not fit, so the three are fitted to what is drawn. Its neck's was as thick as its withers and took every shot at the hump from the front as a head hit; hers is as thick as her drawn neck. Its head's missed the muzzle from the side; hers runs from jaw to the back of the skull. And her chest's own shape reaches 14 cm over her shoulders, where the bent neck now is, so on this stage it stops under the collar, with one more shape across her shoulders for the cloth it no longer covers.

### D9: Blood over the second stage's
The shirt is painted again from the second stage's copy, and the skirt if a run reaches it: a soak at the collar and round the tear, and runs down her back and left side into the older stains. It uses the existing painting by place on the body. Her remaining neckline skin is stained in its vertex colours, as the sleeve is.

Budget: the join no more than 0.25 s on top of the second stage's, two 1024 px textures, and fewer triangles than the second stage. Measured 2026-12-10 in Chrome on the development PC: 0.245 s the first time and about 0.23 s after (the second stage's own join is 0.17 s), one 1024 px texture (the shirt; no run reaches the skirt), 76,338 triangles against the second stage's 78,645, and 11 materials against its 18.

### D10: The review page
`?stage=head` shows the third stage and `?stage=all` all three side by side; `arm`, `chest` and `both` stay. `?view=head` is the head camera. "Cloud the eye" runs D6 on every stage that still has the eye, at a chosen time, and "new body" brings it back.

### D11: The decision this change ends on
The user judges on that page: the head close up, the hump from behind, the whole figure at 3 m in the dim light, the walk and slash, and the eye's timing. The result is written here as one of:
- **Go:** her bodies are finished; plan the fight (the swaps, rage motion and AI).
- **Adjust:** change this stage first, and say how.
- **Stop:** the chest stage stays her last form, and the roadmap is changed to match.

**Decided 2026-12-10: Go.** The user judged the page and the captures and approved the stage as built. Her three bodies are finished; the fight is planned next.

## Risks / Trade-offs

- **The neck opens or collapses when the head turns** → Check it bare first (task 2.3). If it fails, thicken the column before touching weights.
- **Hair runs through the hump when the head turns** → The hump is cut low and left. If it still shows, trim the hair's lowest back locks, not the motion.
- **The creature's 639-triangle head looks coarse under 30,000 triangles of hair** → The arm passed at that density. Judge it in the dim light first, then smooth its normals.
- **The raised blade arm pulls the tear at the shoulder open** → Same test as the chest's, at both arm limits. The fix is the same: move the tear away from the seam.
- **A uniform on every imported body's shader changes other bodies** → It is 0 everywhere else and the blend at 0 gives the same colour. Compare captures of another imported body before and after.
- **Edits to `graftBody.ts`, `chestOpening.ts` or the arm layer alter an approved stage** → Capture both before the change and compare after. Their tests must pass unchanged.
- **`docs/episode-roadmap.md` has uncommitted edits from other work** → Commit only this change's lines in it.
