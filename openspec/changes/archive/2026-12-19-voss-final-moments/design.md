# Design

## Context

In the Episode 1 scratch build, from the side at (6.84, 1.70, 21.08), Voss's head rose from about 1.17 m to 1.51 m between 6.18 and 6.35 seconds on the panic clock. Once at the glass her hips held near 0.96 m while a foot swung back and forth by roughly 30 cm. These observations explain the break in the performance.

The [mocap notes](../../../../docs/mocap-sources.md) describe an upright stomach-pain walk bent into a crouch by constant joint offsets. In `grownInside` the selected 4.25 seconds of capture at 1.1 speed run out near 5.96. The route keeps carrying the held pose towards the glass. At 6.20 a short blend into `kill_glass_1` raises both hands and straightens the legs. The glass track repeats that pose, alternates two variants of `kill_glass_0`, then holds the same base pose for roughly two seconds. Foot planting ends with the route. Convulsion continues across the limbs.

## Goals / Non-Goals

- Let viewers follow the effort from her supporting foot through her hips and back into the hand on the pane. Keep a clear view of the moment she finds Okafor, including when Jay blocks his path.
- Use the current rig, imported mesh, body proportions and joint lengths. Leave the living profile, shared poses, Okafor's blocking, glass geometry, effects, scream, arch, fall and creature choreography alone.
- Keep the work local to this performance. A full re-rig would also require retargeting, skinning and rechecking the chest tear without addressing the pose switch or the loss of foot support.

## Decisions

### D1. Keep one clock

Use the existing `KillRun` clock. Zero is `kill:panic`, after the line-driven scratch hold. Keep the existing timeout and all `until`, duration, route, event, audio and sequence values. Only the motion between cues changes. No second timer, waits for gaze or contact, extra steps with new sound cues, or time stretching of the scene. A clip ending early must never advance a beat.

| Panic clock (s) | Existing action | Performance direction |
| --- | --- | --- |
| 1.95 to 4.30 | Push off, hurt walk at 2.10, gags at 2.60 and 3.70 | She tries to keep moving through the first gag. The second buckles a knee and makes the cart a necessary support. |
| 4.30 to 5.35 | Rail takes the load, release starts at 4.80, cart crashes | Let elbows give first, then chest and head. As the rail leaves her, one leg catches the weight. |
| 5.35 to 6.50 | Gasp at 5.85, approach transition at 6.20, mark at 6.40 | She barely recovers. Hold the stomach through the walk. Carry a low, staggered stance across the beat boundary. |
| 6.90 / 7.30 | Left / right, glass +0.40 / +0.80 | Catch the fall with the left. Find Okafor and use the right to get his attention. |
| 7.70 / 8.10 | Left / right, glass +1.20 / +1.60 | Commit the shoulder to the left strike. The last right slap is a short reach with little rebound. |
| 8.10 to 10.10 | Hold and release into the arch | Hands take more load. Her ribs lift, catch and fail to finish the breath. A shoulder contracts while she tries to keep looking at him. |
| 10.10 onwards | Arch, burst at 12.50, still at 13.10, creature at 14.90 | Deliver a compatible starting pose to the existing arch. Preserve all later beats and their own completion rules. |

The four landing times are exact. Verify authored schedules against the pre-edit version and compare live events at matching simulation rates. Across frame rates, compare the first simulation frame that reaches each deadline. Frame quantisation gives no licence to retime a cue. The existing `infection-kills` summary says “about 13 s”. That corresponds roughly to entry into still. Use the live data through the full 1.80 s still beat.

### D2. Let the last step lead into the catch

Keep the bench, rail and pane marks and the straight route in `src/data/kills.json`. Preserve her lowered hips, forward lean and hands protecting her stomach outside the cart contact. Rework the Voss-only walk using the existing take and its foot contacts. Shape the hips, spine, shoulder compression and delayed neck recovery over time. Align the weight shifts to the two gags and the loss of the rail. Keep the original clip rate and landing times. Carry her weight over the final planted leg through the held tail of the clip with a keyed continuation, keeping the 6.20 transition in place. Slowing down the take would also move her footsteps.

