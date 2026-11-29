# Proposal

## Why

The action half currently has passive gaps and overly rigid input locks: stepping into `R06` after `contact` has an 8 m dead stretch, `R10`'s door-pry ambush strips weapons and freezes control for nearly 6 seconds (including 2.4 s after the danger ends), and `R11 Power Bay` plays a passive 10-second lights-on cutscene with zero combat despite having three generator phases and three ammo caches. Upgrading breakable vents and service panels to real Rapier rigid-body physics, adding a physical ceiling-grate claw ambush at `R06`'s entry, relaxing `R10`'s ambush lock, and turning `R11 Power Bay` into a 3-phase wave-gated climax capped by a `rusher` bulkhead breach makes the action half feel physical, tense, and earned.

## What Changes

- **Upgrade breakable grates and service panels to real Rapier physics.** Extend `ceiling_vent` and add a matching recessed `wall_vent` / service-alcove panel kit piece so grates start latched flush over a real recessed dark duct cavity and, when `ventState` fires `'fallen'`, release into `PhysicsProps` as loose Rapier rigid bodies blasted outward/downward with linear and angular impulse, sparks/dust, real metal `ImpactAudio` clatter, and `PlayerPusher` underfoot kickability (with clean ballistic fallback when `?physics=off` and silent settled pose on `instant: true`).
- **Add a physical ceiling-grate claw ambush at `R06`'s entry (`trig_r06_enter`).** Place a recessed `ruptured_duct` + `ceiling_vent` (`r06_entry_vent`) over the `D_R05_R06` threshold inside `R06`. Stepping through after `contact_done` blasts the grate loose via Rapier and lunges a clawed mutant arm straight out of the dark duct (`src/world/setpieces/r06CeilingClaw.ts`), dealing non-lethal swipe damage (clamped to `>= 15 HP`) with camera jolt and shriek before yanking back up — with zero player input lock, while keeping `R05` enemy-free and `cover_me`'s single-creature legs lesson intact.
- **Relax `R10`'s ambush control lock and trim dead wait.** In `r10_ambush`, keep weapons enabled so Jay can fire at the prying blade arms, replace the hard full-body freeze with slow movement and clamped look after the initial whip-round, and return full control immediately when the door slams and shears off the forearms (~2.4 s earlier). In `valve_turn`, tighten the 3.0 s silent hold on the wheel to ~1.6 s while keeping all required flood-cutscene beats intact.
- **Turn `R11 Power Bay` into a 3-phase physical climax with a `rusher` bulkhead breach.** Tie three wave-gated (`waitGroup`) combat phases directly to Giles's three breaker banks (`r11_bank_1a/b`, `2a/b`, `3a/b`), backed by physical ceiling-duct and wall-alcove panel break-ins (`r11_vent_ne`, `r11_vent_sw`, `r11_alcove_se`). When Phase 3 floods the bay with light and heavy bulkhead `D_R13d_R11` grinds open (3.4 s), spawn a `rusher` (from change `add-rusher-monster`) on the `R13d` side to burst straight through the parting doorway.
- **Dependency:** Requires change `add-rusher-monster` to land first for the Phase 3 `rusher` variant.
- **Out of scope:** `R16` arrival terminal finale framing and `R16b` corpse-bug rework (shelved for a separate change).

## Capabilities

### New Capabilities

### Modified Capabilities
- `physical-interaction`: Releasable vent grates and service-alcove panels launch as loose Rapier rigid bodies with metal impact clatter when blasted open, fall back cleanly when physics is off, and snap silently on skip/restore.
- `lab-wing`: `R06` gains a recessed entry-threshold duct and non-lethal ceiling-claw ambush triggered on entering from `R05` (`trig_r06_enter`) without locking player controls or adding a combat enemy to `R05`.
- `flooded-tunnel`: `r10_ambush` keeps weapons available, relaxes movement/look restrictions during the pry, and returns full control at the door slam/sever rather than holding control through the aftermath line.
- `transit-wing`: `R11 Power Bay` hosts a 3-phase wave-gated generator holdout with physical vent/panel break-ins and a Phase 3 `rusher` breach through the opening `D_R13d_R11` bulkhead before the squad walks to the train.

## Impact

- Code: `src/physics/interaction.ts` (releasable/latched loose bodies + `release`), `src/world/kit/slice.ts` (`ceiling_vent` Rapier release + new recessed `wall_vent` kit), `src/world/setpieces/r06CeilingClaw.ts` + `src/world/setpieces/index.ts`, `src/script/actions.ts` / `host.ts` / `gameHost.ts` (`playerDamage` with `minHp` floor, setpiece trigger hook if needed).
- Data: `src/data/levels/slice01/rooms/R06.json`, `R11.json`, `R13d.json`, `src/data/sequences/action_contact.json`, `action_tunnel.json`, `action_climax.json`, `action_restore.json`.
- Tests: `src/world/kit/ceilingVent.test.ts`, `src/physics/interaction.test.ts` (or new vent-physics test), `src/world/labWing.test.ts`, `src/script/action.test.ts`, `src/world/slice01.test.ts`.
