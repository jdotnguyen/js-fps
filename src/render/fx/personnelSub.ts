// Episode 2's Sub Descent and docking bay use the same metre coordinates. The cabin floor is y = 0,
// the bow points along -X, and the port side is +Z.
export const CABIN_HULL = { radius: 1.2, axisY: 0.95, from: -1.8, to: 1.8 } as const;
export const CABIN_VIEWPORT = { y: 1.32, width: 1.2, height: 0.62, radius: 0.2, frame: 0.09, depth: 0.14 } as const;
export const CABIN_PORTHOLES = [
  { x: 0.35, y: 1.2 },
  { x: -0.95, y: 1.18 },
] as const;
export const PORTHOLE_RADIUS = 0.16;

// The exterior envelope that the descent's water and snow clear.
export const SUB_VOLUME = { axisY: CABIN_HULL.axisY, radius: 1.7, from: -2.8, to: 4.6 } as const;
