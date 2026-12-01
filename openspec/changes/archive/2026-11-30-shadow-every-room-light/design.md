# Design

## Context

Room lights opt in to shadows one by one (`render-lighting`, "Room lights opt in to shadows"). High already shadows every opted-in visible light: 2 native spots and the shadow atlas for the rest. See proposal.md for why.

## Goals / Non-Goals

**Goals:** shadows from every light that casts real light, by data alone.

**Non-Goals:** shadows from glow-only fixtures; all-direction (point) shadows; raising the Low or Medium shadow limits; engine changes.

## Decisions

- **Opt in per light in room data.** Alternative: make shadows the default in code and add an opt-out. Rejected: the player chose the data-only option, and the existing pool and atlas already handle the count.
- **Leave glow-only lights glow-only.** Giving them real light would change how rooms look, not only their shadows. Offered and not chosen.
- **Keep tier limits.** Medium and Low keep 2 and 0; lifting them is a larger cost and a change of its own.

## Measurements

2026-11-30, desktop PC, headless Chromium on its GPU (D3D11, vsync off), 1920x1080, High, production build, `?debug&slot=scratch&nosplash&memprobe`, one full camera turn per scene. Other agents were using the machine, so treat the figures as estimates. "Before" frame rates are the same session with the new opt-ins switched back off; "before" memory is a build of the unchanged tree.

The level's peak (most opted-in lights one room and its linked rooms can show) rose from 10 to 30, under the atlas's 64 tiles. The atlas grows from a 3x3 to a 6x6 grid of 1024 tiles.

| Scene (jump) | Shadow lights | 1% low fps (before -> two runs after) | GPU textures |
|---|---|---|---|
| R07 (`r07`) | 3 -> 9 | 189 -> 139, 186 | 1581 -> 1716 MB (+8.5%) |
| Kitchen (`drop`) | 0 -> 10 | 84 -> 48, 42 | 1779 -> 1959 MB (+10.1%) |
| R09 (`r09`) | 2 -> 18 | 97 -> 99, 93 | not compared |
| Arrival Concourse (`r16b`) | 6 -> 14 | 44 -> 38, 40 | 1706 -> 1841 MB (+7.9%) |
| R01 (`r03`) | 0 -> 9 | 76 -> 50, 65 | not compared |

All measured scenes stay above the render-quality floor of 30 fps. A separate build of the unchanged tree read 73 and 67 fps 1% lows in the Arrival Concourse, so run-to-run spread is large there.

Memory (`runtime-memory`): no measured GPU texture rise reaches 15%. One sample of the changed build in R07 read a 338 MB JS heap and 510 MB of decoded audio; neither was compared with the unchanged build, and the enemy-churn protocol was not run. The change adds no code or audio.

## Risks / Trade-offs

- [The Arrival Concourse's 1% low is the closest to the floor, about 38 fps] -> check it in play at High; removing opt-ins there is a data edit.
- [The High atlas is now 6144 texels square and nothing clamps it to the GPU's maximum texture size] -> fine on the target PC; a GPU limited to 4096 would need a clamp.
- [Medium hands its 2 shadows between many more lights] -> the existing 0.5 s hold and fades apply.

## Migration Plan

Data only. Roll back by reverting the room files.
