# Proposal

## Why

The freight hall's Stalker clips through the hall and does not read as a 2.35 m predator. It runs under the Mezzanine
upright through the deck, squeezes into a 1.28 m gap behind the north stair that its 1.44 m body cannot fit, and stalls
against the cart in front of the cabin window. The stair-lamp knockdown sends it round the far side of `rack_b` through
a 0.82 m gap. It walks through the cargo it has just spilled. It turns and swings its arms at the speed of a small
animal. Of its sounds, only the deep roar is clearly heard: the steps and alert chitter are 7–12 dB quieter than the
roar and fall off fast with distance, and its arm swing is a thin whoosh that sounds like a kung fu move.

## What Changes

- **Freight hall layout.** The Mezzanine's north stair narrows from 1.8 m to 1.2 m, keeping its hall-side edge, so the
  gap to the wall behind it widens from 1.28 m to 1.88 m. The cart and its throwable canister, and the Stalker's patrol
  point, move out of the centre aisle in front of the cabin window. The stair lamp's crash point moves clear of the
  stair rail.
- **Knockdown #2 reworked.** When the stair lamp drops, the Stalker lunges at it, then flails into `rack_b` from the
  north lane where it already stands, and the rack falls south into the centre aisle. Its cargo spills south.
  **BREAKING** for the freight spec's "second Rapier cargo spill across the north return path".
- **Paths fit the body.** The hunter plans its routes with its body's radius (0.72 m), not 0.42 m, so it never takes a
  gap it cannot fit through.
- **Headroom crouch.** A hybrid predator under a ceiling lower than its standing height (the Mezzanine deck and catwalk)
  lowers into a crouched, slower gait, and rises again when clear.
- **Heavier movement.** The Stalker's body turns about a third as fast, and its sweep, coil and shoulder-charge
  sequences play about 1.5× slower with less jitter. Its head still snaps fast to a sound. Kill sequences keep their
  timing.
- **Pushes loose things.** With physical interaction on, the Stalker's body pushes loose physics objects (spilled cargo,
  spools, canisters) aside as it moves, each with an impact sound. During the flail, each claw swing throws the loose
  objects near that claw.
- **Stalker sound, everywhere it appears.** New ElevenLabs sets: heavy fleshy steps for prowl and run (between the
  Juggernaut's and the current hoof clacks), a loud alert shriek when it hears something (no more often than a set gap),
  and huge dragon-wing beats for its swings in place of the whoosh. Its sounds stay loud at a distance, and a test keeps
  its steps, shriek and swings within a set range of its roar.

## Capabilities

### New Capabilities
<!-- None. -->

### Modified Capabilities
- `freight-storage`: the north stair and the gap behind it, the cart and patrol point, Knockdown #2 flailed from the
  north with the rack falling south, the Stalker never pathing through gaps narrower than its body, and the Stalker's
  sound set (heavy steps, alert shriek, wing-beat swings, loudness) replacing the hoof-like steps.
- `creature-motion`: a hybrid predator crouches under low headroom, turns at heavy-creature rates, and has a flail move.
- `physical-interaction`: a creature's body pushes loose objects aside, and a creature's claw swings throw them.

## Impact

- `src/world/kit/freight.ts` (Mezzanine stair width, rack hinge side param, fallen collider and spill impulses),
  `src/data/episodes/ep02/levels/research_wing/rooms/freight_hall.json` (cart, canister, patrol anchor, `rack_b`
  params), `src/world/setpieces/freightStorage.ts` (stair beats, `RACK_B_KNOCK`, crash point, sound wiring),
  `src/world/setpieces/freight/freightHunter.ts` (nav radius, flail knock, pusher).
- `src/actors/creature/hybridGait.ts` (headroom probe and crouch, turn rates, flail),
  `src/data/creatures/stalker/poses.json` (sequence timing).
- `src/physics/interaction.ts` (a creature pusher, reusing `PlayerPusher` and `PhysicsProps.knock`).
- `scripts/creatures-generate.ts` (new prompts), `src/audio/sounds/creatures.ts`, `src/audio/stalkerAudio.ts`,
  `public/assets/audio/creatures/` (new files), `CREDITS.md` if the audio docs require it.
- Tests: `freightHunter.test.ts`, `freightStorage.test.ts`, `stalkerAttacker.test.ts`, `stalkerAudio.test.ts`, gait
  tests, and a sound-level test. The kill choreography is checked in the cast motion sandbox.
