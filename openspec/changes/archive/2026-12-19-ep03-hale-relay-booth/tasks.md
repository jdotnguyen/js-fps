# Tasks

## 1. First fidelity pass — the walk from the door

- [x] 1.1 Review the grid and dressing standards. Start a private `npm run playtest:serve -- ep03` scratch build. Record the current `relay_door` walk and uncropped views from `relay_climax` and `relay_post_flood` in this change’s playtest notes. Include the two D1 paintings and the current console view. Rebuild after edits and close private sessions.
- [x] 1.2 Block the single-width spine and a 4 × 4 m booth with the dry aisle, angled partition, desk, launch well, console, intercom and two seats at player scale. Align the trigger, crew paths and dry checkpoint marks. Use `readLevel` in `src/world/stairwell.test.ts` to check the sealed boundary, access to documents and controls, actor paths and checkpoint clearance. Walk in from `relay_door`.
- [x] 1.3 Place the actual seated and standing rigs in both views. Check the cast motion sandbox and save uncropped High and Low comparisons at default field of view from `relay_door` and `relay_climax`. Include one continuous walk. Correct empty foreground, obscured faces or a lost buoy before detailing the room. Add the two walks to `docs/PLAYTEST.md`.

## 2. Second fidelity pass — performance, surfaces and light

- [x] 2.1 Stage the seated override, denial, push from the chair, approach and palm contact with the existing lines. Set Mina’s route, bandage, gaze and microphone. Review the cast sandbox and `relay_climax` from the aisle and beside Mina. Check hands, hips, feet, chair, sightlines and player clearance throughout each transition.
- [x] 2.2 Finish the practical lights, glass, rail, gaskets, desk fittings, service door and floor reflections per D2 and D3. Check both faces, the lever and the denial display with subtitles and flashlight on and off. Update the guide and repeat both D1 comparisons on High and Low. Keep the rear pane intact for this review.
- [x] 2.3 Connect dialogue and arrival checks per D4 and D5. In `relayClimax.test.ts` and `relayClimaxWiring.test.ts`, cover delayed arrival, interrupted speech, missing voice, reset and late completions. Reproduce the old chair walk clearing the restored gaze and verify it can no longer issue commands. Check the live exchange at `relay_climax` before working on the breach.

## 3. Third fidelity pass — the two panes and the water

- [x] 3.1 Revise Hale’s vent line and stage a partial Shepherd pass outside in blue water with a dark lower bay, scattering fish, interrupted shafts and a tipping uplight. Follow contact with two pressure cracks. Align sound, shadow, fracture, spray and debris to the new geometry. Check bindings and reset in the stairwell and kit tests. Inspect both ends of the aisle from `relay_climax` and preserve the scrape from Signals without a full reveal.
- [x] 3.2 Align the lamp failure, waterline, displacement, dry seal and interlock. Test full delivery before rupture, blocked early use, single release, reset and disposal in the relay tests. Play `relay_climax` with and without voice. Inspect the base and ends of the sill during the rise and after a flooded restore.
- [x] 3.3 Save first-impact and reply frames with subtitles on High and Low. Compare with D1, correct glare or obscured faces, and verify the fracture clears as the pane gives way. Record the browser checks and remove obsolete camera positions from `docs/PLAYTEST.md`.

## 4. Fourth fidelity pass — launch, notebook and credits

- [x] 4.1 Protect the operating view against the pass 1 baseline. At `relay_post_flood`, use Signal Lock, cancel, resume and transmit all seven calls. Follow the release and ascent from the controls. Test duplicate completion, launch and interlock events for a single outcome. Document the operating view.
- [x] 4.2 Reproduce the missing seat confirmation at `relay_post_flood`. Trace both routes, arrival, pose and completion reason. Check the notebook transfer within reach, Giles at the live cameras and Mina writing beside him before credits. Wait in the aisle and follow her on separate runs. Correct the normal path before adjusting any timeout.
- [x] 4.3 Cover actual arrival, rejected or interrupted moves, missing actors, bounded recovery and stale callbacks in the relay tests. Restore during speech, flooding and the final walk. Verify Continue from `relay_door`, `relay_climax` and `relay_post_flood` in scratch saves, including obstructed legacy coordinates, correct notebook ownership and one launch and credits handoff per completed run. Document the restore cases.

## 5. Review the complete route

- [x] 5.1 Run `npm run typecheck`, `npm test -- ep03` with all affected test paths and `openspec validate ep03-hale-relay-booth --strict`. Record the results and any remaining deviations.
- [x] 5.2 Walk from `skybridge` through ambient credits on a fresh private build. Include skipped and unskipped bridge approaches, ordinary free look, crowding, muted sound and reduced effects. Check pacing at normal speed and compare the two painted views and operating position on High and Low. Record the results and close the browser and private server.

## 6. Final environmental pass

- [x] 6.1 Identify the sealed buoy service hatch with a label, gauge and locked indicator.
- [x] 6.2 Stage drifting papers, a personal effect and escaping bubbles in the flooded booth.
- [x] 6.3 Add restrained seepage and local instrument failure. Handle reduced flashing, reset, restore and disposal.
- [x] 6.4 Detail the camera watch desk without interfering with the feed, crew, notebook or player.
- [x] 6.5 Test state transitions and clearances, inspect the dry and flooded room on High and Low, replay the ending and record results.
