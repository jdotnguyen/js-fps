# 06 · Service corridor · W6

12 December 2026 · Room owner 06 · Tasks 7.1–7.4 complete · Shared checkout at `0a6aab2` with existing uncommitted changes. **Transfer authorized by the hub under the updated creative brief. Keep the existing joins.** The hub has registered `pieces` from `src/world/kit/ep02/service/campaign.ts` once for `service_switchgear`. No setpiece, shared code or socket change requested. All four live route checks passed twice. The return sign retake passed.

[Approved painting](../../../../public/assets/episodes/ep02/concept-art/service-corridor.png) · [Viewer](../../../../sandbox/ep02-service.html) · [Private modules](../../../../src/sandbox/ep02/service/) · [Matched gallery](../../../../previews/ep02-overhaul/06-service/review.html) · [Review captures](../../../../previews/ep02-overhaul/06-service/)

## Study controls

Use the private playtest-mode Vite URL with `/sandbox/ep02-service.html`. WASD walks, drag looks, H hides controls, numbers recall player-height views. B compares normal and Josh’s alarm at the same eye. Space selects a fixed sweep angle or resumes motion. G or `?checker` shows metre scale. The painting slider overlays the approved reference for composition only. Use the selector to preview the release or Jay’s return. Only the two threshold crossings into W7 and W0 are walkable beyond W6.

The study reads the browser assembly of the existing level to build the neighbouring bays and pressure doors. Heins uses the existing cast model, pose and anchor. The rail call, Heins’s exit, forced passage, saves, audio, story triggers and lobby destruction are campaign systems. The selector samples their visual endpoints. W1 shows the unburnt furnishings with the active fires during Josh’s emergency. Jay’s preview drops the flames without simulating the charred swap or trails.

Owned files are `sandbox/ep02-service.html` and `src/sandbox/ep02/service/{main,assemble,lighting,clearance.test}.ts`, `src/world/kit/ep02/service/{campaign,campaign.test,dressing,cupboards}.ts` and `W6.json`. Claude Opus 5.5 High supplied the self-contained switchgear geometry and printed atlas as text. The owner integrated it, adjusted materials and clearances and checked it in the viewer. No new external assets, dependency, physics bodies or shared systems.

## Openings and staging

Measured via `readLevel('research_wing')` against the join record. All coordinates in metres. W6 is cells (18,13–15), X 70–74, Z 50–62, height 3.2. Study and world share an origin and orientation. No translation, rotation, secondary socket adjustment or new portal requested.

| Neighbour and ID | Kind and facing from W6 | Local = world bottom centre | Width × height | Frame and collision owner | Proposed agreement |
| --- | --- | --- | --- | --- | --- |
| 05 · D_W6_freight | Pressure slide, south | 72,0,62 | 2 × 2.4 | Hub door, 05 vestibule | Keep full jamb and closed return after service entry. Keep dispatch sightline and lock logic. |
| 04 · D_W0_W6 | Pressure slide, north | 72,0,50 | 2 × 2.4 | Hub door, 04 chamber | Keep the existing lock through the call and quiet release. Separate W6 lamp from W0 power. |
| D_W6_W7 | Pressure slide, west | 70,0,52 | 2 × 2.4 | Hub door, W7 neighbour | Preserve automatic approach and both jamb panels. Keep W7 side unchanged. |
| W1 · 19,13,w | Sealed glass, east | 74,0.35,52 | 3.90 × 2.25 | W1 single pane, frame and collider | Keep W6 18,13,e open and reciprocal visibility. Preserve sealed sound and fire sightline. |

- Door pivots remain (72,0,60) at 180°, (72,0,48) at 180° and (72,0,52) at 90° respectively. W6 owns only its facing signs and service runs. Keep the 3.6 m frames at height changes.
- The west service runs end at X 70.43, with an additional existing service panel near Z 55.2. Switchgear occupies X 73.20–73.75, Z 54.22–60.94 below Y 2.19. The panel bank stops short of both the glass and the south frame. Preserve the central 2.4 m lane, door leaf travel and 1.2 m clear turn.
- Preserve the landing (72,0,60), alarm anchor (72,2.6,52) and `wing_service_in` volume (70.3,0,50.3)–(73.7,2.5,59.6). The jump lands 0.4 m short of the trigger on this checkout. The initial Freight door can open before Josh crosses it. The locked return is measured after entry.
- Through Comms, keep Heins (66.1,0,51.65), console (66.1,1.2,50.88), Josh (69.2,0,52) and `heins_out` via (65.4,0,52) and (63.2,0,52) to the perimeter. No changes requested for the call, walks, `cp_wing_service` or `cp_wing_comms`. `wing_death` releases W0 at call completion. R16c is dark then and entering it cuts W0. `wing_breach_restore` re-emits the route and Jay state. Leave both sequences intact.

