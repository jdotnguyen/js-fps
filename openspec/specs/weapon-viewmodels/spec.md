# weapon-viewmodels Specification

## Purpose

Defines how the first-person pistol and shotgun look and play: whose models they are, how the hands sit on screen, how the rest pose behaves, and how firing and reload timing follow the animations.

## Requirements

### Requirement: The weapon models are credited and commercially usable
The first-person pistol SHALL be "AnimatedPistol" by JUST (sketchfab.com/teenjust500), the first-person shotgun "FPS Benelli M4 Animations" by Cransh (sketchfab.com/ccransh), and the first-person rifle "SCAR" by JUST, all used under CC BY 4.0. Each SHALL be credited in the game's credits with author, link and licence. The game SHALL NOT ship a first-person weapon model under a non-commercial licence.

#### Scenario: Credits list both models
- **WHEN** the player opens the credits
- **THEN** the pistol and the rifle are listed with "JUST" and the shotgun with "Cransh", each with the model page and "CC BY 4.0"

#### Scenario: No non-commercial weapon models
- **WHEN** the shipped weapon assets are checked against `CREDITS.md`
- **THEN** none of the first-person weapon models is listed as CC BY-NC

### Requirement: Both weapons share one pair of hands
The pistol, the shotgun and the rifle SHALL show the same sleeves and gloves, so switching weapons never changes what the hands look like.

#### Scenario: Switching weapons
- **WHEN** the player switches between any two of the pistol, the shotgun and the rifle
- **THEN** the arm that comes up has the same sleeve and glove as the one that went down

### Requirement: No hand or forearm floats in view
Each weapon SHALL sit close to the camera, with both sleeves entering the screen through its bottom or side edge. No forearm start, cuff or loose hand SHALL be visible apart from the gun, in the rest pose or in any animation, at every supported aspect ratio and field of view.

#### Scenario: Widescreen and narrow windows
- **WHEN** either weapon is drawn at rest at 16:9, 21:9 and 4:3, at the lowest and highest field-of-view settings
- **THEN** in each case both arms run off the bottom or side edge of the screen and no arm end or loose hand is visible

#### Scenario: Aiming, sprinting and reloading
- **WHEN** the player aims, sprints, jumps or reloads with either weapon
- **THEN** no arm end or loose hand comes into view at any moment

### Requirement: The rest pose is never frozen
With a weapon drawn and nothing else playing, the hands and gun SHALL move by a small, slow breathing motion. The motion SHALL be small enough not to disturb aiming, and SHALL be off when reduced motion is set.

#### Scenario: Standing still
- **WHEN** the player stands still with a weapon drawn for 5 seconds
- **THEN** the weapon drifts gently and never sits perfectly still

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and the player stands still with a weapon drawn
- **THEN** the weapon does not breathe

### Requirement: The pistol reloads in one motion at its authored speed
The pistol SHALL reload by playing its reload animation at normal speed, 3.7 s, whether the magazine is empty or not. Rounds SHALL be added when the animation ends, and the player SHALL NOT be able to fire during it. The magazine-out, magazine-in and slide sounds SHALL land within 0.1 s of the matching movement.

#### Scenario: Partial magazine
- **WHEN** the player reloads the pistol with 4 rounds left
- **THEN** the reload lasts about 3.7 s, the magazine sounds land with the visible magazine movement, and the pistol is full when it ends

#### Scenario: Empty magazine
- **WHEN** the player reloads an empty pistol
- **THEN** the same reload plays at the same speed and the pistol is full when it ends

#### Scenario: Interrupting by switching
- **WHEN** the player switches weapon during the reload
- **THEN** the reload is cancelled and no rounds are added

### Requirement: The shotgun fires semi-automatically and reloads shell by shell
The shotgun SHALL be semi-automatic. Firing SHALL play one animation of the recoil and the bolt cycling, and the spent hull SHALL leave as the bolt cycles. Firing the last shell SHALL lock the bolt back, and the gun SHALL stay open until it is reloaded or put away. A reload of a part-full shotgun SHALL roll the gun in once, load one shell per loading motion until the gun is full or the reserve is out, and roll it back out once. Each part-full reload SHALL use one of the two authored loading styles throughout, and the next part-full reload SHALL use the other. A reload of an empty shotgun SHALL play the full reload from the open bolt, adding its shells one at a time, and once the gun is full or the reserve is out SHALL go on to the bolt being released. Firing SHALL interrupt a reload at once when at least one shell is loaded, and the shells already loaded SHALL stay.

