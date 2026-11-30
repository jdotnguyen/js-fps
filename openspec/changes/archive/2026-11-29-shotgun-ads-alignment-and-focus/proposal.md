# Proposal

## Why

Aiming the shotgun does not put its sights on the crosshair. In the weapon lab at the authored aim pose, the ghost ring and front post line up with each other, but they point about 4 degrees below the crosshair (about 50 px at 720p) and slightly to the right, so the player sees a different aim point at ADS than the one the shot uses. The pistol's ADS foreground and peripheral focus also stops at the pistol, so the shotgun loses the same aiming feel.

## What Changes

- Put the shotgun's sight line on the crosshair at full aim: the ghost ring centre and the front post tip both land at screen centre, so the post sits inside the ring over the aim point.
- Store each weapon's sight points with its model, and guard both weapons' aim poses with a test, so that retuning a pose cannot move the sights off the crosshair again.
- Bring the pistol's ADS focus to the shotgun with the look of a real ghost ring: the gloves, the receiver and the near ring soften into a halo, the barrel sharpens along its length, and the front post stays sharp through recoil and the pump. The world seen through the ring stays sharp, and the peripheral scenery softens as it does for the pistol.
- Switching between aimed weapons hands the focus over to the new weapon's own profile instead of dropping it, so neither weapon ever shows the other's blur.

## Capabilities

### New Capabilities

### Modified Capabilities

- `weapon-viewmodels`: adds a requirement that the aimed sights sit on the crosshair for both weapons, adds fixed foreground focus during shotgun ADS, and changes the pistol focus requirement's switch-away scenario.

## Impact

- `src/render/viewmodel/glbWeapons.ts` (sight points per weapon), `src/render/viewmodel/viewmodel.ts` (shotgun aim pose, an aim getter for the current weapon in place of `pistolAim`), and their tests.
- `src/render/pistolFocus.ts` becomes a weapon focus pass with a profile per weapon. `src/render/post.ts` and `src/app/session.ts` hand it both weapon models.
- The loading warm-up must compile the shotgun's mask as well as the pistol's, so the first aimed shotgun frame doesn't stall.
- No gameplay accuracy, recoil, or hipfire change.
