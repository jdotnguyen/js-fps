import { archive, clock } from './archive.ts';
import { fern } from './fern.ts';
import { chair, desks } from './furniture.ts';
import { structure } from './structure.ts';
import { mapChest, printFrame, survey } from './survey.ts';
import { shift, task, work } from './work.ts';

export const pieces = [...structure, archive, clock, fern, chair, desks, mapChest, survey, printFrame, work, shift, task];
