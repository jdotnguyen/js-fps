# Tasks

Work on the live files: `W1.json`, `W7.json` and several tests have uncommitted edits by other agents. Stage only this
change's hunks (memory note on the shared git index). Browser checks use your own `npm run playtest:serve` copy.

## 1. Smoke profile in the fog pass (design D1, D2)

- [x] 1.1 Add `profile` (`mist` | `smoke`), `bank`, `haze`, `startScale` and an opacity cap to the `fogVolume` schema in `src/data/types/level.ts` and to `FogVolumeSpec`; the defaults keep every existing volume (`R04`, `R08`, `W11`) unchanged; verify with `npm run typecheck` and the level-loading tests (`npm test -- src/data/levels/readLevel.test.ts`).
- [x] 1.2 Implement the smoke density profile, dark albedo and the per-volume opacity cap in the march shader in `src/render/volumetricFog.ts`; make `reset()` return to `startScale`; verify with a unit test that a smoke volume's density is highest under the ceiling and at `haze` below the bank, that a mist volume's density is unchanged, and that reset restores `startScale`.
- [x] 1.3 In the browser, add a provisional smoke volume to `W1` and check from the `W6` glass partition and the fire door window that the smoke stays inside the lobby, darkens the far wall above head height and shows no blocky edges against the mullions; record the screenshots.

## 2. Fire emitters light the smoke (design D3, D4)

- [x] 2.1 Add a fog emitter slot to `PieceBuilder` (position, colour, range, intensity over time) and have `Level.collectFogLights` add the emitters of shown props in visible rooms, fog pass only; verify with a test that a shown prop's emitter is collected, a hidden one is not, and no scene light is created.
- [x] 2.2 Give the `fire` prop an emitter at flame height that flickers on the flames' time base, and a dim one for `flames: false`; verify in `src/world/kit/fire.test.ts`.
- [x] 2.3 Add a test that `W1` while burning sends at most `MAX_FOG_LIGHTS` fog lights including the flashlight (design D4); verify it passes with the final layout from group 6.

## 3. Low-quality smoke layers (design D5)

- [x] 3.1 Build the stacked smoke-layer quads for each smoke volume, alpha following the volume's density scale and tint following the room's light, drawn only while volumetric quality is `off`, toggled on a quality switch without a rebuild; verify with a test of the toggle and the density follow, and in the browser by switching Low to High and back while looking into the burning lobby.

## 4. New flames and embers (design D6, D7, D8)

- [x] 4.1 Replace the flame `Points` in `src/world/kit/fire.ts` with Y-aligned billboard tongues and the procedural flame shader; keep the smoke, glow, roar and `flames: false` behaviour; update `src/world/kit/fire.test.ts` (tongue count scales with footprint, seed determinism, no flame mesh for `flames: false`) and verify it passes.
- [x] 4.2 Add the ember points (rise, curl, fade before the ceiling); verify in the fire test that a burning fire has embers and a smouldering one has none or few.
- [x] 4.3 Add the `id` param and the `fire:ignite { id, delay, grow }` event: dark for `delay`, then grows over `grow`; a shown fire without the event is at full; verify with a test of both paths.
- [x] 4.4 In the browser, walk round Episode 1's `R14e` fire and look at the lobby fires through glass: no round sprites, no card edge-on from any side or looking down from beside it; record screenshots; update the `level-kit` lines in `docs/` that describe the fire prop, if any, and verify they match the new params.

## 5. The `charred` prop flag (design D9)

- [x] 5.1 Add top-level `charred` to the prop schema and remap a built prop's materials before static merging, cached per source material; screens, signs and lamps become dead black glass and display ticks stop; collision is unchanged; verify with tests that a charred `sofa` keeps its colliders and has only charred materials, a charred `console_bank` has no emissive or canvas material, and an unflagged prop's materials are untouched (no shared material mutated).
- [x] 5.2 Check in the browser a charred sofa, bench, console and vending machine under the lobby's brown light; adjust the kept value so shapes still read.

## 6. Rebuild the lobby (design D10, D8, D2)

- [x] 6.1 Rebuild `W1.json`: the desk with console, wall screens and sign on the north wall; gates and metal detector from `D_W0_W1`; the waiting area in the south-west; the drag-trail decals along the route; `wing_fire_core` at the desk. Intact props `hiddenWhen: "act_jay"`, charred copies `shownWhen: "act_jay"`; burning `fire` props with ids on the desk, bin, sofa and bench, `shownWhen: "wing_fire"`, `hiddenWhen: "act_jay"`; scorch and smoulder kept by flag; the smoke volume with `startScale: 0`. Verify with `npm test -- src/world/researchWing.test.ts src/world/wingBreach.test.ts src/world/wingJayPass.test.ts`, updated so they still pin fires only in `W1`, scorch by `wing_fire`, smoulder only in Jay's act, and add checks that the route from `D_W0_W1` to `D_W1_W2` is clear at 1.4 m and that every burning fire stands on a fuel prop.
- [x] 6.2 In `wing_breach.json`, emit the `fire:ignite` events in the ignition step (desk 0 s, bin about 1.5 s, sofa about 3 s, bench about 5 s) and fade `W1`'s smoke 0 to 1 over 20 s; in `wing_breach_restore`, after `wing_fire`, set the smoke to 1 at once; verify with the `wingBreach` sequence tests (ignition order, restore density) and the `cp_wing_fire` load in the browser.
- [x] 6.3 In Jay's act restore, set `W1`'s smoke to about 0.2 at once; verify with a `wingJayPass` test and the `jay_lobby` jump in the browser (charred furniture, haze, route clear, fire door jammed).
- [x] 6.4 Browser pass for all three states: the intact lobby through the open door before the fire, the burst and the smoke building through the fire door window, the packed smoke from `W6` and from `W7` during Heins's call (`josh_comms` jump), and Jay's burnt lobby; tune bank, haze, colour and fire sizes; record screenshots.
- [x] 6.5 Update the lobby and fire descriptions for `wing_lobby`, `wing_fire`, `josh_comms` and `jay_lobby` in `docs/PLAYTEST.md` and verify each still matches what the jump shows.

## 7. Screens over Heins's console in `W7` (design D11)

- [x] 7.1 Add a `cctv_wall` to `W7.json` above the rail-comms console, clear of the clock and the beacon, labelled with wing cameras, its `R16` tiles on static; verify with a `researchWing` test (the wall is over the console and does not overlap the clock or beacon) and in the browser during the `josh_comms` scene with Heins at the desk.

## 8. Integration and performance

- [x] 8.1 Measure the 1% low at High with the lobby burning in view from `W6` and `W7` (`?slot=scratch&memprobe` where useful) against the `render-quality` 30 fps floor; record the numbers; if it fails, lower the smoke's march steps or the tongue count and measure again.
- [x] 8.2 Run `npm run typecheck` and `npm test` and verify both pass.
- [x] 8.3 Skipped (not built; the live lobby feed is left for a later change). Stretch (design D12), only if 8.1 leaves headroom: a live lobby feed on a `W7` `security_monitor`, on with the call and off when Heins leaves, with its requirement added to the `research-wing` delta; measure 8.1 again with it on. Skip it otherwise and say so.

## Workflow follow-up

- Archive the change once reviewed, reconciling `research-wing` with `ep02-keeper-and-track-escape` if that one archives first.
