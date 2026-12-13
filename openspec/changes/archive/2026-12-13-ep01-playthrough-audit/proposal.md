# Proposal

## Why

A full playthrough of Episode 1 turned up ten problems, and the user has decided how to fix each one. The intro has about 40 locked lines between the dock and the kitchen. Two optional objectives glow nothing. The Lab B intercom is too loud. The blade creature shrieks every few seconds in every scene. Two objects in the Power Bay are either not highlighted or badly staged. The R16 flicker comes late. Up close, the flashlight burns textures to white, and its switch is a synthesized double click. This change gathers those fixes so four implementers can make them in parallel.

## What Changes

- **Intro pacing** (`intro_shift_change`, `briefing_gallery`, `slice01.json`):
  - Cut the arch-alarm banter. Giles now passes the arch like everyone else.
  - Cut Giles's posture line, Bram's lines, Giles's coffee-count teasing with Priya, and his closing line.
  - Remove the quarantine PA from the walk to the kitchen.
  - Okafor turns to Giles for "Kitchen. Before he gets worse."
  - Jay walks from the booth into the Commons himself instead of on rails. The intro takes the view back for the Commons pan and the kitchen beat.
  - Bram serves the mugs without speaking.
  - Briefing: cut Heins's lock-the-door line, the door lock that goes with it, and "Ring three pump." / "She loves me.". Keep "Doctor, med checks… Giles..." and "Let me guess. Ring three pump.".
  - Delete a cut line from the dialogue JSON only when nothing else in the repository uses it.
- **Map station highlight**: add a `map:<stationId>` reference for highlights and objective targets. The three wall-map optional objectives point at their station and make it glow.
- **Lab B intercom 20% quieter**: change the Lab B intercom prop's existing per-intercom `level` from 2.2 to 1.76. The medbay intercom does not change.
- **Blade creature voice**:
  - The constant shriek plays only in scenes that turn it on. Only `r10_ambush` does.
  - The R06 hunter shrieks once, as it rises from its drop, and never on bursts or lunges.
  - After the R10 sever, the elite leaves R09 and is despawned once Jay cannot see it. Duct bangs and a new vent-crawl recording then move away from R10 through the R09 ducts.
- **R11 power cell highlight**: the spare cell glows until Jay carries it, then the dock glows.
- **R11 Giles**: Giles no longer points during the dead-battery line. He stands with his arms at his sides. If the cell goes in while he is still talking, his line is cut and "Phase two. Rail bus taking load." plays at once. A new `stopLine` sequence step does the cut.
- **R16 flicker**: the flicker starts 2.8 s into the 3.8 s pan, not after it.
- **Flashlight**: the beam dims when the surface at its centre is close, so near surfaces stop clipping to white. The player flashlight also scatters less light forward in volumetric fog. Its colour stays the same.
- **Flashlight clicks**: separate ElevenLabs ON and OFF clicks replace the synthesized double click. The synth plays until the recordings load.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `intro-sequence`:
  - The squad's arrival at the arch, the kitchen scene and Bram's service lose lines.
  - Jay walks to the Commons himself. This replaces the on-rails walk and the heading shot.
  - The end-of-intro flags drop `pa_quarantine_played`.
  - The gaze scenario uses lines that still exist.
- `morning-briefing`: the gallery door no longer locks during the briefing, and the skip end state follows from that.
- `dialogue-channels`: the "PA over the banter" example moves off the removed intro PA.
- `voice-playback`: the example story line moves off a cut line of Bram's.
- `hud-wayfinding`: wall map stations glow for their optional objectives. The Power Bay spare cell glows until Jay carries it.
- `blade-creature`: the constant shriek is turned on per scene, and the hunter shrieks once as it rises.
- `flooded-tunnel`: the maimed elite escapes into the vents after the R10 ambush.
- `transit-wing`: the R11 phase-two beat (no pointing, the line is cut on an early insert) and the R16 flicker timing.
- `player-flashlight`: close-range dimming, and separate on and off click recordings.
- `volumetric-fog`: the player flashlight scatters less light forward in the mist.

## Impact

- Data:
  - `src/data/episodes/ep01/sequences/` (`intro_shift_change`, `briefing_gallery`, `action_tunnel`, `action_climax`)
  - `dialogue/slice01.json`, `objectives.json`
  - the `R03` and `R09` room files
  - `src/data/items.json` is not touched
- Code:
  - `src/script/actions.ts`, `host.ts`, `gameHost.ts` (the `stopLine` step)
  - `src/data/highlights.ts`, `src/data/types/objectives.ts`, `src/game/guidance.ts`
  - `src/audio/bladeVoice.ts`, `src/ai/huntShrieks.ts`, `src/ai/enemyGame.ts`
  - `src/render/flashlight.ts` and a new range probe, `src/render/volumetricFog.ts`, `src/app/session.ts` (wiring)
  - `src/audio/sounds/player.ts`, `src/audio/sounds/creatures.ts`, `src/world/demoRoomAudio.ts`
- Assets: new ElevenLabs clips under `public/assets/audio/creatures/` (vent crawl) and `public/assets/audio/player/` (flashlight on and off). The two `blade-shriek-lunge` clips are retired.
- Scripts: `scripts/creatures-generate.ts`, `scripts/pickups-generate.ts`.
- Tests:
  - updated: `src/script/intro.test.ts`, `briefing.test.ts`, `action.test.ts`, `src/audio/bladeVoice.test.ts`, `src/data/highlights.test.ts`, `src/render/flashlight.test.ts`
  - new: `stopLine`, the range probe, the R10 escape
- VO mp3s and `scripts/vo-takes.json` are left as they are. Takes stays a generation record.
