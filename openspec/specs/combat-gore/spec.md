# combat-gore Specification

## Purpose

Defines visceral combat gore reactions: how wound bursts, blood mist, limb dismemberments, head explosions, arterial jets, secondary body drenching, sever audio, and temporary visor and weapon blowback respond to weapon power and proximity while respecting reduced gore.

## Requirements

### Requirement: Gunshot blood scales with shot intensity
Blood droplets, meat fragments, and wound-spurt pressure emitted when a player shot strikes a body SHALL grow with the total intensity of that shot on the body (damage landed, pellet concentration, proximity, and weak-spot or lethal overkill). A point-blank multi-pellet shotgun hit SHALL emit visibly larger and faster entry and exit sprays and more fragments than a distant grazing hit.

#### Scenario: Distant graze versus close shotgun blast
- **WHEN** a distant single-pellet graze hits a body and later a close-range multi-pellet shotgun blast hits an identical body
- **THEN** the close shotgun blast emits more droplets at higher speed, more meat fragments, and a stronger wound spurt than the distant graze

#### Scenario: Seen in play
- **WHEN** the tester shoots infected at range with the pistol and at close range with the shotgun in `jump=r10_ambush`
- **THEN** close shotgun hits produce a visibly heavier, wider arterial eruption than distant pistol hits


### Requirement: Heavy impacts and head explosions emit blood mist
A high-intensity gunshot impact, limb sever, or head explosion SHALL emit an expanding blood mist cloud at the wound that catches scene lighting and dissipates within 2 s. The live mist clouds SHALL stay within a fixed cap, recycling the oldest first, and SHALL clear when gore clears.

#### Scenario: Mist budget and cleanup
- **WHEN** more heavy impacts occur than the mist cap allows and gore is later cleared
- **THEN** active mist clouds never exceed the cap, the oldest is recycled first, and none remains after clearing

#### Scenario: Mist seen under flashlight
- **WHEN** the tester fires the shotgun into an infected at close range in `/sandbox/actors.html?physics` or `jump=r10_ambush`
- **THEN** a crimson mist cloud blooms around the impact and fades away smoothly without hard quad edges


### Requirement: Every head sever bursts the skull
Whenever a hit, corpse stomp, or cut severs a body's head in full gore mode, the upper skull SHALL burst rather than flying off as an intact head. The neck SHALL show a ragged lower-jaw and cervical remnant, the burst SHALL throw multiple physical skull and flesh fragments, bone-and-meat chunks, a blood mist cloud, and a high-pressure pulsing neck fountain.

#### Scenario: No intact head debris piece
- **WHEN** a shot or stomp severs an infected's head in full gore mode
- **THEN** no intact head mesh is spawned as debris, multiple skull and tissue fragments launch instead, and a pulsing neck fountain starts

#### Scenario: Living headless infected keeps flailing while gushing
- **WHEN** pistol headshots sever a shambler's head while torso health remains
- **THEN** the skull bursts, the neck stump pumps blood as the shambler staggers and flails blindly, and no intact head rolls away

#### Scenario: RE2 head burst seen in play
- **WHEN** the tester blows off an infected's head with the pistol and with the shotgun in `/sandbox/actors.html?physics` and `jump=r10_ambush`
- **THEN** the skull ruptures into chunks and mist, leaving a wet ragged jaw-and-neck cavity pumping blood


### Requirement: Limb sever launch speed scales with shot force
When a shot severs an arm or leg in full gore mode, the detached limb's launch speed SHALL grow with the severing shot's intensity, within a capped collision-safe bound, so a close shotgun blast hurls the limb much harder than a low-intensity sever.

#### Scenario: Pistol sever versus point-blank shotgun sever
- **WHEN** a pistol shot severs an arm on one body and a point-blank shotgun blast severs the same arm on another
- **THEN** the shotgun-severed arm launches at a higher initial speed than the pistol-severed arm and stays at or below the maximum launch speed cap


### Requirement: Combat severing and head bursts play wet gore audio
Severing a limb in combat SHALL play a positional wet crunch-and-tear sound at the sever point, and bursting a head SHALL play a louder positional skull-crunch and wet burst sound. Consecutive severs SHALL vary takes so identical clips do not repeat back-to-back when variants exist.

#### Scenario: Limb tear and head burst sounds in play
- **WHEN** the tester shoots off an infected's arm and blows off another's head in `jump=r10_ambush`
- **THEN** a wet tear-crunch plays at the severed shoulder and a heavier wet crunch-burst plays at the ruptured head


### Requirement: Airborne arterial droplets stop on walls
Airborne blood droplets from wound bursts and stump fountains SHALL stop when their step crosses a solid level wall rather than passing through into the space or room behind it, and a bounded fraction of wall impacts SHALL leave small droplet marks on the struck wall face.

#### Scenario: Neck fountain beside a wall
- **WHEN** a severed stump sprays blood droplets horizontally toward a solid wall 0.5 m away
- **THEN** droplets striking the wall terminate on the near side of the wall and none passes through to the far side


