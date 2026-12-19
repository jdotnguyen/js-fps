# Tasks

## 1. Establish the two visits

- [x] 1.1 On a private `npm run playtest:serve -- ep01` scratch copy, capture the slice01 New Game briefing and `&jump=drop` return before edits. Record normal FOV, eye position, bearing, tier and a shared aisle view in this change’s `playtest.md`. Include the silent threshold and the back route to R05. Rebuild the private copy after edits.
- [x] 1.2 Stage Heins, Giles and Okafor against the lowered blinds in `briefing_gallery`. Check stance, listener turns and releases in the cast motion sandbox and at the med-check and pump lines in New Game. Document Grab a Wall in `docs/PLAYTEST.md`, including Hale’s screen, walking out and skipping mid-exchange.
- [x] 1.3 Cover cancellation of temporary briefing targets on skip and reload in the existing briefing harness. Run `npm test -- ep01 src/script/briefing.test.ts src/script/quiet.test.ts`. Check normal completion and `cp_briefing` agree on objectives, door and available squad.
- [x] 1.4 Adjust the paired sightlines using R03 blocking, lounge detail and existing light slots as needed. Extend The Blinds Are Up in PLAYTEST. Compare New Game with `&jump=drop` at the recorded bearing, checking the lamp, blind surround, silent arm hold and clear cart route. Run `npm test -- ep01 src/world/slice01Gallery.test.ts` for clearance and light budgets.

## 2. The Other Side

- [x] 2.1 Stage Okafor’s interruptible side approach, gaze, lean and recoil on the existing kill beats. Check motion in the cast motion sandbox and `&jump=drop` with Jay at the centre and occupying the doctor’s approach. Verify there is no forced turn, snap, wait or obstruction of the handoff to Heins.
- [x] 2.2 Connect Voss’s existing projected palm contacts to a bounded Lab B pane effect. Add local breath and two refreshable wet impressions. Cover pane selection, contact bounds, reset and disposal in focused tests beside the affected modules. Run them with `npm test -- ep01 src/ai/npcKills.test.ts src/ai/labBSealed.test.ts`.
- [x] 2.3 Add The Other Side to PLAYTEST and capture `&jump=drop` from beside Okafor. Check Voss’s eyes, hand contact, fading breath, clear chest, existing four impacts, intercom and sealed audio from centre and side views. Repeat with the squad far behind and Jay looking away.

## 3. The Glass Holds

- [x] 3.1 Report paired wrist contacts at each actual blow without changing the flurry event or sound mix. Test the distinction between flurry starts and landings, no contacts during instant restore, and isolation from other glass encounters in `npm test -- ep01 src/ai/npcKills.test.ts src/ai/labBRun.test.ts src/ai/labBSealed.test.ts`.
- [x] 3.2 Drive short droplet trails from the paired contacts and stop them at blackout. Test bounded reuse across repeated bursts and cleanup on reset and disposal in the pane effect tests. Run the focused file with `npm test -- ep01` followed by its path.
- [x] 3.3 Document The Glass Holds in PLAYTEST. Capture the centre and both side bays with `&jump=drop` on Low and High. Review real-time sound and slow playback for wrist alignment, upright blades, mist, lamp visibility, an intact pane, clear sightlines and complete darkness at lights-out. Repeat with audio muted to check visual independence.

## 4. Above Us

- [x] 4.1 Cue Giles’s upward tracking and Okafor’s low gaze from the existing escape sequence. Release both before Heins takes the glass. Check in the cast motion sandbox and `&jump=drop` that the reactions carry through light return, the grate is legible, and the duct sounds travel towards R05.
- [x] 4.2 Rebuild the settled impressions silently from the instant aftermath path. Cover repeated restore, legacy flags, death before completion, removal of transient targets and a fresh start. Run the pane tests and `npm test -- ep01 src/script/quiet.test.ts src/ai/labBRun.test.ts`.
- [x] 4.3 Add Above Us to PLAYTEST. Compare the live `&jump=drop` ending with `cp_drop` and a later slice01 save. Check the body, cart, prints and open vent together, then the squad following through to R05. Verify no repeated sound or escape, and the existing pistol draw and return of control on a live run.

## 5. Review the complete walk

- [x] 5.1 Play from New Game through the rounds and drop without a jump. Compare with a second run skipping the briefing and a pre-drop reload. Check the Commons transition, seal with both companions inside, existing objectives and checkpoint, freedom to look away and absence of new first-person hands or arms.
- [x] 5.2 Place all five normal-FOV captures alongside the paintings in `playtest.md`, with a real-time clip including sound from plea to escape. Include the normal armed view as well as any clean comparison. Record differences and results for both quality tiers, then stop the private server.
- [x] 5.3 Run all affected test files, `npm run typecheck` and `openspec validate ep01-observation-gallery-and-the-drop --strict`. Record results and remaining issues with the captures.
