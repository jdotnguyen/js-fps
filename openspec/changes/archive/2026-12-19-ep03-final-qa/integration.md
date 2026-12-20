# Episode 3 integration follow-up

19 December 2026 · Skybridge to credits

The earlier [continuous run](review.md) predates the revised booth flood. This pass began at `skybridge` and left the live Signals work alone. Both runs used a private episode build in headless Chrome with scratch saves, subtitles, scripted keyboard input, directed player look and the actual terminal controls. Native pointer lock was disabled.

## High with physics

- Opened the schematic, closed it and let the full conversation finish. The bridge released once. Mina finished her reply before the pane broke. The glass and water impact, the fading knocks and the interlock were audible in the [captured stereo mix](checks/breach.mp3). The interlock released 9.5 seconds after the breach. The gallery stayed dry.
- Watched [Hale behind the partition](checks/drift.jpg) for 30 seconds. His head, hands and feet drifted, stopped with the game clock in Signal Lock and resumed on cancel. Frequency 68 survived reopening.
- Reloaded the flooded autosave during Mina’s walk to the chair. The booth stayed flooded, the buoy returned, and the cancelled ending did not roll credits. The new transmission finished with a confirmed seat and `relay:finished` reporting `writing`.

## Fixes and repeat run

- The scope counted remaining packets next to a transmitted label. Both the scope and the HUD now read the packet count from Signal Lock. The prop leaves the interact binding to the live HUD.
- Other episodes' restore scripts were listening to Episode 3 events. The session now registers shared and current episode scripts only. Validation still checks every file and rejects duplicate IDs across episode boundaries.
- Rebuilt on Low with reduced flashing and physics disabled. Sprinted and skipped on the bridge. Reloaded the gallery autosave, then watched the [burst](checks/struggle.jpg) and the animated fallback. Reloading the flooded checkpoint showed Hale already afloat, without another struggle. Both loads were free of the foreign restore events and missing-room warnings.
- Confirmed [seven held](checks/resetconsole.jpg) and [seven transmitted](checks/sent.jpg). Mina reached the [camera desk](checks/desk.jpg) before her last line ended. Surface static followed her answer, then the scene completed with the writing cue.

## Checks

- 62 episode tests passed. The 106 shared tests covered sequence validation and progression, audio planning, Signal Lock and the episode session boundary. TypeScript passed with `npm run typecheck`.
- The browser recorded no page exceptions, failing HTTP responses or unloaded sounds on the rebuilt route. Chrome reported an iframe sandbox warning, a shader gradient warning and a material compiled during play.
- These are desktop gameplay checks with controlled input, not a performance benchmark. No change to Signals was tested or staged.
