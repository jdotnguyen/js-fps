## 1. Cold open (note 1)

- [x] 1.1 Add `stretch` to `scripts/cold-open-bake.ts` and set Episode 2's to 0.8 (D1)
- [x] 1.2 Re-bake Episode 2's call and `coldOpenCall.json`; update the bake's docs in `docs/voice-casting-standard.md` §5

## 2. New sounds (notes 15, 16)

- [x] 2.1 Add `wingLobbyExplosion` and `freightHoistLurch` to the ambience generator's manifest and generate them with ElevenLabs
- [x] 2.2 Register them in `src/audio/sounds/wing.ts` and `src/audio/sounds/freight.ts`

## 3. VO (notes 14, 19, 21)

- [x] 3.1 Add `wing_heins_override` to `dialogue/wing_breach.json`; `wing_heins_wait`, `wing_josh_wait`, `wing_heins_radio_close`, `wing_heins_radio_open` to `dialogue/wing_death.json`; `secroom_heins_05` to `dialogue/security_room.json`
- [x] 3.2 Remove `wing_heins_split_02`, `wing_josh_split` and `wing_cut_jay_01` from the dialogue files
- [x] 3.3 Record the six new lines with `scripts/vo-generate.ts` on each speaker's pinned model and word-check them
- [x] 3.4 Update `docs/voice-casting-standard.md` (new lines, retired lines, `secroom_heins_04` in use again)

## 4. The breach and the lobby fire (notes 13, 14, 15)

- [x] 4.1 Cart throw: `r16MonsterRoarBlackout` from up the spine and louder impacts (D2)
- [x] 4.2 Heins's override call before the lab unlocks (D3)
- [x] 4.3 `DebrisBurst` effect with a unit test (lifetime, rest, dispose), wired to `fx:debris` in `session.ts`; skipped emits draw nothing (D4)
- [x] 4.4 The lobby fire's explosion, shake, debris and sparks before the seal (D4)

## 5. Freight Cutscene 2 (note 16)

- [x] 5.1 The hoist's lurch and the Stalker's roar at `R_HOIST` (D5)

## 6. Comms post, R16c and the cut-off (notes 19, 20)

- [x] 6.1 Replace the orders with the wait-for-my-call lines and the two radio calls before the unlock (D6); retitle `obj_wing_dispatch`
- [x] 6.2 Tighten `wing_josh_death` (D7)
- [x] 6.3 Remove Jay's shout and quicken the cut-off (D8)
- [x] 6.4 Update `src/world/wingDeath.test.ts` and any other test pinning these beats

## 7. Security Room hails (note 21)

- [x] 7.1 Cue `secroom_heins_05` and `secroom_heins_04` in the prelude, lengthening the opening move by whole bars only if needed (D9)

## 8. Verify

- [x] 8.1 `npm run typecheck`, the touched tests, `npm run audio:audit`
- [x] 8.2 Headless playtest jumps: the lobby fire (explosion, debris out of the doorway, seal) and the freight reveal (hoist lurch, roar) seen in the browser; the comms post jump loads and runs the new scene (its full order, the breach call, R16c and the ending are covered by the headless sequence and scene tests, the software renderer being about 10x slow)
