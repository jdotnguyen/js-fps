import * as ep01 from './ep01.ts';
import * as ep02 from './ep02.ts';
import * as ep03 from './ep03.ts';
import * as ep04 from './ep04.ts';

const episodes = [ep01, ep02, ep03, ep04];
export const pieces = episodes.flatMap(episode => episode.pieces);
export const scenes = episodes.flatMap(episode => episode.scenes);
export const sessions = { ...ep01.sessions, ...ep02.sessions, ...ep03.sessions, ...ep04.sessions };
