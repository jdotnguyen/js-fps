# squad-sidearm Specification

## Purpose
Defines how the squad's one gun behaves: Giles carries it, misses about half his shots, fires at a steady human rate, reloads every 7 rounds as slowly and audibly as Jay does, and calls it out. Okafor fights unarmed.

## Requirements

### Requirement: Only Giles is armed
Giles SHALL be the only squadmate who carries and fires a pistol. Okafor SHALL never hold a pistol, take a pistol pose or fire. This applies in autonomous combat, in scripted bursts and in every scene. A scene step that asks Okafor to aim or fire SHALL NOT make him draw or shoot.

#### Scenario: A fight in the lab wing
- **WHEN** an infected attacks the squad in R06
- **THEN** only Giles fires, and Okafor's hands stay empty

#### Scenario: A scene lists both mates in a volley
- **WHEN** a scripted fire step names both `giles` and `okafor`
- **THEN** only Giles fires, and no squad gunshot, muzzle flash or brass comes from Okafor

### Requirement: Okafor watches and calls out in a fight
While the squad is fighting, Okafor SHALL keep back behind Jay, out of the creature's reach, as the medic does today. Standing still, he SHALL take a braced watching stance with his gaze on the threat he would have targeted. His combat callouts, revives and the leg-shot advice bark SHALL work as before.

#### Scenario: Okafor in a fight
- **WHEN** an infected is engaged and Okafor is standing still
- **THEN** he is in a braced stance, unarmed, looking at the infected

#### Scenario: Jay goes down
- **WHEN** Jay is downed during a fight
- **THEN** Okafor still goes to revive him as before

#### Scenario: A scene aims Okafor at the creature
- **WHEN** a scene aims Okafor at a creature
- **THEN** he takes the braced stance, his gaze and his light follow the creature, and he does not raise a gun

### Requirement: Giles hits about half his shots
Each of Giles's autonomous shots SHALL hit with a chance set per difficulty: 0.6 on Story, 0.5 on Standard and 0.4 on Survival. A hit SHALL do a pistol round's damage times the difficulty's squad damage: 1.3 on Story, 1.0 on Standard and 0.8 on Survival. The kill-share guard SHALL still halve it.

#### Scenario: Standard accuracy
- **WHEN** Giles fires 200 autonomous shots at a target in view on Standard
- **THEN** between 40% and 60% of them hit

#### Scenario: A hit on Standard
- **WHEN** one of Giles's shots hits an infected on Standard while the squad is within its kill share
- **THEN** the infected takes 18 damage, as from one of Jay's pistol rounds

### Requirement: A miss is visible
A shot of Giles's that misses SHALL fly past the target and strike the surface behind or beside it. The strike SHALL show a spark burst there. A miss SHALL never damage the target.

#### Scenario: A missed shot in a corridor
- **WHEN** Giles misses an infected standing 5 m away in front of a wall
- **THEN** sparks show on the wall near the infected, and the infected takes no damage

### Requirement: Giles fires at a steady human rate
Giles SHALL fire no more often than once every 0.7 s on average, varied by up to 15% shot to shot. He SHALL keep this rate in autonomous combat and in scripted bursts, except an unlimited volley (see "Scripted volleys use Giles's magazine").

#### Scenario: Sustained fire
- **WHEN** Giles fires a full magazine of 7 shots at a target in view
- **THEN** at least 3.5 s pass from the first shot to the seventh

### Requirement: Giles reloads every 7 rounds
Giles's pistol SHALL hold 7 rounds. After the seventh shot he SHALL reload before he fires again. He SHALL also reload when a fight ends with 3 or fewer rounds left. His spare ammunition is unlimited. Loading a checkpoint or restarting SHALL give him a full magazine.

#### Scenario: Emptying the magazine
- **WHEN** Giles fires his seventh shot since his last reload
- **THEN** he reloads and does not fire again until the reload is done

#### Scenario: Topping up after a fight
- **WHEN** a fight ends and Giles has 2 rounds left
- **THEN** he reloads to a full magazine

