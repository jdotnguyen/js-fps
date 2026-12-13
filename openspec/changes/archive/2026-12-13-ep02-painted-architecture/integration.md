# Episode 02 campaign review

The [comparison gallery](../../../previews/ep02-rebuild/index.html) opens from this checkout. It includes spoilers. Switch between the painting, earlier campaign, walkable study and the new campaign, then click a frame to inspect it at full resolution. The study view falls back to the painting for sets without a separate study. Images and performance logs under previews are local review files. The [alarm study](../../../docs/concepts/ep02/after-alarm.png) is the additional target for the return through W2.

## Research frontage

The [spine study](../ep02-research-wing-overhaul/handoffs/01-spine.md) established the low suspended services, green returns, yellow lines and two guards framing a straight view. The campaign keeps the 8 × 36 m pressure shell around the service pockets. Webs, the window recesses and two instrument returns narrow the space people actually walk through. The short study had a 4 × 24 m hall. The campaign needs the offset vault doors, freight turn, moving carts, space for Pruitt to investigate B-47 and the later run in the other direction.

- [Entry](../../../previews/ep02-rebuild/final/study1.png) and [reverse angle](../../../previews/ep02-rebuild/final/reverse.png). The floor colour and roughness vary over a single full-length map. A burnished traffic lane runs between dusty edges. Panel seams and conduit brackets vary by bay.
- [Operating lab](../../../previews/ep02-rebuild/final/lab-pane.png) and [archive](../../../previews/ep02-rebuild/archive/final/study-2-shift-80.png). W3 extends along two panes. The study's fittings and the working BS-03 share a room with Neil. The office preserves the desk positions, printed survey and sees the same people from both sides. W3 and W4 select low-glare glass on the real sealed partitions. Other rooms retain their normal material. See [lab](rooms/synthesis.md) and [office](rooms/archive.md).
- [Checkpoint](../../../previews/ep02-rebuild/final/posts.png) and [return](../../../previews/ep02-rebuild/final/trails-reverse.png). The signs read across the aisle. B-47 retains its animated fault. The real guard models, postures and moving cart are live. The New Game card uses the same checkpoint at the manifest's camera position.
- [Alarm](../../../previews/ep02-rebuild/final/alarm-aisle.png) and [office aftermath](../../../previews/ep02-rebuild/archive/final/study-2-breach.png). The through-route stays clear. Fire belongs to the security incident beyond this stretch. The painting compresses several events into one view.

## Comparison notes

Visual assessment on a 0–3 scale, where 0 means absent, 1 present, 2 convincing and 3 close to the target at the intended viewpoint. This is an art review, not a benchmark. The earlier build already had the episode's working interactions.

| Area | Earlier | Rebuild | Observation |
| --- | --- | --- | --- |
| Space | 1 | 3 | Occupied windows and narrowing beams make the research area visible on approach. The guard posts sit farther down the hall than in the study. |
| Props | 2 | 3 | Working instruments, a docked ivory sub and the desk pair carry the compositions. |
| Art direction | 1 | 2 | The rooms have distinct shapes and finishes. Straight gameplay views have a wider field than several of the paintings. |
| Materials | 1 | 2 | The floor, paint and glass read differently in light. Manufactured parts recur throughout the station. |
| Light | 1 | 2 | The reduced sill light preserves the view of the lab. Overhead bloom remains strong and containment is darker than the paintings. |
| Effects | 2 | 2 | The spray, fire, alarm and power changes remain tied to play. |
| HUD | unchanged | unchanged | The comparison views hide UI in several shots. In play the usual prompts remain. |

## Connected rooms

See the individual campaign notes for the [dock and security](rooms/berth.md), [rinse and access](rooms/rinse.md), [vaults](rooms/vault.md), [freight](rooms/cargo.md), [service](rooms/service.md), [rail](rooms/rail.md), [station](rooms/station.md) and [cinematics](rooms/cinema.md). The opening and closing scenes were also captured independently from the gameplay route.

