# Design

## Context

See proposal.md. The scene's stage (`src/cinematic/topsideCallStage.ts`) poses the masked man from his couch poses in
`src/data/cast/topside/poses.json`, turns his head and trunk to a look mark through the shared look layer
(`Animator.updateLook`), and lays his set movements (head tilt, nod, finger tap, hand lift) on top after each body
update. The shots, cameras, focus, lines and timing are approved (`post-credits-topside-call`) and stay as they are.

A capture of every shot from a playtest build, and the measurements below, found the causes:

- **The look pitched his head by its full 0.6 rad limit.** The look layer aims the head from a standing eye height
  less the pose's pelvis drop. From a man on a couch the phone (0.43 m up, about 0.9 m ahead) and the tablet are 35-70°
  below, so every shot that looked at them tipped the head 27-35° down, plus what the pose added.
- **The head canted in the lean.** The look turns the head about the trunk's own vertical. With the trunk bowed
  forward 40-50°, that turn becomes a roll of 7-9°.
- **His hands were placed by joint angles alone.** Nothing put a hand on a surface. In `sitArmsOut` his right hand was
  10 cm inside the couch back and his left 11 cm over the armrest, both upper arms level at 55-60° from his sides. In
  the lean his left hand hung 20-50 cm over anything, his right fingers went up to 4 mm into the phone, and in the
  hang-up two fingers lay in the phone.
- **The table is out of his reach from a natural lean.** From the lean's shoulder, the phone's buttons are 0.70 m away,
  and his arm and finger together are 0.70 m long.

Room measurements (sandbox `heightAt`): the couch back's top is at y 0.77 (z −2.83), the seat at 0.47, the armrest is a
ridge from x 0.22 to 0.41 peaking at 0.81, and the table's top is at 0.4215 from z −1.55.

## Goals / Non-Goals

**Goals**

- Hands that rest on what they touch, and a finger that lands on the phone's buttons, in every shot.
- A head that sits level and tips toward a low target only a little, so his singles show the mask.
- Checks that fail if a later change breaks any of this.

**Non-Goals**

- No change to the shots' cameras, lenses, focus keys, timing, lines, VO or sound.
- No change to his body model, skin weights or mask (`scripts/fix-topside-glb.mjs`): every fault found is in posing.
- No change to how any other character looks or places its hands: the shared code changed only gains options whose
  defaults keep today's behaviour.

## Decisions

### D1. A scene sandbox that draws any moment

`sandbox/topside-call.html` (`src/sandbox/topsideCallSandbox.ts`) builds the real scene as the credits would, without
starting its clock, and exposes `topsideCall.seek(t)`, `probe()`, `view(position, target, lens)` and `heightAt(x, z)`.
`probe()` reports the head's pitch, roll and angle off the lens, each hand's clearance over what is under it (sampled
skin points raycast against the room and props), skin inside the phone or tablet, joint positions and the index
fingertip. `scripts/topside-call-frames.mjs` drives it in a headless browser and saves a frame and a probe for each
shot. It replaces a four-minute playthrough of the slice's end per check, and was the loop every value below was tuned
in.

*Alternative:* a debug jump into the credits scene in the game. Rejected: the scene still needs the session gone first,
and it plays only in real time.

### D2. Hands placed by IK, aimed palm-down, from data

`staging.body.hands` gives, per pose and side, the wrist's place (`at`), the point its elbow bends toward (`pole`), and
optionally the point the fingers reach toward (`aim`) and the palm's facing (`palm`, default straight down). After each
body update the stage solves the arm with the shared two-bone IK (`solveTwoBone`) and, with an aim, turns the hand so its
fingers run toward it with the palm facing as given. The palm's own direction in the hand's frame comes from the rig: the
index finger's curl axis crossed with the finger direction (−y). Like the other set movements, the turns are undone
before the next body update.

The body's own `handTargets` IK was not used: it fixes the elbow pole per body and turns the hand to a fixed "tabletop"
orientation relative to the body, which bends the wrist 90° for a hand laid along the couch back.

