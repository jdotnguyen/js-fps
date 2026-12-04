# Design

## Context

See proposal.md for why. What the engine does today (as of 9a7f36b):

- The player's body comes only from the session's episode manifest (`playerBody`, `session.ts`). A
  `?level=research_wing` session is an Episode 1 session (`DEFAULT_EPISODE`), so it plays with Jay's body. The body is
  built once, after the world, and pinned in the body-model streamer so it is loaded before the fade.
- The pistol is always carried (`weaponsFromFlags`, the viewmodel's `owns`, the episode validator for playable
  episodes). The only way to keep it out of the player's hands is the Episode 1 holster rule (`sidearmAllowed`: before
  the Lab B drop) and the freight spool (`freightThrows.blocksWeapon`), both folded into one `sidearmUp()` check that
  hides the gun, disables firing and empties the ammo HUD. The flashlight is separate and keeps working.
- Freight's throws read the fire button themselves (`FreightThrows.update`), not through the viewmodel.
- `research_wing` starts in `R16c`; its wing and freight jumps play as Jay, armed.
- `npcOffer` only hands an item to the player, and shows a mug unless a pose `offer_<item>` exists.
- No Hale, no `josh` cast look, no sequences outside freight in the level.

## Goals / Non-Goals

**Goals:**
- The smallest mechanism that lets a level say who the player is (body, armed or not), switchable at runtime by the
  later death cut, restored by saves and jumps without extra state.
- Josh's act playable from the dock to the spine: the arrival, Hale, the case, the radio, decontamination, Voss's
  first call, an objective to the synthesis lab.
- Jumps for the start of each act and for the spine.
- Episode 1, and every existing jump, exactly as before.

**Non-Goals:**
- Neil, the synthesis lab and its puzzle, the vaults, the breach, the death cut, Jay's pass (later changes).
- A sub model, a case model in Hale's hand, a radio model in Josh's: blockout (Open Questions).
- Changing the loadout or the episode validator: Josh's act is unarmed by the act, not by the loadout (D4).
- Shipping Episode 2: `episode.json` stays `comingSoon`.

## Decisions

### D1. Acts live in the level, chosen by flags

`level.json` gets an optional list:

```json
"acts": [
  { "id": "josh", "body": "josh", "armed": false },
  { "id": "jay", "flag": "act_jay", "body": "jay", "armed": true }
]
```

The act in force is the last one whose `flag` is set; with none set, the first, which has no flag. `body` names a
cast look (`CAST`, as the manifest's `playerBody` does) and overrides the episode's body; with no `body` the episode's
stays. `armed: false` keeps the gun away for the whole act. The validator checks: ids unique, only the first act has
no flag, every later act has one, flags unique, every `body` a cast look.

Why the level and not the episode: one episode can hold levels played by different people (Episode 2's opening is
Josh's, its later levels Jay's), and the act boundary is a moment inside one level. Why flags: flags are already what
saves, checkpoints, restarts and debug jumps carry, so the act comes back with them and needs no state of its own; and
a sequence switches act with the existing `setFlag` step (`{"do":"setFlag","flag":"act_jay"}`), so the death cut in a
later change needs no new step. The pure rule lives in `src/game/playerActs.ts` and is unit-tested.

Alternatives considered: a new `playerAct` sequence step (more surface, and the state would still have to be saved);
an episode-level `playerBody` per act (the acts would be in the wrong file and could not differ by level).

### D2. The session follows the act every frame

The session asks for the act in force each frame (a few flag reads). When its body look differs from the one built, it
disposes the body and builds the new one; the eye nod follows whether a body exists. `?body=off` still means no body
in any act. Every act's body model is pinned in the streamer, so both Josh and Jay are loaded before the fade in
`research_wing` and the swap never waits for a download. A level without `acts` builds the episode's body once, as
before.

The swap compiles the new body's materials on its first frame. In the death cut that happens under black. Measured
in the browser check (task 5.2).

### D3. Josh's cast look

`CAST.josh`: seed `josh`, model `josh`, motion profile `josh` (it inherits `crew_m`), height 1.8, gender m. The model is
already registered (`src/data/cast/josh/`); the sub descent builds its own Humanoid with the same values. 1.8 m bare-
headed puts his eyes close to the game's 1.7 m eye, as Jay's 1.85 m to the top of his helmet does.

### D4. Unarmed is an act rule, not a loadout

`sidearmUp()` gains `&& act.armed !== false`. That is the same lever the Episode 1 holster and the freight spool use:
no gun drawn or shown, no firing, no reload, no ammo HUD, the body's own arms drawn and swinging (first-person-body,
"The body's arms give way"), the flashlight untouched. The loadout still carries the pistol (`weaponsFromFlags` is
unchanged), so a save made in Josh's act still says "pistol" and Jay has it the moment his act begins. The episode
validator is untouched: Episode 2 stays `comingSoon`, and if it ships, its manifest's `startLoadout` must still list the
pistol, which is Jay's. Freight's throws read the fire button on their own, so they work for unarmed Josh.

