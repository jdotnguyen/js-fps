# Proposal: Episode 2 audit, audio and VO notes

## Why

The user's Episode 2 playthrough audit left a set of sound, dialogue and pacing notes (numbers 1, 13-16 and 19-21 of
the audit). The intro radio call runs too fast to follow, the breach's big beats in the spine and the lobby land too
quietly, the lab and the decon door unlock with no reason given, the R16c scene leans on the flashlight that is being
removed (parallel change `ep02-audit-fixes`), and the scene before the credits is silent where Heins should be heard
hailing the dead guard.

## What Changes

- **Cold open (note 1):** Episode 2's baked dive-team call is slowed 20% as a whole (atempo 0.8 on the joined call),
  its subtitle cue times scaled by 1.25.
- **Cart throw (note 13):** when the juggernaut throws the cart and the cases in the spine, its louder second roar
  (`r16MonsterRoarBlackout`, Episode 1's ending roar) plays from up the spine instead of the plain roar, and the
  cart-throw impacts are louder.
- **Heins opens the lab (note 14):** after the throw, before the lab door unlocks, Heins comes on the radio: she is
  overriding the wing's locks, has opened what doors she can, and anyone left should get out through the north door.
  Then the door unlocks and the north objective is set. One new Heins line.
- **Lobby explosion (note 15):** as the lobby fire starts, before the fire door seals, an explosion (new ElevenLabs
  one-shot), a heavy camera shake, and debris and sparks blown out of the doorway into the spine. A new cosmetic
  debris-burst effect (`fx:debris` event) draws the debris.
- **Hoist noise (note 16):** in freight Cutscene 2, the hoist starting is a loud industrial lift noise (new ElevenLabs
  one-shot) and the Stalker roars toward it as its head snaps round, instead of a snarl.
- **Wait for Heins's call (note 19):** in the Sector Comms Post, Heins's order "through decon into Dispatch, kill your
  light" and Josh's "Light off..." are replaced: Heins tells Josh to stay put and wait for her call while she unlocks
  decon through to the Arrival Concourse; Josh answers; after she leaves she radios that she is almost there, then that
  decon is open and he should go now; then the decon door unlocks. The end at the concourse door is tightened. Four new
  lines (Heins x3, Josh x1); `wing_heins_split_02` and `wing_josh_split` are retired.
- **Cut-off (note 20):** Jay's "Giles! Okafor! It's between us!" (`wing_cut_jay_01`) is removed and the cut-off in the
  dark is quickened.
- **Hails before the credits (note 21):** during the Security Room's opening pan Heins hails Novak on the desk radio
  (new line), and after a pause the retired "...Danny?" (`secroom_heins_04`) plays, both before the cut to black, which
  still lands on a downbeat.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cold-open`: Episode 2's call is played 20% slower.
- `research-wing`: the cart throw's roar and impacts; Heins's radio before the lab unlocks; the lobby explosion and
  debris; Heins's wait-for-my-call orders and radio calls in the Sector Comms Post; the tighter concourse end; the
  cut-off without Jay's shout.
- `freight-storage`: the hoist's industrial noise and the Stalker's roar toward it in Cutscene 2.
- `security-room-scene`: Heins's hail and "...Danny?" during the pre-credits shots.

## Impact

- Data: `src/data/episodes/ep02/` sequences `wing_breach.json`, `wing_death.json`; dialogue `wing_breach.json`,
  `wing_death.json`, `security_room.json`; `cinematic/security_room.json`; `coldOpenCall.json`; `objectives.json`
  (`obj_wing_dispatch` title only).
- Code: `scripts/cold-open-bake.ts` (`stretch`), `src/world/setpieces/freightStorage.ts` (reveal's hoist beat),
  a new `src/render/fx/debrisBurst.ts` wired in `src/app/session.ts`, `src/script/actions.ts` (a skipped `fx:debris`
  emit draws nothing), sound registries in `src/audio/sounds/` and the ambience generator's manifest.
- Assets: `public/assets/audio/ambience/cold-open-call-ep02.mp3` re-baked; two new ElevenLabs one-shots; five new VO
  clips (Gemini TTS, pinned models).
- Docs: `docs/voice-casting-standard.md` (new lines, `secroom_heins_04` in use again), `docs/audio-assets.md` if a
  registry row changes.
- Tests: `src/world/wingDeath.test.ts`, breach/freight/security room tests where they pin the changed beats.
- Shares `wing_death.json` and `wingDeath.test.ts` with the parallel `ep02-audit-fixes` (flashlight removal); this
  change leaves the `wing:no_light` emit and the light lock to that change.
