/** Episode 3 stairwell and its shared station shells. */
import { catalogue } from '../../../../levels/resolveLocation.ts';
import { assembleLevel, levelPartsFromFiles } from '../../../../levels/assembleLevel.ts';

export default assembleLevel({
  ...levelPartsFromFiles(import.meta.glob<unknown>('./**/*.json', { eager: true, import: 'default' })),
  getDefinition: catalogue(import.meta.glob<unknown>([
    '../../../../locations/thalassa/bridge-airlock.json',
    '../../../../locations/thalassa/skybridge.json',
    '../../../../locations/thalassa/lift-01-shaft-head.json',
    '../../../../locations/thalassa/conservatory.json',
    '../../../../locations/thalassa/signals-hall.json',
    '../../../../locations/thalassa/signals-exchange.json',
    '../../../../locations/thalassa/front-office.json',
    '../../../../locations/thalassa/waiting-room.json',
    '../../../../locations/thalassa/relay-gallery.json',
  ], { eager: true, import: 'default' })),
});