### Requirement: Giles's reload takes as long as Jay's
Giles's reload SHALL last exactly as long as Jay's pistol reload, which is the length of the pistol's reload animation. Both SHALL take the length from one shared definition, so a change to one changes both.

#### Scenario: Same length
- **WHEN** Giles reloads and Jay reloads his pistol
- **THEN** both reloads take the same time, within one animation frame

### Requirement: Giles's reload is seen
Throughout a reload, Giles SHALL visibly lower the pistol, bring his support hand to the grip and back, and rack the slide before raising the gun again. He SHALL NOT fire during it. He MAY keep walking.

#### Scenario: Reload in view
- **WHEN** Jay watches Giles reload
- **THEN** Giles's arms move through the reload instead of holding still, and the gun comes back up when it ends

### Requirement: Giles's reload is heard
Each reload SHALL play the magazine-out, magazine-in and slide sounds of Jay's pistol. They SHALL play from Giles's position, at the same moments into the reload as in Jay's own reload. They SHALL be muffled through walls and closed doors like other world sounds.

#### Scenario: Reload beside Jay
- **WHEN** Giles reloads 3 m to Jay's left
- **THEN** Jay hears the magazine out, the magazine in and the slide from his left, at the same moments as in his own reload

### Requirement: Giles calls out every reload
Each reload SHALL start Giles's "Reloading!" callout. The general bark spacing, the callout's own cooldown and on-rails moves SHALL NOT suppress it. A scripted scene that holds Giles (such as the R16 finale's firefight) SHALL suppress it. It SHALL give way to an audible story line, waiting up to 2 s and otherwise being dropped. Giles SHALL have four reload callout lines, all in his own voice; Okafor has none.

#### Scenario: Paused, in a menu or already speaking
- **WHEN** Giles starts a reload while the game is paused, a menu or tutorial pop-up is open, or he is already speaking
- **THEN** no reload callout plays

#### Scenario: Reload during a volley
- **WHEN** Giles empties his magazine during a scripted volley in R16 that holds him
- **THEN** no reload callout plays

#### Scenario: Reload in free play
- **WHEN** Giles empties his magazine in a fight where no scripted scene holds him
- **THEN** he calls out that he is reloading, unless a story line Jay can hear is playing

#### Scenario: Two reloads in a row
- **WHEN** Giles reloads twice within 10 s
- **THEN** he calls out both times, with different lines

### Requirement: Scripted volleys use Giles's magazine
Scripted bursts SHALL draw rounds from the magazine Giles uses in autonomous combat. When it empties mid-volley he SHALL reload as described above, then fire the volley's remaining shots, unless the scene stops the volley first. No scripted shot SHALL come sooner than his normal fire interval allows, whatever interval the scene asks for.

A volley the scene marks `unlimited` SHALL instead fire at the scene's own interval, varied by up to 15% shot to shot, take no rounds from his magazine and never start a reload, so no reload motion, sound or callout plays. A reload already running when it starts SHALL end at once. The R16 finale's volleys, seen on the surveillance feeds, SHALL be unlimited and fire about every 0.35 s, twice his normal rate.

#### Scenario: The R16 finale on the surveillance feeds
- **WHEN** Giles opens fire on CAM 09 and keeps firing on CAM 10
- **THEN** he fires about every 0.35 s without reloading or calling a reload, until the feed cuts to black

#### Scenario: A long volley
- **WHEN** a scene asks Giles for a 7-shot volley with 3 rounds in his magazine
- **THEN** he fires 3 shots, reloads with sound, motion and callout, then fires the remaining 4

#### Scenario: A volley faster than his rate
- **WHEN** a scene asks for shots every 0.48 s
- **THEN** Giles's shots come no closer together than his normal fire interval

#### Scenario: Stopping a volley
- **WHEN** a scene stops the volley while Giles is reloading
- **THEN** the reload finishes, and he fires no more of that volley's shots
