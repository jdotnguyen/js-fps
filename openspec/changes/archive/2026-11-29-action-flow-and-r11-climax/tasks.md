# Tasks

## 1. Releasable Rapier Physics Vents & Wall Service Panels

- [x] 1.1 Extend `PhysicsProps` (`src/physics/interaction.ts`) and `Level` prop wiring (`src/world/level.ts`) to support latched loose bodies (`latched: true`) that remain flush in their frame until released with a linear impulse and off-center spin, emitting `metal` `ImpactAudio` on collisions, remaining pushable by `PlayerPusher`, never entering `CollisionWorld` or navmesh, and snapping silently to an authored/settled floor pose on `instant: true`; add headless Rapier tests covering release, `?physics=off` fallback, and silent instant restore (`npm test -- src/physics/interaction.test.ts`).
- [x] 1.2 Upgrade `ceiling_vent` and add a matching recessed `wall_vent` kit piece in `src/world/kit/slice.ts` (real recessed dark duct housing + latched heavy louvered panel) wired to `ventGrate:set` and `PhysicsProps.release`, with ballistic `?physics=off` fallback and silent `instant` floor settlement; verify with unit tests (`npm test -- src/world/kit/ceilingVent.test.ts`).

## 2. R06 Entry Threshold Ceiling-Grate Claw Ambush

- [x] 2.1 Add the `playerDamage` sequence action (`{ amount, minHp?, source? }`) in `src/script/actions.ts`, `src/script/host.ts`, and `src/script/gameHost.ts` so scripted swipes deal real damage feedback while respecting a non-lethal `minHp` floor; add unit tests in `src/script/action.test.ts` verifying non-lethal clamping and normal damage behavior (`npm test -- src/script/action.test.ts`).
- [x] 2.2 Add `src/world/setpieces/r06CeilingClaw.ts` (registered in `src/world/setpieces/index.ts`, keeping `src/world/level.ts` room-agnostic) for the ceiling duct claw lunge/swipe/retract animation and sparks, place the recessed `ruptured_duct` + `ceiling_vent` (`r06_entry_vent`) over the `D_R05_R06` entry lane in `src/data/levels/slice01/rooms/R06.json`, wire `r06_threshold_ambush` on `trigger:r06_enter` in `src/data/sequences/action_contact.json` (zero `playerControl` lock, `playerDamage { amount: 18, minHp: 15 }`) plus post-ambush vent restore in `src/data/sequences/action_restore.json`, and verify `R05` stays enemy-free and `R06` passes layout/sequence tests (`npm test -- src/world/labWing.test.ts src/script/action.test.ts`).

## 3. R10 Ambush Lock Relaxation & Valve Pacing

- [x] 3.1 Update `r10_ambush` in `src/data/sequences/action_tunnel.json` to keep `weapons: true`, allow `move: "slow"` and clamped look after the initial `0.35 s` whip-round to `r10_porthole`, and reset `playerControl` / clear `playerFrame` immediately at the door slam and forearm sever (~2.4 s earlier); tighten `valve_turn`'s initial silent hold on the wheel from `3.0 s` to `1.6 s`, and update/verify sequence tests (`npm test -- src/script/action.test.ts`).

## 4. R11 Power Bay 3-Phase Physical Climax & Bulkhead Rusher Breach

- [x] 4.1 Add recessed ceiling ducts (`r11_vent_ne`, `r11_vent_sw`) and wall service alcove panel (`r11_alcove_se`) plus Phase 1–2 spawn points (`r11_wave_1a`, `r11_wave_1b`, `r11_wave_2`) to `src/data/levels/slice01/rooms/R11.json`, and add the Phase 3 `rusher` spawn point (`r13d_bulkhead_rusher`, `variant: "rusher"`, `group: "r11_wave_3"`, `active: false`) on the `R13d` side of `D_R13d_R11` in `src/data/levels/slice01/rooms/R13d.json`, preserving `>= 1.2 m` aisle clearance; verify with level geometry tests (`npm test -- src/world/slice01.test.ts`).
- [x] 4.2 Update `r11_power_bay` in `src/data/sequences/action_climax.json` to gate Breaker 2 on `waitGroup(r11_wave_1a/b)`, Breaker 3 on `waitGroup(r11_wave_2)`, and `cp_r11_powered` / `r11:walk_to_train` on `waitGroup(r11_wave_3)` after blasting each physical vent/panel and spawning the `rusher` through the opening `D_R13d_R11` bulkhead; update `src/data/sequences/action_restore.json` to restore `r11_vent_ne`, `r11_vent_sw`, and `r11_alcove_se` to `fallen instant` on post-power saves, keep `r11_power_cascade` working for `?debug&jump=r11`, and update/verify sequence tests (`npm test -- src/script/action.test.ts`).

## 5. Integration & Browser Verification

- [x] 5.1 Run `npm run typecheck` and affected tests (`npm test -- src/physics/interaction.test.ts src/world/kit/ceilingVent.test.ts src/world/labWing.test.ts src/script/action.test.ts src/world/slice01.test.ts`) and verify all pass.
- [x] 5.2 Playtest in a private browser session (`npm run playtest:serve` with `?debug&slot=scratch`) across `?jump=r05` (`R06` entry grate blast + claw swipe + `cover_me` grate physics), `?jump=r10_flood` (relaxed `r10_ambush` weapon/control freedom), and `?jump=r11` (all 3 breaker phases, physical grate/panel break-ins, `D_R13d_R11` bulkhead `rusher` breach, and clean `r11:walk_to_train` handoff), then stop the private server.