#### Scenario: Firing
- **WHEN** the player fires the shotgun
- **THEN** the recoil and the bolt cycling play as one motion, the hull is ejected as the bolt moves, and no pump is worked

#### Scenario: The last shell
- **WHEN** the player fires the shotgun's last loaded shell
- **THEN** the bolt locks back and stays back while the player does nothing

#### Scenario: Loading three shells
- **WHEN** the player reloads the shotgun with three shells loaded and three missing, and does not interrupt
- **THEN** the gun rolls in, three loading motions play, one shell going in with each, the gun rolls back out once, and the shotgun is full

#### Scenario: Loading styles take turns
- **WHEN** the player makes two part-full reloads of the shotgun, one after the other
- **THEN** each reload shows a single loading style from start to end, and the second shows the other style

#### Scenario: Reloading from empty
- **WHEN** the player reloads the empty shotgun with a full reserve and does not interrupt
- **THEN** the full reload plays from the open bolt, six shells go in one at a time, the bolt is released, and the shotgun is full

#### Scenario: Firing mid-reload
- **WHEN** the shotgun has one or more shells loaded and the player fires while it is reloading
- **THEN** the reload ends at once, the shot is fired, and the shells already loaded stay in the gun

#### Scenario: Firing mid-reload with an empty gun
- **WHEN** the shotgun is empty and the player fires before the first shell is in
- **THEN** the reload continues and no shot is fired

### Requirement: The shotgun on the armory rack is the gun Jay carries
The shotgun pickup in the `R07a` armory SHALL show the same Benelli M4 as the guns racked beside it (the imported `benelli_m4` prop), standing in one of the rack's slots like them. It SHALL fall back to a simple stand-in only while that model is not loaded.

#### Scenario: Walking into the armory
- **WHEN** the player looks at the armory rack before taking the shotgun
- **THEN** the gun to take stands in the rack's end slot, the same model, height and facing as the four beside it, and glows while the armory objective is open

#### Scenario: Taking it
- **WHEN** the player walks up to it
- **THEN** the gun leaves the rack and Jay carries the shotgun, the other four staying where they are

### Requirement: Ambient occlusion never shades the first-person weapons
The first-person pistol and shotgun, with their hands, SHALL NOT be darkened, streaked or patterned by screen-space ambient occlusion, and SHALL NOT feed it. On High they SHALL look as they do on Medium, in dark and in red-lit rooms alike, and level geometry SHALL still hide them as before.

#### Scenario: High and Medium look the same
- **WHEN** the pistol is drawn in a dark, red-lit room and quality is switched between High and Medium
- **THEN** the gun and gloves look the same on both, with no streaks or repeating pattern sliding across them as the view turns

#### Scenario: A wall still hides the weapon
- **WHEN** the player stands with a weapon drawn so close to a wall that part of it passes through the wall, on High
- **THEN** the part inside the wall is hidden, as it is on Medium

### Requirement: The pistol is textured at 2048 px
The first-person pistol's colour, roughness/metalness and normal textures SHALL be at least 2048 x 2048 px, taken from the author's own textures at that size and not enlarged from smaller copies.

#### Scenario: Shipped model
- **WHEN** the textures of the pistol's gun material in the shipped model are measured
- **THEN** each is at least 2048 x 2048 px

#### Scenario: Close view
- **WHEN** the player aims the pistol on High at 4K
- **THEN** scratches, grain and serrations on the slide are visibly crisper than with the 1024 px textures

### Requirement: The pistol carries no decals or logos
The first-person pistol SHALL NOT show decals, stickers, novelty lettering or third-party logos on any surface, at rest or in any animation. Where artwork was removed, the surface SHALL read as the same worn metal as its surroundings.

#### Scenario: Pistol drawn
- **WHEN** the player holds the pistol at rest or aims it, on any quality setting
- **THEN** the slide and frame show bare worn metal, with no skull emblem, "BANG" lettering or fragment of either

#### Scenario: Reloading
- **WHEN** the player reloads the pistol and the magazine comes into view
- **THEN** the magazine shows no decal

#### Scenario: No ghost outline
- **WHEN** a light or reflection moves across a repaired surface
- **THEN** no square, diamond or lettering outline shows where a decal was

