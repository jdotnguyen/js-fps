# Voss's Final Moments

## Original

[Original recording with sound](playtest/before.mp4) · [Cue log](playtest/before.tsv)

Episode 1 private scratch build, `slice01&debug&slot=scratch&nosplash&jump=drop`, standing eye at 1.70 m, vertical FOV 80°. The working tree at `3f49c42` included the in-progress gallery staging, Okafor's approach, Voss's alternating reaches, the closer stand and moisture on the pane. The original Git blob IDs were `2339eff967a580a4907351a38ffeee3aeacdb879` for `kills.json` and `b0f78a3b6e409c4e8a3518f45e4fd1926f7f6a57` for `drop.json`.

From (7.10, 19.55) the cart cuts across her torso before it tips. From (8.10, 20.02) she clears it, still folded over. At (6.84, 21.08) the last step turns into a sudden rise with both arms up. From (8.83, 20.43) the palms and face are visible beside Okafor. The legs swing under a nearly motionless pelvis through the long hold.

The log uses simulation seconds from `kill:panic`. The wall-clock recording includes slow frames on this shared machine. The live runs agreed on the fixed cues, including all four strikes, the arch, burst, still and creature. Voice completion varies with real audio playback. Steps in the live baseline occurred at 0.883, 1.567 and 2.167. The cart reaches the rail impact at 4.30 and crashes at 5.35. The four palms land at 6.90, 7.30, 7.70 and 8.10. The arch follows at 10.10, the burst at 12.50, still at 13.10 and creature at 14.90.

## Revised performance

[Revised recording with sound](playtest/after.mp4) · [Two angles on the glass](playtest/glass.mp4) · [Live cue log](playtest/after.tsv) · [Matched input log](playtest/replay.tsv)

Both full clips begin at panic. The two-angle excerpt shows the final approach and hold at normal speed, cropped from the aisle run on the left and the physics-off side run on the right. Only the left recording supplies sound.

The Voss row in the cast motion sandbox showed the low gather, two reaches, shoulder turn, sag and final lift with the detail pass both on and off. The sandbox isolates the poses. The pane and live gaze target need the level.

The aisle view shows her folding around her stomach, dipping behind the sample rack on the second gag, loading both arms on the rail and almost going with the cart when it tips. The cart clears her knees. She gathers herself low and brings one arm out of the stomach hold first.

At quarter speed from both sides, with physics on in the aisle and off at (6.84, 21.08), the last stride continues into the crouch. The back foot stays where it landed as she faces the pane. In the revised aisle run both ankles stayed at 0.139 m through the hold. There is no simultaneous arm raise. Each landing has one palm event, print, hit sound and score stab at the original instant. The first two hands pull back, the third stays loaded under the fourth. The elbows flex and the fingers spread against the pane.

In addition to the side views, sampled the skinned hand vertices on the imported model against the lab face at z = 21.86 from 6.32 through 10.34 seconds. The closest point stayed on the lab side at 30, 60 and 144 fps with finger detail and at 60 fps without it. At 60 fps the held hands came within about 2 mm of the face. A wrist alone would have missed the fingers on recoil.

From the centre, the first hand catches her. The elbow gives as she turns to Okafor. She brings the other hand up by her cheek, twists into the third slap and can barely get the fourth away. With both hands up her chest lifts, cuts short and sinks. She makes one more effort to raise her head before her hands come away. The lighting change still coincides with the arch.

Muted at (9.04, 20.93), Jay kept the doctor back at (10.07, 18.17). The catch, appeal, turn and exhaustion still read without the hits. The right hand briefly overlaps her face from that angle, then she raises her head towards him again. Pausing for 600 ms at 8.65 held the clock at 8.65. There was no extra print or sound on resume. The arch began at 10.10.

## Timing and continuity

All 96 scripted cues from panic through the appearance of the creature matched between the live recordings at 60 Hz, as did the dialogue starts and ends from panic onwards. The glass beat began at 6.50, with left, right, left, right at 6.90, 7.30, 7.70 and 8.10. Arch, burst, still and creature stayed at 10.10, 12.50, 13.10 and 14.90.

Okafor's question finished earlier in the revised live capture. The existing line-driven lead-in lasted 6.517 seconds versus 7.733 in the original. The first two procedural steps differed by one frame each (0.900 and 1.550), the third was unchanged. A separate browser check fed the kill the original question completion at the original simulation frame. In that run all 96 cues and all three footsteps matched. The replay log distinguishes the actual speech end from the recorded input. The game has no extra wait or playback override.

The authored route, durations, limits, line conditions, touch envelopes and every event in `grownInside` matched the original. The concurrent gallery work added reactions for Giles and Okafor and a `labb:settled` notification in `drop.json`. No waits or existing cues changed.

Ran both schedules through `KillRun` without a scream completion or arrival signal. All 102 beat starts and events from panic through creature matched at each rate. Largest delay to the sampling frame was 30 ms at 30 fps, 13.33 ms at 60 fps and 5.56 ms at 144 fps. There was no accumulated drift.

In the centre run Giles and Okafor started late at (25, 16). Okafor caught up to (9.22, 20.95). Turning the view 0.12 radians during the arch held the new angle. The chest opened, Voss went backwards, and the creature struck the pane in three bouts. Blackout fired at 26.733, the pistol came up and the run reached `cp_drop`. Restarting restored the armed aftermath with no speech, impacts or repeat panic. Loading the pre-entry snapshot and crossing again started scratch and her first line.

In two `jump=r08_attack` runs, Priya's separate plea, glass hits, attack and throw still played. Looking across the west pane from (−2.95, 44.23) showed the attacker approaching from behind. Priya did not acquire Voss's brace. The quiet restore tests passed.

Footsteps use contacts from the animated legs. The length of the line-driven scratch beat changes the phase of the spasms, so compare the same lead-in. Replayed the original and revised takes on Voss's imported body at 60 Hz with 74 updates before starting the kill and 464 updates before ending Okafor's question. Both runs reproduced the original live footsteps exactly (right 0.883, right 1.567, left 2.167). The keyed continuation keeps the capture's slower convulsion rate until 6.20. Without that correction a later spasm could add a footstep on the fall.

## Verification

- Passed 128 tests across `npcKills`, `killRoute`, `killRun`, `labBSealed`, `labBRun`, `handPhysics`, `animator` and `quiet` in Episode 1. All seven `scripts/rotateJoints.test.ts` tests passed. The private bake reproduced the Voss take without replacing other packs.
- Passed `npm run smoke:sandboxes -- --only cast-motion`, `npm run typecheck`, scoped `git diff --check` and `openspec validate voss-final-moments --strict`.
- The private Episode 1 build succeeded with a warning for its 1502.4 kB session chunk against the 1500 kB warning threshold. Bundle configuration is unchanged. All review browsers and private servers were closed.
