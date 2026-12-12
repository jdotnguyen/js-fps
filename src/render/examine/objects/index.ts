import type { ObjectBuilder } from '../kit.ts';
import { buildIdHolder } from './id_holder.ts';
import { buildPadlock3 } from './padlock3.ts';
import { buildReleaseCapsule } from './release_capsule.ts';

/** The model builder of each examine object id (change `examine-objects` D2). A new object adds its builder here. */
export const EXAMINE_BUILDERS: Readonly<Record<string, ObjectBuilder>> = {
  id_holder: buildIdHolder,
  padlock3: buildPadlock3,
  release_capsule: buildReleaseCapsule,
};