### Requirement: Heavy gore drenches the victim and nearby bodies
A heavy gunshot, limb sever, or head explosion SHALL splash wet blood across the struck body's adjacent torso or limbs and onto any other body standing within 2.2 m inside the spray cone. Fresh body drenching SHALL look glossy and darken as it dries, without allocating new textures per hit during combat.

#### Scenario: Neighboring body caught in a head burst
- **WHEN** an infected's head explodes while a second body stands 1.2 m behind it along the shot direction, and a third stands 4 m away
- **THEN** the struck body's upper torso and the nearby second body gain wet blood drenching, while the body 4 m away gains none

#### Scenario: Drenching seen in play
- **WHEN** the tester blasts an infected standing in a tight group in `jump=r10_ambush`
- **THEN** fresh glossy crimson splashes across the victim's clothes and neighboring infected without a frame hitch


### Requirement: Close-range gore splatters the visor without faking player damage
When a heavy hit, limb sever, or head explosion occurs within 2.2 m in front of the player, fine wet blood flecks SHALL appear on the outer visor glass and fade away within 4.5 s. They SHALL keep the central crosshair and sight area clear and SHALL NOT trigger a pain flash, camera flinch, aim punch, pain voice, or visor panel signal tear.

#### Scenario: Point-blank kill versus distant kill
- **WHEN** the player blows off an infected's head at 1.2 m, and later kills another at 4 m
- **THEN** visor blood flecks appear for the 1.2 m kill with the crosshair zone clear and zero player-damage cues, and none appears for the 4 m kill

#### Scenario: Visor flecks clear on stop or restore
- **WHEN** visor blood flecks are visible and the player dies, restarts, loads a save, or returns to the title
- **THEN** all visor blood flecks clear at once, while pausing holds their age until play resumes


### Requirement: Close-range gore temporarily coats the held weapon and gloves
When a heavy hit, limb sever, or head explosion occurs within 2.2 m in front of the player while a weapon is drawn, wet blood spatter SHALL appear on the first-person weapon and gloves, dry over time, and fade completely clean within 14 s. At rest with no recent close-range gore, the weapon SHALL show its clean authored surfaces.

#### Scenario: Point-blank blast fades back to clean metal
- **WHEN** a point-blank shotgun kill coats the held weapon and 14 s of play time pass without further close-range gore
- **THEN** weapon blood wetness rises on the kill and returns to zero by 14 s, and restarting or loading clears it immediately

#### Scenario: Glossy weapon and visor blowback seen in play
- **WHEN** the tester fires the shotgun point-blank into an infected under room lights in `jump=r10_ambush`
- **THEN** wet crimson flecks bead on the outer visor and glisten on the shotgun barrel and gloves before drying and fading clean


### Requirement: Reduced gore removes red and skull bursts across combat gore
In reduced gore mode, head hits that reach zero head health SHALL make the head go limp and dark on the body rather than bursting into fragments, and blood mist, secondary body drenching, visor flecks, and weapon spatter SHALL draw in neutral dark red-free shades.

#### Scenario: Point-blank headshot in reduced gore
- **WHEN** a close-range shot depletes a body's head health within 1.2 m of the player with reduced gore on
- **THEN** no skull or limb debris detaches, and any mist, body drench, visor fleck, or weapon spatter has equal neutral dark colour with no red


### Requirement: Combat blood is dark crimson from one palette
Every full-gore runtime blood colour SHALL come from one shared blood palette. Each palette colour SHALL have red as its largest channel and a linear relative luminance between 0.004 and 0.03, and wet blood SHALL lean toward crimson (blue at least green), so blood reads neither bright red nor black.

#### Scenario: Palette bounds
- **WHEN** the blood palette is checked
- **THEN** every full-gore colour has red as its largest channel and a linear luminance within 0.004 to 0.03, and every wet colour has blue at least equal to green

#### Scenario: Body and floor blood match in play
- **WHEN** the tester shoots infected near a wall in `jump=r10_ambush`
- **THEN** blood on the bodies, the wounds, the floor and the walls reads as the same dark crimson, with no bright or orange red


### Requirement: Head bursts briefly hold the game still
When a player shot bursts the head of a living infected in full gore, the game clock SHALL nearly stop for about 40 ms of real time and then resume. It SHALL NOT start while paused, after the player dies, or while a sequence sets its own time scale, SHALL restore the time scale it found, SHALL happen at most once per 0.35 s, and SHALL NOT happen for corpse head-stomps, squad or enemy shots, or reduced gore.

#### Scenario: Shotgun through two heads
- **WHEN** one player shotgun blast bursts two living heads in the same frame
- **THEN** the game holds still once for about 40 ms and resumes at its previous time scale

#### Scenario: During a scripted slow-motion
- **WHEN** a head bursts while a sequence holds a time scale of 0.3
- **THEN** no hit-stop starts and the time scale stays 0.3
