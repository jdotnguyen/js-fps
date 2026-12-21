/** Episode 4's Upper Deck for the browser: its part files bundled into one lazy chunk (split-level-data D2). */
import { catalogue } from '../../../../levels/resolveLocation.ts';
import { assembleLevel, levelPartsFromFiles } from '../../../../levels/assembleLevel.ts';

export default assembleLevel({
  ...levelPartsFromFiles(import.meta.glob<unknown>('./**/*.json', { eager: true, import: 'default' })),
  getDefinition: catalogue(import.meta.glob<unknown>([
    '../../../../prefabs/train-car.json',
    '../../../../locations/thalassa/departure-boarding-bay.json',
    '../../../../locations/thalassa/upper-deck-access.json',
    '../../../../locations/thalassa/commons.json',
    '../../../../locations/thalassa/muster.json',
    '../../../../locations/thalassa/security-hall.json',
    '../../../../locations/thalassa/security-room.json',
    '../../../../locations/thalassa/crew-quarters.json',
    '../../../../locations/thalassa/operations.json',
    '../../../../locations/thalassa/rail-walkway.json',
    '../../../../locations/thalassa/lift-01-landing.json',
  ], { eager: true, import: 'default' })),
});
