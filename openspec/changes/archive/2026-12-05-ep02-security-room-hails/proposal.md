# Proposal

## Why

Episode 2's Security Room tells the player that this room matters later, but it doesn't connect the room to Heins and Jay, who are on their way there. If Heins radios the guard, unaware he is dead, the dead hand and Priya on the monitor become a threat walking toward our characters.

The first version (four calls inside the two shots) was heard and reworked on 2026-12-05:
- The fade from the platform to black felt like the picture simply stopping.
- The calls in the snap-cut crowded it.

The ending is now built around one continuous call that we follow from the train into the room, and on into the credits:
- Heins starts the call on Car B in her own voice.
- Her second try comes out of the radio by the dead guard's hand.
- Her last, "...Danny?", is heard over the credits, so we know the room is still live.
- A door opening behind the roll leads into the snap-cut of Priya walking in.

## What Changes

- **Car B departs, and the fade is gone.**
  - After `wing_heins_train_03`, Heins boards Car B and Jay follows her in. The doors close and the platform lights go out.
  - The car lurches away into the dark. Heins calls Novak from the cab in her own voice: "Novak, it's Heins. Pick up."
  - No answer comes. TAG FM 1 comes in underneath, and the picture **hard-cuts on a downbeat** of TAG FM 1 to the card naming the Security Room, which now reads SECURITY ROOM over **UPPER DECK** (was THALASSA DEEP, the whole station). Upper Deck is the area behind Departure's `D_R15a_R15c` (Upper Deck Access), and the name is now formal for Episode 4. The platform's 1.5 s fade to black is removed.
  - No travel beyond the platform is shown.
- **In the room:**
  - The station radio lies on the desk beside the dead guard's hand. The guard is named **Danny Novak**, in Heins's lines only.
  - The desk track and the hold on the hand play with the music only.
  - While the feed zooms in on Priya, the desk radio plays Heins's second try, quieter: "We're on Car B, coming to you. Get the spare card out of the safe."
- **Into the credits:**
  - About a second after the first headline card appears (3 s after the cut to black), the desk radio plays "...Danny?", quiet and unanswered.
  - One bar before the mid-roll snap-cut, the roll plays a station door opening, faint and muffled, in the room with the music radio.
- **The snap-cut:**
  - It opens with Priya already through the door. As she clears it, the desk radio gives one short squelch and static burst with no voice, as if Heins keyed the radio and said nothing.
  - She stops on it and turns to the camera. The cut back to the roll lands on a downbeat, and her hold is about 7 s.
- **Retired:** the "we're at Departure" line (`secroom_heins_03`). Said seconds after "we're on Car B", it would mean the ride took no time at all. Its recording stays unused.
- The calls use the game's radio voice on the menu audio engine. Each cue can be set quieter than the others. Calls are captioned "Heins [radio]: …" when subtitles are on. The in-car line is captioned by the game's own subtitles.
- The roadmap's Episode 2 ending is rewritten to match. Episode 4 still opens at Departure, after Heins has called Security from Car B with no answer.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `security-room-scene`:
  - **The platform ending:** Car B departs, and Heins makes her first call in the cab. The cut to the card is a hard cut on the beat, replacing the fade.
  - **The card:** it lasts two bars, so the room's first shot also lands on a beat.
  - **The room:** it gains a station radio and the zoom call.
  - **The credits:** they gain "...Danny?" and the door opening before the snap-cut.
  - **The snap-cut:** its hold is longer, it has the squelch, and it cuts back to the roll on the beat.

## Impact

- **Data:**
  - `src/data/episodes/ep02/sequences/wing_jay_pass.json`:
    - `wing_ep02_ending` is rewritten to board, close the doors, put out the platform lights, lurch the car and play the cab call.
    - `wing_ep02_ending_restore` replays it from Heins's turn.
  - `src/data/episodes/ep02/dialogue/wing_jay_pass.json` gains `wing_heins_cab_01`, the in-car call, unfiltered. It reuses `secroom_heins_01.mp3`, or a dry retake if that sounds too much like a radio.
  - `src/data/episodes/ep02/levels/research_wing/rooms/R16a.json` gains cab anchors for Heins and Jay.
  - `src/data/episodes/ep02/cinematic/security_room.json`:
    - The radio dressing.
    - The prelude cue `secroom_heins_02` on the zoom.
    - A new `roll` section holding "...Danny?" and the door, timed from the cut to black and from the snap-cut.
    - The key-up squelch in `midRoll`.
    - A `gain` on each cue.
    - A two-bar card reading SECURITY ROOM / UPPER DECK.
- **Code:**
  - `src/cinematic/securityRoomData.ts` validates the new sections.
  - `src/cinematic/securityRoom.ts`:
    - Plays the roll's cues on the radio clock between the shots.
    - Plays the door through a muffled room chain.
    - Plays the key-up.
    - Fits the card to two bars.
  - `src/cinematic/securityRoomAudio.ts`: the carried radio starts so that the platform cut lands on a bar line.
  - `src/dialogue/voicePlayer.ts`: a public key-up, the squelch and static with no voice.
  - `src/ui/credits.ts`: a mid-roll lead-in, telling the scene a set time before the roll reaches the snap-cut.
  - Plus the station radio kit, the voice wiring and the caption styles already built.
- **Assets:**
  - `public/assets/vo/secroom_heins_01.mp3`, `02.mp3` and `04.mp3` are used.
  - `03.mp3` is kept but unused.
  - A station door sound, either an existing one or a new one under `docs/audio-assets.md`.
- **Specs:** `security-room-scene` (see the delta).
- **Docs:** `docs/episode-roadmap.md`, `docs/voice-casting-standard.md` and `docs/PLAYTEST.md`.
- **Not affected:**
  - Episode 1's ride and credits.
  - Episode 2's credits opened from the title menu.
  - `wing_heins_train_03` and its reuse in Episode 3.
  - The radio music's level.
