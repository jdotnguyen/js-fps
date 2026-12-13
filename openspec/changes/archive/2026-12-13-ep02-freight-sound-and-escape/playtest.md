# Episode 02 Freight listening and playtest log

The clearest change is at dispatch. Neil used to plead under the instructions to restore power. In the new entry recording the PA ends at 14.17 s. The cage breaks at 14.85, Josh recognizes Neil at 15.62 and Neil answers at 16.64. His plea finishes at 20.05 before the yank at 20.74. The second PA waits until the drag and hopper scrape finish. Backup light comes on at 34.39.

## How to review

Open the local `previews/ep02-freight-sound/review.zip` or the adjacent `review/` folder. Start with `booth-comparison.mp3` at a fixed volume. The new take starts at 13.5 seconds. Then try `neil-after.mp3` and `gate-after.mp3`. `stair-hunt.mp3` follows the search and `service-after.mp3` covers the handoff. The WAVs are the unnormalized captures. MP3s are convenient excerpts only. See [takes.md](takes.md) for individual sources.

- Private frozen Episode 02 scratch builds, baseline before implementation and final after W7 recovery sequencing. Chromium at 960 × 540, default sound sliders, no native pointer lock. The four matched routes use normal physics. Separate muted and interaction-off checks are excluded from measurements.
- Stereo Web Audio output at the destination connection after the game compressor, 48 kHz float, before device playback. Each JSON row begins with elapsed captured audio seconds. `at` rows give camera x/y/z, yaw, pitch, active hunter x/z and game mode. Other rows give event name and payload. Allow about one capture buffer (85 ms) and a frame when comparing events. A snapshot is sampled every 150 ms. The first buffer starts with active audio. Logs use wall time including loading.
- Each route starts at its named `freight_*` jump with the same controls. Entry waits for backup, Booth waits another 5.8 s after opening, Open leaves immediately and Cover uses the chute and looks back. These are live runs. The camera is now free at the glass, and the listener turns the stair corner during the revised lamp drop. See JSON for small differences in position and facing.
- Direct listening and a 190 Hz high-pass / 5.5 kHz low-pass preview were available. The latter removes much of the footfall weight, but leaves the double sniff, speech, motor, lock and bar impact recognizable. No physical headphone or small-speaker checks, independent blind listener or unfamiliar first player were available. Experienced route times cannot establish the proposed four-to-six-minute first visit.

## Matched measurements

Each pair is baseline / final. Times and window lengths are seconds. FFmpeg EBU R128 integrated loudness and reconstructed true peak cover the whole mix in each window. Low is the mean level after a 125 Hz low-pass in dBFS. The glass window ends at gearbox onset in both builds. The earlier dialogue window includes overlapping PA and effects. The lamp and rack windows include different creature actions.

| Cue | File suffix | Start | Length | LUFS | dBTP | Low |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Entry dialogue | Entry | 9.4 / 15.3 | 5.8 | -12.5 / -17.1 | 0.7 / -0.8 | -15.5 / -22.7 |
| Glass | Booth | 2.731 / 2.731 | 2.389 / 4 | -15.3 / -12.3 | -1.7 / -1.2 | -15.1 / -20.9 |
| Hoist | Booth | 5.12 / 6.741 | 3.8 | -9.0 / -9.1 | 1.4 / -0.1 | -12.5 / -16.6 |
| Lift | Booth | 9.387 / 11.008 | 1.65 | -11.5 / -15.3 | 3.2 / -1.5 | -9.7 / -17.0 |
| Lamp | Open | 2.219 / 2.645 | 1.2 | -9.7 / -13.3 | -0.2 / -1.1 | -12.5 / -29.1 |
| Behind racks | Open | 5 / 5 | 4 | -9.5 / -17.1 | 1.4 / 0.0 | -13.1 / -16.6 |
| Bin | Cover | 2.048 / 1.963 | 1.35 | -8.1 / -9.2 | 2.1 / -0.6 | -13.1 / -22.3 |
| Gate | Cover | 6.827 / 6.741 | 2.4 | -14.8 / -16.1 | -1.0 / -2.7 | -15.4 / -23.5 |
| Strike | Cover | 11.861 / 14.421 | 1.2 | -8.1 / -8.5 | 1.2 / -0.8 | -12.5 / -14.8 |

