import { assembleLevel, levelPartsFromFiles } from '../../../../levels/assembleLevel.ts';

export default assembleLevel(levelPartsFromFiles(import.meta.glob<unknown>('./**/*.json', { eager: true, import: 'default' })));
