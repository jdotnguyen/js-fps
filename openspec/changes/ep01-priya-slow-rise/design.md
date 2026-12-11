# Design

## Context

See proposal.md for why. The scene is `stinger_priya` (`action_climax.json`), which runs the `convertedRise` kill (`src/data/kills.json`) on a 30 fps fullscreen feed.

**What the scene does now.** Measured headless with a stand-in crew body, so the numbers are approximate. Path length over the 3.6 s `rise` beat, as shipped and with every additive layer off:

| Joint | As shipped | Poses only |
|---|---|---|
| Right foot | 6.25 m | 0.50 m |
| Right hand | 5.91 m | 1.34 m |
| Head | 3.84 m | 1.04 m |

- Nearly all the extra motion is `Animator.addConvulsions`: sines on every joint at once, feet included.
- Hip height goes 0.19, 0.48, 0.78, 0.97 m. Each step takes about 0.2 s, then holds for about 1 s (`period` 1.2, `blend` 0.22).
- `infect` sets stage 3 in one frame. From stage 1, `Animator.updateInfected` also adds random head snaps, spasms, jaw chatter and hand noise.
- The `face` event turns the whole body to the camera in under half a second, and her feet slide.

**History.** `stinger-feed-and-rise` first used a captured clip, `priya_rise` (CMU `77_17`), which starts face-down. `900e513` moved her to sit against the glass and replaced the clip with the poses, because a prone get-up no longer fitted.

**What the engine already has** (`src/data/types/kills.ts`): `track` pieces that play part of a clip and hold its last frame, `[t, speed]` keys, a pose `layer` on chosen joints, `gaze` with `headPace`, and a `route` that moves and turns the body while planting her feet from the clip's contacts.

## Goals / Non-Goals

**Goals:**
- Her motion reads as weight and intent, with nothing random in it.
- Use the existing kill features. Add only what they can't do.

**Non-Goals:**
- No change to convulsion, the infected layer or the scripted kicks for any other body or kill.
- No change to her R08 death, her resting spot or the music.
- No use of her Episode 4 turned bodies.

## Decisions

### D1. The rise is CMU `140_08` from its sitting frame

The take gets up from lying on the back and passes through a sit. At 1.5 s into the crowd's `infected_rise_supine` trim (2.8 s of the raw take) it nearly matches `corpseSlumped`:

| | `corpseSlumped` | `140_08` at 2.8 s |
|---|---|---|
| Hip height | 0.15 m | 0.16 m |
| Head height | 0.76 m | 0.75 m |
| Trunk from vertical | 10 deg | 4 deg |
| Feet in front of hips | 0.75-0.87 m | 0.59-0.73 m |

Started there from `priya_rest`, her hips travel about 0.7 m into the room, and no joint gets nearer the pane than in the slump (nearest 46.19 in the slump, 46.20 and rising after). This was also the stand-in body, so it is checked again on her model.

It is baked as its own clip, `priya_rise_seated`, in her pack: `140_08`, about 2.8-5.4 s, `loop: false`, `ground: "contacts"`.

- *Alternative: play `infected_rise_supine` with `from`.* Rejected: a later retrim for the crowd would silently move her start frame.
- *Alternative: keep the poses and lengthen the blends.* Rejected: three poses carry no weight shift, and without the shaking the pops would stand out more.
- *Alternative: `77_18`, up from the side.* Rejected: it never sits upright facing forward.

### D2. Dead stops, not slow motion

The clip plays at about 0.7-1.0 of its own speed, split into `track` pieces that hold their last frame. Capture slowed evenly looks floaty. Stopping where a person couldn't hold the position looks wrong, which is the point. Two or three stops, one with her weight half over her feet. That stop is a half-risen crouch, not the full squat: in the squat her knees come through her skirt, so the lurch carries her past it. The one lurch is the piece that takes her off the floor, at full speed or slightly above.

`convulse` is 0 in every beat, and the beats have no `kick` events.

### D3. Beats

Starting values, tuned in the browser:

| Beat | Length | Motion |
|---|---|---|
| `still` | 4.0 s | `corpseSlumped` |
| `stir` | 2.5 s | One hand drags a few centimetres (a `layer` on that arm), then nothing |
| `lift` | 1.5 s | Her head comes up off the glass, crooked; her one breath plays here; the infection starts |
| `rise` | 5.0 s | `priya_rise_seated` in pieces (D2), on a route (D5) |
| `stand` | 1.5 s | Settled into `slumpedStand`, still |
| `face` | 2.8 s | Her head turns over about 1.5 s into `slumpedStare`, then she holds |