## Evidence

All matched views use 1280 × 720 at DPR 1, High, 80° vertical FOV, Y 1.70 m, renderer exposure 0.95. Camera angles below are yaw and pitch in radians, YXZ. HTML hidden. The study holds exposure, reduces grain/bloom and uses its own practical lights with no campaign volumetric fog or deck reflection pass. Keep campaign settings intact on transfer.

| View | X, Z · yaw, pitch | Campaign PNG | Study PNG | Connected |
| --- | --- | --- | --- | --- |
| Normal · wing_service | 72,60 · 0,0 | base-neutral | study-neutral | live-neutral |
| Alarm · josh_service | 72,60 · 0,0 | base-red | study-red | sweep1 · live-red |
| Switchgear | 72,57.8 · 0,−0.075 | base-bank | study-bank | live-bank |
| Left turn | 72,54.9 · 0.34,−0.11 | base-turn | study-turn | live-turn |
| Opening | 71.6,53.6 · 0.59,−0.11 | base-open | study-open | live-open |
| Heins through slider | 71.2,52 · π/2,−0.085 | base-comms | study-comms | live-comms |
| Reverse | 72,51.55 · π,−0.07 | base-reverse | study-reverse | live-reverse |
| After josh_comms | 71.35,52.85 · −0.19,−0.10 | base-release | study-release | live-release |
| Jay · jay_r16c | 72,59.8 · π,0 | base-jay-lock | study-jay-lock | live-jay-lock |

The baseline uses the printed scratch URL from `npm.cmd run playtest:serve -- ep02` with `&jump=<name>&perf`. Camera pins and player placements give repeatable sightlines. The call ran to `wing_comms_done` before the release shot. These captures do not certify a continuous campaign walkthrough or checkpoint reload.

## Campaign port · 7.3 and 7.4

The switchgear, tray, continuous worn turn, copper supply, signage and maintenance tag are now in W6. The campaign uses its own generated floor, ceiling and wall plates, Freight destination sign, service panel, pooled lights, live siren event and existing moving reflector kit. The two practicals have no extra volumetric shaft. The north reveal has a short-range wall slot on mains. The left turn has an additive spill on the floor following D_W6_W7 and station power. No new real-time reflection pass. The campaign retains the existing collision, sound, trigger, door and story contracts at every joint.

- Headless check passed all 28 cases with `npm.cmd test -- ep02 src/world/wingDeath.test.ts src/world/researchWing.test.ts src/sandbox/ep02/service/clearance.test.ts src/world/kit/ep02/service/campaign.test.ts`. This includes the existing flag, load and sequence tests plus the new clearance and spill gate tests.
- Standalone campaign baselines in the review folder use names beginning with `base-`. The settled alarm sample was 16.69 ms, 52.16 fps 1% low and 713 median calls. The normal wing jump measured 16.67 ms, 59.17 fps and 1080 calls. The capture horizon is 10.6 s after warm-up. Median full-frame draw calls include shadow passes. The panel appears only after the transfer.

### Connected routes

The first connected build used the printed `http://127.0.0.1:4183/?level=research_wing&debug&slot=scratch&nosplash` with each jump and `&perf`. See `campaign-josh_service.json`. Each still uses the camera above. The walk and checkpoint frames record the unpinned game camera. Checkpoint reloads use the game's `restartFromCheckpoint()` in scratch.

1. `wing_service` showed the stripe and dials in steady lighting, with all three doors open. This jump skips the story locks.
2. `josh_service` opened Freight before the trigger. Placed Josh on its vestibule side at 72,63.25 and walked north. The trigger locked Freight and saved `cp_wing_service`. After the reload Josh stood at 72,59.56. W0 and Freight were locked and Comms closed. Walking to 72,52.15 opened Comms on the left. Walking west through the door to 69.76,52.15 started the call. The call ran through Heins leaving and the radio exchange to `wing_comms_done`, W0 open and `cp_wing_comms`. The door behind stayed locked.
3. `josh_comms` repeated the call from the Comms anchor. Restoring the new checkpoint returned Josh to 69.2,52 facing west, W0 open, Freight locked and the completed flag intact. Backed out of Comms, walked through W0 at 72.08,48.32, then west into dark R16c at 68.24,48.32. See `live-restore-comms`, `live-in-decon` and `live-dark`.
4. `jay_r16c` started at 67.6,47.3. Walked into W6 through W0 and south toward Freight, resetting the camera for the reverse and lock comparisons. Holding forward against the leaf and pressing E stopped Jay at Z 61.51. Freight stayed locked. See `live-jay-walk`, `live-jay-return` and `live-jay-stop`.