### Requirement: The pistol's slide rack is heard as two clicks
Whenever the support hand racks the pistol's slide, the game SHALL play a two-click rack sound: the first click as the slide is pulled back and the second as it snaps home, each within 0.1 s of the matching movement.

#### Scenario: End of a reload
- **WHEN** the player reloads the pistol, with an empty or a part-full magazine
- **THEN** two distinct clicks are heard as the hand pulls the slide back and lets it home, near the end of the reload

#### Scenario: End of a draw
- **WHEN** the pistol is drawn and the rack is not interrupted
- **THEN** the same two clicks are heard with the slide movement

### Requirement: Drawing the pistol racks the slide
Every time the pistol is drawn, the support hand SHALL rack the slide once the gun is up. The rack SHALL NOT delay when the player can fire, reload or switch, SHALL NOT change the ammunition, and SHALL be cut short by a shot, a reload or a switch, in which case a rack sound not yet started SHALL NOT play.

#### Scenario: Switching back to the pistol
- **WHEN** the player switches from the shotgun to the pistol and does nothing else
- **THEN** the pistol comes up, the support hand racks the slide, the gun settles into its rest pose, and the loaded and reserve rounds are unchanged

#### Scenario: Other draws
- **WHEN** the pistol is drawn on the drop's first duct bang, or comes up on loading a save with it in hand
- **THEN** the slide is racked in the same way

#### Scenario: Firing during the rack
- **WHEN** the player fires a loaded pistol during the draw, before the rack sound has started
- **THEN** the shot is fired at once, the rest of the rack is dropped and its sound does not play

### Requirement: Fixed foreground focus during pistol ADS
Aiming down the pistol sights SHALL soften the nearby hands and rear slide, and gradually soften the peripheral scenery toward the sides. The front sight, crosshair and a broad central area of the world SHALL stay sharp. Softness SHALL follow the raise and lower transition and stay steady at full aim through strafing and successive shots.

#### Scenario: Raise and lower the pistol
- **WHEN** the player raises the pistol into ADS and releases aim halfway through the transition
- **THEN** softness builds with the raise, reverses smoothly and reaches zero in hipfire

#### Scenario: Strafe across a doorway and fire twice
- **WHEN** the player holds pistol ADS, strafes so the crosshair crosses a near doorframe and the distant room, and fires two quick shots
- **THEN** details crossing the central sight picture stay sharp, peripheral scenery softens smoothly toward the sides, and the front sight remains readable through recoil

#### Scenario: Track a target across the central sight picture
- **WHEN** a target moves across the middle half of the viewport at crosshair height during pistol ADS
- **THEN** the target stays sharp across that span and softens gradually as it moves farther toward either side

#### Scenario: Switch away while aiming
- **WHEN** the player switches from an aimed pistol to the shotgun, or back
- **THEN** the outgoing weapon's foreground blur clears as it leaves, the incoming weapon never shows the outgoing weapon's blur, and its own focus builds only as it rises into aim

### Requirement: Aimed sights sit on the crosshair
At full aim with either weapon, at rest, the weapon's rear and front sights SHALL both appear at the centre of the view, where the crosshair is, at every supported aspect ratio and field of view. For the shotgun, the front post SHALL sit inside the ghost ring.

#### Scenario: Aim the shotgun
- **WHEN** the player aims the shotgun fully and stands still
- **THEN** the front post sits inside the ghost ring with both centred on the crosshair, not below it or to one side

#### Scenario: Aim the pistol
- **WHEN** the player aims the pistol fully and stands still
- **THEN** the rear notch and front sight line up on the crosshair

#### Scenario: Aspect and field of view
- **WHEN** the player aims either weapon in a 16:9, 4:3 or 21:9 window with the field of view slider at 70 or 95
- **THEN** the sights stay centred on the crosshair

### Requirement: The support hand never hides the shotgun's front post
At full aim with the shotgun, no part of either hand SHALL come between the ghost ring and the front post. Where the authored hold puts the support thumb over the sight line, the thumb SHALL tuck down as the gun comes up into aim and return as it leaves.

#### Scenario: Looking through the ring
- **WHEN** the player aims the shotgun fully and stands still
- **THEN** the front post is seen whole inside the ghost ring, with no glove in front of it

