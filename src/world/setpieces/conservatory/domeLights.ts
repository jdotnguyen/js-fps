import { flashingState } from '../../../render/flashing.ts';
import type { LightPattern } from '../../../render/lights.ts';
import type { SetPieceLevel } from '../types.ts';

/**
 * The dome's light through the blackout (ep03-conservatory-blackout D2). Cut: the grow lights die one after another, the
 * room's ambient goes to `conservatory_dark`, and the two emergency spots over the doors flicker on. The blast takes the
 * supply with it, so that is how the dome stays; the burning tank lights it from then on (D17). With reduced flashing
 * nothing flickers or snaps; the same lights ease. It only ever switches the room's named lights, so the count of real
 * lights never changes.
 */

export const GROW_LIGHTS: readonly string[] = ['cons_ring_1', 'cons_ring_5', 'cons_ring_2', 'cons_ring_6', 'cons_ring_3', 'cons_ring_7', 'cons_ring_4', 'cons_ring_8', 'cons_sun'];
export const SPOT_LIGHTS: readonly string[] = ['cons_spot_north', 'cons_spot_south'];

/** The burning tank's light on the dome, out until the blast. */
export const FIRE_LIGHT = 'cons_tank_glow';

export const DOME_LIGHTS = {
  /** The grow lights go over this long, the sun last (s). */
  out: 2,
  /** Seconds of dark before the spots come on, and how long they flicker or ease up. */
  gap: 1,
  flicker: 0.9,
  /** An easing light moves in steps this far apart (s). */
  easeStep: 0.1,
  /** The tank goes up at full strength and sinks to this share over this long (s); reduced flashing, it eases up to it. */
  fire: 0.6,
  fireSettle: 1.8,
  /** The air in the dark: the lit dome's pale haze would glow against the sea. */
  darkFog: '#0a1418',
  darkFogDensity: 0.011,
} as const;

interface Cue {
  at: number;
  run(): void;
}

export class DomeLights {
  private readonly level: SetPieceLevel;
  private readonly room: string;
  /** A lamp died (its index in `GROW_LIGHTS`), or the spots struck: the encounter sounds them. */
  private readonly onLamp: (what: number | 'spots') => void;
  private cues: Cue[] = [];
  private clock = 0;
  private isDark = false;

  constructor(level: SetPieceLevel, room: string, onLamp: (what: number | 'spots') => void) {
    this.level = level;
    this.room = room;
    this.onLamp = onLamp;
  }

  get dark(): boolean {
    return this.isDark;
  }

  /** Every light as the dome's state wants it, at once (a restore, a reset); `burning`: after the blast. */
  snap(dark: boolean, burning = false): void {
    this.cues = [];
    this.isDark = dark;
    for (const id of GROW_LIGHTS) this.set(id, dark ? 'off' : 'steady', 1);
    for (const id of SPOT_LIGHTS) this.set(id, dark ? 'steady' : 'off', 1);
    this.set(FIRE_LIGHT, burning ? 'fire' : 'off', burning ? DOME_LIGHTS.fire : 1);
    this.air(dark, 0);
  }

  /** The player has cut the grow lights. */
  cut(): void {
    if (this.isDark) return;
    this.isDark = true;
    this.clock = 0;
    this.cues = [];
    const reduced = flashingState.reduced;
    const D = DOME_LIGHTS;
    GROW_LIGHTS.forEach((id, i) => {
      const t = (i / (GROW_LIGHTS.length - 1)) * D.out;
      if (reduced) this.ease(id, 1, 0, t * 0.6, D.out * 0.6);
      this.cue(reduced ? t * 0.6 + D.out * 0.6 : t, () => {
        this.set(id, 'off', 1);
      });
      this.cue(t, () => this.onLamp(i));
    });
    this.cue(D.out * 0.45, () => this.air(true, 1.2));
    const on = D.out + D.gap;
    this.cue(on, () => this.onLamp('spots'));
    for (const id of SPOT_LIGHTS) {
      if (reduced) this.ease(id, 0, 1, on, D.flicker);
      else this.cue(on, () => this.set(id, 'dying', 1));
      this.cue(on + D.flicker, () => this.set(id, 'steady', 1));
    }
    this.sort();
  }

  /** The tank has blown: the dome stays dark, and the fire lights it. */
  blast(): void {
    this.snap(true, true);
    this.clock = 0;
    const D = DOME_LIGHTS;
    const from = flashingState.reduced ? 0 : 1;
    this.set(FIRE_LIGHT, 'fire', from);
    this.ease(FIRE_LIGHT, from, D.fire, 0, D.fireSettle, 'fire');
    this.sort();
  }

  update(dt: number): void {
    if (this.cues.length === 0) return;
    this.clock += dt;
    while (this.cues.length > 0 && this.cues[0]!.at <= this.clock) this.cues.shift()!.run();
  }

  private air(dark: boolean, seconds: number): void {
    this.level.setAmbient?.(this.room, dark ? 'conservatory_dark' : null);
    this.level.setRoomFog?.(this.room, dark ? DOME_LIGHTS.darkFogDensity : null, seconds, dark ? DOME_LIGHTS.darkFog : null);
  }

  private set(id: string, pattern: LightPattern, power: number): void {
    this.level.setLight?.(id, pattern, undefined, power);
  }

  private cue(at: number, run: () => void): void {
    this.cues.push({ at, run });
  }

  private ease(id: string, from: number, to: number, at: number, seconds: number, pattern: LightPattern = 'steady'): void {
    const n = Math.max(1, Math.round(seconds / DOME_LIGHTS.easeStep));
    for (let i = from < to ? 0 : 1; i <= n; i++) this.cue(at + (i / n) * seconds, () => this.set(id, pattern, from + ((to - from) * i) / n));
  }

  private sort(): void {
    this.cues.sort((a, b) => a.at - b.at);
  }
}
