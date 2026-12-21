# Adding a sound

How to add or replace game audio. The behaviour these steps serve is specified in
[`openspec/specs/audio-assets`](../openspec/specs/audio-assets/spec.md).
Dialogue voice lines follow [voice-casting-standard.md](voice-casting-standard.md) instead.

## 1. Find or generate the file

Look for a recording you may use before generating one, in this order:

1. **CC0** (public domain): OpenGameArt, Freesound with the CC0 filter.
2. **CC BY** (credit required): fine, with its `CREDITS.md` line.
3. **Royalty-free game packs** that allow use in a commercial game without credit (for example the Sonniss GDC
   bundles).
4. **ElevenLabs**, for whatever none of the above has.

Never use a clip under a non-commercial (NC) or share-alike (SA) licence. Check the licence on the clip's own page
when you download it, not from a search result or a pack listing, and record it in `CREDITS.md` (step 3).
Loudness-match a downloaded clip to the sounds it plays beside and run it through the room's reverb before keeping it.

To generate with ElevenLabs, put `ELEVENLABS_API_KEY` in `.env`. Each script has a manifest of prompts at the top;
add an entry there, then generate it:

| Kind | Script | Output folder |
| --- | --- | --- |
| Ambience beds, spatial emitters, one-shots | `npm run ambience:generate -- --id <id>` | `public/assets/audio/ambience/` |
| Door motion and access feedback | `npm run doors:generate -- --id <id>` | `public/assets/audio/doors/` |
| Footsteps | `npm run footsteps:generate -- --id <id>` | `public/assets/audio/footsteps/` |
| Creature movement, cover strikes, arm swings, blind vocalisations, and passive loops | `npm run creatures:generate -- --id <id>` | `public/assets/audio/creatures/` |
| Supply pickups: pistol rounds, shotgun shells, medkit | `npm run pickups:generate -- --id <id>` | `public/assets/audio/pickups/` |
| The flashlight's on and off switch clicks (`flashlightOn`, `flashlightOff`; the synthesized `click` stays as the fallback until they load, and for doors and sequences). Same script, own output folder | `npm run pickups:generate -- --id flashlightOn1` | `public/assets/audio/player/` |
| Episode 2 3D chemical synthesizer foley and lab bay ambience | `npm run chem:generate -- --id <id>` | `public/assets/audio/chem/` |
| Examine-object foley, close and dry in Jay's hands: raise, lower, press, latch, ratchet tick (three takes), slide, hinge, take, clunk. Ids for the controller are in `src/audio/examineSounds.ts` | `npm run examine:generate -- --id <id>` | `public/assets/audio/examine/` |
| Infected-kill body sounds (bone crunches, tearing, the burst, blood on glass, drips, the creature), and the player's own hit impacts and low-health heartbeat, and a squadmate's stomp, shove and ankle-latch scrabble | `npm run gore:generate -- --id <id>` | `public/assets/audio/gore/` |
| Spent-casing landings (brass and shotgun hulls, per floor surface). Its manifest mixes CC0 cuts, whose raw downloads live in `../audio-src/casings/`, with ElevenLabs prompts | `npm run casings:generate -- --id <id>` | `public/assets/audio/weapons/casings/` |
| Physics impacts (loose props hitting things, severed pieces landing), all cut from CC0 recordings whose raw downloads live in `../audio-src/physics/` | `npm run impacts:generate -- --id <id>` | `public/assets/audio/physics/` |

`--list` shows the manifest, `--all` generates everything missing, and `--force` regenerates.

The squad's covering-fire gunshot (`squadPistolShot`, `public/assets/audio/weapons/squad-pistol-shot.mp3`) is a
downloaded clip, not generated: "pistol shot" by mrfriends on Pixabay, raw download in
`../audio-src/weapons/mrfriends-pistol-shot-233473.mp3`. It was made mono, its leading silence and silent tail trimmed
(1.35 s, a 0.2 s fade-out), and raised 3.3 dB into a -1 dB limiter; the game varies its pitch ±4% per shot.

Do not add a new procedural synth for a new sound: procedural audio is fallback-only.

Kill sounds (`data/kills.json`, infection-kills spec) name a list of sounds per event: the first that exists plays, so a
recording still to be generated falls back to an existing stand-in (`kill_crunch` -> `fleshTear`). After
`npm run gore:generate -- --all`, `npm run gore:generate -- --register` prints the `samples` entries to add. Voss's
panting and whimpers (`voss_panic_breath`) are vocal reactions, so they come from Gemini TTS:
`node --experimental-strip-types scripts/vo-reactions.ts --only react_voss_panic`, then register
`react_voss_panic_01..03.mp3` under `voss_panic_breath`. Her screams stay the credited OpenGameArt clips.