### Requirement: Fixed foreground focus during shotgun ADS
Aiming down the shotgun sights SHALL soften the nearby hands, receiver and ghost ring into a soft halo, sharpen along the barrel, and gradually soften the peripheral scenery toward the sides. The front post, the crosshair, the world seen through the ring and a broad central area of the world SHALL stay sharp. Softness SHALL follow the raise and lower transition, and stay steady at full aim through strafing and shots.

#### Scenario: Raise and lower the shotgun
- **WHEN** the player raises the shotgun into ADS and releases aim halfway through the transition
- **THEN** softness builds with the raise, reverses smoothly and reaches zero in hipfire

#### Scenario: Ghost ring halo
- **WHEN** the player holds shotgun ADS facing a lit doorway
- **THEN** the ghost ring reads as a soft halo around a sharp front post and a sharp view through the ring, with no dark or bright fringe along the ring's inner edge

#### Scenario: Fire twice while aimed
- **WHEN** the player holds shotgun ADS and fires two shots
- **THEN** the front post remains readable through the recoil and the bolt cycling, and the softness does not flicker or drop out

#### Scenario: Reload while aimed
- **WHEN** the player reloads the shotgun while holding aim
- **THEN** softness follows the visible aim pose and fades as the weapon leaves the sight line

### Requirement: The rifle fires automatically
While fire is held, the rifle SHALL fire a round every 0.1 s until the magazine is empty, the trigger is released, or the player starts to reload, sprint or switch weapons. Its magazine SHALL hold 30 rounds. The view SHALL climb further with each of the first shots of a burst than with a single shot, and settle once the trigger is released. Holding fire on an empty magazine SHALL dry fire once, not every 0.1 s.

#### Scenario: Holding the trigger
- **WHEN** the rifle has 30 rounds and fire is held for 1 s
- **THEN** 10 rounds are fired, 0.1 s apart, and 20 remain

#### Scenario: Empty magazine
- **WHEN** fire is held on an empty magazine for 1 s
- **THEN** one dry fire is heard and no shot is fired

#### Scenario: Recoil climb (browser check)
- **WHEN** the player holds fire for a burst of 10 in `?level=kit_test&debug&slot=scratch` with the rifle
- **THEN** the view climbs through the burst, the gun kicks with every shot, a flash shows at the muzzle for each round, and the view settles after the release

### Requirement: The rifle reloads by its magazine
A rifle reload SHALL follow the reload clip: from an empty magazine the whole clip, ending with the charging handle; from a part-full magazine the same clip without the charging handle. The rounds SHALL go in when the reload ends, up to 30 and no more than the reserve holds. The magazine leaving, the magazine seating and the charging handle SHALL each be heard at the point of the clip where they happen.

#### Scenario: Empty reload
- **WHEN** the rifle is reloaded from empty with 60 in reserve
- **THEN** the reload takes the clip's full length, the charging handle is heard, and the rifle ends with 30 loaded and 30 in reserve

#### Scenario: Part-full reload
- **WHEN** the rifle is reloaded with 12 loaded
- **THEN** the reload is shorter than from empty, no charging handle is heard, and the rifle ends with 30 loaded

### Requirement: The rifle is loaded only where it can be held
The rifle's model SHALL be loaded only in a session whose level, act loadouts, save or episode start can give Jay the rifle. Without its model, the rifle SHALL NOT be selectable.

#### Scenario: An Episode 1 session
- **WHEN** an Episode 1 level loads with no rifle in its pickups, acts or loadout
- **THEN** the rifle's model is not fetched, and pressing 3 does nothing

### Requirement: The rifle is held like the other weapons
At the hip the rifle SHALL sit right of centre below the crosshair, framed like the shotgun, with both gloved hands on it. Its arms SHALL be the same size as the pistol's and shotgun's, and SHALL stay on the gun through every clip, with no sleeve stretched across the view. Aimed, its gloves and sleeves SHALL stay in view.

#### Scenario: Handling the rifle
- **WHEN** the player draws the rifle at `?level=upper_deck&debug&slot=scratch&rifle`, then fires a burst, aims and reloads
- **THEN** both hands stay on the gun throughout, no sleeve stretches across the view, and the gloves stay visible at the sights

#### Scenario: The posed rig
- **WHEN** the rifle's model is posed at the last frame of its Take clip
- **THEN** its camera bone is at the pistol's height and both hand bones lie inside the gloves
