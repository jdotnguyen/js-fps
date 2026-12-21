import type { Level } from './level.ts';

// Leave the window pendant, its ceiling wash and the light over the entrance
// alone. Changing only fixture patterns lets station backup still take over.
const diningLights = [
  'ud_commons_c73', 'ud_commons_c83', 'ud_commons_c54', 'ud_commons_c74',
  'ud_commons_c55', 'ud_commons_c76',
  'ud_commons_pendant_t1', 'ud_commons_pendant_t2', 'ud_commons_pendant_t3',
  'ud_commons_pendant_t4', 'ud_commons_pendant_t5',
  'ud_commons_pendant_bar1', 'ud_commons_pendant_bar2',
];

/** Jay and Mina see the same shift change. Upper Deck controls its fixtures independently. */
export function setCommonsLunch(level: Pick<Level, 'setLight'>, lunch: boolean): void {
  for (const id of diningLights) level.setLight(id, lunch ? 'off' : 'steady');
}
