# Thalassa Episode Roadmap & Exploration Notes

> Portable design and continuity notes captured during exploration (2026-12-05).
> Companion to [characters.md](characters.md) and [voice-casting-standard.md](voice-casting-standard.md).
> Conventions: `[Decided]` = confirmed by Justin; `[Proposed]` = working draft open to revision; `[Open]` = still being explored.

---

## 1. Episode 2 — Dialogue & VO Fixes (Ready for OpenSpec Change Later)

### Confirmed dialogue edits `[Decided]`

1. **`wing_heins_split_02`** (`src/data/episodes/ep02/dialogue/wing_death.json`)
   - **Problem:** Started with `"You: through decon..."`; Gemini TTS parsed `"You:"` as a speaker label and omitted `"You"` from the shipped clip (`public/assets/vo/wing_heins_split_02.mp3`). Local Whisper confirmed `"Through de-con into dispatch..."`. `vo-check.ts` did not flag it because `PHRASE_CHARS = 6` in `scripts/lib/voCompare.ts`. All 6 other colon-containing lines across the game (`amb_pa_morning_01/04/05/07/08`, `intro_priya_05`) were verified intact.
   - **Fix:** Change `"You:"` to `"You - "` (or `"You — "`) and re-record via `--ids`.
   - **Text:** `"You - through decon into Dispatch. Kill your light, nothing in that concourse sees you coming. Wait at the concourse door till I unseal it."`

2. **`wing_jay_heins`** (`src/data/episodes/ep02/dialogue/wing_jay_pass.json`)
   - **Problem:** Currently unrecorded (`audio: null`) and says `"lying in the concourse"`, whereas Josh dies in Dispatch (`R16c`) by the concourse door.
   - **Fix:** `"He's in Dispatch, Chief. He didn't make it."`

3. **Katie Heins's 3 train platform lines** (`src/data/episodes/ep02/dialogue/wing_jay_pass.json`)
   - **Context:** In `wing_jay_heins` (`src/data/episodes/ep02/sequences/wing_jay_pass.json`), Heins walks down the stairs from `R16b` onto `R16a` after taking the perimeter route from `W7`. Between `wing_jay_heins` and `wing_heins_train_03`, the already-voiced 7-line radio call plays with Giles and Okafor climbing the main stairwell to the surface relay, ending with Okafor: `"Then we'll un-hold it. Katie, keep him alive."`
   - **`wing_heins_train_01`** `[Decided]`:
     `"Jay! You made it off the car. I came through the concourse—thought I'd lost you too."`
   - **`wing_heins_train_02`** `[Decided]`:
     `"Burrill, from Lab B. I sent him through decon into Dispatch. Did you see him?"`
   - **`wing_heins_train_03`** `[Proposed — refine wording before recording]`:
     `"Always do, Tomas. Come on, Jay—we're running Car B back to Departure. To reach the rest of the compound we need a full-access card—there's one in Security. Move."`
     - *Design note:* This line also plays **over the radio** in Episode 3's opening cutscene (from Giles & Okafor's stairwell perspective), so addressing Okafor first and then telling Jay to get back on Car B makes the same clip (`wing_heins_train_03.mp3`) work seamlessly in both Episode 2 (local) and Episode 3 (radio-filtered). Also sets up Episode 2's Security Room cutaway and Episode 4's card objective.
   - **Spec update needed:** `openspec/specs/research-wing/spec.md` currently quotes the old `"Then we stop waiting. Car B's lit and its doors are open. Move."` line in scenario `Back in range`; update when opening the change.

### Full missing-VO inventory (18 unrecorded lines + 1 retake = 19 lines total) `[Decided: generate via --ids]`

All 18 `"audio": null` lines across the entire codebase live in Episode 2 (0 missing in Episode 1, 0 broken `.mp3` paths on disk):

- **`src/data/episodes/ep02/dialogue/wing_breach.json` (11 lines, `gemini-3.8-flash-tts`)**
  - **Pruitt** (`crew_pruitt`, `Zubenelgenubi`, 4 lines): `wing_pruitt_readings`, `wing_pruitt_hatch`, `wing_pruitt_empty`, `wing_pruitt_scream`
  - **Kerrigan** (`crew_kerrigan`, `Sadaltager`, 5 lines): `wing_kerrigan_check`, `wing_kerrigan_cut`, `wing_kerrigan_theo_call`, `wing_kerrigan_lab`, `wing_kerrigan_radio_gone`
  - **Neil** (`crew_freight_sci`, `Fenrir`, 2 lines): `wing_neil_radio_hurt`, `wing_neil_radio_freight`
