# Surface Relay playtest

The reference paintings are [The Override](../../../../public/assets/episodes/ep03/concept-art/hale.png) and [All Clearances Are Paused](../../../../public/assets/episodes/ep03/concept-art/through-glass.webp). The captures below are uncropped browser views at 1280 × 720. The early comparison uses the old production layout. The Low route uses reduced flashing. HUD elements were hidden for composition checks. The guides in [PLAYTEST](../../../../docs/PLAYTEST.md#surface-relay) use normal first-person movement.

## Scale and approach

The old gallery occupied nine cells and the booth six. [Moving only the seal](stage-high-walk2.jpg) still left an empty room behind Hale. [Narrowing both rooms](compact-high-door.jpg) made the desk visible earlier, but two freestanding desks competed with the launch well and [the plea](compact-high-reply.jpg). The final approach uses three cells in a straight line and one 4 × 4 m booth, with ceiling heights of 3.5 and 3.2 m. The checkpoint is about five metres from the seated mark. The window slopes back inside the sealed side. Both documents face the dry path.

| View | Before | Revised |
| --- | --- | --- |
| Door and approach | [Bridge side](before-high-door.jpg) · [Walk in](before-high-walk3.jpg) | [High](full-high-entry.jpg) · [Low](route-low-entry.jpg) |
| Intercom | [Old desk](before-high-desk.jpg) | [High](full-high-desk.jpg) · [Low](route-low-desk.jpg) |
| Signal Lock | [Old console](before-high-console.jpg) | [Operating position](proof-high-console.jpg) · [Tuned](proof-high-tuned.jpg) · [Low](route-low-console.jpg) |

Frames from one continuous High walk with the full bridge dialogue show the [bridge](full-high-bridge.jpg), [bulkhead](full-high-approach.jpg), [aisle](full-high-entry.jpg), [desk](full-high-desk.jpg), [contact](full-high-contact.jpg), [first crack](full-high-fracture.jpg), [Mina's answer](full-high-reply.jpg) and [rupture](full-high-flood.jpg). The [Low approach](route-low-approach.jpg) used the bridge skip. The scratch copy runs in headless Chrome with native pointer lock disabled. Some HUD captures show the resulting click prompt.

## Performance and pressure

Hale’s new outside line used his pinned voice. The first take dropped Okafor’s name. The shipped retake passed the transcript check. The old two-bay crack layer hid the light and the actors. A single star now grows behind Hale. One limb and a trailing fringe enter the beam while the rest of the animal stays outside the aperture. The desk display dims when pressure breaks the rear glass. The lighting change is local to that window.

The jump and the bridge approach both reached the exchange. In a High gallery run Mina’s line started at 52.82 s, the pane gave at 56.35 s and the interlock released at 60.55 s. The Low route with the conversation skipped reached the door, gallery and post-flood checkpoints in order. [Low contact](route-low-contact.jpg) · [First fracture](route-low-fracture.jpg) · [Reply](route-low-reply.jpg). Low captures precede the final change from two freestanding desks to fold-down shelves and the revised spray.

## Ending

The first diagnostic run found Mina walking against her chair about 0.6 m from its centre. The credits started on the 12 s fallback. The revised walks approach the free side of the two chairs, align to the actual seat and check position, motion and pose. A cleared walk can no longer settle or clear the gaze of a newly restored actor.

From the post-flood jump, frequency 68 survived cancellation and reopening. Phase 34 enabled transmission. Seven packets cleared and the buoy rose. [Launch](route-low-launch.jpg). On High with the player waiting near the scope, Giles settled first. The camera walk began at 33.98 s, Mina’s seat was confirmed at 38.57 s and the scene completed at 40.97 s with reason `writing`. The watchdog remains available for a blocked or absent actor.

The unskipped run confirmed a separate obstruction. When Okafor backed up to the scope and then followed Mina, Giles took the inside corner and stopped against the console at (3.79, −101.31). Credits used `recovery`. An authored walk round Okafor's right shoulder cleared the console. On the next run, Giles made it to (4.55, −104.47), but the short walk to the seat returned before he was close enough. His new standing mark is 0.72 m from the chair centre, inside the existing 0.9 m limit. The level test checks both clearances. The 12 s recovery limit is unchanged.

The repeat from Skybridge on High with the conversation skipped hit all three checkpoints in order. After the [denial](last-high-denied.jpg), [strike](last-high-contact.jpg) and [answer](last-high-line.jpg), the pane ruptured at 68.27 s. [Spray](last-high-flood.jpg) and [flooded booth](last-high-after.jpg) show the dry partition holding. At 72.47 s the lock released. I backed up to the scope, used the lock and turned to watch [launch](last-high-launch.jpg). Giles was seated during the [handoff](last-high-handoff.jpg), with Mina 1.35 m from the operator. I [followed her](last-high-walk.jpg) when the static began at 116.77 s. Both actors were [seated](last-high-writing.jpg) at 121.68 s, in `sit_chair` and `sit_mina_write`. The trace ended at 124.08 s with reason `writing` and [ambient credits](last-high-credits.jpg). The full dialogue run preceded the fix to Giles's route. The final end-to-end check used the bridge skip.

## Scratch restores

I loaded manual snapshots with the saved eye deliberately inside the sealed booth at (7.4, 33.7, −104.77). These checks used the game load path directly, without going through the title menu. During speech the [door](verify-low-door.jpg) load returned the eye to (4, 33.7, −95.6). The gallery load returned it to (4.41, 33.7, −100.76) with Hale seated and Mina by the microphone. The [Low desk](verify-low-desk.jpg) and [flashlight](verify-low-flash.jpg) views show the station before the exchange.

The Low check used reduced flashing and blocked requests for relay voice files. The [denial](verify-low-denied.jpg), [contact](verify-low-contact.jpg), [reply](verify-low-reply.jpg), [flashlight at the glass](verify-low-torch.jpg) and [rupture](verify-low-flood.jpg) retained their order with subtitles. Loading the post-flood checkpoint during the rise put the eye at (4.23, 33.7, −101.02) and left [the aisle dry](verify-low-after.jpg). For this restore test I sent the puzzle completion event directly. Loading again during Mina's camera walk reset her at the microphone empty-handed and returned Giles to the standing mark. There was one launch, no premature credits and a [ready console](verify-low-scope.jpg).

## Verification

- `npm run typecheck` passed.
- `npm test -- ep03 src/world/stairwell.test.ts src/world/kit/skybridge.test.ts src/world/setpieces/relayClimax.test.ts src/app/relayClimaxWiring.test.ts src/app/stairwellCheckpoints.test.ts src/ai/npcs.test.ts` passed all 86 tests. Node emitted nonfatal JSON import warnings for motion data in the standalone NPC tests.
- `npm run smoke:sandboxes -- --only cast-motion` and `openspec validate ep03-hale-relay-booth --strict` passed.
- Private scratch browsers and the Episode 3 playtest server were closed.

## Final environmental pass

These uncropped close views use a temporary inspection camera in the scratch build. The player's camera and free look are unchanged.

- The [service hatch](env-high-hatch.jpg) now identifies the buoy well. Its pressure dial and orange lock stay independent of the green interlock that releases Signal Lock.
- High captures from near the far end show the [dry desk](env-high-dry.jpg), [water rising](env-high-surge.jpg), [sheets lifting](env-high-rush.jpg) and [settled drift](env-high-drift.jpg). The red loop belongs to Hale’s ID. Air escapes in short groups near the headset. [The aisle](env-high-standing.jpg) stays dry and [the end gasket](env-high-seal.jpg) collects beads on the sill.
- The first build lost the papers when the loader transferred animated meshes to the room. They now move under a common desk transform. A loaded-level regression test checks that the papers and ID remain in H02 on restore and reset. The paper and card tint uses distance behind the partition, leaving the shared water shader alone.
- In the High check, some lines were advanced and completion was injected after release to inspect the moving props. The scene confirmed Mina seated at 72.97 s and completed with `writing` at 75.37 s. The upper bank was then moved forward to clear a support.
- The final Low check used reduced flashing, the [flooded checkpoint](env-low-wet2.jpg), [camera station](env-low-watch.jpg) and [actual lock](env-low-console.jpg). Frequency 68 and phase 34 released [the buoy](env-low-launch.jpg). The feed went live, both actors [settled at the desk](env-low-writing.jpg), Mina's seat was confirmed at 42.60 s and the sequence finished with `writing` at 45.00 s. [Side view](env-low-crew.jpg). This earlier capture showed her hands above the worktop. The follow-up below replaces that pose.

The earlier environmental pass ran 89 tests across six files. Coverage includes the feed indicator, reduced flashing, room-space placement, offscreen completion and reset. TypeScript and strict OpenSpec validation passed. The private browser and server were closed.

## Mina at the watch desk

Mina sets down Okafor’s pocket notebook, opens the cover and steadies the left page. Her right hand follows the pencil as it writes “Elias” on the other page. The [High view from her right](mina-high.mp4) shows the handoff from the carried book to the desk. The [Low view over her left arm](mina-low.mp4) shows the point tracing the name. Both clips use a temporary inspection camera with the HUD hidden and a fixed 60 Hz clock during the writing beat. The player keeps free look.

- Both runs started at `relay_post_flood`, used the console at 68 / 34 and waited for the actors. [High](mina-high.jpg) confirmed the chair at 38.33 s and finished at 40.73 s. [Low](mina-low.jpg) confirmed it at 38.27 s and finished at 40.68 s. Both reported `writing`.
- Checked both hands and the stroke from three angles in a temporary Mina cell in the cast motion sandbox. Her assistant mesh has a single bone per hand, so the writing grip uses a private copy of the hand-bearing mesh. The fingers retain that shape during the reach. The original mesh returns on reset.
- TypeScript, strict OpenSpec validation and 95 focused tests passed. The Node runner logged motion pack import warnings for other cast members. The browser checks used the game’s loaded Mina model.
