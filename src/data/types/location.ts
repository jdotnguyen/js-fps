import { arr, num, obj, oneOf, optional, record, str, vec3, ValidationError, type Validator } from '../../core/validate.ts';
import { int, layoutValidator, pieceShape } from './layout.ts';
import { roomShape } from './level.ts';

export const key: Validator<string> = (v, path) => {
  const name = str(v, path);
  if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(name) || name in Object.prototype) throw new ValidationError(path, 'expected a member key');
  return name;
};

const reason: Validator<string> = (v, p) => {
  if (!str(v, p).trim()) throw new ValidationError(p, 'explain the story change');
  return str(v, p);
};

const offset: Validator<[number, number]> = (v, p) => {
  if (!Array.isArray(v) || v.length !== 2) throw new ValidationError(p, 'expected [x,z] in cells');
  return [int(v[0], p), int(v[1], p)];
};

export const locationKey: Validator<string> = (v, p) => {
  const parts = str(v, p).split('/');
  if (parts.length !== 2) throw new ValidationError(p, 'expected station/location');
  return parts.map(s => key(s, p)).join('/');
};

export const objectData: Validator<Record<string, unknown>> = (v, p) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new ValidationError(p, 'expected an object');
  return v as Record<string, unknown>;
};

const members = {
  props: optional(arr(objectData)), lights: optional(arr(objectData)),
  anchors: optional(arr(objectData)), npcs: optional(arr(objectData)),
};

export const placement = obj({
  prefab: key, key, pos: vec3, rot: optional(num), group: optional(key),
  control: optional(key), aux: optional(oneOf(['enabled'])), rideHeight: optional(num),
  passage: optional(oneOf(['through'])),
  car: optional(oneOf(['A', 'B'])), side: optional(oneOf(['left', 'right'])),
});
export const prefab = obj({ props: arr(objectData), anchors: optional(arr(objectData)), lights: optional(arr(objectData)) });

export function location(v: unknown, path: string) {
  const { name, area, palette, height, floorY, atmosphere, water, fogVolume, hull, isolatedOcean } = roomShape;
  return obj({
    name, area, palette, height, floorY, atmosphere, water, fogVolume, hull, isolatedOcean,
    layout: layoutValidator, ...members,
    extensions: optional(arr(obj({ key, group: optional(key), pieces: arr(obj(pieceShape)) }))),
    boundaries: optional(arr(obj({
      key, edge: str, kind: oneOf(['seam', 'window', 'door']), connectedPieces: optional(arr(obj(pieceShape))),
    }))),
  })(v, path);
}

export function visit(v: unknown, path: string) {
  const { id, area, visibleFrom, triggers, walks, spawns, pacers, examinables, hidden, outline } = roomShape;
  return obj({
    id, location: locationKey, area, visibleFrom, triggers, walks, spawns, pacers, examinables, hidden, outline,
    anchors: roomShape.anchors, offset: optional(offset),
    ambience: optional(obj({ sound: key, reason })),
    bind: optional(record(key)),
    changes: optional(arr(obj({ target: key, reason, state: oneOf(['missing', 'off', 'damaged', 'connected', 'carB']) }))),
    add: optional(obj({ reason, ...members })),
  })(v, path);
}
