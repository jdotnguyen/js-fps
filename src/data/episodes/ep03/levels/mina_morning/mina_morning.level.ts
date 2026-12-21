/** Episode 3 morning and its shared station shells. */
import { catalogue } from '../../../../levels/resolveLocation.ts';
import { assembleLevel, levelPartsFromFiles } from '../../../../levels/assembleLevel.ts';

export default assembleLevel({
  ...levelPartsFromFiles(import.meta.glob<unknown>('./**/*.json', { eager: true, import: 'default' })),
  getDefinition: catalogue(import.meta.glob<unknown>([
    '../../../../locations/thalassa/commons.json',
    '../../../../locations/thalassa/admin-reception.json',
    '../../../../locations/thalassa/admin-office.json',
    '../../../../locations/thalassa/admin-director.json',
    '../../../../locations/thalassa/admin-boardroom.json',
    '../../../../locations/thalassa/admin-security.json',
    '../../../../locations/thalassa/muster.json',
    '../../../../locations/thalassa/security-hall.json',
    '../../../../locations/thalassa/security-room.json',
    '../../../../locations/thalassa/crew-quarters.json',
    '../../../../locations/thalassa/operations.json',
    '../../../../locations/thalassa/rail-walkway.json',
    '../../../../locations/thalassa/lift-01-landing.json',
    '../../../../locations/thalassa/bridge-airlock.json',
    '../../../../locations/thalassa/skybridge.json',
    '../../../../locations/thalassa/lift-01-shaft-head.json',
    '../../../../locations/thalassa/conservatory.json',
    '../../../../locations/thalassa/signals-hall.json',
    '../../../../locations/thalassa/signals-exchange.json',
    '../../../../locations/thalassa/front-office.json',
    '../../../../locations/thalassa/waiting-room.json',
    '../../../../locations/thalassa/relay-gallery.json',
    '../../../../locations/thalassa/staff-stair.json',
  ], { eager: true, import: 'default' })),
});
