# Design

## Context

[By Lunch](script.md) is an earlier visit to familiar rooms. The [Surface Relay handoff](../../../../docs/episode-3-surface-relay.md) already identifies the common entrances. Today `ep03/episode.json` starts `stairwell` with `main_stairwell` as its New Game cinematic. Campaign Continue omits that film and starts at the investigation. That would skip Mina entirely. Episode 1’s Commons departures remove diners, not the Admin cast. Jay can collect the card first, second or last.

The [Episode 2 vault register](../../../../src/data/episodes/ep02/documents.json), [waiting sheet and override audit](../../../../src/data/episodes/ep03/documents.json), [surface receipt](../../../../src/data/episodes/ep04/cinematic/surface_packets.json) and [South Line handoff](../../../../docs/ep05-story.md) constrain the order. The current audit ends Hale’s Tokyo call one minute after line 07. Tomas needs time to reach the Exchange, treat Mina, survive the outage and reach Hale while the call is live.

## Goals / Non-Goals

**Goals.** Let the player recognise people, places and objects twice. Keep each visit independently loadable, including Episode 3 on its own. Keep the consequences of the morning legible even to someone who missed an optional conversation.

**Non-goals.** No change to Jay’s errand order, usable exits, combat, Episode 4 power puzzle, the outcomes for Elias and Hale or Mina’s later fate. No cross-slot reconstruction of how a particular player walked through Episode 1. No replay of the injury, the private lift ride or the evidence collection. Preserve quiet in the garden.

## Decisions

### D1 · One episode, two level visits

Use a new episode-owned `mina_morning` level for Admin through the gallery threshold. Keep `stairwell` intact as Tomas’s level. A second full station embedded inside the running stairwell would duplicate its active actors, timers, lights and memory. Load one visit at a time, with shared physical definitions and independent local room ids. Use the working lift ride to bound visibility between the lower and upper clusters.

Make `mina_morning` the manifest start. Declare `stairwell` as an additional level of the same episode and `main_stairwell` as the film on this transition. Remove the immediate opening declaration from Episode 3. Keep the explicit skybridge art shot and the single `episodeCard` in `stairwell_opening.json`. Update the New Game description to introduce the two leads without giving away the door. Suggested copy follows.

> Mina Castell opens the Director’s office upstairs. Eight decks below, Dr. Okafor and Giles need a way to the surface relay.

Extend the existing manifest validation and `episodeOfLevel` lookup to cover both levels uniquely. Load a saved visit by its saved level. Resolve scoped defaults from the manifest instead of the first directory in `scripts/episodeScope.ts`. Retain direct `?level=stairwell` jumps and sandbox access. Use `src/world/episodes/ep03.ts` and `src/app/episodes/ep03/` for visit-specific session hooks. Keep the loader’s level transition generic and put no Mina logic in shared session code.

### D2 · A change of viewpoint, once

| Entry | First live state | Next transition |
| --- | --- | --- |
| Episode 3 New Game | Meridian and FOUR MONTHS LATER, then Mina at reception | Acknowledgement → film → Tomas |
| Episode 2 roll Continue or end-save Continue | Mina at reception with the same slot and difficulty | Same transition |
| Continue, manual load or restart within Mina’s visit | Saved stage and completed work | Film only on newly reaching the crossing’s end |
| Legacy Episode 3 save, Tomas checkpoint or direct stairwell URL | Existing Tomas state | No morning, automatic film or repeated card |
| Developer morning jump | Requested stage with prerequisites | Normal onward play, no opening on load |

The film moves into the story. Keeping it as the immediate opening would either play it before Mina or remove it on campaign Continue. Reuse the existing scene factory, renderer, preparation, skip and disposal lifecycle. Keep the normal opening-cinematic rules for Episode 2. When Mina acknowledges, fade to black, cancel her listeners, free her world, load the stairwell and prepare its film before releasing simulation. Keep the last valid bridge save until the new visit is ready. On load failure allow retry from that save. Do not persist a half-transition. A film error or its own fresh skip goes to the same desk. Release the previous held input between interactions. Do not add a whole-prologue skip to the mandatory playable route.

Preserve the cold open, 30–35 second film, original radio takes, caption settings, quiet desk, `cp_stairwell_start` and title once. No Episode 3 credit, completion, slot change or unlock at the perspective switch. Start the desk checkpoint only after the film is settled. Delegate title replay prevention to the existing episode-card mechanism.

### D3 · Reuse the station and show why the routes differ

