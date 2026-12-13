# Proposal

## Why

Episode 3 is thin next to Episodes 1 and 2. It has one objective (theirs have 19 and 21), no fight with ordinary
infected, and an estimated 10-13 minutes of play against Episode 1's 25-30. It is also all peaks: the stairwell chase,
the Stalker in the dome, then Hale, with only a 24 m bridge between the last two. The Stalker returns a minute or two
after it "dies", Hale's death is not earned because the player never sees what he did up here, and Okafor, the doctor, is
played for a whole episode without treating anyone.

## What Changes

A side wing off the Skybridge airlock, before the bridge, about the people Hale locked out when he sealed himself in. It
adds an estimated 8-10 minutes.

- **The bridge has no power.** The way across is shut until the wing's power is back.
- **Signals Exchange.** The seven held distress calls sit on a patch board. Patching each line plays its call. Okafor
  cannot listen to number 04, from Medbay. Number 07 is Hale's assistant, outside his door, and then there is knocking.
- **The operator.** A dead operator sits nearby. Every time the player has looked away, something about them is
  different. They do nothing more until later.
- **Stitching.** The assistant, Mina Castell, was caught by the door Hale closed. Okafor stitches her in a full-screen
  scene on the wound while her friend, who said to see to her first, dies and turns behind him, heard and not seen.
- **The friend.** Okafor has to shoot him, with a dead guard's pistol.
- **The breakers.** Three breakers bring the power back and the dead staff up, the operator first. Okafor runs between
  them with few bullets while Giles guards Mina.
- **Outside Hale's door.** Giles works on the lock while the player walks the bridge and the three talk. Okafor tells the
  story of the welder for the first time. Something heavy drags through the duct overhead, towards Hale. The scene can be
  skipped to the door opening.
- **Mina** comes along, answers Hale when he begs to be let out, and stays in the Relay Dome at the end.
- **A glimpse of Hale's private lift**, one seat and no power, for Episode 5.

Story decisions for Episodes 4 to 6 go into `docs/episode-roadmap.md`: Mina dies at `R16a` over Jay's radio in Episode 4,
and Episode 5 shows that Okafor gave her the lift's only seat.

### After the first playtest (2026-12-11)

- **The breakers in the dark.** The hall breaker comes first and puts every light out. Okafor's flashlight fails and is
  struck back to life ("There it is."). Back in the Exchange the risen stand in the dark and come once a light finds them.
  Giles stays beside Okafor.
- **Objectives that say what to do**, with everything the story needs required.
- **The dome's rock shelf** no longer comes up through the front office floor.
- **The four rooms rethought and dressed**, with props from outside the kit where it falls short, and blood round the dead.
- **The stitching says what to do now**, in one calm panel.
- **Held:** much more ammunition and the pistol's fate (given to Mina before Hale's door) wait for the overhaul of Hale's
  room.

## Capabilities

### New Capabilities

- `signals-wing`: the wing off the airlock: its rooms, the patch board and its calls, the operator, Mina and her friend,
  the breakers, checkpoints and restore.
- `wound-stitching`: the full-screen stitching scene: its steps, input, forgiveness, skipping, reduced gore, and the
  off-screen sounds tied to its progress.

### Modified Capabilities

- `skybridge-relay`: the bridge is shut until the wing's power is back; the conversation at the gallery door and the
  Stalker overhead; Mina in Hale's scene and in the ending.
- `first-person-body`: an act can carry its own loadout, apart from the one the player carries between episodes.

## Impact

- **Order:** built after `ep03-conservatory-overhaul` and `ep03-conservatory-blackout` are archived. Mina's part in
  Hale's scene and the ending is built after `ep03-relay-finale-polish`, which reworks both.
- **Level data:** new rooms, doors, checkpoints and an act in `src/data/episodes/ep03/levels/stairwell/`; a new door
  between `B01_entry` and `B01_skybridge`. No existing room moves.
- **Episode data:** Episode 3's `objectives.json`, `documents.json`, `credits.json`, new sequences, and new dialogue files.
- **Code:** a new set piece and its wiring, the stitching screen and its rules, `src/game/playerActs.ts` and the loadout
  handling, `src/app/stairwellCheckpoints.ts`, the debug jumps.
- **Voice:** about 45-55 new lines: the held calls, Mina, her friend, Giles and Okafor. New speakers for Mina, her friend
  and the callers.
- **Sound:** the patch board, the stitching, the duct, and the friend's breathing.
- **Docs:** `docs/episode-roadmap.md`, `docs/characters.md`, `docs/voice-casting-standard.md`, `docs/PLAYTEST.md`,
  `CREDITS.md`.

Out of scope: anything in Episodes 4 to 6 beyond the notes in the roadmap, the Stalker appearing in the wing, and
changes to the stairwell or the Conservatory.
