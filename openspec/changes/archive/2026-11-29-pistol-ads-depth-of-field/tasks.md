# Tasks

## 1. Pistol rig and aim transition

- [x] 1.1 Inspect the animated rig and assign graduated blur weights to the hands and rear slide. Preview the weights through raise and recoil and confirm the front sight stays at zero.
- [x] 1.2 Connect effect strength to the visible pistol aim transition. Add a viewmodel regression test for partial aim reversal, a hidden pistol and a switch to the shotgun, then run the viewmodel tests.

## 2. Masked foreground blur

- [x] 2.1 Render the visible pistol mask and apply a small coverage-aware blur before the grade. Compare aimed frames with the pass bypassed and active, checking the front sight, silhouette, crosshair and corridor edges.
- [x] 2.2 Bypass the passes when idle and wire render targets into resize and teardown. Verify the bypass in hipfire, resize while aiming, and exercise the AO and non-AO render paths. Run the post-processing tests and production build.

## 3. In-game acceptance

- [x] 3.1 In a private browser playtest, aim through a doorway, strafe across the doorframe, fire twice and release aim. Review a clip for steady softness through recoil and a smooth return to sharpness.
- [x] 3.2 Compare active and bypassed frame times on the same doorway at a recorded resolution and quality tier. Record the timings and visual comparison with the change review.

## Browser review

At the R05/R06 doorway, the mask followed the gloves and rear slide during the raise and recoil. The doorway remained readable as the player strafed. Both shots registered, blur strength stayed at full aim through recoil, and releasing aim faded the effect to zero. The High-quality pass also ran after resizing from 800 × 560 to 848 × 576, then switched off in hipfire. After upgrading the peripheral blur to a premultiplied half-resolution variable-radius separable Gaussian, headless verification in R05 at 1280 × 720 (Medium, High and resized 848 × 576) confirmed strong smooth edge blur, a crisp central sight picture and front sight, clean bypass on release, and zero console/WebGL errors. [Doorway playtest clip](doorway-playtest.mp4)

For the initial foreground-only version, two headless Chrome runs at 800 × 560 on Medium each compared 36 pairs of renders of the same aimed frames. Each pair alternated draw order across frames and synchronized the GPU by reading back a pixel. Median scene and post-processing times were 2.95 ms active versus 2.85 ms bypassed in the first run, and 3.05 ms versus 2.95 ms in the second. These measurements cover rendering on this machine at this resolution. Individual samples varied by several milliseconds.