Use [the shared location format](../../../../docs/modular-grid-standard.md#returning-to-a-location). Promote common shells, finishes, fixtures, lights, static collision and permanent dressing to `src/data/locations/thalassa/`. Give reused assemblies common prefabs or shared kit pieces. Register all required dependencies in each lazy entry. Local visits own named story changes, visibility, actors, interactive bindings, dialogue and door state. Use the normal powered office as the baseline and apply the later damage, casualties and outages only on the affected visits. Keep absent connections sealed to movement and sight. Preserve existing room and script identities.

| Travel order | Physical connection and visit differences |
| --- | --- |
| Admin | Share R14a reception, R14b open office, R14c Director’s office and R14d boardroom with Episode 1. Keep the security booth sightline and boundaries, including R14e if visible. Reference the existing Commons for the empty view. Maintain Episode 1’s seated Hale, folder, near-edge pass, coffee and badge scene. |
| New staff stair | A staff reader behind the open office gives Mina access to a one-deck rise to U06. Jay can see the closed entrance in Episode 1 and the sealed landing in Episode 4. Separate from U10’s failed Commons stair. Fit the rise and both thresholds to the 4 m grid, check headroom through both stacked shells and keep sightlines closed to omitted floors. |
| Upper Deck | U06 Crew Quarters → U04 Security Hall with a view of staffed U05 → U03 Muster → U16 Operations → U17 Rail Walkway → U18. Staff access works this morning. Episode 4 keeps its damage, access controls, return routes and failed door contact. Include only rooms and visible shell sections the visit needs. |
| Lift 01 | Share the car, panel, landings and olive bag with the later camera view. Enter on Deck 2, leave on Deck 9 at the shaft head by the Conservatory. The car returns empty of passengers and stalls between 3 and 2. Avoid implying the stairwell has already collapsed. |
| Deck 9 | C00 shaft head → C01 garden → B01 entry → E01 hall → E02 Exchange. E04 waiting room and E03 front office are separate branches from E02. Leave through E03 → B01 glass bridge → H01 threshold. Preserve the distinction between the gallery entrance and H02’s internal booth lock. Reuse the real switchboard and chairs without triggering Tomas’s calls, encounter, bench, phone scare or relay. |
| Arrival, a different approach | Add one signed, sealed pressure door and a short protected approach to the existing shared R16b concourse in Episodes 1 and 2, marked MAIN STAIRWELL · LIFT 01 · DECKS 1–9. Match its far end to S01’s pressure door. Stage the connection beyond the terminal exit, independent of the south Dispatch door. Jay cannot take it. Giles and Tomas go from R16a up the concourse steps and through it offscreen after the split. No playable detour through Dispatch for Mina. |

Use stable physical keys and local bindings rather than referencing another episode’s level files. Validate both the working and sealed states. Keep shared geometry independent of episode registrations. Avoid moving unique set pieces into the global bundle.

### D4 · Station time on 14 March

Treat these as story times. Cuts, travel and omitted conversation compress time. No stopwatch, real-time wait or failed rescue for exploring. Read the schedule in order even when restoring or interviewing out of order.

| Time | Event and constraint |
| --- | --- |
| 05:52 / 06:04 / 06:12 | Keep the research correspondence, Tokyo’s administrative hold and Josh’s descent clock. Mina’s half-past-six remark refers to a subsequent call. |
| Before 09:12 | Jay collects the card while Hale is present. Hale takes the case and leaves for Research. The manifest conversation allows a gap before the PA. The prologue shows one possible traversal. Jay’s pickup alone never clears the Commons. |
| 09:12 / 09:14 | Keep Hale’s vault sign-in and the observation room clearance. Episode 2’s “down at the vaults an hour this morning” conflicts with the available interval. Proposed small pickup for `wing_office_petrakis_case` below. Preserve the case and Jay’s subsequent discovery. |
| Around 09:15–09:20 | The senior-staff announcement marks all three completed errands in the depicted morning. Mina and Elias leave by the staff stair. Jay can take the final empty Commons walk. The PA and stage are authored locally, with no imported Episode 1 save. |
| 09:21 / 09:24 | Station Ops then Hydroponics are held. The lockdown alarm catches Mina exiting on Nine. The later incoming office call is local. |
| 09:26–09:39 | Holm 09:26, Ferreira 09:28, Oyelaran 09:31, Duval 09:33, Brandt 09:36 and Abara 09:39. Preserve Dive Bay 09:27, Priya’s Medbay packet 09:29, Galley 09:33 and Transit 09:38. The clipboard cut accounts for the first five arrivals. |
| Before 09:40 | Hale takes the separate one-person lift from Arrival to his front office on normal power after leaving Research. He can answer on his internal extension before he appears. Keep this transfer offscreen and leave the emergency battery unused. It explains his arrival without joining Mina’s lift ride. |
| 09:42 / 09:43 / 09:47 | Hale shuts the group out, then locks H02 from inside. Mina calls from outside, Elias tries the panel. The injured survivors retreat to the waiting room offscreen. Seven held packets are confirmed at 09:47. Leave the precise cause of Elias’s injuries uncertain. |
| 10:15 | The audit records the **completion** of Hale’s call after the 09:47 entry. This places the single live Tokyo exchange after the R16a radio overlap, the climb, Mina’s treatment and the return across the bridge. The Episode 1 post-credits scene looks ahead to this same conversation. Keep the existing alternate playback concept art historical. |

Proposed replacement for the timing phrase in the Research Offices, with the same speaker and intent.

> **Petrakis** — He was down at the vaults this morning. With a case. Since when does anyone sign a case in down there?

Use event order as the continuity rule. The [pacing review](verification.md#station-clock) supports retaining 10:15 as station time. Retain the seven original packet times across the board, audit, Episode 4 receipt and dialogue. A player cannot read a completed denial before hearing or skipping the call. Never delay the live scene to catch up with a clock.

### D5 · Playable interactions and continuity

Use a small, ordered story state with independent progress inside each stage. Keep a single owner of the current interaction, prompts and speaking turn. Make accepted actions idempotent. If a voice clip is missing use the normal subtitle duration. Walking out of earshot can end optional conversation without consuming the next required action. No task depends on catching a fleeting glance.

- **Desk and pass.** Present the two mugs early, time the physical set-down to Episode 1’s visitor exchange and track the single optional sip. Pass moves from envelope to desk to Jay. Keep his visit separate from the all-rounds PA. Use the manifest page turn as the discovery. Leave the drive and Elias’s condition unspoken.
- **Bag.** Elias carries one bag to the car. Reuse the propped bag model in the existing dark inspection corner. Once doors close, no retrieval objective. The lift camera later reveals exactly what was left. Leave the existing camera fault recovery intact.
- **Telephone.** Directory and keypad share the same extension data. Provide pointer, keyboard and controller operation, visible focus, digit correction, hang-up, retry, readable labels and captions for rings, static, engaged and lost lines. An invalid number or interrupted attempt leaves the prior successes intact. Operations and Security both precede the Director action. Mina enters his four digits automatically. Medbay stays optional after Duval’s request. No local call touches a held packet.
- **Register.** Use one structured six-row roster for arrivals, the progressive clipboard and the later readable `ep03_waiting_signin`, including M.C.’s footer. Preserve the existing printed sign-in registration in the world entry. The six arrivals plus the guard, Mina and Elias make nine. Keep the on-duty operator at the board outside this count. Hale leads the group and is excluded. Sign only people present. Record requested seats separately.
- **Door.** Interrupt the paperwork after the fifth entry when the player is free. Use the hall–Exchange boundary for the rescue, with the player inside the Exchange. Releasing early is safe. Commit the rescue once, keep the sill clear, and let Elias assist. Show a moving shadow only. Acknowledge at the gallery after the nine arrive. A blocked follower can recover off camera without teleporting through the visible group. Do not show the injury or replay 07.
- **Performance.** Retain Mina’s Despina voice and assistant body, Elias’s Zubenelgenubi and botanist2, and the rest of the established cast. Preserve Episode 1 Crew labels. Use shared recordings for repeat lines with local speaker bindings. Move genuinely shared authored content to shared folders on second use. Keep unique ids and prevent duplicate VO lookup. Review gestures in the cast motion sandbox, then in context. Follow repo VO, physics, asset and credit standards.

### D6 · Recovery and verification

Use the existing act loadout to set weapons aside. Persist slot, difficulty, carried inventory, player health and accumulated time independently of Mina’s diary and clipboard. Store scalar progress or a versioned equivalent for desk actions, card, announcement, bag, calls, interview mask, Medbay response, door and crossing. Restore temporary holds at a safe interaction boundary. Release prompts, carried props, camera control, footsteps, telephone loops and pending dialogue on abort, restore and disposal.

| Proposed jump in mina_morning | Safe checkpoint |
| --- | --- |
| `mina_desk` | Reception before the first call |
| `mina_card` | Envelope ready, before placing the card |
| `mina_manifest` | Jay has the card and Hale has departed |
| `mina_staff` | Final announcement complete, diary available |
| `mina_lift` | Deck 2 landing with Elias and bag |
| `mina_garden` | Both out at Deck 9, bag inaccessible |
| `mina_phone` | Front office, local incoming call |
| `mina_list` | Clipboard ready, five present |
| `mina_door` | Five entries, Abara outside |
| `mina_bridge` | Six entries signed, party ready to cross |

Commit completed local actions between these checkpoints to manual save state. Retain a recoverable post-rescue state. A replayed button release, speech completion or stale load cannot duplicate an entry or trigger the film again. Use the existing Episode 3 inspection checkpoint on entry to Tomas.

## Risks / Trade-offs

- **Cross-episode edits change old paths** → compare both visits in the browser, including collision, occlusion and sign visibility. Preserve the originals’ room ids, saves and encounter triggers.
- **Crowds stall or invite combat** → reserve waiting places and a clear lane, gate on stable arrivals, keep the corridor threat beyond the barrier and allow retries.
- **Overlapping scenes consume memory** → tear down Mina before preparing Tomas, keep references lazy and measure in scratch sessions. Prefer a covered load to two resident worlds.
- **Players miss connections** → give the pass, bag, forms and four digits distinct actions. Keep optional lines optional. Test with captions and sound off.

## Migration Plan

Land the shared definitions with the existing consumers first. Prove equivalence before enabling the new visit. Add the new level, film transition and compatible routing before changing the default entry. Existing saves already identify their level. Continue old stairwell saves there without synthesising Mina flags. Test an Episode 2 end save from before the change. If the new entry must be withdrawn, revert the default start and immediate film together, retaining the new level reader and handoff for existing Mina saves. Never overwrite an unrecognised slot.
