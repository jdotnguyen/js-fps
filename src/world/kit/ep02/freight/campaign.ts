import { FREIGHT_PROPS } from '../../freight.ts';
import { apron, freightStudyPiece } from './study.ts';
import { consignment, transfer } from './connectors.ts';
import { radio } from './radio.ts';
import { structure } from './shell.ts';

// Distinct IDs leave the shared racks in other stations unchanged.
export const pieces = [
  ...structure, apron, transfer, consignment, radio,
  ...FREIGHT_PROPS.flatMap(def => {
    const fitted = freightStudyPiece(def);
    return fitted === def ? [] : [{ ...fitted, id: 'ep02_' + def.id }];
  }),
];
