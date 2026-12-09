# performance-overlay Specification

## Purpose
Lets a tester on any machine see where the frame time goes and switch single rendering passes off, so performance
reports from hardware the developer does not own carry numbers rather than impressions.

## Requirements

### Requirement: The overlay opens with a URL flag
A session opened with `?perf` SHALL show the performance overlay, in production builds as well as development ones. A
session opened with `?debug` SHALL also show it. Without either flag the overlay's code SHALL NOT load.

#### Scenario: A tester opens the overlay
- **WHEN** a tester loads the game with `?perf` and starts any level
- **THEN** the overlay shows in a corner of the screen during play

#### Scenario: A player without the flag
- **WHEN** the game is loaded without `?perf` or `?debug`
- **THEN** no overlay shows and none of its code is downloaded

### Requirement: The overlay reports the frame
The overlay SHALL show, refreshed at least twice a second: the frame rate, the 1% low frame rate over the last few
seconds, the mean frame time, the quality tier, the drawing size in pixels, the render pixel ratio and the display's
own ratio, and the frame-rate cap.

#### Scenario: Reading the 1% low
- **WHEN** one frame in every hundred takes 50 ms and the rest take 16.7 ms
- **THEN** the overlay's 1% low reads 20 fps and its frame rate reads close to 60 fps

### Requirement: GPU time per pass where the browser reports it
Where the browser exposes GPU timer queries, the overlay SHALL show the GPU time of each post-processing pass and of the
whole post chain, averaged over recent frames. Where it does not, the overlay SHALL say that GPU timings are not
available and keep every other reading.

#### Scenario: A browser without timer queries
- **WHEN** the overlay runs in a browser that offers no GPU timer queries
- **THEN** it reads "GPU timings: not available in this browser" and still shows frame rate and the pass switches

### Requirement: Session-only pass switches
The overlay SHALL offer switches, each on a key shown in the overlay, that turn off for the rest of the session:
ambient occlusion, volumetric fog, bloom, anti-aliasing, the water reflection, scattered foliage, and shadow-map
redraws. It SHALL also offer a key that pins the render scale to 100%, 75% or 50% of the tier's pixel ratio, or returns
it to automatic. A switch SHALL NOT be saved: reloading the page restores every pass. A quality change SHALL keep the
switches the tester has set.

#### Scenario: Switching off ambient occlusion
- **WHEN** a tester on High presses the overlay's ambient-occlusion key
- **THEN** ambient occlusion stops, the overlay marks it off, and the frame rate reading shows the effect

#### Scenario: Reload restores
- **WHEN** a tester has switched off fog and bloom and reloads the page
- **THEN** fog and bloom are on again and the saved settings are unchanged
