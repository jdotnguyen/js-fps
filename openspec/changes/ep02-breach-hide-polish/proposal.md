# Proposal

## Why

The second playtest of Episode 2 (2026-12-05) found the breach weaker than designed:

- The invisible wall at the keeper door only appears after each guard has passed, so Josh can follow them into the
  Keeper's Service Hall while the door is open.
- The lab door the hide scene locks offers the player "Unlock door". It never declared `unlockBy: script`, so Josh can
  walk out mid-breach. Out in the spine he watches the Specimen Vault door being pried, the trails appearing and the
  lobby opening.
- From inside the lab the breach is sound only. The office kill's destruction is barely audible, and the screams come
  at the start instead of the end.
- The freight Stalker's new claw scrape is annoying and matches nothing visible. Since it now stays active after the
  escape, and every Stalker sound ignores walls, its steps are heard in the Sector Comms Post while Heins talks.

## What Changes

- **Player-only invisible walls.** `invisible_wall` can block the player only, letting NPCs through. The keeper-door
  wall stands whenever `D_W5c_keeper` is open in Josh's act, including while the guards jog through it.
- **Scene-locked doors stay locked to the player.** The lab (`D_W2_W3`) and offices (`D_W2_W4`) doors become
  `unlockBy: script`. A content test fails on any door a sequence locks unless the door declares who may unlock it.
- **The breach is seen from the locked lab.** While Josh hides, three things happen in the spine outside the lab's glass
  door:
  - The lab door's glass rattles and the Stalker snuffles at it, then it goes into the vent. Neither its body nor its
    shadow is seen (a shadow walk was built and then removed after playtest: it looked wrong on the floor).
  - The juggernaut's roar comes from up the spine.
  - Carts are thrown, tipped and rolled. A new sequence step throws or tips a named prop: a physical impulse with
    physics on, a scripted tumble with physics off.

  The spine's trails still appear only where unseen.
- **The office kill is loud, layered and ends in screams.** Several new ElevenLabs destruction layers overlap from
  places around the offices: a desk flipped, monitors bursting, the rack toppling, glass, the archive shelf. They run
  6–8 s and escalate. Both analysts' screams come at the end, then a crunch, then silence. All of it is played through
  the wall: muffled, but loud.
- **The freight Stalker is quiet beyond the hall.**
  - The claw scrape is removed.
  - Its sounds are muffled by walls and fade with distance.
  - After it slams the gate, once it is unseen, it is put to rest, so nothing carries to `W6`/`W7`.
- **Out of scope:** the reported random pauses. They were investigated (tutorial cards opening late, pointer-lock loss)
  and are deferred to their own change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `research-wing`:
  - the keeper-door wall stands while the door is open;
  - the hide scene keeps Josh locked in and shows the breach through the lab door (shadow, carts, roar);
  - the hallway equipment is thrown in view;
  - the office kill is louder and layered, with the screams at the end.
- `level-kit`: player-only invisible walls; a door a scene locks declares who may unlock it.
- `physical-interaction`: a scene can throw, tip or roll a named prop.
- `freight-storage`: no claw scrape; the Stalker's sounds respect walls and distance; it rests after slamming the gate.

## Impact

- **Kit and engine:**
  - `src/world/kit/` (`invisible_wall` player-only collision, a shadow-only creature or prop).
  - `src/world/level.ts` and the collision world, for a collider only the player hits.
  - `src/script/actions.ts`/`schema.ts` for a new prop-throw step, with physics in `src/physics/` per `docs/physics.md`.
  - A content test for scene-locked doors.
- **Level data (`research_wing`):**
  - `doors.json` (`D_W2_W3`, `D_W2_W4`);
  - `rooms/W5c.json` (wall);
  - `rooms/W2.json` (shadow path anchors, cart ids);
  - sequences `wing_breach.json` (`wing_breach_alarm` wall timing, `wing_breach_hide`) and the Jay and route states that
    open the two doors.
- **Freight:** `src/world/setpieces/freightStorage.ts` and `freight/freightHunter.ts` (rest after the gate slam, no
  scrape, occlusion), `src/audio/stalkerAudio.ts`, `src/audio/sounds/freight.ts`, `src/audio/creatureLoudness.json` and
  its test.
- **Audio:** new office destruction one-shots (`docs/audio-assets.md`, `CREDITS.md`).
- **Shared tree:** other sessions (`ep02-jay-encounters`) may hold uncommitted edits in `W2.json`, `W5b.json`,
  `wing_jay_pass.json` and `researchWing.test.ts`. Edit on top of them and commit only this change's hunks.
