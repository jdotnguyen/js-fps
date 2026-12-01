# Spec Delta

## MODIFIED Requirements

### Requirement: Every named character's body has finger and twist bones
The body of every named character SHALL carry weighted finger bones (three per finger, two for the thumb, or one bone per finger where the scan's fingers are fused) and a twist bone in each forearm. Scan bodies prepared on the 24-bone rig SHALL gain these bones when they are prepared. Unnamed crew bodies MAY keep the thinner rig, and so MAY a named character whose scan fuses each hand into a fist or a glove that finger bones would tear (Ruiz, Sung, and Jay, whose gloves are modelled half-curled).

#### Scenario: Rig check
- **WHEN** the prepared body of each named character with a hand rig is checked
- **THEN** each hand has finger bones carrying skin weight and each forearm has a twist bone carrying skin weight

#### Scenario: Fused scan fingers
- **WHEN** a scan body's fingers are fused into one surface
- **THEN** each finger's strip of the surface is weighted to its own finger bone, and curling a finger does not tear the surface (no edge of 3 mm or longer stretches to more than 2.5 times its rest length)

#### Scenario: Thumb and fingers on their own sides
- **WHEN** the prepared body of each named character with finger bones on both hands is checked in its rest pose
- **THEN** on each hand the thumb grows from the index side, and the index-to-pinky direction across the knuckles matches the other hand's, mirrored left to right (within 60°)
- **AND** curling the fingers of either hand closes them toward that hand's palm, never toward the back of the hand

## ADDED Requirements

### Requirement: Jay's body keeps its source's look in one material
Jay's body SHALL be built from the soldier model's four materials as one material whose colour and normal maps hold every source texture. The colour map SHALL keep the source's texel density, since the body is seen from centimetres away, and repeating textures SHALL still repeat seamlessly.

#### Scenario: Rebuilding Jay from his source download
- **WHEN** Jay's body is built from the source model (four materials, colour maps of 512 and 1024 px, two of them repeating once across their surface)
- **THEN** the built body has one material, a 2048 px colour atlas and a 1024 px normal atlas
- **AND** the sleeves and helmet, whose textures repeat, show no seam or smear where the repeat wraps

#### Scenario: Mesh detail
- **WHEN** the built body is compared with the source
- **THEN** no surface has moved by more than 0.4 mm, and the body has at most 15,000 triangles

### Requirement: Jay's eyes are at the player's eye height
Jay's body SHALL stand 1.85 m to the top of his helmet, so that his eyes are at the player camera's 1.7 m eye height.

#### Scenario: Standing under the camera
- **WHEN** Jay's body stands at the player's feet in its rest pose
- **THEN** its eyes are within 3 cm of the player's 1.7 m eye height

### Requirement: Jay's neck gaiter turns with his head
The neck gaiter and helmet SHALL carry no chest or spine weight above the collar, within 8 cm of the neck's axis (the gaiter puts the neck's surface 6-8 cm out, where a bare neck's is within 4.5 cm).

#### Scenario: Neck check
- **WHEN** Jay's prepared body is checked like the other scan bodies' necks, with an 8 cm column
- **THEN** no vertex in the column carries chest or spine weight, and the lower face moves only with the head and jaw
