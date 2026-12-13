# Episode 1 agent assignments

Each row is a separate worker with one checkbox from [tasks.md](tasks.md). Start workers on demand so idle agents consume no tokens. Task status lives in OpenSpec. The six Opus assignments reflect an Opus 5.5 routing consultation and a review of the project’s code and model guidance. They are estimates of where extra reasoning is likely to pay off. No comparative implementation benchmark has been run.

## Dispatch

From the repository root, `node openspec/changes/archive/2026-12-12-ep01-station-art-overhaul/task-agent.mjs` lists assignments and dependencies. Add an ID such as `1.3` to preview its exact brief. An explicit `--run` after the ID opens one interactive agent in a new context after the listed prerequisites have been checked off. The launcher uses the installed Claude Code or Codex CLI with normal permissions. It does not apply the saved patch, mark tasks complete or start downstream work.

For orchestration inside Codex, pass the same brief to a fresh worker without the parent transcript. Run Opus tasks through Claude Code with the pinned model `claude-opus-5-5`. Keep Codex on the current project default. Only start implementation when the user asks to apply the change.

## Assignments

| Task | Agent | Model | After | Design | Focus and handoff |
| --- | --- | --- | --- | --- | --- |
| 1.1 | ep01-baseline | Codex | start | D8 | Capture the untouched opening. Hand off the view coordinates, timing, measurement method and evidence paths to 1.2, 1.6 and 1.7. |
| 1.2 | ep01-terminal | Codex | 1.1 | D1 D3 D7 | Own R01/R01a layouts, the visible shell and pressure bays. Publish the opening, sill, jamb, door axis and arch clearances before handing off the room files. |
| 1.3 | ep01-berth | Opus | 1.2 | D1 D2 D3 | Resolve the hull transforms, moving socket, stationary sleeve and fallback model against the real airlock. Hand 1.4 a single pose interface and clearance limits. |
| 1.4 | ep01-docking-state | Opus | 1.3 | D2 | Own docking events, state and tests. Cover interrupts, skip and restore against the same geometry without retiming the intro. Hand off the stable docked state. |
| 1.5 | ep01-checkpoint | Codex | 1.4 | D3 D7 | Own booth, rails, arch and CCTV furniture. Preserve the scan lane, controls and faces. Hand 1.6 the final fixture positions. |
| 1.6 | ep01-dock-light | Opus | 1.5 | D1 D3 D8 | Balance underwater beams, interior exposure, deck reflections and displays. Compare against 1.1 and report light and frame costs to 1.7. |
| 1.7 | ep01-dock-review | Codex | 1.6 | D8 | Present both comparisons and moving evidence. Record the user’s actual decision. Leave this task open until the user accepts the dock standard. |
| 2.1 | ep01-hall | Codex | 1.7 | D4 D7 | Capture R02 first. Own the shell and overheads. Pass display apertures, sightlines and service clearances to 2.2 and 2.3. |
| 2.2 | ep01-breakfast | Codex | 2.1 | D4 | Own dining furniture, serving line and booth. Verify crew marks and preserve the empty seat. Pass the finished seat and counter positions to 2.3. |
| 2.3 | ep01-sunrise | Opus | 2.2 | D4 D7 | Own the opt-in skyline shader, slats and light spill. Check panel UVs, shared defaults and aliasing on the walk between counter and booth. |
| 2.4 | ep01-hall-review | Codex | 2.3 | D8 | Compare the room with The Window Seat, including the reverse walk. Supply evidence, remaining differences and the Commons checklist. |
| 3.1 | ep01-glass | Codex | 1.7 | D5 D7 | Capture the briefing and return. Own R03/R04 glass, blinds, acoustic boundaries and finishes. Publish the usable opening and shared pane options for 4.1. |
| 3.2 | ep01-lounge | Codex | 3.1 | D5 | Own R03 furniture, ceiling and lamps. Pass foreground silhouettes and viewing positions to 3.3. |
| 3.3 | ep01-lab | Opus | 3.2 | D5 D7 | Own R04 lab depth and lighting. Resolve moving occlusion around Voss while preserving the staged floor and blackout. Check through the completed lounge. |
| 3.4 | ep01-lab-review | Codex | 3.3 | D8 | Compare The Blinds Are Up at the doorway and across the glass. Document the briefing and return checks. |
| 4.1 | ep01-security | Codex | 1.7 3.1 | D6 D7 | Take both pre-change ward captures. Own R07 control station and glazing, reusing the opt-in pane treatment. Hand the viewing strip and surgery sightlines to 4.2. |
| 4.2 | ep01-ward | Opus | 4.1 | D6 D7 | Own R08 bed geometry, curtain tracks, clinical surfaces and backup lights. Reconcile light capacity, actor paths and surgery visibility before placing smaller details. |
| 4.3 | ep01-nursing | Codex | 4.2 | D6 | Own the nurses’ work area and personal effects. Check both story states without editing character motion or damage cues. |
| 4.4 | ep01-ward-review | Codex | 4.3 | D8 | Compare I’ll Drink It Cold from Security and across the viewing strip. Include the required clinical finish differences and both ward checks. |
| 5.1 | ep01-integration | Codex | 2.4 3.4 4.4 | D7 | Run integrated checks and report regressions by owner. Check gallery, shared defaults and credits. Pass the verified build identity to 5.2. |
| 5.2 | ep01-final-review | Codex | 5.1 | D8 | Compare the final build with the five paintings and original captures. Deliver evidence and outstanding differences against the accepted dock standard. |

## Coordination

- The dock is sequential. Three early tasks touch the same room data or `src/world/kit/slice.ts`. Pass the actual geometry forward so later workers do not rediscover it.
- Keep evidence outside the game under `~/Pictures/Thalassa/ep01-station-art-overhaul/<task-id>/`. Write a short `handoff.md` there for the next worker. Include the build identity and the locations of original captures. Save the actual review decision in the 1.7 handoff. The user can redirect evidence to another folder.
- After the user accepts 1.7, start 2.1 and 3.1 independently. Start 4.1 after 3.1 hands over the shared glass option. Preserve the unmodified ward for its baseline. Limit concurrency to available worker slots. Run just one private browser session at a time for this change.
- Give one worker at a time ownership of shared kit files, registry, documentation and checklist updates. Use the latest files before merging each narrow edit. Keep other rooms and concurrent projects intact.
- Each worker reads the task, applicable design sections, local spec delta and only the relevant references. For reviews, reuse saved evidence and the short 1.7 decision. Return changed paths, check results, evidence paths, interface decisions and unresolved issues in a short handoff. Avoid pasting build logs or duplicating captures.
- Capture the active camera position, direction and field of view from `__scene.camera`. Use `__view` for matched static shots and ordinary play for motion. Include resolution, quality and render scale. Sample complete frames across render passes. The last postprocessing pass alone will undercount draw calls.