### D5. The arrival (`wing_arrival`), the dock decontamination (`wing_dock_decon`), Voss's call (`wing_voss_call`)

All in `src/data/episodes/ep02/sequences/wing_arrival.json`, lines in `src/data/episodes/ep02/dialogue/wing_arrival.json`.

- **Trigger.** `room:entered` W8, `unless: wing_case_given`. The level's player start is on the dock, so the first
  frame of a fresh `research_wing` session enters W8 and starts the scene; no other level has a W8, so Episode 1 never
  sees it. A `game:mode` trigger would also fire in Episode 1, and a room-bound scene in a level without that room
  counts as "inside".
- **The beat.** Fade from black on the dock beside the sub stand-in (a ballast hiss from the sub), Josh facing north
  with the sub on his left and Hale 1.6 m ahead (spawned by the scene, so he never stands on the dock after it).
  Movement is locked with the look free while Hale talks. Hale asks for the case; `npcOffer` with `receive` shows
  "Hand over the case" on his held-out hand (30 s, then he takes it anyway); `tag_case` leaves the inventory; flag
  `wing_case_given`. He gives the radio the normal way ("Take the radio", 20 s), and `station_radio` joins the
  inventory. Quarantine and the lab. He walks north along the dock's walk `hale_exit` into W9, Josh's control returns,
  the dock door locks behind Hale and W9 cycles for him (violet light, `airlockHiss`); then he walks on up the spine
  and is taken off-stage the moment he is out of view (`whenUnseen`), and the dock door unlocks: flag `wing_hale_gone`.
  While Hale cycles, the dock door refuses Josh (the locked door's own deny sound).
- **Decontamination.** A `use`-less enter trigger in the middle of W9 (`wing_dock_decon`, away from both doors so the
  player is clearly inside) emits `wing:dock_decon`; the scene requires `wing_hale_gone`, unless `wing_decon_done`. Both
  doors lock, the light turns violet with the hiss for 4 s, then back to white, the spine door opens and the dock door
  goes back to closed. Flag `wing_decon_done`, objective `obj_wing_synth_lab`, checkpoint `cp_wing_spine`.
- **Voss's call.** `room:entered` W2, requires `wing_decon_done`, unless `wing_voss_called`. Three radio lines from
  Voss (`crew_lab`, channel radio, so unpositioned with the radio squelch) and one reply from Josh.
- **Not skippable.** The scene is short, the player holds control of the look, and a skip would have to restore the
  hand-offs; left for the polish pass.

Flags added to the shared vocabulary: `wing_hale_gone`, `wing_decon_done`, `wing_voss_called` (plus the planned
`wing_docked`, set as the fade-in starts, and `wing_case_given`).

### D6. `npcOffer` with `receive` and `pose`

`receive: true`: the item is the player's key item, handed to the NPC. Using the prompt (default "Give <item name>")
or the timeout ends it; the item leaves the inventory (`Inventory.take`, host `takeItem`) and flag `gave:<item>` is set
in place of `held:<item>`. Its skip end state does the same. `pose`: the pose the NPC holds while offering, in place of
`offer_<item>` / `offer_mug`. The new pose `offer_hand` is `offer_mug`'s arm with an open hand and no mug (the held-prop
rule only shows a mug for poses named with `mug` or `drink`); it is a standing arms overlay like `offer_mug`, so his legs
keep their idle. Hale uses it both to ask for the case and to hold out the radio, which has no model yet.

### D7. Debug jumps

Added beside the wing jumps in `session.ts`, applied the same way (after play starts: cancel the scenes, set flags,
place, despawn Hale if the arrival had spawned him):

| Jump | Lands | Flags | Also |
| --- | --- | --- | --- |
| `josh_dock` | the arrival's own start (the scene places him) | none: story flags and `tag_case`/`station_radio` cleared | restarts `wing_arrival` from its first step |
| `josh_spine` | the spine just north of the dock decontamination door, facing north (`josh_spine_jump`) | `wing_docked`, `wing_case_given`, `wing_hale_gone`, `wing_decon_done`; `obj_wing_synth_lab` active | `station_radio` given; Voss's call starts as he lands (he enters W2) |
| `jay_r16c` | `R16c`, facing south-east into the room with `D_R16b_R16c` behind him (`jay_act_start`) | every wing flag through `wing_josh_dead`, and `act_jay` | opens the wing doors like a `wing_*` jump |

The existing `wing_*` and `freight_*` jumps also set the arrival's flags (through `wing_voss_called`) and despawn
Hale, so none of the arrival replays where they land, and they now play in Josh's act. They still land where they did.

