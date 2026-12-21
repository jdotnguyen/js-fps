/** slice01 for the browser: its part files bundled into one lazy chunk and put together (split-level-data D2). */
import { catalogue } from '../../../../levels/resolveLocation.ts';
import { assembleLevel, levelPartsFromFiles } from '../../../../levels/assembleLevel.ts';

// Eager, so this module carries every file: a lazy glob would fetch one chunk per room.
export default assembleLevel({
  ...levelPartsFromFiles(import.meta.glob<unknown>('./**/*.json', { eager: true, import: 'default' })),
  getDefinition: catalogue(import.meta.glob<unknown>([
    '../../../../prefabs/train-car.json',
    '../../../../locations/thalassa/arrival-track-dock.json',
    '../../../../locations/thalassa/arrival-dispatch.json',
    '../../../../locations/thalassa/arrival-concourse.json',
    '../../../../locations/thalassa/departure-boarding-bay.json',
    '../../../../locations/thalassa/upper-deck-access.json',
    '../../../../locations/thalassa/commons.json',
    '../../../../locations/thalassa/admin-reception.json',
    '../../../../locations/thalassa/admin-office.json',
    '../../../../locations/thalassa/admin-director.json',
    '../../../../locations/thalassa/admin-boardroom.json',
    '../../../../locations/thalassa/admin-security.json',
  ], { eager: true, import: 'default' })),
});
