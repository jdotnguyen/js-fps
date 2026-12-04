# Tasks

## 1. Kit: fallen bookshelf, folder look, bloodied glass door

- [x] 1.1 Add `fallen` and `seed` to `bookshelf` in `src/world/kit/slice.ts` (design D2): lying on its back in front of its wall, a third of the books left in it, the rest spilled within 1 m, one 0.4 m-high solid; update the kit's doc comment; add a test that a fallen shelf's solids top out at 0.4 m and that two placements with one `seed` build the same shelf; put the test in a new `src/world/kit/bookshelf.test.ts` and verify with `npm test -- src/world/kit/bookshelf.test.ts`
- [x] 1.2 Add the `folder` look to `document` in `src/world/kit/documents.ts` (design D3) and list it in the module comment; extend `src/world/kit/documents.test.ts` so a `folder` builds meshes and an interact box opening its `doc`; verify with `npm test -- src/world/kit/documents.test.ts`
- [x] 1.3 Add the `blood` / `bloodSeed` / `swapUnseen` door params (design D1): blood planes on each `glass_slide` leaf in `buildDoor`, gated in `Level.buildDoor` like a `shownWhen` prop; validate the param in `src/data/types/level.ts` (a `blood` param on a non-glass door fails loading); add tests that the planes move with `setOpen` and show only with the flag; verify with `npm test -- src/world/kit/doors.test.ts src/data/levels/readLevel.test.ts`
- [x] 1.4 Note the fallen shelf and bloodied door in `docs/surface-dressing-standard.md` where it lists gated aftermath dressing, and verify `npm run typecheck` passes

## 2. The offices' dressing

- [x] 2.1 In `W4.json`, place the upright and fallen bookshelf at about (94.0, 73.55) with one `seed` (design D2), plus a no-`doc` `papers` spread and loose `sheet`s round the fallen one (`shownWhen: "wing_office_dead"`, `swapUnseen`); verify `researchWing.test.ts` still loads the level and add a check that both placements exist with opposite gates
- [x] 2.2 Give `D_W2_W4` in `doors.json` the `blood` params, and add the frame and threshold `blood_decal`s in `W2.json` and `W4.json` (design D1); add a `wingOffice.test.ts` check that the door carries `blood: "wing_office_dead"`; verify with `npm test -- src/world/wingOffice.test.ts`
- [x] 2.3 Replace the south-east desk in `W4.json` with the `console_bank` and its `screen` document `wing_tokyo_uplink` (design D5); verify with a test that the document prop exists and resolves to a page

## 3. The archive pages and the objective

- [x] 3.1 Add `wing_vault_transfers`, `wing_core_segregation`, `wing_b47_acquisition` and `wing_tokyo_uplink` to `src/data/episodes/ep02/documents.json` with the D4 wording, and the three `folder` props in `W4.json` among the spill, `shownWhen: "act_jay"`; verify every new document id has a prop and loads (`npm test -- src/data/levels/readLevel.test.ts`)
- [x] 3.2 Add `opt_wing_archives` to `objectives.json` and `wing_jay_archives` to `dialogue/wing_jay_pass.json` (design D6, D8); verify the objectives validator and dialogue loader pass (`npm test -- src/world/wingJayPass.test.ts`)
- [x] 3.3 Add the `wing_jay_spine` and three `wing_jay_archive_*` sequences to `sequences/wing_jay_pass.json` (design D6); in `wingJayPass.test.ts` assert: entering `W2` in Jay's act starts the objective once and in Josh's act never; reading the three folders in any order completes it, says the line once and takes `cp_wing_jay_archives`; reading two does not
- [x] 3.4 Update `src/app/session.ts` lists and the `jay_vaults` / `jay_dock` jumps (design D7); add tests that `jump=jay_vaults` leaves the objective active with no folder read and that a jump clears `wing_jay_archives`; verify with `npm test -- src/world/wingJayPass.test.ts src/world/researchWing.test.ts`
- [x] 3.5 Generate the `wing_jay_archives` VO by `docs/voice-casting-standard.md` into `public/assets/vo/` and set its `audio`, or leave `audio: null` if the user defers it (design open question); record any attribution in `CREDITS.md` and `credits.json` and verify the credits test passes

## 4. Docs and playtest

- [x] 4.1 Add a dated amendment to `docs/characters.md` for the earlier sites (Kessler Deep, Anvil, Meridian), C-04, Project B-47 and the Tokyo uplink, marked Proposed where the wording is; add `jay_vaults` notes for the offices to `docs/PLAYTEST.md` if it lists Jay's pass checks
- [x] 4.2 Playtest with `npm run playtest:serve` at `?level=research_wing&debug&slot=scratch`: `jump=josh_spine` (shelf standing, door clean, console readable), `jump=josh_trails` (door bloodied from the spine, shelf fallen through the glass), `jump=jay_vaults` (door slides open with its blood, walk round the shelf, read the three folders, line and checkpoint), then reload `cp_wing_jay_archives`; capture screenshots and stop the server
- [x] 4.3 Run `npm run typecheck` and `npm test`, and confirm `slice01` files are unchanged (`git diff --stat src/data/episodes/ep01` shows nothing from this change)

## Workflow follow-up

- Archive the change once the user has reviewed the D4 wording and the playtest.

> Done 2026-12-04, playtested by the user. Changed after the playtest (design D1 amendment): the door ships with clean
> glass and its spatter on the jambs, the folders lie together in front of the spill under the objective's marker and
> glow orange, the uplink console moved clear of the pilaster, and the office talk stays silent after the breach. Full
> `npm test`: the failures left are other work in progress (`data/items.json` `track_maint_pass`, R08 cart physics,
> credits, slice01, R16c), none in this change's files.
