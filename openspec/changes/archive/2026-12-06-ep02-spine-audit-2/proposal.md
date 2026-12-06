## Why

A second audit pass on Episode 2's research spine found three problems: the spine is lit half warm and half a cool
blue-white, and the two vault guards stand between fixtures in poor light; Pruitt's radio death has no impact at the
moment his voice cuts off; and the juggernaut's roar as it throws the carts up the spine is not heard at all from the
synthesis lab, where Josh is when it happens.

## What Changes

- Every light in the research spine (`W2`) becomes the spine's warm white (`#ffd9ac`), intensities unchanged.
- A slotted pendant lamp hangs in front of each vault door, over Kerrigan's and Pruitt's posts, with a warm shadowed
  light aimed down on the guard.
- Pruitt's radio scream is cut off by the juggernaut's footfall thump, played loud and non-positional at the exact
  moment his voice stops.
- The roar on the `carts` beat (the louder second roar of Episode 1's ending, `r16MonsterRoarBlackout`) plays
  non-positional and loud, with a small camera shake at the same moment.

## Capabilities

### New Capabilities

### Modified Capabilities

- `research-wing`: the spine's lighting and the lamps over the guard posts; Pruitt cut off by a thump; the carts roar
  heard clearly in the lab with a shake.

## Impact

- `src/data/episodes/ep02/levels/research_wing/rooms/W2.json` (lights, two `pendant_light` props)
- `src/data/episodes/ep02/sequences/wing_breach.json` (Pruitt's scream beat, the `carts` beat)
- `src/world/wingBreach.test.ts` if a step-order check depends on the changed steps
