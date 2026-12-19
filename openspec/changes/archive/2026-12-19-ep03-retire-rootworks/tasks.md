# Tasks

Use a private `npm run playtest:serve -- ep03` scratch build for the browser checks below. Follow `docs/PLAYTEST.md`, rebuild after edits and close the browser and server after each session. Use `npm test -- ep03` followed by the relevant test paths for focused checks.

## 1. Sprint, cover and collapse

- [x] 1.1 Update the lead and banter in `stairwellChase.ts` per D1. Test that a distant Giles cannot trigger failure, a paused Tomas still controls Deck 4 and repeated turns do not break the route in `stairwellChase.test.ts`. Check a sprint and a slow player from `stairwell_climb` for stalls or sliding.
- [x] 1.2 Add the landing and charge conditions, target, single volley and interruption cleanup in the chase, wiring and session per D2. Test both arrival orders, fast crossings, no premature collapse, death retry and silent restore in the chase and wiring suites. Verify actual aimed fire, hit, rail catch, fall, silent body and torch check from `stairwell_climb` and `stairwell_top`.
- [x] 1.3 Remove the arrest cable and its solid in `deckNineLanding.ts` and `kit/stairwell.ts`. Keep the fixed and bending rails. Implement D2a's fall recovery. Test edge clearance, one failure, safe restart and no stale collapse effects. Walk down intact treads and off the gap from `stairwell_climb` and `stairwell_top` with physics on and off. Update the stairwell instructions in `docs/PLAYTEST.md`.

## 2. Retire the lower route and reconnect Deck 9

- [x] 2.1 Implement the migration table in checkpoint ordering, restart, save placement and session jump resolution. Register `skybridge_airlock` at the safe approach. Replace retired jump targets and clear obsolete flags before rebuilding objectives. Cover each legacy ID, unsafe position, silent title load, retry and later wing progress in `stairwellCheckpoints.test.ts` and Signals objective tests.
- [x] 2.2 Remove the hunt, grate, tank and reunion logic and their event, input, camera, audio and NPC hooks. Retain sanctuary and exit handling in the encounter and wiring. Replace obsolete encounter tests with early departure, cue cancellation, one live airlock save and Signals handoff coverage. Verify the session type-checks without lower-route events.
- [x] 2.3 Follow the grid and surface standards. Remove R01, lower anchors and references from the level, kit registration, map and jumps. Extract surviving garden helpers and retire both Rootworks pieces. Rebuild paving, soil, rails, collision and navigation per D3. Use `readLevel` in the forest and stairwell suites to check reachability, clearances and valid references. Inspect both approaches, the rim and former cutouts from `conservatory` on Low and High.
- [x] 2.4 Remove `cons_giles_walk_01`, its extra wait, the route exchange, the gardener actor, pose use, prompt, flags, both gardener lines and the post-blast exchange. Clean up unused dialogue, VO, pose, cast, recut and audio references after checking other consumers. Preserve shared assets and gallery history. Run dialogue, pose, audio sample plan and sequence checks. Inspect the empty shed, bench arrival, hails and early exit from `stairwell_top` and `conservatory_lift`.
- [x] 2.5 Replace garden goals with the bench and direct north exit, keep Giles following and verify the airlock-to-Signals marker without stale steps in the objective tests. Update the schematic, episode roadmap, `docs/episode-3-surface-relay.md` and garden playtest instructions. Walk straight through with markers off from `conservatory` and load `rootworks_filter` and `conservatory_clear` to confirm the documented route.

## 3. Telephone at Signals

- [x] 3.1 Stage the orange phone, animated receiver, duct, dent and falling dust at the B01 to E01 threshold per D4. Check the forward sightline and both actors' clearance at `skybridge_airlock`. Run the Signals wing level tests for door and route clearance.
- [x] 3.2 Wire the single approach, Giles's stop and release, captions, positional ring, music, travelling scrape and sudden silence. Follow `docs/audio-assets.md` and verify sample registration with the audio plan tests and `npm run audio:audit`. Review `skybridge_airlock` at walking and sprint speed, muted and with reduced effects. Document those checks in `docs/PLAYTEST.md`.
- [x] 3.3 Test missed-frame crossings, reversal, pause, interruption, disposal, immediate board use and checkpoint boundaries in the Signals set piece and wiring suites. From `signals`, verify the quiet damaged phone, intact Hydroponics warning and normal seven-call progression.

## 4. Follow the second threat to Hale

- [x] 4.1 Carry the scrape and metal deflection onto the bridge, remove burn evidence and preserve the skipped passage state. Check `skybridge` and `relay_door` with and without skipping. Run the bridge sequencing and restore tests and update the bridge playtest notes.
- [x] 4.2 Remove the charred actor, sounds, staging and dependencies from the relay. Implement D5's concealed impacts. Test dialogue completion, muted fallback, interlock, reset and disposal in `relayClimax.test.ts`. Verify Hale's panic, Mina's full answer, distinct panes, flood, buoy and ending from `relay_climax` and `relay_post_flood`. Document the new continuity in the episode notes and playtest guide.

## 5. Integration

- [x] 5.1 Run all touched test files and `npm run typecheck`. Walk a continuous private Episode 03 run from `stairwell_climb` through the flood, including a title reload at the airlock. Record whether the shot precedes the fall, the gap stays open, Giles accompanies Tomas, the phone triggers once and the Stalker remains dead.

## Workflow follow-up

- Before syncing, reconcile the overlapping grates and Hale booth deltas with this change. Retain unrelated work and historical records. Check the resulting capability purposes and remove superseded hunt, cable and returning-Stalker language.
