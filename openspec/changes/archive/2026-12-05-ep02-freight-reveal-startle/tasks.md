# Tasks

| Group | Model, effort |
|---|---|
| 1–4 | Sonnet, medium |

Run only the test files touched (`npm test -- <file>`). The browser check uses your own `npm run playtest:serve` with
`?level=research_wing&debug&slot=scratch` and a `freight_*` jump (`docs/PLAYTEST.md`). The working tree carries other
sessions' uncommitted edits: commit only this change's hunks (memory: shared git index).

## 1. The PA out, the lines sooner (D1, D5)

- [x] 1.1 Remove `pa_freight_partial` from `src/data/episodes/ep02/dialogue/freight_storage.json` and from
  `freight_storage_cutscene2`. Delete `public/assets/vo/pa_freight_partial.mp3`. Tighten the sequence to: wait 0.3 s,
  `freight_josh_unseen_01` (wait), crouch hint, wait 0.4 s, `freight_josh_release_01`. Update the comments in
  `freightStorage.ts` that mention the PA after the reveal.
- [x] 1.2 Update `src/world/setpieces/freight/freightStorage.test.ts`: no `pa_freight_partial` is spoken in the reveal,
  `freight_josh_unseen_01` comes before `freight_josh_release_01`, and both follow Josh's freedom. Check that no other
  test or doc lists the retired line (`grep -rn pa_freight_partial`).

## 2. The startle beat (D2)

- [x] 2.1 Add the `R_SHUTTERS_UP` beat emitting `freight:startle` (typed in the set piece's event map), and the
  `freight_storage_startle` sequence that says `freight_josh_startle_01` (`wait: false`).
- [x] 2.2 Test: `freight:startle` fires once, at shutters-up (after the hit, before `winchClunk`). The startle line is
  spoken then, before the hoist starts. A restore to `power_restored` or later emits no startle.

## 3. The jolt (D3)

- [x] 3.1 Add the `startle` motion and `HitFlinch.startle(reducedMotion)`, `Player.startle()`, and the session listener
  on `freight:startle`. Test in the flinch tests: the view moves (pitch up, push back), the aim never moves, it settles
  within 0.5 s, and reduced motion gives the `REDUCED` share.

## 4. VO (D4)

- [x] 4.1 Add the `freight_josh_startle_01` line (text, emote, direction, `local`, `story`, `minDuration` ≈ 1.0). Record it
  with `node --experimental-strip-types scripts/vo-generate.ts --ids freight_josh_startle_01 --apply`. Listen to it: it
  must be stifled and no longer than about 1.4 s (re-cut in `scripts/vo-recuts.json` if needed). Run
  `scripts/vo-check.ts freight_josh_startle_01`.
- [x] 4.2 Update Josh's row in `docs/voice-casting-standard.md`: the line was recorded on its date, and
  `pa_freight_partial` was retired. Note the retired PA clip in the PA row too, if that row lists its clips.

## 5. Integration

- [x] 5.1 Run `npm run typecheck` and the touched tests (`freightStorage.test.ts`, the flinch tests, the dialogue/VO
  content tests).
- [x] 5.2 Browser check: pull `01 RESTORE POWER`. When the shutters are fully up, the view jolts back and Josh gasps the
  line; the aim settles where it was; no PA plays; once free, "...It didn't see me." then "Power's on..." follow at once.
  Repeat with reduced motion on. Screenshot the jolt to the scratchpad.
- [x] 5.3 `openspec validate ep02-freight-reveal-startle --strict`.
