# Tasks

## 1. Spine lights

- [x] 1.1 `W2.json`: the five cool ceiling lights to `#ffd9ac`, intensities kept (D1)
- [x] 1.2 `W2.json`: two slotted `pendant_light` props in front of the vault doors and their warm shadowed lights `spine_l_kerrigan`, `spine_l_pruitt` (D2)
- [x] 1.3 Headless screenshots of the guards at their posts (`?jump` to the vaults) and of the spine

## 2. Pruitt's thump

- [x] 2.1 `wing_breach.json`: the scream beat as a parallel; `juggernautStep` non-positional at gain 3.2, 3.3 s after the line starts (D3)

## 3. The carts roar

- [x] 3.1 `wing_breach.json`: `carts` roar non-positional at gain 4.8 and a 0.22 / 0.9 s camera shake (D4)
- [x] 3.2 Browser check: log the roar's and the thump's playback (gain, position) at the `carts` and `alarm` beats

## 4. Checks

- [x] 4.1 Run `wingBreach.test.ts` and the touched level tests; `npm run typecheck`

## Verification notes

- Screenshots (headless, `josh_vaults`): every spine light warm, both guards in their lamp's pool.
- Browser log, `wing_breach_alarm` from `radio`: `wing_pruitt_scream` started at 16.04 s, `juggernautStep` (gain 3.2,
  no position) at 19.34 s (3.30 s in), the line ended at 19.47 s.
- Browser log, `josh_breach`: on the `carts` beat `r16MonsterRoarBlackout` played at gain 4.8 with no position, the
  context running and the sample loaded (no "not ready" warning).
