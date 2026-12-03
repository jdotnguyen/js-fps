# squad-hit-reactions Specification

## Purpose
How a squadmate shows, voices and escapes an enemy attack, so harm to Giles and Okafor reads on screen and in sound and not only as a lower health number.

## Requirements

### Requirement: A hit on a squadmate carries what struck him
Every enemy hit on a squadmate SHALL carry its attack kind (swipe, bite, grab or latch), the point it came from and, for a swipe, the striking arm. His reaction, blood, wound mark and voice SHALL follow them.

#### Scenario: A swipe from the left
- **WHEN** an infected on Giles's left swipes him with its right arm
- **THEN** Giles's reaction, blood and wound mark are on his left side

#### Scenario: A bite
- **WHEN** a crawler bites Okafor's calf
- **THEN** his reaction, blood and mark are at that calf, and no claw streaks appear

### Requirement: A squadmate flinches and steps away from a hit
A swipe or bite on a standing squadmate SHALL jolt the struck body part away from the blow and move him about a quarter to a third of a metre away from the attacker within 0.3 s. For 0.5 s after a hit he SHALL NOT fire, and his aim SHALL return within that time.

#### Scenario: Swiped while aiming
- **WHEN** Giles is aiming at an infected and it swipes him
- **THEN** his body visibly jerks away, he takes a half step back, fires no round for 0.5 s, then resumes aiming

#### Scenario: Scripted mate
- **WHEN** a squadmate is held by a scripted scene
- **THEN** he takes no hit and plays no reaction, as today

### Requirement: A hit on a squadmate draws blood
A swipe or bite on a squadmate SHALL throw a blood spurt from the contact point on his body, in the direction away from the attacker. A grab SHALL draw blood when it starts and drip while it holds. In reduced gore mode the blood SHALL be dark and halved, as for enemies.

#### Scenario: Full gore
- **WHEN** an infected swipes Okafor's chest
- **THEN** red blood sprays from his chest away from the infected

#### Scenario: Reduced gore
- **WHEN** the same hit lands with reduced gore on
- **THEN** a smaller, dark spurt shows and no red blood

### Requirement: A hit on a squadmate is heard
A hit on a squadmate SHALL play an impact sound from his body that matches the attack: claw on cloth and skin for a swipe, a wet crunch for a bite. It SHALL be positional and muffled through walls like other world sounds.

#### Scenario: Behind Jay
- **WHEN** Giles is swiped 4 m behind Jay
- **THEN** a claw impact is heard from behind Jay

### Requirement: A squadmate cries out when hurt
A hit SHALL play a pain reaction in the hurt mate's own cast voice, quickly after the impact. A second hit within 1 s SHALL NOT start another reaction unless it is heavier. A grab or latch SHALL play a call for help instead of a grunt. The reaction SHALL NOT play over a story line.

#### Scenario: A swipe
- **WHEN** Okafor is swiped
- **THEN** Okafor grunts in his own voice right after the impact

#### Scenario: Grabbed
- **WHEN** an infected grabs Giles
- **THEN** Giles shouts for it to get off him or calls Jay for help

#### Scenario: Story line playing
- **WHEN** a story line is playing and Giles is hit
- **THEN** no pain reaction plays over it

### Requirement: A wounded squadmate favours the wound
A squadmate at half health or less SHALL move as hurt until revived or restored. He SHALL limp if his last wound was to a leg; otherwise he guards the wounded arm or side. It SHALL NOT replace Giles's concealed-injury motion when that story motion is active.

#### Scenario: Bitten in the leg
- **WHEN** Okafor drops to 40 health from a calf bite and walks
- **THEN** he walks with a limp on that leg

#### Scenario: Revived
- **WHEN** a downed mate is revived
- **THEN** he stands with the hurt carriage he had before going down

### Requirement: A squadmate collapses when downed
A squadmate brought to 0 health SHALL fall into the downed pose over 0.6 to 1.2 s: buckling, reaching out to break the fall, and settling on the floor. He SHALL NOT snap into the pose.

#### Scenario: The last hit
- **WHEN** a swipe takes Giles to 0 health
- **THEN** he staggers, drops to his knees and falls onto his side over about a second, then lies in the downed pose

### Requirement: A grabbed squadmate struggles and shoves free
A grabbed squadmate SHALL stop, face the grabber and push against it with both hands while it holds him. After about 1 s he SHALL shove it off: the grabber staggers back and the grab ends. A grab on a downed or scripted mate SHALL NOT happen.

#### Scenario: Okafor grabbed
- **WHEN** an infected grabs Okafor
- **THEN** he braces against it, then after about 1 s shoves it away and it staggers

#### Scenario: Revive in progress
- **WHEN** Okafor is grabbed while reviving Jay
- **THEN** the revive pauses, he shoves the grabber off, and the revive resumes with its progress kept

### Requirement: Giles fires point blank after breaking free
When Giles shoves off a grabber or stomps off a latch and has a loaded pistol, he SHALL fire at the staggered enemy at point-blank range. Those rounds SHALL hit, use his magazine and reload as any other shot. Okafor, being unarmed, SHALL NOT.

#### Scenario: Giles loaded
- **WHEN** Giles shoves a grabber off with 4 rounds in his magazine
- **THEN** he fires point blank at it, and those rounds come out of the 4

#### Scenario: Giles empty
- **WHEN** Giles shoves a grabber off with an empty magazine
- **THEN** he reloads instead of firing

### Requirement: Jay can free a held squadmate
Jay's shots on an enemy holding or latched onto a squadmate SHALL break its hold once they add up to the grab-break damage, as a teammate's shots free Jay today.

#### Scenario: Shooting the grabber
- **WHEN** Jay shoots an infected grabbing Giles until the grab-break damage is reached
- **THEN** it lets go and staggers, and Giles goes back to fighting

### Requirement: A squadmate stomps off a latched infected
A squadmate latched by a crawler or dragger SHALL stumble, look down at it and, within 0.8 to 1.3 s of the latch, stomp or kick it off. The stomp SHALL damage and stagger it and push it away. Giles MAY fire down at it instead if he has a loaded pistol.

#### Scenario: Crawler on Okafor's ankle
- **WHEN** a crawler latches onto Okafor's ankle
- **THEN** he stumbles, looks down at it and stomps it within 1.3 s, and it is pushed off and staggered

#### Scenario: Dragger pulls Giles down
- **WHEN** a dragger holds Giles's shin past its pull time
- **THEN** Giles drops to one knee, then stomps or shoots it off and stands

### Requirement: Squad damage taken scales with difficulty
Enemy damage to squadmates SHALL be scaled by a per-difficulty multiplier: lower on Story than Standard, higher on Survival. On Standard the squad SHALL go down no more often in the Episode 1 fights than before this change.

#### Scenario: Story
- **WHEN** an infected swipe that would deal 15 hits a squadmate on Story
- **THEN** he loses less than he would on Standard

#### Scenario: Standard fights
- **WHEN** the R06 and R11 fights are simulated on Standard with the shipped seeds
- **THEN** squadmates are downed no more often than with the shipped tuning before this change
