import type { AudioEngine } from './engine.ts';

/**
 * One press of the flashlight switch: the sampled on or off click once decoded, the synthesized `click` until then.
 * Played on the `ui` bus, so it is heard the same in every room (ep01-playthrough-audit D24).
 */
export function playFlashlightClick(engine: Pick<AudioEngine, 'hasSound' | 'play'>, on = true): void {
  const name = on ? 'flashlightOn' : 'flashlightOff';
  if (engine.hasSound(name)) engine.play(name, { bus: 'ui', gain: 0.6 });
  else engine.play('click', { bus: 'ui', gain: 0.5 });
}
