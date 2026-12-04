# Proposal

## Why

Episode 2's story (docs/characters.md, amendments of 2026-12-03 "The radio" and "The trails and the fire", and
2026-12-04 "the vault guards") has the wing go wrong while Josh waits at the vault desk: Pruitt checks the juggernaut's
vault, finds it empty and is killed on the radio; Neil radios that something got out and that he is going to hide in
freight storage; back in the spine Josh finds two blood trails, follows the wide one north, and a fire in the security
lobby drops a fire shutter in his face, so he takes the freight route. The previous change (`ep02-vault-checkpoint`)
ends with Josh waiting at the desk (flag `wing_vaults_stopped`, event `wing:vaults_waiting`, the lobby door locked),
but nothing happens next: nothing emits the wing's siren event, no blood can appear on cue (a `blood_decal` is always
drawn), the engine has no fire, no fire shutter, and the freight door stands open from the start. This change is the
fourth of six that build Episode 2's story (the arrival, the synthesis lab, the vault checkpoint, **the breach**, Josh's
death, Jay's pass).

## What Changes

- **The readings go wrong.** A while after the guards leave Josh waiting (sooner if he reads a paper on the desk, never
  more than about 20 s), the desk monitor alarms. Pruitt reads it out, Kerrigan sends him round by the keeper's hatch to
  look at the Specimen Vault, and he leaves north through the lobby door, which locks behind him. The juggernaut's vault
  stands empty from then on (it goes the moment Josh is not looking at it).
- **Pruitt killed on air.** On Kerrigan's radio Pruitt reaches the keeper's hatch (open, its seal cut), goes in, finds
  the vault empty, and is cut off mid-scream by the juggernaut's roar. Kerrigan shouts for him. The station alarm
  starts: the spine's twelve red sirens turn, the spine's lights pulse red, and the PA, in TAG's passive voice, reports
  a containment breach. Flag `wing_breach`.
- **Josh is put somewhere safe.** Kerrigan orders Josh into the research offices and runs north after Pruitt; the lobby
  door shuts behind him. Josh walks into the offices himself (they get a few desks); the glass door locks behind him.
  While he hides: the Stalker Vault's door is forced (heard, and found pried open later), the spine's lights fail to a
  flicker, Neil radios that something got into the lab and took his leg and that he is going to hide in freight storage
  (Josh answers him on the radio), Kerrigan radios that Pruitt is gone and tells Josh to stay put, and then something
  heavy comes through the Specimen Vault's door and drags something north past the offices and out through the lobby
  door. Then quiet, the office door unlocks, and a checkpoint is taken.
- **Two blood trails.** Back in the spine: Neil's trail from the lab door across the spine into the freight entry hall,
  and a wide drag trail from the Specimen Vault's forced door north to the lobby door, which now stands open, and on
  into the lobby. The objective points north along the wide one. No bodies are shown.
- **The fire and the shutter.** Walking north along the trail, a fire bursts up in the security lobby and the lobby
  door, now a fire door with a wire-glass window, drops shut and seals; the fire is seen through the wire glass
  (animated flames, smoke, a flickering orange light, a muffled roar of fire). The PA reports the fire; Josh says
  freight is the way. Flag `wing_fire`. The freight door, locked until now, unlocks and the objective points to it;
  entering the freight entry hall starts the existing freight scenes untouched.
- **Loads and restarts.** Loading a save past the alarm puts the wing back as it was (sirens, lights, doors, guards and
  Neil gone, the trails, the fire).
- **Jay's act** (`jay_r16c`) shows the after-state: sirens turning, the spine bloodied with both trails, both vault
  doors forced, the lobby burnt out (fire out, scorch marks, dying light). Its doors stay open for Jay as the wing jumps
  open them; Jay's pass (change 6) decides the fire door.
- **Engine additions, kept generic:**
  - Room props shown or hidden by a flag (`shownWhen`, `hiddenWhen`), optionally only while the player cannot see
    them (`swapUnseen`), so blood, scorch and fire can appear on cue and stay after a load with no restore step.
  - A scenery creature told to hide while the player is looking at it goes once he looks away.
  - A `fire` kit prop: rising additive flame particles, smoke and a muffled fire loop; and a `fire` light pattern
    (a warm, uneven flicker).
  - A bulkhead door may have a wire-glass window (`params.window: "wire"`), seen through when shut, like the pressure
    door's porthole.
- **Debug jumps** `josh_breach` (Josh in the offices just after Kerrigan has gone; the hiding plays) and `josh_trails`
  (back in the spine with the trails, before the fire).
- **VO** for every new line (Kerrigan 5, Pruitt 4, Neil 2, Josh 3, PA 2), and two generated sounds (the fire's roar,
  its ignition).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `research-wing`: the breach (the alarm, Pruitt's death on the radio, hiding in the offices, Neil's radio, the trails,
  the lobby fire and the route into freight), the lobby door as a fire door, the freight door locked until the fire,
  restore on load, Jay's act's after-state, the `josh_breach` and `josh_trails` jumps.
- `scenery-creatures`: a hide asked for while the player is looking waits until he looks away.
- `level-kit`: props shown by flag; the `fire` prop; the bulkhead's wire-glass window.
- `render-lighting`: the `fire` light pattern.

## Impact

- Code: `src/data/types/level.ts` (prop `shownWhen`/`hiddenWhen`/`swapUnseen`), `src/world/level.ts` (flag props,
  the flag source), `src/world/kit/doors.ts` (bulkhead window), new `src/world/kit/fire.ts` (registered),
  `src/render/lights.ts` (`fire` pattern), `src/app/pacers.ts` (unseen hide), `src/app/session.ts` (flag source, pacer
  camera, jumps), `src/audio/sounds/` (two fire sounds), `scripts/ambience-generate.ts` (their prompts).
- Data: `research_wing`'s `doors.json` (`D_W1_W2` a windowed bulkhead, `D_W2_freight` locked), `rooms/W2.json`
  (trails, PA speaker, trigger, anchors, walk), `rooms/W1.json` (fire, scorch, trail), `rooms/W4.json` (desks, anchor),
  `rooms/freight_entry_hall.json` (Neil's trail), `rooms/W5a.json`, `rooms/W5b.json` (`hiddenWhen`);
  `src/data/episodes/ep02/sequences/wing_breach.json`, `dialogue/wing_breach.json`, `objectives.json`; new VO in
  `public/assets/vo/`, two sounds in `public/assets/audio/ambience/`.
- Docs: `docs/PLAYTEST.md`, `docs/voice-casting-standard.md` (lines recorded), `CREDITS.md` if a sound needs it.
- Episode 1: untouched. `src/data/episodes/ep02/episode.json` stays `comingSoon`. The freight set piece is unchanged.