Hand shapes (`chooseHandShape`): flat (`surface`) on the couch back and armrest, `relaxed` over the knees, and `point`
for the right hand reaching to the phone (index out, the others tucked), which keeps the other fingers off the phone.

### D3. A limited, level look

- `Animator.lookDownMax` (default 0.6 rad, the old fixed limit) caps how far the look tips the head down; `Humanoid`
  passes it through. The scene sets it from `staging.body.lookDown` (12°): he regards the phone and the tablet from under
  his brow. The pose still sets the head's own angle.
- After the body update the stage turns the head about its own facing until it is level (a righting reflex). The set
  movements' tilt and the last shot's head tilt come after it, so a cocked head is still possible on purpose.

*Alternative:* move the look marks higher. Rejected: the marks are also the focus points, and a raised mark would only
fake a gentler pitch for one eye height.

### D4. A reach pose for the phone, apart from the tablet lean

Leaning far enough to reach the phone's buttons hides the tablet behind his shoulder in the over-the-shoulder shot and
drops his head out of the slide shot's framing. So `sitLeanReach` (extends `sitLeanTable`, the trunk bowed further and
the neck lifted to keep the mask up) is used only in the three shots that show his hand at the phone (`answer`,
`phoneLow`, `hangUp`). `sitLeanTable` keeps its first trunk and rests both forearms on his knees. Both changes fall on
cuts, as the spec requires. On this rig a positive spine or chest angle in the forward lean straightens the trunk, so
bowing it further means smaller angles. The tap moves to the reach pose (`TAP.pose`), and the finger is no longer held
up against the old flat hand shape (`TAP.raise` 0), because `point` holds it straight.

### D5. The phone's answer button where the finger lands

The finger's tap lands between the old answer button (62% of the way across the screen would have been needed, it was
at 75%) and the centred end button. The answer button moves to 62% across. The layout becomes `PHONE_BUTTONS` in
`topsideCallProps.ts`, so a test can find each button in the room.

### D6. Tests against the real room

`src/cinematic/topsideCallBody.test.ts` loads the real loft (about 5,900 triangles) and his real body in Node, sets each
shot's pose, look, camera and set movements, and checks:

- each hand's clearance over the room and props: more than −1.2 cm on cushions (above 0.6 m), more than −2 mm on wood
  and the props, and no skin inside the phone or the tablet;
- on the couch, each hand within 2 cm of what it rests on;
- the fingertip within the answer and end buttons' radius at the tap's peak, within 8 mm of the screen, and more than
  1.5 cm over it before the tap;
- the head's roll under 2° in every shot but the tilted last one, and its pitch under 20° down in every mask-focused
  shot.

The scene module test's look check changes from "down more than 10°" to "down 4-16°".

## Risks / Trade-offs

- [The IK and aim override the poses' own arm angles] → The pose still sets the shoulders and the hand's twist and curl,
  and the hands' places are data. The sandbox shows any place in seconds.
- [A cushion is modelled as hard] → The test allows 1.2 cm into a cushion above 0.6 m, which a resting hand presses in
  by.
- [The answer button moves] → 13% of the screen's width, in a phone close-up that is blurred and shown for under 6 s.
  The ringing macro's composition is unchanged.
- [`lookDownMax` is new in shared code] → It defaults to the old constant, and only this scene sets it.

## Implementation notes (2026-11-30, overnight build)

The values were tuned with the sandbox and frames script, then pinned by the body test. Final clearances in the
sandbox: the couch-back and armrest hands within 5 mm of the cushions, the reach hand 2-23 mm over the table, the
fingertip 4-5 mm from the answer and end buttons' centres at each tap, the head's roll 0° in every shot, and the mask
tipped 6-18° down in the singles (it was 26-35°).

Verification: the touched test files, `npm run typecheck` and the production build pass. The full `npm test` passes
2887 of 2888: the one failure, `src/world/shellLightSlots.test.ts` (R15b light slots 7-10 moved), is in level data this
change does not touch and was failing before it. The scene, played from the end of the slice in a playtest build,
matches the sandbox's frames.