Across the four full recordings, samples above digital full scale fell from 2,673 to 26 across both channels. The largest sample fell from +3.83 to +0.72 dBFS. The remaining overs followed bounding steps, at most seven consecutive samples on a channel (0.15 ms). No flat peaks appeared in the floating-point tap. Output devices can still clip those transients. The local mix leaves the shared compressor unchanged.

## Listener notes

- **Entry** at (64.5, 1.7, 64.1). The distant clatter and unanswered call precede dispatch. The close plea is intelligible. The gasp goes under the grab. Removing repeated drags leaves the moving scrape distinct in the dark. The radio carries the eye back to the floor after the light returns.
- **Glass** at (40.9, 3.9, 64.8). The earlier swell left an indistinct space. The close breath now has a nasal edge, two short pulls and a low release against the pane. The hold measured 4.01 s on both entry and booth runs. Shifting the draw later leaves Josh’s first syllable clear. Near-silence before the motor makes the turn legible.
- **Hoist and opening** from the booth. The gearbox catches across the hall a little to the right, about 0.4 s before the answering roar. The cable and landing are less distinct during the roar. “It didn’t see me” is clear before the parked clamp. The release sounds like a chain lifting in the distance. The retired second-console instruction no longer covers it.
- **Stair and racks** near (40.9, 1.7, 72.7) then (50, 1.7, 71.1). Strain, chain and metal on the floor lead into the response. The old stinger and second rack made a louder, bassier block. With the new mix a lighter glassy impact reads separately from the approaching low steps to the left. Lowering bounding steps and omitting their echo copies made the direction change easier to follow.
- **Reject bin** at (62.8, 1.7, 61.8). The warning and vent lead toward a distant metal hit behind and left. The response now starts about 0.34 s later. The rearm run lets the first opening pass and uses the second bin.
- **Gate** crossing (68.5, 1.7, 63.9), looking back from (71.9, 1.7, 64). Descent behind Josh at 6.74 s, relief at 7.25, bolts at 8.45. Approaching steps lead to one body thud and metallic strike ahead at 14.42. The shriek follows at 14.76. The lower impact layer and delayed cry separate the collision from the voice. The bars remain closed as the creature withdraws. Impact time varies with its approach.

## Gameplay checks