### D8. Layout of the beat in W8 and W9

W8 is cells x 19-24, z 23-25 (x 76-100, z 92-104); the pool opening x 84-92, z 96-100; the sub stand-in box centred
(86, 96), 7.4 x 3 m; the dock decontamination door `D_W9_W8` at x 84-88 on z 92, `D_W2_W9` at x 84-88 on z 88. The east
dock (x 92-100) is open floor, so the beat stands there: Josh at (94, 0, 98.6) facing north (`josh_arrival`), Hale at
(94, 0, 97.0) facing south (`hale_dock`). Hale's walk `hale_exit`: (93.5, 95.4) → (90, 93.4) → (86, 93.2) → (86, 90.4)
(`wing_hale_decon`, inside W9), then `hale_spine`: (86, 90.4) → (86, 86) → (86, 80) (`wing_hale_exit`). Josh watches him
through the dock decontamination room's glass (x 88-92). Jay's act start `jay_act_start` (70, 0, 49.6) facing south-east (due south looks at the wall 2.5 m away; found in the browser check).

### D9. 2026-12-04 arrival note (story, all [Proposed] unless marked)

Built on the 2026-12-04 amendment ("Hale meets him at the moon pool instead ... asks for the case before he shakes his
hand, gives him a station radio in exchange, and goes off north with it" [Decided there]).
- Hale never shakes his hand: he takes the case, then introduces himself. He looks at the case, not at Josh.
- Josh says the case hasn't been opened (2026-12-02 amendment) as he hands it over.
- Hale goes through the dock decontamination first, alone, while Josh waits on the dock and watches through the glass.
- Decontamination is violet light and a hiss, about 4 s, no PA. [Proposed]
- Voss's call reprises her email's "bring a jumper" as "Lab B runs cold". She mentions Neil by name, so the next
  change's lab has a name waiting in it.
- Lines (speaker; emote; direction in the dialogue file):
  - Hale: "Dr. Burrill. The case first, if you would." (`wing_hale_case`)
  - Josh: "Sure. Here. It hasn't been opened." (`wing_josh_case`)
  - Hale: "Good. Thank you. Hale. Station director." (`wing_hale_thanks`)
  - Hale: "Station radio. Keep it on you." (`wing_hale_radio`)
  - Josh: "I thought Dr. Voss was meeting me." (`wing_josh_voss`)
  - Hale: "Lab B has been placed under quarantine. She'll be in touch." (`wing_hale_quarantine`)
  - Josh: "Quarantine?" (`wing_josh_quarantine`)
  - Hale: "Routine. Your work is in the synthesis lab. Through decon, up the spine." (`wing_hale_lab`)
  - Voss [radio]: "Dr. Burrill? It's Lena Voss. Welcome aboard. I'm so sorry I couldn't meet you at the dock."
    (`wing_voss_welcome`)
  - Josh: "That's alright. The director met me." (`wing_josh_voss_reply`)
  - Voss [radio]: "Could you start Batch 47 for me? The synthesizer's in the synthesis lab. Neil will show you."
    (`wing_voss_batch`)
  - Voss [radio]: "Bring it up to Lab B when it's done. And put a jumper on. Lab B runs cold." (`wing_voss_bring`)
- Writing rules kept: Hale's one TAG sentence is passive ("has been placed under quarantine"); nobody says what the
  case holds or what Lab B studies; Josh is polite and a little eager.

## Risks / Trade-offs

- [The arrival starts on the level's first frame, so every jump first starts it and then cancels it] → the jump
  despawns Hale and clears the fade, as the wing jumps already cancel Episode 1's restore scenes. Checked in the
  browser for every jump.
- [Swapping the body at the act change compiles its materials on that frame] → it happens under the death cut's black;
  both models are pinned, so nothing downloads.
- [Hale walks through closed auto doors along an authored walk] → doors open for an actor within 1.8 m; if he sticks,
  `whenUnseen` still takes him off-stage once out of view. Checked in the browser.
- [Room-bound triggers: if the player leaves W8 before the scene ends] → movement is locked until Hale is in W9; the
  scene is not room-bound, so it finishes even if Josh walks off after.
- [The two pinned bodies cost memory in `research_wing`] → one more body model (Josh, about 2 MB on disk) resident in
  Episode 2 only. Episode 1 pins only Jay, as before.

## Open Questions

- Models: the sealed case in Hale's hand, a radio for Josh, a real sub at the dock. The hand-offs are empty-handed
  poses for now.
- Should Hale cycle through decontamination on screen (built) or leave by another door?
- Should Voss's call wait until Josh has walked a little way up the spine (built: the moment he enters it)?
- Should the arrival be skippable? (Not built: D5.)
- The VO is first takes; listen to Hale's "Hale. Station director." for the right clipped beat.
