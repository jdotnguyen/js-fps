# Design

## Context

See `proposal.md` for why this stage is next, and the archived `ep04-priya-blade-arm` design for how the first one is made: `graftBody` joins two prepared bodies at load, `graftSeam` hides the join, `stabWounds` paints blood by each texel's place on the body, and `turned.json` describes the result.

Measured 2026-12-09 on the two prepared models (rest pose, 1.78 m reference height, facing -Z, her left at -X):

| | Priya | Blade creature |
|---|---|---|
| Front of the chest, y 1.25 to 1.40 | z -0.10 to -0.15 | z -0.08 to -0.11 |
| Half width at the ribs | 0.13 m | 0.06 to 0.11 m |
| Back at y 1.45, x -0.08 | z +0.08 | z +0.18 |
| Upper arm joint (left) | (-0.151, 1.469, -0.001) | (-0.164, 1.531, +0.086) |
| Chest triangles | 2,814 (shirt) | 1,140 |

- The creature's ribcage is narrower than hers and sits 2 to 4 cm behind the front of her shirt. Its back rises as a hump behind and above her shoulder.
- Under the shirt she has almost no body: 122 triangles of skin at the neckline. Whatever the tear uncovers has to be built.
- The creature's chest pieces follow a segment bone (`seg_chest_0`), and its spine pieces the belly arms' bones. Neither exists on her skeleton, and `graftBody` refuses such pieces.
- Her stab wounds are at (0.035, 1.235) and (-0.045, 1.275), with half a slit's length of 2.7 cm.

## Goals / Non-Goals

**Goals:**
- Reuse the approved arm body as it is, so nothing approved can drift.
- Leave the neck and head stage free to add its own pieces on top.

**Non-Goals:**
- Moving ribs (breathing, flexing). They are rigid in this stage.
- Any change to the approved look of the first stage.

## Decisions

### D1: A torn opening with the creature's ribs inside, not half of each chest
The first stage's D7 planned "both chests cut down the middle". A throwaway overlay of the real models showed why not: the creature's hump stands as high as her ear, its narrow ribs leave her waist hollow and open to the room, and the cut reads as two models side by side.

Instead her shirt keeps its shape and is torn open, and only the creature's ribs are used, set inside her. This also says what is happening to her: it is coming out of her.

*Alternatives:*
- Hang the creature's chest from her shoulder, so the arm and ribs line up exactly. The ribs then stand 4 to 5 cm in front of the shirt and look stuck on.
- Let the hump break through the back of her shirt too. Kept for the last stage, when the neck and head give it a reason and the player needs something new to see.

### D2: The second stage is built on the first
`turned.json` gets `priya_chest` with `"base": "priya_arm"`. The arm, sleeve, eye, fingers, wounds and the legs' and shoes' painted textures are then the same objects, not a second copy kept in step by hand. The entry adds only the opening and its own stance.

- A turned body's `base` may name an earlier turned body. `joints` may be empty when the entry has an `opening`. The validator refuses an unknown base, a loop, and an entry that adds nothing.
- `arm` is taken from the nearest entry down the chain that has one. The gender and motion lookups follow the chain to the real model.
- `state`, `ensure`, `get` and `release` follow the chain. Releasing a body releases those built on it first.
- **Freeing:** today every texture marked `joined` is disposed with the body that holds it. With shared textures that would free the first stage's while it is in use. Each joined body frees only the marked textures its base does not hold.
- **Missing creature:** the first stage already falls back to her normal body with a warning. The second hands that body on and adds no warning of its own.

*Alternative:* an entry that repeats the arm's settings with `"base": "priya"`. It would paint four textures again (22 MB in place of about 11), and an edit to one stage could miss the other.

### D3: The opening is one function of place
`opening(p)` gives a signed distance in body space: positive inside the tear, zero on its line. It is a slanted ellipse wrapped round the chest, with seeded noise for the ragged edge, so it is the same in every scene. Cloth, ribs, lining, rim and blood all ask this one function, as the arm's parts all ask its hem.

Starting values from the overlay: centre 49 degrees round from her front at y 1.352, half width 12 cm along the body, half height 8.8 cm, falling 0.5 m per metre toward her side, edge straying about 2 cm. They are data, under `opening`. A test holds the opening off both stab wounds and the collar.

**As built:** 62 degrees, y 1.326, half width 10 cm, half height 8.4 cm, falling 0.42, edge straying 1.7 cm. The starting place ran into her neckline in front, and an early try reached the armpit seam, where the raised arm pulled a notch open. The test also holds it off the neckline and that seam. This is close to the most frontal opening that clears all of them.

