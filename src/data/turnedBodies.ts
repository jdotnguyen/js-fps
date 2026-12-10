import priya from './cast/priya/turned.json' with { type: 'json' };
import { bodyModelsJson } from './bodyModelFiles.ts';
import { loadTurnedBodies, type TurnedBodyTable } from './types/turnedBody.ts';

/** Every body joined from two body models (cast/<name>/turned.json), validated. Add a new character's file here. */
export const turnedBodies: TurnedBodyTable = loadTurnedBodies(priya, bodyModelsJson, 'data/cast/priya/turned.json');
