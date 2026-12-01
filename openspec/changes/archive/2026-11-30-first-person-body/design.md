# Design

## Context

The game's first-person view is the weapon viewmodel (`src/render/viewmodel/`: the JUST pistol and shotgun GLBs, skinned arms
with their own gloves) in front of a camera at 1.7 m (`PLAYER_TUNING.eyeHeight`), 80° vertical field of view, near plane
5 cm. Nothing stands under the camera. Named characters' bodies are `Humanoid`s driven by `steer` and the motion profiles;
their walk and jog clips are made for third person, and the player's walk speed (3.2 m/s) is a jog for them. Unrigged
source models become bodies through `scripts/lib/scan-body.mjs`, which takes one material.

The sandbox needs no game code: it builds the game's `Player`, `Viewmodel`, `Flashlight` and a `Humanoid` itself, as the
other sandboxes build their pieces.

## Goals / Non-Goals

**Goals:**
- Find out whether a character's body under the camera reads well, and with which placement rules, before committing the
  game to it.
- Give Jay a body to try it with, built reproducibly from its source download.

**Non-Goals:**
- A body under the camera in the game (the player, save, cutscene and shadow systems are untouched).
- Strafe, backpedal or player-speed clips; a motion profile for Jay.
- A hand rig that copes with curled source fingers.

## Decisions

**D1. Body awareness, not true first person.** The camera stays the game's; the body is drawn under it with its head and
neck hidden, and the weapon keeps the viewmodel's own arms. True first person (the camera in the head, the body's own arms
holding the gun) would need every draw, reload and pump clip remade on each body's rig. Most shooters with a visible body
do it this way.

**D2. Hide by collapsing bones.** The head and neck bones (and both upper arms while a gun is out) are scaled to 1e-4 after
the body's update each frame, so their skin collapses to a point. No extra meshes or material changes, and it also hides
whatever hangs from them (hair, helmet, gaiter). The collapsed head still casts no shadow; see Risks.

**D3. Place the body by its neck bone (default 2 cm behind the eye).** Placing it by its feet looked right standing, but
the jog leans the torso so far forward that the neck runs 23-30 cm ahead of the feet, and looking down showed the back of
the jacket. After the body's update, it is shifted horizontally so its neck sits at the set distance behind the eye. The
feet slide by whatever the torso sways, which is barely visible from above. The 2 cm default reproduces the standing view
that looked right with feet placement (feet 6 cm ahead of the eye).

**D4. The eye nods: a 16 cm pivot.** With the body under a fixed eye, an 80° field of view showed only the toes at 60°
down: the body was behind and under the camera. The eye now swings forward by `pivot * sin(pitch)` and down by
`pivot * (1 - cos(pitch))` as the view pitches down, like a head nodding over the chest. Pushing the body back as the view
pitched down (tried first) moved it further out of view and was dropped (its slider stays at 0).

**D5. Legs and turning.** Moving, the body steers with `face` set between the view and the movement direction (hips at
most 70° off the view); past 110° the walk plays reversed. Standing, it turns in place once the view is 55° past it, at
4 rad/s until within 3°. The view is never more than 85° past the body, which is dragged round. Values are sliders.

**D6. Jay's body: the Black Squad soldier.** An unrigged T-pose soldier (helmet, balaclava, plate carrier, gloves), 25k
triangles. It is lighter than Heins' body (150k), and it is already dressed for a security officer. Its licence is Sketchfab
Standard rather than CC BY (see Risks).

**D7. One atlas, double-width cells for repeating textures.** The scan pipeline takes one material, so the prep packs the
four colour maps (two 1024 px, two 512 px) and the four normal maps into 2048 px atlases by skyline packing, remapping each
mesh's UVs into its cell. The sleeve and helmet UVs run to u = 2 (the texture repeats once), so their cells are twice as
wide and hold the image twice: u in [0, 2) maps continuously without splitting triangles. Separate materials through the
pipeline would have meant changing `packBody` for every body.

**D8. Simplify within 0.4 mm.** meshopt at error 0.0002 (of the model's size) halves the triangles (~25k to ~12.4k) because
much of the model is flat panels. Keeping every glove triangle (tried while chasing the fist tear) did not help and was
dropped.

**D9. No hand rig for now.** The finger rig (`hand-rig.mjs`) reads each finger's direction from its shape. Jay's gloves
are modelled curled into a claw, so the curl axes come out about 43° off the knuckle line (Heins': about 18°), and the
fist test stretches the glove between the middle and end segments 3.3-4.1x (the limit is 2.5x). Raising the knuckle
joints 1 cm and pinning the thumbs reduced it, but not enough. The spec already lets Ruiz and Sung keep the thinner rig for
this reason, and in first person the viewmodel's gloves stand in for his hands.

**D10. No torso weight above the neck joint.** The upper spine's 21 cm capsule (sized for the plate carrier) rounds up past
the neck onto the back of the helmet, leaving a few percent of chest weight there. The prep's per-bone adjustment ranks the
hip and spine bones as far away above the neck joint, as Ruiz's prep does for her tool belt.

**D11. Height 1.85 m.** Bodies are scaled to their height measured to the top of the mesh. The soldier's eyes are at
1.83 m of 1.99 m, so 1.85 m puts them at 1.70 m, the player's eye (measured on the prepared body: 1.698 m).

## Risks / Trade-offs

- [Sketchfab Standard licence: the game serves the GLB publicly] → Credited in CREDITS.md as Loft 16 is; confirm the terms
  allow it before shipping a build that uses the body.
- [The body drops away while moving: the jog lowers the head 15-25 cm, so less body is in view than standing] → Proper
  walk clips at the player's speed, or an eye that follows the head's height, if the game adopts the body.
- [No strafe or backpedal clips: strafing twists the hips 70°, backpedalling reverses the walk] → Judge in the sandbox;
  source clips if it reads badly.
- [The flashlight sits at chest height, inside the body, and the hidden head casts no shadow] → The sandbox has a body
  shadow toggle to judge it.
- [Jay's hands cannot grip with their fingers] → Fine in first person; a hand rig for curled fingers is a later change,
  needed before he holds props in third-person scenes.

## Open Questions

- Whether the game adopts the body under the camera, and for whom (Jay, Heins, both) — decided after playing the sandbox.
- Whether `hand-rig.mjs` should straighten curled fingers before measuring them, or take explicit finger directions per
  body.