### D4: Four layers, from the outside in
1. **Cloth.** Her shirt's triangles inside the line are cut away with the sleeve's `clip`, which must also carry vertex colours now. The shirt's triangles are 1 to 2 cm wide, too coarse for a ragged edge, so those near the line are split first. The few skin triangles at the neckline are cut by the same line.
2. **Rim.** A roll of torn flesh along the line, swelling out from under the cloth, with hanging strips: the sleeve's `tornFlesh`, along this line instead of round an arm.
3. **Ribs.** The creature's chest and spine triangles on its left side that lie within the opening or up to about 2 cm past its edge, moved by about (-3.5, -4, -4.5) cm (further to her side than the overlay had them, or the lining buries them there), so they stand at most 2 cm proud of where the shirt was. Triangles that follow a belly arm are left out.
4. **Lining.** The shape of the cut-away cloth, pushed up to 7 cm inward and painted as raw flesh. Rim and lining are one sheet, so it closes the hole from every side. Ribs go only 0.8 cm under the cloth, or they show through the upper stab wound.

Code goes in a new `src/actors/chestOpening.ts`. `clip` and the flesh helpers are exported from `graftSeam.ts`, not copied.

### D5: Ribs follow the trunk, cloth follows the cloth
- **Ribs** take only `spine` and `chest` weights. `seg_chest_0` carries half of the chest's bend, so its weight is split evenly between the two. Any shoulder or upper arm weight goes to `chest`, because ribs must not swing with the arm.
- **Cloth and rim** keep the shirt's weights, so they follow the arm near the armpit.
- **Lining** takes the cloth's weights at its edge, blending to the ribs' at its deepest. It stretches between the two and covers the gap when the arm goes up.

The armpit at the arm's limits is the likeliest place to fail, so it is checked before any detail or blood is made (task 2.2).

### D6: Blood is painted over the first stage's
The shirt and skirt are painted again, starting from the first stage's copies: a soak round the opening and runs down from it, by the same place-on-the-body method. The runs join the stab wounds' stains and end on the skirt. Legs and shoes keep the first stage's textures.

`paintBlood` is given the function that says how thick the blood lies, in place of calling `StabBlood` itself. The alpha holes of the stab wounds are in the copied texture already and are kept.

Measured on 2026-12-09: 0.17 to 0.18 s on top of the first stage's 0.32 s, two 1024 px textures (about 11 MB), and 6,900 triangles. The join runs inside `ensure`, as for the first stage, so a scene that changes her mid-fight must load both bodies before the fight.

### D7: One new stance, the same slash
`priya_chest_stance` in `poses.json`: more bend and twist in the spine and chest toward the open side, and the blade a little lower. The hunch alone turned her face to the floor when she walked, so the stance's neck and head angles, which the arm layer now adds too, lift it back and she still looks at the player. The first stage's stance has none, so nothing changes there. The arm layer already reads its stance and slash by name. If the slash does not settle well into the new stance, it gets its own recover pose.

### D8: The review page
One page for both stages: a stage switch (`?stage=arm`, `chest` or `both`), and a chest camera that works like the shoulder's. With `both`, the two stand side by side between her normal body and the creature.

### D9: The decision this change ends on
The user judges on that page: the opening close up, the ribs' coarse mesh beside her shirt, her stance and walk, and the whole figure at 3 m in the dim light. The result is written here as one of:
- **Go:** plan the neck and head stage.
- **Adjust:** change this stage first, and say how.
- **Stop:** the arm stage stays her only form, and the roadmap is changed to match.

**Outcome: go** (2026-12-09). The chest stays as built. Next is the neck and head stage, planned as its own change. It also has to turn her brown right eye white while the player watches, before the head goes (`docs/episode-roadmap.md`); today a body's eye colour is fixed when its model is joined.

## Risks / Trade-offs

- **The cloth at the armpit stretches or opens when the blade is raised** → Check it first with plain materials. If it fails, move the opening's side end forward, away from the armpit, before touching weights.
- **The ribs look coarse beside her shirt** (a few hundred triangles at most) → The arm was accepted at that density, and the lining is dark. Judge it in the dim light first, then smooth the ribs' normals.
- **The opening over her breast reads as nudity, not injury** → The whole opening is ribs and raw flesh. No skin of hers is drawn inside it or at its edge.
- **A change to `graftSeam.ts`, `stabWounds.ts` or the library alters the approved first stage** → Keep a capture of it from before the change and compare after. Its tests must pass unchanged.
- **The neck and head stage needs other cuts in the same shirt** → It builds on this body the same way. Nothing here uses her neck, collar or back.
