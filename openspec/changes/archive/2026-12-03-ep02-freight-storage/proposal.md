# Proposal

## Why

Josh Burrill's solo route through the Port Wing needs a terrifying, physically grounded horror encounter with the blind Stalker. Starting in a moody, spotless TAG Industries warehouse where access to the elevated Mezzanine is physically blocked until a denied exit triggers a gruesome scientist-abduction blackout builds genuine dread in the dark—then escalates through a shadowy tease on power restore, dual physics-driven rack knockdowns, echoing predator audio, and a sound-driven stealth escape using throwable lures and the Reject Chute.

## What Changes

- **Solo Entry, Attached Rooms & Hybrid-C Mezzanine Gating:** Josh enters alone (no Okafor or Giles) from a clean Port Wing entry hallway through industrial double doors into a moody, spotless `32 × 24 m` (`7.2 m` ceiling) Freight Storage hall filled with 4 parallel rows of tall (`4.8 m`), long (`7.0 m`) clean racks (zero rusty/dirty textures or weathered signs). On arrival, all 5 West-to-East lanes to the `+2.2 m` two-stair Mezzanine are physically blocked (including a wide shipping box wedged tightly from the NW rack to the west end of the North Reject Hopper, a rolling wire cage in Lane 2, a suspended hoist cargo container blocking the center aisle, and barricades/crates in Lanes 4–5).
- **True Physical Overhead Fan Shadows:** Replace the fake `cookie: "fan"` projector on `freight_fan_light` with genuine shadow-map casting: mount the bright warm high-bay spotlight *above* the physical 5-blade ceiling fan and support cross-beams, and register the rotating rotor as a dynamic shadow caster so the blades, hub, duct ring, and ceiling support beams cast true shadows that slow down and freeze in 1:1 sync when the lights die.
- **Act 1–2 Crawling Scientist Cutscene, Hopper Abduction & 250+ Blood Massacre:** Trying the locked Exit Grille plays a calm Station PA denial and launches Cutscene 1: a real rigged male scientist (`botanist_1.glb`, blood-stained) crawls desperately on his elbows begging for help (male Gemini TTS VO) before being yanked backward by the Stalker—which violently smashes the Lane 2 rolling cage aside and drags him straight north up into the Reject Hopper while he continues begging to be saved (his voice echoing down the chute between ElevenLabs dragging, metallic scraping, and bone-crunching SFX). The lights die, the real fan coasts to a stop, and 250–350+ photographic CC0 blood decals trail from the W/E gap all the way north and vertically up the Hopper wall. Josh must step through the freshly cleared bloody lane in the safe dark (zero death risk, quiet eerie tension music) to reach the Mezzanine.
- **Act 3 Mezzanine Power Restore, Subtle Silhouette Tease & Hoist Clear:** Restoring power / parking the hoist at the Mezzanine brings back the lights and true rotating fan shadows, lifts and swings the suspended center-aisle container clear of Lane 3, and plays a brief, restrained tease—only a fleeting partial shadow/limb slipping out of sight behind a far rack paired with an echoing predator noise, never revealing the full creature in the open.
- **Act 4 Dual Scripted Rack Knockdowns (Rapier Physics), Anti-Clipping Stalker, LMB Throwable Lures & Calm Exit:** Releasing the Exit Grille raises it, flips its lamp red to green, wakes the live lethal Stalker (with per-frame `CollisionWorld` push-out, centerline-buffered pathing, and IK limb clamping so it never clips through racks), and triggers Rack Knockdown #1 watched from the Mezzanine (ElevenLabs steel collapse + Rapier rigid-body crates/drums tumbling across a return lane). Descending the North Mezzanine stairs triggers a jump-scare stinger/song and Rack Knockdown #2, spilling a second wave of Rapier cargo across the north return path. Josh can pick up small objects around the room and throw them with LMB—enraging the Stalker into a loud echoing roar before it charges the impact site—or trigger the reusable Reject Chute switch, then escape into the calm Port Transfer Vestibule.
- **Global Stalker Audio Overhaul & Warehouse Echoes:** Keep `stalkerCatchRoar` untouched and override all other Stalker sounds game-wide (`src/audio/sounds/creatures.ts`, `stalkerAudio.ts`, `freight.ts`) with heavier sub-bass, louder presence, sharp hoof-like concrete footsteps, two distinct idle layers (gross wet/oozing organic noise + Jurassic Park raptor-style deep bassy purr), an enraged distraction roar, and realistic wall/rack echo reflections.