Author changes to the take reproducibly through the Voss entry in `scripts/mocap.sources.json` and the bake path if needed. Follow the mocap guide and inspect the generated pack diff for unrelated churn. Use Voss-specific keys in `src/data/cast/voss/poses.json` at the end of panic and start of glass. Match the leading leg, shoulder and head through both keys. A longer blend into the old standing pose would still make her straighten before she needed to.

The `clipTail` pose continues the preceding take's convulsion rate until the next pose. This matters because the original held frame kept that slower rate until 6.20. Returning to full speed at 5.97 shifts the leg spasms during the later fall and can cause a spurious footstep. The option only applies after a clip that actually played.

### D3. Keep the load on the floor and pane

Carry the final stance into glass. In `src/ai/npcKills.ts`, `startRoute` currently turns off kill feet on a beat without a route. Give the glass beat an explicit opt-in to retain the existing foot locks across that transition. Separate a stationary brace from travelling footstep emission. Keep the trailing heel free to yield while the supporting sole stays down. Blend the weight back towards the existing arch stance before clearing the brace. A dummy route would couple stationary acting to travel, facing and sound.

Use the existing `Humanoid.solveKillIk` order. Pose the pelvis and trunk first, solve grounded legs, then reach the existing palm anchors with bent elbows. Keep both arms inside their natural reach. The current two-bone solve places the wrist and leaves the orientation to the pose. Align the actual palm pad and spread fingers to the pane using Voss's wrist keys, correcting the wrist orientation in the contact solve only if needed. Check the rendered hand from the side. A projected print or a nearby wrist alone cannot establish contact.

Retain the existing touch ramps, releases and holds. The first two hands recoil. The third stays to support the fourth, then both take the load until release. Approach the targets through the pose so the contact correction is small. Preserve the existing print, moisture, breath, audio and stinger events, one per intended cue. If the wrist sampled for the event and the displayed palm disagree, correct the pose and sampling alignment on that frame without rescheduling the event.

### D4. Preserve a conscious response

Give each strike its own anticipation, elbow compression and recoil in the glass track. Keep the existing gaze target `npc:okafor` and allow her head to lift out of the hunch as recognition catches up with the first slap. Use his actual position. With no target, keep the authored head movement and keep playing. Retain the recording-driven jaw and the original chest kicks. Use the remaining hold for a visible attempt to breathe, a small loss of height and a local contraction before the arch.

Limit the procedural convulsion on the braced legs and contacting wrists during this performance. Keep the existing intensity progression and authored jolts, concentrating the visible struggle in the trunk and shoulders. Adding general tremor would fight the support points. Put any new options in the validated kill data and pass them through the normal beat hooks with defaults preserving all other kills. Clear temporary controls on beat exit, interruption, skip, reset and disposal. No checks for a character name in the shared animator.

## Risks / Trade-offs

- **A convincing front view hides a hovering palm or sliding shoe** → Review the rendered mesh at normal speed and quarter speed from both sides. Check the stance and hand silhouette with detail enabled and disabled.
- **A sag hides her eyes or changes the burst silhouette** → Keep the slump shallow, let the neck resist it and verify the arch, chest tear and fall from the centre pane.
- **Concurrent gallery work changes the same scene** → Compare against the current `ep01-observation-gallery-and-the-drop` change. Keep its crew, contact reporting and creature reactions intact. Review the combined scene in a fresh build.

## Migration Plan

Ship Voss's performance data with any supporting opt-in controls. Derive all transient state from the active beat. Pre-drop loads replay the performance and completed saves retain the existing silent aftermath. Roll back the Voss track, pose and bake changes together with any unused options. No save migration is needed.