The first build exposed a conflict between the tray and the two-line return sign. Reducing the panel height clipped the fixed-height subtitle. Kept the original 0.45 m panel and destination lookup, shifted it down to Y 2.66 and took the cables into the ceiling ahead of it. Increased the light on the Decontamination frame and softened the edge, texture and brightness of the cool spill. The original campaign alarm still drives the whole room, including the small end light. The painting shows an amber pool there.

### Visual decision and cost

Accepted the study’s asymmetric service runs, left lead and seven varied cabinets for transfer. The baseline offered a very dark centre and a service access sign on the right. The new stripe, destination plaque and dial lights hold the route when the room pulse is low. `sweep1` catches the beam on the same cupboard as the study. `live-red` shows it turning toward the player. The campaign has a broader round pool and stronger red haze than the slit-shaped study beam. Compared with the painting, the run reads longer at gameplay FOV, the floor is less glossy, the Comms entrance opens on approach and the view to the fire stays clear at right.

Checked the metre grid, west facing, cabinet fronts, deck and reverse in motion and from oblique angles (`study-checker`, `walk-oblique`, `study-cupboards`, `live-oblique`). The long plane under the turn shows the decal UVs in checker mode. Its rendered colour uses one continuous, individually scuffed print. Repeated hardware is structural. No obvious repeating damage, duplicated labels or wear seams in the reviewed approach and reverse. In the study, WASD reached X 68.97 in Comms, stopped at Z 50.49 before release and reached Z 47.50 in W0 after release.

| High, 1280 × 720 | Mean ms | 1% low fps | Median draws |
| --- | ---: | ---: | ---: |
| Original alarm, settled | 16.69 | 52.16 | 713 |
| Original normal | 16.67 | 59.17 | 1080 |
| Warm study alarm | 16.67 | 59.52 | 620 |
| Warm study normal | 16.67 | 59.17 | 580 |
| Campaign alarm | 16.67 | 59.37 | 802 |
| Campaign alarm, repeat after turn | 16.67 | 59.12 | 802 |
| Campaign normal | 16.67 | 59.17 | 1385 |

The second private build ran on port 4180. `campaign-final.json` records the same four jumps and includes six-frame draw attribution probes **after** each timed sample. W6 accounted for about 92 draws under alarm and 101 in normal lighting. W1 through the sealed glass accounted for about 527 and 820 respectively. Alarm triangles dropped from 867k to 735k. Normal rose from 853k to 882k. Multiple neighbours changed between runs. The total draw increase (+89 alarm, +305 normal) warrants attention in the hub’s integrated profile, especially the visible lobby. The 60 fps cap limits these comparisons. The earlier port 4183 snapshot had 1102 and 1638 calls at 16.67 ms. Its lock timestamp changed during capture, so use the 4180 retake for the comparison. Dynamic render scale affected some baseline turns (1024 × 576 at the lowest), with a fixed 1280 × 720 output and matched settings throughout.

The initial vestibule test failed during whole-wing construction on W12's recessed floor. After that room changed, `npm.cmd test -- ep02 src/world/freightVestibule.test.ts src/world/kit/ep02/service/campaign.test.ts src/sandbox/ep02/service/clearance.test.ts` passed 5/5, including both new checks again. 31 distinct passing tests across the two suites. See `logic.log` and `freight-retry.log`.

`npm.cmd run typecheck` passed. The first study alarm sample had a startup hitch (24.37 ms mean and 2.73 fps low). After 20 seconds of warm-up this disappeared. See `study-warm-review.json` for warmed performance and the revised Freight sign, `study-final-review.json` for earlier views, `josh_service-review.json` for the alarm baseline and `josh_service.json` for the normal and release baselines.

**Coordination note for the hub** · At 19:00:31 local both the warm study start and typecheck reported successful `New-Item -ItemType Directory` acquisition without `-Force` in the same second. The typecheck finished before the warmed sample. Avoid assuming exclusive access from this command under contention. Consider a single serialized launcher or an exclusive file handle for future shared passes. No shared tooling changed.

### Closeout

The final build on port 4180 repeated `josh_service` and `jay_r16c` after rerouting the overhead feeds at the south end. See `campaign-return.json` for the final reverse, Jay and Freight stop frames. Both lines of the sign are clear. Freight stayed locked at Z 61.51. The alarm measurement was 16.67 ms, 59.07 fps low, 802 median calls. The pair of full call and checkpoint runs preceded this last overhead change. All 35 linked captures checked at 1280 × 720. All owned headless sessions, Vite and private campaign servers have stopped.

Hub can mark 7.1–7.4 and include the gallery and draw-call breakdown in integration review. Menu entry, complete episode progression, other rooms and listening checks are outside this room pass. No change to the master checklist here.
