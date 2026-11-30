# Tasks

## 1. Sight points and the alignment test

- [x] 1.1 In `?vmlab` on the `Rest` frame, measure each weapon's rear and front sight points (shotgun: ghost ring aperture centre and front post tip; pistol: rear notch and front sight tip), and add them to `WeaponModelSpec` as `rearSight` and `frontSight` (design D1). Verify by projecting the stored points in the lab with a camera-centre overlay: they land on the visible sights.
- [x] 1.2 Add a pure-math test that applies the game's model transform and each weapon's aim pose to both sight points, and asserts each lies within 0.25 degrees of the view axis and in front of the eye (design D2). Verify that it fails for the current shotgun pose, with the shotgun's offset close to the roughly 4 degrees measured. (Measured in 1.1: the pistol fails too, its notch about 3.9 degrees left, so 2.1 retunes it as well.)

## 2. Shotgun aim pose

- [x] 2.1 Retune the shotgun and pistol `aim` poses: pitch and yaw to the sight line, then shift so the rear sight sits on the axis at the current eye relief. Verify that the alignment test passes and `npm test -- src/render/viewmodel/viewmodel.test.ts` stays green.
- [x] 2.2 Check the pose in-game on a private `npm run playtest:serve` copy at `?level=slice01&debug&slot=scratch&jump=r09`. Aim the shotgun at 16:9, 4:3 and 21:9 with the field of view at 70 and 95. Verify from screenshots that the post sits in the ring on the crosshair, and that the hands and framing still meet "No hand or forearm floats in view". If the idle or aim clip moves the sights off the `Rest` result, retune against that frame and note it in design.md.

## 3. Weapon focus pass for both weapons

- [x] 3.1 Replace `Viewmodel.pistolAim` with `aimFocus` (current weapon and visible aim amount, design D5), and update the existing focus test to cover partial-aim reversal for both weapons, a hidden weapon, and a switch either way passing through zero. Verify with `npm test -- src/render/viewmodel/viewmodel.test.ts`.
- [x] 3.2 Generalise `PistolFocusPass` into `WeaponFocusPass` with per-weapon profiles (`blurFull`, `blurZero`, near-kernel radius scale) passed as uniforms, swapping the mask model and profile when the current weapon changes. Wire it through `post.ts` and `session.ts` with both models (design D3). Verify that pistol ADS frames match the pre-change look in a side-by-side capture, and that `npm run typecheck` passes.
- [x] 3.3 Measure the shotgun's bind-space axis values and set its profile: full blur through the gloves, receiver and ghost ring, and zero before the front post. Verify in the lab or in-game with the mask weights visible through raise, a shot, the pump and a reload that the post holds zero weight.
- [x] 3.4 Warm both weapons' mask programs in the loading warm-up (design D6). Verify that an `&debug` session that aims the shotgun for the first time logs no `[shaders]` warning.
- [x] 3.5 Only if the ring's outline still reads as a hard edge around soft metal after 3.3: add the foreground spread step from design D4. Verify against the spec scenario "Ghost ring halo" in a bright doorway and a dark corridor, with no fringe inside the clear zone.

## 4. In-game acceptance

- [x] 4.1 In a private playtest, run every scenario in the `weapon-viewmodels` delta: shotgun raise and release, ghost ring halo, fire and pump, reload while aimed, and switching both ways while aimed. Record a short clip for the change review, and add the shotgun checks to the weapon viewmodels section of `docs/PLAYTEST.md`.
- [x] 4.2 Compare shotgun ADS frame times with the focus active and bypassed, in the same doorway on High at 1080p, and record them with the review. Run `npm test` for the touched files and `npm run build`.

## Verification notes

Headless Chrome on a private `playtest:serve` copy at `?level=slice01&debug&slot=scratch&jump=r09`, the camera pinned with `__view`, enemies frozen, the aim held with the right button.

- Sights (2.2): in the 1080p sharp crops the shotgun's post tip sits in the ring centre on screen centre, and the pistol's blade in its notch. The shotgun was checked at 16:9, 4:3 and 21:9 with the field of view at 70 and 95. The in-game idle frame matched the `Rest` measurement, so no retune against another clip was needed. Both arms leave through the bottom or side edge.
- Pistol focus (3.2): ADS frames before and after the change show the same softening of the gloves and rear slide and the same peripheral blur. The pistol's profile reproduces the old constants, and it runs no spread step. The pistol sits about 7 mm farther right, as the sight fix intends.
- Mask (3.3): with the mask weights drawn (red full blur, green sharp), the gloves, receiver, forend and ring are full blur and the post is sharp at full aim, through the pump and through a reload, and the barrel ramps from blur to sharp along its length.
- Warm-up (3.4): a fresh `&debug` session that switched to the shotgun and aimed it logged no `[shaders]` warning.
- Ring halo (3.5): without the spread, the ring read as a crisp-edged flat ring around soft metal, so the spread step was added (shotgun only, `spread: 0.012`). Against a flashlit wall and down the dark corridor, the ring reads as a soft halo, the post and the view through the ring stay sharp, and there is no dark or bright fringe on the ring's inner edge.
- Scenarios (4.1), logged per frame: the focus fades in with the raise and back out on release, holds at 1 through two shots and the pump, eases to 0 within about 0.35 s of a reload starting and returns during `ReloadEnd`, and passes through about 0 at the swap both ways (0.001 then 0.007 pistol-bound, 0.004 then 0 shotgun-bound). [Playtest clip](shotgun-ads-playtest.mp4)
- Frame times (4.2): High at 1920 x 1080, RX 7900 XTX, the R09 corridor view. Over three runs of 150 alternated pairs, each sample averaging 4 post renders after a pixel read-back, the medians were 4.88 / 5.18 / 5.13 ms with the shotgun focus active and 4.70 / 4.85 / 4.93 ms bypassed, about 0.2-0.3 ms for the focus pass with its spread. `npm run build` passes; `sights`, `viewmodel`, `glbWeapons` and `post` tests pass (35).
