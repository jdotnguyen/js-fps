# Proposal

## Why

Episode 1 ends with Jay, Giles and Okafor together on the `R16` platform, falling back from the juggernaut. Episode 2
cuts from Josh's death straight to Jay alone in `R16c`, under a card reading "LATER", and nothing ever says where the
other two went. This change has the player hear the split happen, in the dark between the two acts, and close the
thread on the `R16a` platform. Giles and Okafor leave Episode 2 on a story thread that a later episode picks up. Jay
goes on with Heins alone.

## What Changes

- **The cut-off in the dark.** After Josh's hard cut to black, and before the "ARRIVAL DISPATCH" card, the screen stays
  black and the player only hears what happens. Jay runs off the platform. Giles fires his pistol behind him. The
  juggernaut charges Jay, tearing concourse metal, and ends up between Jay and the others. Okafor and Giles shout to
  Jay, close by, and he shouts back. Jay gets through `D_R16b_R16c`, it slams and locks, and the creature hits it once
  from the far side and goes quiet. A short radio check follows: Giles and Okafor are alive and up the concourse
  stairs, Jay is in Dispatch and can't get back to them, and Okafor's "We'll find another way round—" breaks into
  static. The radio stays dead for the rest of the wing.
- **The card loses "LATER".** It reads only "ARRIVAL DISPATCH". The fade-in on Josh's body and Jay's two lines stay as
  they are.
- **The dark scene can be skipped once it has been watched in the save slot.** Skipping lands at the card or the
  fade-in, with Jay's act state set exactly as if it had played.
- **The radio comes back at the train.** On the `R16a` platform, after Jay tells Heins that Burrill didn't make it, the
  radio squelches back into range (the train's rail bus is live). Okafor calls in. Giles says they are in the main
  stairwell, the lift is dead with its car stuck between decks, and they are climbing to the surface distress relay to
  get a call out above the rock. Jay tells them TAG is holding the relay. Okafor answers that they will un-hold it and
  tells Katie to keep him alive. Heins's existing "Then we stop waiting..." line closes the call.
- **New VO and sound.** Sixteen new lines (Jay, Giles, Okafor, Heins) and the sounds the dark scene needs: Jay's
  run up to the door, metal tearing on the concourse, and a heavy impact on the door. Existing sounds are used where
  they fit.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `research-wing`: "The cut to Jay" gets the dark cut-off scene, the card without "LATER", and a skip once watched.
  New requirements cover the cut-off scene, how it survives a load, and the squad's radio call on the `R16a` platform.

## Impact

- **Episode 2 data:** `src/data/episodes/ep02/sequences/wing_death.json` (the cut, a new dark-scene sequence),
  `sequences/wing_jay_pass.json` (`wing_jay_heins` platform scene), `dialogue/wing_death.json` and
  `dialogue/wing_jay_pass.json` (new lines), and VO files under `public/assets/vo/`.
- **Audio:** new sounds in `src/audio/sounds/wing.ts` (by `docs/audio-assets.md`), credited if third-party.
- **Tests:** `src/world/wingDeath.test.ts` (it checks the card reads "ARRIVAL DISPATCH / LATER") and
  `src/world/wingJayPass.test.ts` (the platform scene).
- **Story docs:** a `docs/characters.md` amendment recording where Giles and Okafor go.
- **Out of scope:** Giles's and Okafor's climb itself, the stairwell, the lift and the relay. A later change or episode
  builds those. Episode 1 is untouched.
