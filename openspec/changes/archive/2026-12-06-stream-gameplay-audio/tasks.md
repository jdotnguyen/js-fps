## 1. Scope the title and session requests

- [x] 1.1 Replace the title's gameplay sample request with presentation-specific requests. Cover normal boot, alternate splash, cold open and return to title.
- [x] 1.2 Resolve the immediate player, room and scene samples from the selected level and restore state. Use the resolver at every session entry point.
- [x] 1.3 Refresh requests as reachable rooms and active scenes change. Move encounter banks including freight and chemistry to their approach or activation paths with sufficient lead time. Cover remote cues and preserve variant choices.

## 2. Share recording work

- [x] 2.1 Coalesce pending requests and completed buffers by URL across banks. Preserve UI buffers at gameplay teardown and discard stale results.
- [x] 2.2 Add focused tests for simultaneous aliases, ordered variants, failed loads followed by retry, teardown during decode, and overlapping UI and session ownership.
- [x] 2.3 Test destination selection, checkpoint entry and remote scene dependencies using the normal loaders. Run touched tests and the production build.

## 3. Verify the production paths

- [x] 3.1 Repeat the cold 30-second idle-title trace and the Research Wing dock trace through actual spray playback. Compare transfer bytes, distinct requested URLs, successful decodes, cumulative decoded bytes, recorded sounds played, time to control and worst frames during cues. Baselines are 27.1 MB transferred on both routes, 551 and 596 decodes, and 0 and 22 distinct recorded samples played respectively.
- [x] 3.2 Verify no unrelated gameplay samples on the idle title and one successful decode per required URL per lifetime. Check menu feedback, cold-open audio and special splash cues.
- [x] 3.3 Verify the earliest valid radio handoff, door lock, spray, first combat, backtrack and direct checkpoint entry under cold and throttled conditions. Record cue readiness at the trigger and review frame spikes against the baseline.
