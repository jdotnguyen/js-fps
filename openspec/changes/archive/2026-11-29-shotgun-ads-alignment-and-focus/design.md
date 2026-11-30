# Design

## Context

Each weapon's aim pose is a hand-tuned position and rotation in camera space (`SPECS[...].poses.aim` in `viewmodel.ts`). The pose places the grip reference point (`ref` in `glbWeapons.ts`), and its rotation pivots about that point. Nothing records where the sights are, so nothing checks that a pose puts them on the crosshair.

In the weapon lab (`?vmlab`), with the shotgun in its `Rest` clip at `aim: { p: [-0.036, -0.055, -0.05], r: [0, 0, 0] }` and the camera at the eye, the ghost ring and the front post project to the same point. That point is about 50 px below and 5 px right of centre at 720p with a 52 degree vertical field of view, so the sight line runs through the eye but points about 4 degrees low. The pistol's slide top lands within about 4 mm of the eye line. Measured against its sights during implementation, the pistol is off as well: at its aim pose the rear notch sits about 3.9 degrees left of centre and the front blade 1.2 degrees left and 0.7 degrees low, hidden behind the right rear ear. So both aim poses are retuned (task 2.1), and the test holds both weapons to the same tolerance.

`PistolFocusPass` (`src/render/pistolFocus.ts`, archived change `pistol-ads-depth-of-field`) renders the posed pistol a second time into a mask. The mask uses an override material whose weight is a smoothstep over the bind-space `position.z`, with Colt-specific constants (8 to 15). It blurs the masked weapon with a 5x5 kernel that reads only weapon samples, and blurs the scenery outside a central ellipse at half resolution. `Viewmodel.pistolAim` drives it, and that value is 0 unless the pistol is the current weapon.

## Goals / Non-Goals

**Goals:**
- Make sight alignment a fact that can be tested, held per weapon, instead of a property of hand-tuned numbers.
- One focus pass that serves both weapons, with the per-weapon differences held as data.

**Non-Goals:**
- Hipfire framing, sprint and lowered poses, recoil tuning and gameplay spread are unchanged.
- The pistol's focus look does not change, except where a switch hands the focus over. Its aim pose moves a few millimetres to put its sights on the crosshair (see Context).

## Decisions

- **D1: Sight points live with the model spec.** Add `rearSight` and `frontSight` to `WeaponModelSpec`, in the same rest-pose model space and units as `muzzle`. For the shotgun these are the ghost ring aperture centre and the front post tip; for the pistol, the rear notch and the front sight blade tip. Measure them in the lab on the `Rest` frame with the method used for this exploration. *Alternative:* keep tuning poses by eye. That is how the shotgun drifted, and it gives a test nothing to check.

- **D2: Aim poses stay literal numbers, and a test holds them to the sights.** A pure-math test transforms both sight points the way the game does: scale, half turn, `ref` shift, then the aim pose with YXZ rotation about the grip. The test asserts that each point lies within a small angle of the view axis (target 0.25 degrees) and in front of the eye. To fix the shotgun: pitch and yaw the pose so the rear-to-front vector points down -Z, then shift the position so the rear sight sits on the axis, keeping the current eye relief so the hands and framing barely change. *Alternative:* derive the aim pose at load from the sight points. This was rejected because it hides the tuned numbers that sway, sprint and lowered blends start from, and a reader can no longer see the pose.

- **D3: Generalise `PistolFocusPass` into `WeaponFocusPass` with a profile per weapon.** A profile is data: the bind-space axis range over which blur fades from full to zero (`blurFull`, `blurZero`), and a scale for the near-blur kernel radius. The mask scene holds the current weapon's model; swapping the weapon swaps the child and the profile uniforms. The peripheral world blur and the mask encoding (0 is world, 0.2 is weapon with no blur, 1 is full blur) are unchanged. For the shotgun, the full-blur band runs from the gloves through the receiver and ring, and blur reaches zero before the front post. The profile values are measured during implementation. *Alternative:* a second pass class per weapon. That duplicates three shaders for two constants.

- **D4: Ghost ring halo, with the pistol's clean-silhouette blur first.** The existing near blur reads only weapon samples, so the world inside the ring never smears, and the post seen through the ring stays sharp. The shotgun profile raises the kernel radius so the ring reads soft rather than grainy. If the ring's outline still reads as a hard edge around soft metal, add a foreground spread step: blur the near-weight mask at half resolution and composite the blurred weapon colour over the world by that blurred coverage. This step is held back as a conditional task (tasks 3.5) because it adds a pass and a fringe risk inside the clear zone.

- **D5: One aim signal for the current weapon.** Replace `Viewmodel.pistolAim` with `aimFocus`, which returns the current weapon and the visible aim amount: `ease(aimBlend) * (1 - lowerAmount())`, or 0 when the group or rig is hidden. Because a switch lowers the old weapon before the new one rises, the amount passes through zero at the swap, so the old profile never shows on the new model. Keep using the eased blend rather than the shotgun's sprung `aimSm`, so the softness never overshoots past full.
  *Found during implementation:* `lowerAmount()` follows the holster (weapons disabled, a held prop), not a switch, so it does not pass through zero at a swap. The amount is also scaled by the switch itself: `1 - ease(t)` while the old weapon's `Hide` plays and `ease(t)` while the new one's `Take` raises it, which reaches zero at the swap. Aiming also stays held through a reload, so for the spec's "Reload while aimed" the shotgun's amount eases to zero over about 0.35 s once a reload starts and back during `ReloadEnd`. The pistol's reload is left as it was.

- **D6: Warm both masks during loading.** Different bone counts compile to different skinned programs, so the loading warm-up renders the focus pass once with each weapon model.

## Risks / Trade-offs

- [The `Rest` frame differs from the in-game idle or the aimed clip, so the sights drift by a few millimetres] → Check in-game at `jump=r09` with a crosshair screenshot after the pose fix. If the clip is the cause, tune against the aimed frame instead.
- [The shotgun's sprung aim overshoots to 1.06 and swings the sights briefly past centre] → This is intended feel and settles within about 0.3 s. The test checks the settled pose only.
- [A bigger near-blur kernel costs more texture reads on the large shotgun silhouette] → Compare frame times with aim on and off in the same doorway on High at 1080p and 4K, as was done for the pistol.
- [The ring halo sits inside the central clear zone, so any fringe there is very visible] → The spec scenario "Ghost ring halo" is the check. Compare against a bright doorway and a dark corridor.

## Migration Plan

No data migration. To roll back, revert the change; the pistol path is equivalent to today's.