### Playtest round 2 (2026-12-02)

A playtest found ten problems; design decisions 8-15 cover them and replace the parts of the items above they name.

- **Fan:** blade and hub shadows were enlarged about 8.8x because the blades sat 0.8 m under the light; the rotor moves down onto a down-rod with narrower blades, and the hoist bridge no longer passes through it.
- **Blockers:** the lane blockers look shoved by the creature (angled, tilted, jammed, with spilled cargo and scrapes); the rest of the room stays spotless.
- **Cutscene 1:** the scientist (Neil Ashby) crawls out half hidden from between the North racks, already bled out, saying only a weak last breath. The Stalker, unseen but for at most a forelimb, grips his ankle and drags him over the bin lip and up the chute, its growl and drag sound following him the whole way. The hopper's blood lies only on real surfaces.
- **Power restore:** essential power only. A PA line announces partial capacity, the fan and its light flicker on, the rest of the hall stays dark through Act 4, and the breaker noise draws a roar.
- **Cutscene 2:** the invisible silhouette tease becomes the fan-pool blind kill. A second scientist (Tomas Reyes) creeps through the fan's light, the Stalker stands still at its edge, he knocks a glass over, and it kills him by sound. Josh then says it is blind but hears.
- **Stalker:** racks fall only when the Stalker charges into them; it never stands frozen after an attack; it charges upright; hard hits throw sparks and a metal impact.
- **Dependency:** the cutscenes and Stalker behavior need `stalker-motion-and-kills` (the Stalker's new motions, and the kill system accepting it as an attacker). The fan, blockers, hopper blood and power changes do not.

## Capabilities

### New Capabilities

- `freight-storage` covers the Port Wing solo freight storage encounter: entry hallway, moody 4-row clean warehouse, Hybrid-C Mezzanine gating, true physical overhead fan shadows, rigged crawling/begging male scientist Cutscene 1 & Hopper blood trail, safe dark search, restrained Cutscene 2 silhouette tease, dual Rapier-physics rack knockdowns + North stair jump-scare stinger, anti-clipping blind Stalker pursuit, LMB throwable lures + Reject Chute diversions, catch roar cutscene & Death Overlay, and calm exit vestibule.

### Modified Capabilities

- `stalker-audio` / global Stalker sound bank: overrides non-catch-roar Stalker sounds globally with heavy sub-bass hoof-like footsteps, gross wet oozing + deep Jurassic-Park raptor purr idles, enraged throw-distraction roars, and warehouse wall/rack echoing.

## Impact

Episode 2 owns the rooms (`freight_entry_hall`, `freight_hall`, `freight_exit_vestibule`), sequence, dialogue lines (`pa_freight_denied` + male scientist plea VO), objectives, and freight audio area (`src/audio/sounds/freight.ts`). Global Stalker audio overrides update `src/audio/sounds/creatures.ts` and `public/assets/audio/creatures/`. Physical rack spill integrates with the existing Rapier `physicsWorld` / `physicsProps` pipeline, real fan shadows register via `src/render/shadowCasters.ts`, and Episode 1 squadmates (`okafor`, `giles`) stay excluded from `freight_storage`. Round 2 adds the PA line `pa_freight_partial`, a Josh line (Iapetus), rewritten scientist VO, a breakable glass prop, and uses the cast looks `freight_sci_a` and `freight_sci_b` and the Stalker kill attacker from `stalker-motion-and-kills`, which must land first for tasks 9.1-9.5.