- **Immediate and delayed**. In the old Entry / Booth / Open recordings, escape followed opening or resuming in 10.84 / 17.41 / 10.50 s. In the new captures the same route took 13.14 / 16.56 / 10.50 s. These are audio-clock measurements, sensitive to frame stalls. The original scripted rack B fall is gone. In Entry and Booth, rack A fell 6.49 and 5.55 s after opening on a shoulder strike. The interaction-off delayed run also toppled A. A restored Open starts its hunt at dispatch without replaying the reveal or the knock.
- **Pursuit**. The final Entry sprint nearly intersects the Stalker at the turn by dispatch, with 0.4 m between sampled centers, but breaks contact before the catch threshold. The immediate Open run instead draws it back across the aisle behind Josh. The original sprint remains viable. Tests exercise obstructed and sustained contact, two retries, expiry and missed impacts.
- **Listening**. In `stair-hunt.mp3`, heard without video, the ring of a loose fitting resolves into a floor crash. Low approaching steps stop, a breath sounds, a pair of heavy contacts interrupt the pause, then another breath and a quiet gap. Josh whispers as the steps move away. The precise direction of the turn is harder to place in the filtered version. In the log the creature reaches the lamp, then moves clear of the route after about 26 seconds.
- **Visibility**. A muted, reduced-motion `freight_dark` run with physical interaction disabled followed the backup-lit route, turned away and back at the glass, escaped and produced one gate contact. Dust, hanging fittings and shelf motion remain world cues with camera shake reduced. A muted run produces no active audio buffer, so its timing comes from screenshots and the game log.
- **Connected**. The first full `josh_trails` run reached fire, Freight, Service and `cp_wing_comms` on foot. Rushing to W7 exposed a speech overlap. The revised run (`connected3`) threw canister B at 100.01 s, saw seven steps toward it in 2.47 s, escaped at 116.05 s, waited 12 s facing back, then sprinted into Service. The creature was still coming around the racks when Josh left. No collision is fabricated if it has yet to reach the gate. The cover runs demonstrate actual contact. The two knock entries at arrival in the connected trace are resets with `knocked: false`.
- **Handoff**. On the revised run Service locked and checkpointed on entry at 130.13 s. Josh spoke at 131.58–137.98. Heins began at 137.98 after the line ended. The final build was followed through the opening W7 exchange. The earlier run continued through the whole call. `josh_service` started its normal introduction once, with no fabricated impact. The focused suite checks reloading the actual checkpoint, where that introduction must stay finished.
- **Other routes**. From `freight_open` the canister run took 23.0 s, with 9 m minimum separation. The throw landed at (50.18, 0.88, 62.07), followed by a turn and two steps in 1.67 s. The driver now recognizes a pickup already made with the tutorial’s E key. The quiet run took 71.4 s. The 74.8 s chute run pulled the Stalker three steps toward the hopper in 1.93 s. At `freight_cover` the second bin landed at 16.64 s and Josh escaped at 21.50 s. The Jay jump reached its objective and played Jay’s line without Freight audio.
- **Catch**. In `riskCatch`, Josh hesitated at the stair foot, sprinted, then stopped in Lane 2. At 8.53 s the Stalker caught him and gave the catch roar. No route used a forced catch, a teleport, injected sounds or edited gameplay flags.
- **Background PA**. In `finalChute` a routine notice started at 68.95 s, just before the bin landed. The final adjustment reserves Freight’s three rooms for scripted PA lines. In `paCheck`, the warning at 67.93, vent at 69.04, bin at 69.97 and response at 70.32 now play without the notice. Escape took 73.4 s. The four matched captures predate this last background-only adjustment. While W3’s new tank was missing its registration, this check used an isolated build of the current code with W3 from HEAD. The shared room was left untouched.
- **Shared build**. After the W3 prop registration arrived, a fresh private build from the shared tree loaded Episode 02 and completed `freight-throw` in 23.1 s from the open checkpoint (`liveCheck`). All private game pages and servers were closed.

## Follow-up on the stair and pursuit

These headless Episode 02 checks supersede the earlier stair wait and pursuit results. Timings describe individual runs.

- From halfway down the stair at (40.85, 71.2), a level throw across the handrail landed at x 53.35 with physics on and x 54.93 with physics off. The player motor also fit through the turn onto the catwalk.
- On the quiet route the hunter reached the fallen lamp, then cleared the stair route by 6 m after 15.65 s. Josh waited behind the last rack for dispatch to clear and escaped in 54.1 s. The closest recorded approach was 2.68 m.
- Two audible running steps let the Stalker cut across to the dispatch corner. During tuning Josh ran through its body there. After the contact fix the immediate sprint from `freight_open` ended in a catch at 8.11 s. A separate test covers glancing contact.
- From `freight_booth`, waiting 5.8 s after release and then running the same lane also led to contact at the dispatch turn, 14.34 s after opening. Rack A fell on this run.
- On the same build the catwalk canister drew the Stalker away and Josh escaped in 24.2 s of simulation time with 9.03 m minimum separation.
- All 71 tests in the six focused gait, clearance, warehouse, hunter, encounter and throw files passed, as did type checking.

## Automated verification

- `npm test -- ep02` with the 16 focused files listed in `verifiedTests.log` passed 135/135. Coverage includes reverb and sample loading, the encounter, hunter, throws and retries, staging and clearance, the entry checkpoint and Service/W7.
- `npm run typecheck`, `npm run audio:audit`, `node --check scripts/playtest-ep02.mjs` and `openspec validate ep02-freight-sound-and-escape --strict` passed. No unused registrations or unreferenced audio files were reported.
- Local evidence stays in the ignored review folder. The change contains these notes and the source measurements. The headless restoration host records the breach sequence’s vent actions alongside doors, keeping the repeat-load comparison intact. A full campaign build, unscoped suite and human listening session were outside this check.
