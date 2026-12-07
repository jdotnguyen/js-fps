/** Episode 3 Main Stairwell level for the browser: its part files bundled into one lazy chunk (split-level-data D2). */
import { assembleLevel, levelPartsFromFiles } from '../../../../levels/assembleLevel.ts';

export default assembleLevel(levelPartsFromFiles(import.meta.glob<unknown>('./**/*.json', { eager: true, import: 'default' })));