## 2. Register it by name

Add the file to `samples` in the area file it belongs to, under `src/audio/sounds/`:

| File | Sounds |
| --- | --- |
| `ambience.ts` | Station room beds, spatial emitters, hull, water, console, hydroponics and med bay one-shots |
| `chemSynth.ts` | Episode 2 3D chemical synthesizer valve/pour/synthesis foley and lab bay ambience |
| `cinematic.ts` | The cutscenes, which a play session never loads: the post-credits scene's lounge track, bass hit and phone (`scripts/cinematic-audio-render.ts`), and the Sub Descent's beds and one-shots (the ambience generator's `sub*` entries) |
| `commons.ts` | The Commons chairs, tables, kitchen, coffee and murmur |
| `creatures.ts` | Creature voices, gaits and movement, including the vent escape |
| `docks.ts` | The dock checkpoint, the dive bay launch hall and the supply sub |
| `doors.ts` | Door motion and access feedback |
| `examine.ts` | Examine-object foley (examine-objects): played non-positional, close, in Jay's hands |
| `flood.ts` | Standing water, the flooded tunnel and pump room, the valve cutscene |
| `footsteps.ts` | Boot steps and wading |
| `impacts.ts` | Loose props and severed pieces hitting things |
| `kills.ts` | Infected-kill body sounds and the R08 and Lab B scenes |
| `player.ts` | The flashlight (its sampled on and off clicks, and the synthesized `click`), supply pickups, hits on the player, the low-health heartbeat and breathing |
| `power.ts` | The station blackout and the R11 power bay |
| `roomLife.ts` | Living-station room beds, emitters and room-life foley |
| `squad.ts` | Giles and Okafor breaking free of the infected: the stomp, the shove and the ankle-latch scrabble (their hit impacts reuse `player.ts`) |
| `road.ts` | Episode 4 evening. `roadWindowRain` plays at the glass, `roadQuay` rises through the open balcony and `roadDrizzle` continues onto the pavement. `roadCarPass` plays intermittently. All four use the ambience bus and the matching IDs in `scripts/ambience-generate.ts`. The stereo and horn use `scripts/road-records.ts`. |
| `stairwell.ts` | Episode 3's Main Stairwell: the Deck 1 bulkhead's hits, its breach boom and crumbling debris, the alarm loop, and the chase's music (a chase loop and the aftermath drone, ElevenLabs music, their prompts beside them) |
| `transit.ts` | The departure bay, the transit ride and the R16 arrival |
| `ui.ts` | Menu sounds |
| `weapons.ts` | Weapons and spent casings |
| `wing.ts` | Episode 2's research wing: the lobby fire's roar, the blast before it (`wingLobbyExplosion`) and its flashover, the offices torn apart (`wingOfficeThrash`, a splice of two generations: ElevenLabs's one-shots fade out after about 4.5 s) and the lobby desk smashed (`wingLobbyDeskSmash`) |

A new area gets a new file, listed once in `src/audio/sounds/index.ts`. Only one area file may define a name
(`src/audio/soundAreas.test.ts` checks this). `src/audio/sounds.ts` only re-exports the index, so code keeps importing
from it.

Several files under one name become variants, picked per play. If the name matches an existing procedural sound in an
area file's `specs`, register the file in that same area: it replaces the procedural sound as soon as it decodes, and
the procedural version stays as the fallback.
Play it by name (`audio.play('<name>', ...)`, or a sequence `{ "do": "sfx", "id": "<name>" }`).

**Occlusion.** A one-shot `audio.play` on the `sfx` bus with a `position` is muffled automatically
when a wall or closed door is between it and the player (in-world-audio spec, "World sound
occlusion"); through a glass partition only, it is just slightly quieter and duller ("Glass muffles
lightly"). Pass `occlude: false` for a sound that must play as authored or that already handles
occlusion itself. Sequence and kill sounds, footsteps, loops and the other buses are never muffled
this way. Sealed observation glass (`docs/modular-grid-standard.md`) is the exception: it muffles
one-shots, footsteps, and sequence and kill sounds (`occlude: 'sealed'`) harder than a closed door,
except a sound made on the pane. A live room intercom carries a muffled sound at its unmuffled level.

**Through a wall.** A scene that plays something happening in the next room (the analysts' deaths in
`wing_breach_hide`) marks each `sfx` and `say` step `"through": "wall"` (openspec `ep02-wing-pacing` D8). The sound
comes from its source with straight-line distance falloff and one fixed muffle in place of the world occlusion and the
voice path: a 900 Hz low-pass and ×0.55 gain, the same for effects and voices (`throughWall` and `throughWallVoice` in
`src/audio/occlusion.ts`). Within 0.6 m of the listener nothing is muffled. A line also gets `gain: 1.6` so it sits over the
effects.

**Station-wide sounds.** A sound that stands for the whole station (a power failure, a power return, an alarm) is
listed in `stationWide` in its area file (`power.ts`, `transit.ts`, `freight.ts`), which `sounds/index.ts` collects as
`STATION_WIDE_SOUNDS`. The engine always plays one at the player at its set loudness and drops any position it is given,
and `src/audio/stationScope.test.ts` fails when a sequence or a set piece cue gives one a position. A set piece cue for
one has no `at` and no echo copies. Echo copies of a freight cue are placed from the hall's own walls
(`world/setpieces/freight/freightCue.ts`).

**Room reverb.** A room picks its reverb with `atmosphere.reverb` in its JSON. The presets are in `src/audio/reverb.ts`:
`metal_corridor` (the fallback for any unknown or missing name, `large_hall` included), `metal_hall`, `small_office`,
`flooded` and `freight_hall`. `freight_hall` is Episode 2's Freight Storage only (ep02-freight-sound-and-escape D4). It
is the metal hall made bigger and darker, 3.5 s, with a short predelay, widely spaced early reflections and a low-mid
body (`resonance`, a band of the tail added back at 170 Hz). Don't opt another room into it. A room that needs a new
space gets its own preset. A new preset's impulse response may be no longer than `flooded`'s (`reverb.test.ts` checks
it), since the engine keeps every convolver it builds and runs two during a room crossfade. Check a new sound through
the room's reverb before keeping it.

**Freight cue distances and takes.** A freight cue (`freight:sound`) plays its direct sound and, for large impacts and
calls, two echo copies off the hall's walls. All of these plays use one take, chosen once per cue. Steps, sniffs, purrs
and breaths (`isDryCue`) are always one clean play with no echo copies. Each cue's distance (full level out to it, then
falling off) is the cue's own `refDistance`, else its sound's entry in `FREIGHT_REF_DISTANCES`, else 4.5 m for the
Stalker, else the engine's 1.2 m. The direct play and its copies share it. Tune a distance at the listener positions in
`docs/PLAYTEST.md`, not from file loudness. Where one sound serves two jobs (the reveal's landing and the gait's hand
touchdown are both `stalkerHandSlamConcrete`), give the cue its own `refDistance` instead of listing the sound.

**Radio tracks.** A track the station's radios play is listed in `RADIO_TRACKS` (`src/audio/radio.ts`), not in an
area file, and every radio plays it through the one cheap-radio chain (`buildRadioChain`). The in-world radio is
diegetic: it sits at its place in the room, on the `ambience` bus, so the ambience volume sets its level. The office
radio under Episode 2's end credits (`startOfficeRadio`, ep02-ending-and-credits D5) has no place and no panner. It is
the credits' music, so it plays on the menu engine's `music` bus, and the music volume sets its level.

## 3. Credit anything you did not generate

A clip from anywhere else (OpenGameArt, Freesound, a purchased pack) must be listed in
[`CREDITS.md`](../CREDITS.md) with its author, source link and licence before it ships.

## 4. Check

Run `npm run audio:audit`. It fails when a procedural sound, a registered sample or a file in
`public/assets/audio/` is not used by anything. `npm test` runs the same check.

## Upper Deck scripted sounds

Register room and approach samples in `src/app/upperSamples.ts` for the shared sample planner. Include all variants for actors created by scripts, including restores. Start a fresh scratch session at ud_start, ud_annex, ud_lock and ud_lift. Check for missing buffers and played-before-load warnings, then simulate a failed decode and check the fallback. Listen for distinct alerts, pursuit and attack sounds around corners and after pause at ud_plant and r06.

Run `node scripts/upper-foley.mjs` to rebuild the shared glass smear and the joint, tissue, breath and skull layers from the project recordings. The layered sounds use the existing sources and licences. Check Ellis with music muted and compare the final Laundry roar.