## Rendering cost

At (86, 1.7, 85.4) looking down W2, High, 80° vertical FOV, 1280 × 720 viewport on a Radeon RX 7900 XTX, the [earlier settled sample](../../../previews/ep02-overhaul/hub/perf/josh_spine.json) logged 7,233 calls, 13.53 million triangles and 17.01 ms mean. The [new sample](../../../previews/ep02-rebuild/final/josh_spine.json) logged 8,441 calls, 19.88 million triangles and 38.29 ms mean with a 12 fps 1% low over 262 frames at 1024 × 576 internal resolution. The samples include renderer passes. Concurrent testing varied during capture, so timings do not isolate the rebuild's cost. The draw and triangle counts exceed the general 300 call and 750k triangle targets. Smooth 60 fps across the episode is unverified. The occupied window views and observation room deserve profiling.

A [repeat on the final full build](../../../previews/ep02-rebuild/settled/josh_spine.json) at the same location gave 20.15 ms mean, 16.7 ms median, 33.4 ms p95 and a 23.05 fps 1% low over 497 intervals. Draws and triangles were unchanged. These stationary results do not measure the route as a whole.

## Verification

Rapid changes of room could interrupt an active Web Audio reverb curve and cause Chromium to reject the next fade. The engine now schedules interruptible ramps from the current gain. A regression check exercises the rapid switch.

The [continuous run](../../../previews/ep02-rebuild/review/walk-full.log) used the private full-project build, an empty scratch profile, New Game → Research Wing → Slot 1 → Story and the repository's [Playwright driver](../../../scripts/playtest-ep02.mjs). The shortcut keys skipped the opening sequences and accelerated the credit scroll. Pointer lock was disabled. Debug steering and targeting assisted keyboard input. The run used no level jumps, forced triggers or player relocation. It checked both handoffs, operated BS-03, reached the breach and escape, ran the freight controls, crossed into Jay's act, recovered the pass, performed the override, cleared W13 and reached the train. It verified the Security Room prelude at 794 seconds, credits at 824, Security Room mid-roll at 840, title autosave and the completed episode card at 869. It recorded no browser or failed-resource errors.

The full run used the 23:59 private snapshot on December 12. The later berth, desk, lab, freight lighting and rail hardware polish received separate focused checks. The entire story was not run again for these changes. The gallery contains player-eye campaign captures, including staged camera positions and restored states for views that cannot be reached during normal play. In particular the concourse stays locked in this story.

- [Final New Game check](../../../previews/ep02-rebuild/review/walk-dock.log) passed through the dock, case exchange and radio pickup on a fresh full build. The menu image packaged in dist matched the refreshed source image by SHA-256.
- [Episode checks](../../../previews/ep02-rebuild/review/suites-final.log) passed 257/257. [Geometry, visibility, cinematics and shared regression checks](../../../previews/ep02-rebuild/review/cross-final.log) passed 98/98. These are focused checks, not a full-project test run.
- [Additional menu, episode and station signage checks](../../../previews/ep02-rebuild/review/menus.log) passed 32/34. Both failures are outside Episode 02. The R02 Observation lettering leaves its panel in Episode 01 and the U17 sign over D_U17_U18 sits behind the header in Episode 04. A separate in-memory run of the same three sign checks restricted to research_wing passed 3/3. No data in either of those episodes was edited for this review.
- Strict type checking, [production build](../../../previews/ep02-rebuild/review/build.txt) and strict OpenSpec validation passed. The entry and compressed startup path are within budget. The lazy all-episode chunk is 1,575.3 kB against a 1,500 kB warning threshold. Vite also reports an existing mixed import of the Stalker effects module.
- The local gallery decoded all 144 image references across 36 rows in Chromium. Its four comparison modes, jump selection and narrow viewport width were checked.