- `still`, `rise` and `face` keep their names: the sequence waits for `kill:face`, and `capture-cam04.mjs` reads all three.
- She ends in `slumpedStand` because Episode 2's security room shows her in it "as the CAM 04 stinger left her".
- `slumpedStare` is `slumpedStand` with only the neck and head changed. In `slumpedStand` itself her turned face stays about 20 degrees below the lens.
- `stir` and `lift` use small authored poses for the arm and head. Each must leave the body where the next beat's blend starts.

### D4. Two additions to kills

- **`infect` takes `s`.** With `s`, the stage eases from its current value over that time. `startTransformation` already does this, but it also drives convulsion, so this is a separate ramp in `Humanoid`. `finishNow` already runs `infect` events in a skipped kill, and an instant kill ignores `s`.
- **A style may set `calm: true`.** `Animator.updateInfected` then keeps the posture offsets and the slack jaw and skips head snaps, spasms, jaw chatter and hand noise. `beginKill` sets it and `endKill` clears it.

Because `calm` ends with the kill, the `face` beat must outlast the cut to static. Today it does not: the beat is 1.0 s and the static comes at 1.2 s.

- *Alternative: hold her below stage 1, where the random layer is off.* Rejected: she would lose the crooked posture and the infected look.

### D5. Her body drifts toward the camera as she rises; her head does the rest

She sits facing into the room. Where she ends up standing, CAM 04 is about 90 degrees to her side. A look turns the head and trunk by at most about 72 degrees (`updateLook` clamps at 1.25 rad). So the `rise` beat's `route` takes her to a new mark about 0.7 m out, with a `face` 25-30 degrees round toward the camera. The `face` beat then uses `gaze: "camera"` with a low `headPace` instead of the `face` event, so her feet and hips stay put.

**As built (the fallback in Risks).** The route's foot planting fought the clip: her knees popped and her feet swapped. So `rise` has no route and the clip carries her out from the glass (about 0.5 m). Her body turns 27 degrees during the settle into `slumpedStand`, with the `face` event, which now takes `s`: a smooth turn over that time that leaves her head alone. Without `s` the event is unchanged. The mark she turns to is `priya_half_turn` in `R08.json`.

Starting a clip from a pose also jumped her about 3 cm: `Animator` lined up the hips without allowing for her body's scale. That is fixed for every body.

The gaze moves the chest and spine a little as well as the head. That is acceptable: the rule is that her feet and hips don't move.

### D6. Framing

CAM 04's position is shared with the security office's monitors, so only the stinger's own values change: `fov` from 70 to about 46, and `cam04_stinger_look` re-aimed so her slump and her standing head both stay in frame.

### D7. Sequence timing

`kill:face` now comes about 14.5 s after the kill starts. The step that waits for it gives up at 20 s, so its timeout goes to 30 s. The wait between `kill:face` and the static goes from 1.2 s to about 2.5 s: the turn plus about 1 s of stare, inside the spec's 2 s from when she faces the lens.

### D8. The tablet clip

`capture-cam04.mjs` repeats the 1.2 s as a constant. It will read the delay from the sequence instead. In `topside_call.json`, `feed.faceAt` moves earlier by the extra delay (about 1.3 s) so `staticAt` stays near 27.3 s and still lands on the bass hit. The shot that shows the tablet again must start before her turn does; check that when retiming.

## Risks / Trade-offs

- [Her real model's proportions differ from the stand-in, so a hand or her skirt touches the glass or floor] -> check clearance on her own model before tuning.
- [The route plants her feet while the clip moves them, and they fight during the sit-to-stand] -> if it shows, play the rise without a route and turn her during the clip's last steps with a slow `turnTo`.
- [A dead stop in mid-balance reads as a stuck game] -> keep stops under about 0.8 s, and leave the breath and the music running.
- [17 s feels long] -> shorten `still` (3 s is the spec's floor) and `stir` before touching the rise.
- [With no shaking, a hand drag is lost in the feed's grain] -> the tighter shot (D6); make the drag larger before adding more movements.
- [The crowd uses the same take] -> hers starts later, is broken by stops and ends in her own pose.
- [Several files here have other agents' uncommitted work, including `bake-mocap.mjs`, `mocap.sources.json` and `docs/mocap-sources.md`] -> bake only her pack, and commit only this change's hunks.
