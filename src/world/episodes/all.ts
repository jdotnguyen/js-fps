/**
 * Default #episode-world entry for the game, tools and full test suite. Scoped playtests and tests
 * resolve directly to one sibling via package.json imports, before any other episode is traversed.
 */
import * as ep01 from './ep01.ts';
import * as ep02 from './ep02.ts';
import * as ep03 from './ep03.ts';
import * as ep04 from './ep04.ts';
import * as ep05 from './ep05.ts';

const episodes = [ep01, ep02, ep03, ep04, ep05];
export const pieces = episodes.flatMap(episode => episode.pieces);
export const scenes = episodes.flatMap(episode => episode.scenes);
export const sessions = { ...ep01.sessions, ...ep02.sessions, ...ep03.sessions, ...ep04.sessions, ...ep05.sessions };
export const sessionModules = episodes.flatMap(episode => episode.sessionModules);
