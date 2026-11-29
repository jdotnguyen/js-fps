# Spec Delta

## ADDED Requirements

### Requirement: Standing forward-pointing gesture pose
The shared gesture pose library SHALL include a standing `point` gesture pose that extends the character's right arm and index-forward hand cleanly along their facing direction while keeping the left arm relaxed and torso naturally turned, mapped in named character profiles that use it (starting with Giles) so a character can turn toward an in-world target via `npcLookAt` and clearly indicate it without snapping or arm clipping.

#### Scenario: Giles turns and points toward the spare power cell in R11
- **WHEN** `r11_power_bay` turns Giles toward `anchor:r11_spare_battery` and triggers his `point` gesture
- **THEN** Giles rotates smoothly to face the south platform trolley, raises his right arm forward in a readable pointing posture without clipping his torso, and blends smoothly back to idle or console work once the beat completes