- **`src/data/episodes/ep02/dialogue/wing_jay_pass.json` (7 lines, `gemini-3.1-flash-tts-preview`)**
  - **Jay** (`player`, `Orus`, 4 lines): `wing_jay_dock`, `wing_jay_badge`, `wing_jay_pass`, `wing_jay_heins`
  - **Heins** (`chief`, `Kore`, 3 lines): `wing_heins_train_01`, `wing_heins_train_02`, `wing_heins_train_03`
- **`src/data/episodes/ep02/dialogue/wing_death.json` (1 retake, `gemini-3.1-flash-tts-preview`)**
  - **Heins** (`chief`, `Kore`, 1 line): `wing_heins_split_02`

> **Generator caveats when running `scripts/vo-generate.ts`:**
> - **Use `--ids`, NOT `--mode all`.** `vo-generate.ts --mode all` checks for `public/assets/vo/<id>.mp3` rather than `line.audio`, so it would mistakenly queue 9 already-voiced lines (the 7 `wing_call_*` lines that intentionally reuse Episode 1's `r15a_*.mp3` clips, plus `hurt_jay_light` and `hurt_jay_heavy`).
> - **`gemini-3.8-flash-tts` rejects two-speaker batches** (`docs/voice-casting-standard.md` §2): pass Pruitt, Kerrigan, and Neil in separate `--ids` calls.

---

## 2. Multi-Episode Series Arc `[Decided unless marked Proposed/Open]`

### Cold-Open Ladder (existing canon in `docs/characters.md`, confirmed)

| Episode | Cold-Open Distress Call | Card | Ties Into |
| --- | --- | --- | --- |
| **Ep 1** | *Halcyon* supply sub (`"It's in the hull"`) | `THREE DAYS LATER` | Core #2 aboard *Halcyon*; outbreak morning |
| **Ep 2** | TAG Trench Wall dive team (Core `C-04` warm) | `SEVENTEEN DAYS LATER` | Josh Burrill's arrival & Research Wing breach |
| **Ep 3** | **Meridian** (Station #3 — `B-47` Juggernaut origin; everyone died, nobody got up) | `FOUR MONTHS LATER` | TAG's relay hold & recovery-over-rescue pattern |
| **Ep 4** | **Anvil** (Station #2 — Vault A blind acoustic Stalker origin; the call is from its Crew Quarters, "Upper Deck") | `TWO YEARS LATER` | Parallel Jay & Heins return to upper decks |
| **Ep 5** | **Kessler Deep** (Station #1 — tissue archive only; the survey boat, "South Line") | `SIX YEARS LATER` | Deep sector / south rail / B-47 |
| **Ep 6** `[Decided]` | A forward call from the *Halcyon* to her home port, a day after the episode begins ("Halcyon") | `ONE DAY EARLIER` | Escape / endgame |

The Coming soon entries play the original recordings (`openspec/changes/episode-radio-intros`, design D1). The [revised calls for Episodes 5 and 6](ep05-story.md) are agreed and still to be recorded. **Lock Episode 6's call behind finishing Episode 5 before a public release.**

### Episode 2 — Jay's Dock Terminal and Encounters `[Decided]`

- **Docking Bay (`W8`).** Point Jay to the south berth counter under `BERTH W-1`. Pressing `[E]` on the terminal opens a map showing the empty moon pool, the sealed Arrival Concourse, and the route through Keeper's Service Hall, South Track Tunnel, and Track Maintenance to `R16a`. A separate objective points to the Track Maintenance Pass beside the terminal. `D_keeper_tunnel` stays red and locked until Jay has the pass. A small pistol ammo pickup at the berth supplies Jay before the return trip.
- **Vault B (`W5b`).** Kerrigan lies dead inside the vault on Jay's walk south to the dock. When Jay returns north with the pass, a horror cue plays as Kerrigan rises and sprints out of the vault to attack. He wears his security armor, has a modest health increase, and appears with one arm missing and moderate blood spatter.
- **Track Maintenance (`W13`).** Restoring traction power at the `W12` switchboard lights Car B and unlocks the platform door. Two or three risen workers confront Jay in `W13` on the way to `R16a`. They use regular crew bodies with moderate blood spatter and milky-white eyes.

### Episode 2 — Ending & Engaging Credits Sequence `[Decided]`

- **Design Philosophy `[Decided]`:** Give every episode a distinct, engaging credits sequence without always involving Topside (Ep 1 = Topside Tokyo Loft call; Ep 2 = unseen Security Room + continuous tinny `TAG FM 1` + Priya mid-credits snap-cut; Ep 3 = pure ambient hull/dome noise, no music).
- **Beat-by-Beat Ending Sequence `[Decided]`:**
  1. **`R16a` Platform (`wing_heins_train_03` -> Car B departs -> cab call):** With Car B powered up, Katie tells Jay they're running Car B back to Departure (`R15a`) and need a **full-access card** from a **Security Room** to open the rest of the compound (`"...there's a spare in Security. Move."`). `[Decided 2026-12-05, openspec ep02-security-room-hails]` She runs for Car B (the player's movement is locked, the cutscene bars on, the camera free) and Jay follows her in; the doors close, the cabin lights come up, the platform's lights go out and the car lurches away into the dark (the pull-out sound and a shake; the car is never shown travelling). From the cab, in her own voice, she calls the guard: `wing_heins_cab_01` **"Novak, it's Heins. Pick up."** No answer. The moment the line ends the picture **hard-cuts to black** (no fade), the faint tinny `TAG FM 1` coming in half a second before (**L-cut**); a bar (2 s) of black, then a card on the next downbeat, **SECURITY ROOM** over **UPPER DECK**, held two bars (4 s), then a hard cut to the room on the next downbeat.
  2. **Pre-Credits Cutaway — New Unseen Security Room:** A **brand-new Security Room** the player has never seen before (teasing Episode 4). The room is empty and dark, with **blood splattered across the desk**. **`TAG FM 1`** (`assets/audio/music/tag-fm/tag-fm-01.mp3`) plays faintly and **tinny** from an in-room speaker/radio. On the security monitors, **Priya is walking down a hallway**. A **handheld station radio** lies on the desk beside the dead guard's hand (**Danny Novak**, named only in Heins's lines). The whole pre-credits shot has no voice: only the music.
  3. **Credits Start (Continuous Tinny Radio Audio):** Hard cut to Episode 2's credits — **do NOT switch to a clean stereo mix or `Pressure`**. Keep the exact same **tinny office `TAG FM 1`** playing uninterrupted from the room as the credits begin. Some seconds after the first headline card shows (7 s after the cut to black), the desk radio is heard, quieter and with nothing shown of the room: `secroom_heins_02` "We're on Car B, coming to you. Get the spare card out of the safe." — unanswered. The line `secroom_heins_04` ("...Danny?") is cut and unused, its recording kept.
  4. **Mid-Credits Snap-Cut (Engaging Interlude — `CreditsInterlude`):** A bar (about 2 s) before the cut, a **station door opens** in the Security Room, faint and muffled behind the credits. Then the roll cuts straight back into that Security Room while the tinny `TAG FM 1` keeps playing uninterrupted: **Priya is already through the door**, and Priya stops, **turns toward the camera** and holds about 7 s. The picture then breaks up into **TV static** over its last half second, the radio's **key-up squelch** (a squelch and a burst of static with no voice) sounding with it, and cuts back to the roll on a downbeat of the song. The call is captioned "Heins [radio]:" when subtitles are on (the key-up has no caption). The in-car line is captioned by the game's own subtitles. The old line `secroom_heins_03` ("We're at Departure") is retired: a few seconds after "we're on Car B" it would mean the ride took no time. Its recording stays unused.
  5. **Snap-Cut Back to Credits Still Rolling:** Quick cut straight back to the Episode 2 credits continuing to roll out over the same tinny `TAG FM 1`.
- **Credits Data Note `[Decided]`:**
  - Expand `src/data/episodes/ep02/credits.json` (currently a minimal stub) to list Episode 2's full headline cards, music/audio, and 3D asset credits in sync with `CREDITS.md`.
  - Add **Josh Burrill** to the **Likeness** section (matching Ep 1's format for Katie Heins & August Giles, e.g. `{ "role": "Research Scientist Dr. Josh Burrill", "name": "Josh Burrill" }` alongside any returning Likeness cast).

### Episode 3 — Mina Castell, then Giles and Okafor at the Surface Relay

**By Lunch.** Play the morning from Mina’s side of the counter. Jay takes the card before Hale leaves for Research. The final senior-staff call sends Mina and Elias up the staff stair to Lift 01 on Deck 2. They leave the car at the garden on Nine. Try the local lines, register six arrivals and follow Hale onto the bridge. Cut at Mina’s acknowledgement. The Main Stairwell film returns to the R16a split, then Tomas takes over at the desk. His visit reveals the consequences of waiting. See [the two routes and clock](episode-3-surface-relay.md#by-lunch--minas-playable-morning).

See the [Surface Relay handoff](episode-3-surface-relay.md) for the gameplay-led revision, the safe garden and the proposed Hale recording. The recording is an alternate version of the live booth scene below.

- **Cold Open `[Decided]`:** Meridian's final distress call (`FOUR MONTHS LATER`) — `[Proposed]` a crewman realizing their distress signal is administratively held and TAG sent a specimen recovery rig (for the 5.1 m `B-47`) rather than rescue.
- **Opening Cutscene `[Decided]`** overlaps the end of Episode 2's `R16a` call. Seated on the bottom step of the Main Stairwell, Okafor hears Katie Heins tell Jay to get back on Car B (`wing_heins_train_03`). The radio cuts out. Giles has LIFT 01's panel open and confirms the car is stuck between Decks 2 and 3. Okafor asks about passengers. A glance up the stairs gives the climb scale before he stands and turns towards the surveillance desk. The 30–35 second scene hands control straight to the player.
- **Playable Character `[Decided]`:** **Dr. Tomas Okafor** (first-person), with **August Giles** as live AI squadmate (preserving Giles's model, animations, and banter in view, and giving Okafor the direct personal confrontation with Director Hale after four years of `"approved, pending"` Lab B requests).
- **Core Spine `[Decided]`:**
  - Climb the Main Stairwell, cross **The Conservatory** to the north airlock and turn west into **Signals**. The front office opens onto the Ocean Glass Skybridge and Surface Relay.
  - Cross paths with **Director Hale**, who is still alive on Thalassa after Topside abandoned him in Episode 1's post-credits call (`"The Halcyon stays docked. Thank you, Director. TAG appreciates you."`).
  - **Climax `[Decided]`:** Giles and Okafor break TAG's relay hold, releasing the 7 queued distress calls to the surface (which directly triggers Episode 4's surface thread with Nick Cousineau).
- **Audio & Atmosphere Pillars `[Decided]`:**
  - Lean into **dark abyssal ocean vistas** with exterior floodlights and swimming fish visible through large glass domes/skybridges.
  - Heavy use of **deep-sea bass environmental audio** (hull flexing, pressure groans, deep structural creaks).
  - **Signature Stalker Audio (retroactively seeded into Ep 2 Freight Storage as well):**
    - Creature sound built around its **raging onslaught roar** (not clicking, which is shelved for now).
    - A **distinct musical dread note / motif** (unmistakably a dreadful song, not just ambient hull noise) so hearing it in Ep 3 immediately triggers recognition and dread from Ep 2.
- **Episode 3 Beat-by-Beat Progression & Stalker Arc `[Decided]`:**
  1. **Check the lift.** As Okafor, take the desk and switch between the feeds. On CAM 01, a dark corner makes it hard to tell if anyone is trapped. Giles restores the car lights, revealing a bag. Stay on the feed long enough to confirm the car is empty.
  2. **Stalker Encounter 1 (Surveillance and False Relief).** A rumble prompts an exchange about Lab B. A motion alert draws Okafor to CAM 02. The Vault A Stalker charges the camera, the picture cuts out and a blow hits the pressure door beside them. The powered restraint fails. Giles takes the left lock and Okafor the right. Brace through a second blow and seat both locks. The last blow meets solid resistance. The alarm stops, the stair gate opens and the game saves at the **secured foot of the stairs** (`cp_stairwell_secured`).
  3. **Stalker Encounter 2 (Vertical Stairwell Chase in Darkness).**
     - Follow Giles up through Decks 2 and 3 at your own pace. The entire climb is playable. Only crossing the north landing on Deck 4 breaks the locks below. Hear their two sounds in reverse order, then the door tearing free.
     - The Stalker strikes the risers on Decks 1, 3, 5 and 7, taking out the lights as it climbs. Its roar and pounding steps carry up the shaft. Okafor and Giles shout in panic, spurring it on.
     - A catch returns Tomas to the secured foot. Giles sprints from the first flight and fires from Deck 9 when the Stalker charges up 8B. Once both men clear the span, the stairs shear away. The Stalker catches the rail, slips and dies on 4B. The broken edge remains open.
  4. **The Conservatory (Deep-Sea Forest / Arboretum Dome):**
     - **The sanctuary.** Visit the café and empty potting shed or follow Giles to his bench. He hails Heins and Jay twice, gets static and answers Tomas. Leave early or take the north ramp together after the conversation.
     - **Signals entrance.** An orange telephone rings across the west doorway. A low swell precedes a scrape transmitted through the hull and ductwork. The grille buckles and the receiver drops. This is the first hint of the Shepherd outside.
  - **Between 4 and 5: the Signals wing, "Left Outside" `[Decided 2026-12-09, openspec ep03-left-outside]`:** a side wing off the airlock, about the staff Hale locked out when he crossed the bridge and cut its power.
     - **Signals Exchange:** Okafor patches the seven held calls and hears them. He will not listen to 04 (Medbay, 09:29). 07 (09:43) is Hale's assistant outside his door, then knocking. A dead operator is a little different every time the player looks back.
     - **"See to her first":** Okafor stitches the assistant, **Mina Castell**, in a full-screen scene while her friend **Elias**, the Episode 1 admin analyst, dies and turns behind him, heard and not seen. It repeats the welder in Okafor's past (`docs/characters.md`). Okafor has to shoot him with a dead guard's pistol.
     - **The transfer** (`ep03-rootworks-to-relay`, replacing three breakers): one breaker by the waiting room puts the wing dark and brings the dead staff up. Okafor and Giles cross to the front office, whose exit confirms power and frees Mina. The wing now runs forward: board, waiting room behind glass beside it, front office, bridge.
     - **On the way to Hale's door:** a skippable conversation that starts on the bridge approach and runs while walking. Okafor tells the welder's story, here and nowhere earlier. The same scrape passes overhead toward Hale and flexes the metal vent.
     - **Mina and Hale.** At the open door Tomas overhears the Episode 1 Topside call. When Hale begs Mina to let him out, she tells him he locked it from inside.
     - **Planted for Episode 5:** Hale's private lift in his front office, one seat, no power.
  5. **Ocean Glass Skybridge -> Fresh Terminals -> Director Hale -> Surface Relay:**
     - The gallery looks into the director’s sealed booth. Hale speaks through the intercom. After the flood interlock releases, use Signal Lock to drop Tokyo’s `1.9 s` carrier hold and flush the seven distress packets.
     - **Hale’s sealed booth.** The upward survey light briefly catches the Shepherd in the blue water. It strikes the ocean pane from outside. Hale begs at the partition. Mina finishes her answer before the pane ruptures. The water takes Hale while the partition keeps the gallery dry. The Stalker remains dead on 4B.
     - **Hale’s last beat.** His composure breaks when he sees the shadow. He pleads for his own release. Mina answers him with the clearance policy he used against the staff.
  6. **Episode 3 Ending & Credits `[Decided]`:**
     - **No area-transition ending** (avoid making every episode end on a vehicle/lift transition).
     - With the Main Stairwell collapsed and the flood interlock sealed behind Hale's booth, **Giles and Okafor remain stranded upstairs in the Relay Dome** — alive, with working station cameras and comms, watching the distress buoy rise into the dark ocean as the first surface static answers back.
     - **Credits roll over pure ambient noise — no music** (just the deep-sea hull flexes, dome/relay ambience, and quiet post-dialogue stillness).
     - **Episode 4 handoff:** Giles and Okafor stay active as **Mission Control / voices on radio & station cameras** during Jay and Heins's parallel Episode 4 run (relaying Nick Cousineau's surface traffic and giving Okafor live eyes on the feeds when Jay and Heins encounter risen Priya).
     - **Mina stays with them** `[Decided]` until Episode 5’s opening. At the cameras she opens Okafor’s notebook and writes Elias’s name.
- **Open Episode 3 / Series Questions `[Open]`:**
  - **The *Rogue One* flash-forward call + signature sound `[Decided: save for later]`:** Hold this strong narrative card for a later episode — do **not** spend it on Hale. `[Proposed]` Episode 6's cold open.
  - **Reunion mechanism `[Decided]`:** `LIFT 01`, freed by Jay with the full-access card at the end of Episode 4 (see "The lift" there).

### Episode 4 — Parallel Timeline: Jay & Katie Heins on the Upper Deck

*Route revised in [Laundry and Crew Quarters](../openspec/changes/archive/2026-12-19-ep04-laundry-and-crew-quarters/proposal.md). See the [map](ep04-map.md) and [approved paintings](concepts/ep04/upper-deck/README.md).*

- **Cold Open `[Decided]`:** Anvil, "Upper Deck" (`TWO YEARS LATER`, the ledger's YR 2): a whispered call from its Crew Quarters; whatever listens stops walking, and TAG asks for "a louder transmission".
- **Opening** — On 13 March Josh spends the evening with Nick in [One for the Road](../openspec/changes/archive/2026-12-21-ep04-one-for-the-road/script.md). The building latch cuts to Car B docking on 14 March. Follow Katie down the steps, across the Episode 4 copy of `R15a` and through the Level 3 door. The earlier episode keeps its own door shut.
- **The card `[Decided]`:** Heins opens `D_R15a_R15c` herself, since she came down that way in Episode 1. The spare in the Security Room's safe is a **higher, full-access card**, not the Level 3 card for that door. (The earlier plan was circular: the card for the door was behind the door.) `[Proposed]` It also opens the south blast gate in Episode 5.
- **Everyone is a zombie except Priya `[Decided]`:** everyone found up here is a plain risen attacker. Only Priya reasons. An idea of the risen keeping to their old work routines was considered and dropped.
- **One fight in Laundry.** A ruined left arm, a ruptured chest and a new skull appear in sequence. Jay can shoot the claw off. Losing the human head advances the change. The new head needs a separate fatal shot.
- **She has the card `[Decided]`:** in Episode 2's credits she walks in after Heins radios that they are coming for the card in the safe. She took it, using Novak's hand on the palm lock, and waits for them.
- **The first sight of her `[Decided 2026-12-10]`:** in Crew Quarters Jay looks through the window into the Commons and Priya is sitting in the window seat, in her normal body, her left side turned away. Jay keeps control of the view. Priya stays while he watches. Once he has seen her and looks away, he can look back at the empty booth with the pendant still lit. It answers Episode 1: "Save me a seat at lunch?" / "Window seat. Don't be late." Jay saw her die, so he knows it cannot be her.
  - Jay can hear Priya again only after separation. One remembered coffee line echoes from where she stands among the coveralls. Interrupting a line by shooting is deliberate. She rushes if Jay gets too close, wounds her or hesitates after her approach.

**Playable timeline**

| # | Place | What happens | Priya | Same moment in Episode 3 |
| --- | --- | --- | --- | --- |
| 1 | Departure and Muster | Katie calls from the stairs and kneels beside Ellis. His body convulses in the blackout. She recognizes her watch before the power dip and sees them rise. | | The lights dip as the stairwell loses power. |
| 2 | Security Room | The safe is open, the card and Novak's hand are gone. Novak rises, and Katie freezes and Jay has to shoot him. Both take a SCAR from the lockers. | | |
| 3 | Crew Quarters | Search the bunks for Cole’s key and visit the Commons stair in either order. The kitchen and Cold Store lead to an optional reserve circuit in the workshop. | Silent at the window seat. No hallway fight. | Giles calls from the Conservatory. Katie tries to reply and gets static. |
| 4 | Bulkheads | Jay unlocks the passage with the maintenance key. The hull shudders and the second door separates them. Through the steel they agree to meet at Operations. Katie turns back for Muster. | | The station shudders. |
| 5 | Laundry | Jay hears the coffee memory, confronts Priya and takes the full-access card. Okafor calls on the intercom. | One lethal encounter in the dryer aisle | The distress calls are out. |
| 6 | Plant and service ring | Revisit the Washroom for ammunition. Cross the live steam line past infected or use the card at the north shutoff to open the perimeter route. Mina calls as the annex opens. | | |
| 6a | Lift machinery | Go high across Drive Hall or start the sump in Pump Gallery and cross the drained floor. Align the shaft, start the motor and take Cable Return to the lock. The workshop feed lights the correct control. | | |
| 7 | Station Operations | Balance the lift, sump and lights between the gallery offices. The workshop circuit can keep all three online. Swipe at the duty desk. | | |
| 8 | Rail Walkway and Lift 01 | Restoring power sends the car back to Deck 9. Katie rejoins Jay via Muster. Jay remembers the window seat. Katie remembers lunch over sparse piano and cello. The music dies away before the repair comes over the PA. Jay keeps control all the way to the landing. Both passengers check in during the descent. TAG answers at Deck 2. | | |

- **Okafor and Priya** — When she falls in Laundry, he says “Jay. I’m sorry.”
- **The lift `[Decided 2026-12-10]`:** the reunion is by `LIFT 01`, the shaft the Stalker climbed in Episode 3. A lift does not move while a landing door is open, and the Stalker forced the dome's doors apart, so someone has to hold the door contact by hand in the dome's lift lobby, and whoever holds it cannot ride. Okafor offers at once. Giles jams the contact with his taped multitool (`[Proposed]` "Not today, Doc.") and both ride down; the multitool stays up there. Giles and Okafor can walk back to the dome over the Skybridge, since only Hale's booth flooded. **Getting there:** from Station Operations Jay and Heins walk to the lift along the Rail Walkway, a way on foot beside the train line toward Arrival, locked until he has the full-access card. It ends at the lift's Deck 2 doors and does not reach `R16a`, which is kept for Episode 5.
- **Rooms** — The [Upper Deck map](ep04-map.md) records the current 28 spaces, including the Commons behind the glass. See [Upper Deck power](../openspec/changes/archive/2026-12-19-ep04-upper-deck-power/proposal.md) for the linked routes.
- **Guns** — Both take rifles from Security. Extra ammunition is available on the return to marked storage and at Laundry for players who used their last rounds in the bunks.
- **Ending** — Giles and Okafor identify a surface reply to the distress calls and give Jay the channel. He requests evacuation. TAG refuses and requests lower-bay recovery clearance. The reason stays with Episode 5.
- **After the roll** — Nick returns to Josh’s flat in daylight. Last night’s scoreboard, bottle and photograph remain. The receiver confirms seven packets and timestamps without playing the calls. Nick tries Josh again. The feeder clicks. UNDELIVERED.
- **Mina dies on the radio `[Decided]`:** heard by Jay and never seen here. She is at `R16a`, waiting for Car B, and still calls him "Officer", as in Episode 1. "I can hear it. The train's coming." It is the Juggernaut, coming up the rail tunnel. Then the roar, and the line goes dead. [Episode 5 plays the same exchange from Mina's side](ep05-story.md#2-mina--arrival).
  - **Radio:** Okafor patches Mina through from `R16a` to the Upper Deck via the Relay Dome, as he patched the calls in Episode 3. The power failure cut off Heins's call in Episode 1.
  - **When** — Mina’s call starts on entry to Plant, after Jay recovers Priya’s card.

### Episode 5 — South Line

**[Acts I–IV and the radio calls](ep05-story.md) `[Decided]`.** The scene notes include the Episode 4 overlap, [Kessler and the Shepherd](ep05-story.md#act-ii--the-descent) and the [concept art](ep05-story.md#concept-art).

- Kessler hears "Hello up there" in his own voice. `SIX YEARS LATER`. Play as Okafor checking an empty platform, then Mina taking Hale's one-seat lift to her death. The title falls between Mina mistaking B-47 for the train and the real train sound.
- Resume as Jay with all four aboard Car B at Departure. Leave the walk from Episode 4's reunion at `LIFT 01` off screen. Give Jay time with each squadmate. Tokyo has locked the *Halcyon*'s clamps. Their manual release belongs to the older installation below.
- Stop at Arrival. Okafor goes to Mina. Heins returns to Josh in Dispatch and takes Batch 47. **Both bodies stay dead.** All four ride south through `W12`, under the Research Wing and round the sub dock (section 3).
- **Act II** is combat-free. All four descend to Kessler Deep under Thalassa with their equipment. The custody ledger (`wing_vault_transfers`) says only that Kessler's tissue archive was "retained". Evan Mercer's voice comes over the PA.
- **Act III** follows Helen Ward's recordings, the *Halcyon*'s missing 03:19 transmission and the fate of the 27. The Shepherd is the first encounter. B-47 returns at the mechanical plant.
- **[Act IV — The Manual Release](ep05-story.md#act-iv--the-manual-release)**. B-47 damages the freight shaft. If the Shepherd survived it touches B-47, otherwise B-47 calls into the empty opening. Josh's Batch 47 stabilises B-47 in the transport cradle. The squad releases it alive into the ocean. The credits visit Kessler's crew in life. In Tokyo, Topside hears his own voice say “Keep it talking.”

#### Episode 5 to 6 handoff

- **Last event of Episode 5 `[Decided]`** — the manual release frees the *Halcyon*'s docking clamps just as TAG's recovery vessel docks. These are two different vessels. The *Halcyon* is still at Thalassa, with the second core aboard. Nobody has boarded her to escape yet.
- **Who and what carry across** — Jay, Heins, Giles and Okafor are all alive. Giles has the files Mina gave him. The squad has heard the false all-clear at 03:19 and knows the risk of taking the sub. TAG came for recovery and refused evacuation in Episode 4. The player has heard “Can we come in?” once already.
- **Cut and restart `[Decided]`** — cut to black on the PA welcoming TAG. During the post-credits scene Topside orders the *Halcyon* secured. He still expects to contain the incident. After Episode 6's call, resume as Jay with all four at the lower plant by Docking Control (K15). B-47 has damaged the freight shaft beyond use. Episode 6 chooses the other way back up to the *Halcyon*. The exact route and Car B's role remain open.
- **Carry-over limits `[Decided]`** — Batch 47 was used. B-47 went back to sea alive and TAG arrives to an empty cradle. These outcomes hold in both Shepherd branches. Neither the squad nor Topside has heard the future harbour call.
- **Episode 6 owns the escape** — its [cold open](ep05-story.md#episode-6--halcyon) jumps ahead to 16 March at 03:12 at the mainland harbour. `ONE DAY EARLIER` returns to 15 March on the station. Okafor is still with the squad. The player only finds out later why Heins reacted to his voice. Keep his sacrifice and the departure aboard the *Halcyon* in Episode 6.

### Episode 6 — Out (the end of the game) `[Proposed unless marked]`

- **Six episodes `[Decided]`**, the sixth shorter than the others.
- **Cold open `[Decided]`** goes forward to the *Halcyon* at her home port. Okafor's voice reports four aboard. Heins asks Jay where the voice is coming from. Four knocks, her warning, then "Can we come in?" from the 03:19 call. Nick Cousineau meets her at berth two. `ONE DAY EARLIER`. [Keep the hatch reveal for play](ep05-story.md#episode-6--halcyon).
- **Story commitments `[Decided]`:** Jay, Heins and Giles survive until the harbour. **Okafor seals the *Halcyon*'s hatch from outside** (the station side) and stays behind. Whatever is in her hull survives Episode 6 and speaks with Okafor's voice.
- **Route:** back up through Episode 1's rooms, now wrecked and with TAG's recovery team inside, in a level of Episode 6's own.
- **The *Halcyon*:** the only way out. The second core is still aboard, with whatever was knocking in the hull. Her first crew's last words were "don't let us dock". Tokyo wanted the vessel held at Thalassa. The risk to the mainland remains unresolved.
- **Okafor's sacrifice `[Decided]`:** he stays so that the others can leave. He survives Episodes 4 and 5 and dies at the very end of this one. `[Proposed]` It repeats Episode 4's lift: someone has to hold something, and this time Giles has no multitool. It answers Okafor's past (eleven casualties, four seats; `docs/characters.md`).
- **After `[Proposed]`:** the others get out with the evidence, and Nick makes it public.
  - `[Decided]` Mina entrusted Hale's files to Giles. Okafor giving her the only seat in Episode 5 is what he answers by staying behind here.
- **`[Open]`:** what Okafor has to hold, and how he dies; whether the second core is destroyed; what happens to Topside.

---

## 3. Level Architecture Notes: `R16a` / `W12` South Track & Research Wing Geometry

Verified against `src/data/episodes/ep02/levels/research_wing/rooms/` (2026-12-05):

- **Current collision along track column `x = 22`:**
  - `R16a` (`x=20..22, z=8..10, floorY=-0.6, h=5.0`) and `W12` South Track Tunnel (`x=22, z=11..12, floorY=-0.6, h=5.0`) sit directly north of:
    - `W2` Research Spine (`x=21..22, z=13..21, floorY=0.0, h=3.6`)
    - `W9` Dock Decon (`x=21..22, z=22, floorY=0.0, h=3.6`)
    - `W8` Docking Bay (`x=19..24, z=23..25, floorY=0.0, h=4.5`) — **with its open moon pool floor cutouts at `(21, 24)` and `(22, 24)`**.
- **Why raising only part of the wing (`W2`/`W9`/`W8`) is impractical:**
  - 7 rooms connect flat to `W2` at `y = 0` with eye-level spine windows, and `W8`'s moon pool drops vertically through `x = 22` into the ocean.
  - Engine note (2026-12-10): `src/world/shell.ts` builds a room on its `layout.deck` (4 m each; Episode 3's dome is on deck 8). A deck below 0 has not been tried. `doorEdges()` still ignores the deck, so two rooms over one another must not share a door edge, and the blood floor height in `src/world/level.ts` assumes deck 0.
- **The track goes under the wing `[Decided 2026-12-10]`.** The train side is lowered one deck (4 m) instead of the wing being raised: 4 rooms move instead of 19. It replaces the earlier plan of a sealed gate with no change of height. Not started; its own OpenSpec change, after Episode 4's map and before Episode 5.
- **One set of heights for every episode.** A later episode copies rooms, so its copies keep these:

  | Deck | Height | What is on it |
  | --- | --- | --- |
  | 1 | track level | Departure (`R15a`), Arrival platform (`R16a`), Arrival Concourse (`R16b`), `W12`, `W13`, the foot of the Main Stairwell |
  | 2 | +4 m | Arrival Dispatch (`R16c`) and the whole Research Wing, with the sub dock |
  | 9 | +32 m | The Conservatory dome and the top of `LIFT 01` |

  The Upper Deck is on deck 2 as well, over Episode 1's rooms `[Proposed]` (`docs/ep04-map.md`, which also says why Episode 1's Commons needs a high window).
- **Episode 2** (`research_wing`):
  - `R16a`, `R16b`, `W12` and `W13` go down 4 m. The wing and `R16c` stay where they are, so Josh's death in `R16c` is not restaged.
  - A new stairwell in the free cells `23..25,11` takes Jay from the Keeper's Service Hall (`W10`) down to `W12`.
  - `W12`'s dark opening becomes a shut blast gate signed SOUTH LINE. Its grille into `R16a` can open, and the steps at its two doors no longer stand in the way of the 3 m wide car.
  - Clearance: about 4.4 m from the track bed to the Research Spine's floor; the car needs 3.3 m.
- **Episode 1** (`slice01`) changes too, because `CAM 10` in the finale looks straight at the Dispatch door behind the juggernaut. Its rooms stay at their height; only `D_R16b_R16c` and the empty `R16c` behind it go up 4 m.
- **In both episodes** the same stair and landing stand against the concourse's south wall under that door, with the ARRIVAL DISPATCH sign moved to match and the bench and blood there rearranged. The concourse has an 8 m ceiling, so the door fits.
- **The line past the gate** bends round the sub dock: the track lines up with `W8`'s moon pool, about 40 m further south. Nothing past the gate is built in Episode 2. Episode 5 shows it as a ride through a scrolling tunnel (`R15a -> R15b -> R16a` works this way) that slopes down and curves.
- **To check when it is built:** blood and bodies on a deck below 0; the seabed outside `R16a`'s window, now 4 m nearer; the view of the concourse from the platform in both episodes and on `CAM 09` and `CAM 10`; whether Jay's run to Dispatch, heard in the dark, needs steps on metal stairs.
