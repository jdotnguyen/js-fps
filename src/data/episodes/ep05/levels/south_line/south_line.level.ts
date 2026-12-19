import { catalogue } from '../../../../levels/resolveLocation.ts';
import { assembleLevel, levelPartsFromFiles } from '../../../../levels/assembleLevel.ts';
import { installKessler } from '../../../../../world/kit/kessler/kit.ts';
import { drawKesslerProp } from '../../../../../world/kit/kessler/props.ts';
import { southLine } from '../../../../../world/setpieces/southLine/scene.ts';
import { fitSouthLine } from '../../../../../world/kit/kessler/fitSouthLine.ts';

const data = assembleLevel({
  ...levelPartsFromFiles(import.meta.glob<unknown>('./**/*.json', { eager: true, import: 'default' })),
  getDefinition: catalogue(import.meta.glob<unknown>([
    '../../../../prefabs/train-car.json',
    '../../../../locations/thalassa/arrival-track-dock.json',
    '../../../../locations/thalassa/arrival-dispatch.json',
  ], { eager: true, import: 'default' })),
});
installKessler(drawKesslerProp, {
  id: southLine.id,
  attach(level) {
    if (typeof document !== 'undefined') fitSouthLine(level, data);
    return southLine.attach(level);
  },
});

export default data;
