import { arr, ValidationError, vec3 } from '../../core/validate.ts';
import { key, location, objectData, placement, prefab, visit } from '../types/location.ts';
import { layoutValidator } from '../types/layout.ts';
import { buildShell } from '../../world/shell.ts';

type Data = Record<string, unknown>;
export type Catalogue = (file: string) => unknown;
export type Sources = Map<string, string>;

export function catalogue(files: Record<string, unknown>): Catalogue {
  const index = new Map<string, unknown>();
  for (const [path, data] of Object.entries(files)) {
    const file = path.replace(/^.*\/(locations|prefabs)\//, '$1/');
    if (index.has(file)) throw new ValidationError(path, 'duplicate definition ' + file);
    index.set(file, data);
  }
  return file => index.get(file);
}

type Point = [number, number, number];
const collections = ['props', 'lights', 'anchors', 'npcs'] as const;
type Collection = typeof collections[number];

function transform(p: unknown, pos: Point, yaw: number): Point {
  const [x, y, z] = p as Point;
  const a = yaw * Math.PI / 180;
  return [pos[0] + x * Math.cos(a) + z * Math.sin(a), pos[1] + y, pos[2] + z * Math.cos(a) - x * Math.sin(a)];
}

/** Expand in definition coordinates so wall finish hashes and member identities survive translation. */
export function resolveLocation(raw: Data, file: string, get: Catalogue, edges: Set<string>, sources: Sources): Data {
  const ref = 'location' in raw;
  const local = ref ? visit(raw, file) : undefined;
  const name = local?.location;
  const path = name ? 'locations/' + name + '.json' : file;
  const read = (key: string, from: string) => {
    const data = get(key);
    if (!data) throw new ValidationError(from, 'unknown definition ' + key);
    return structuredClone(data);
  };
  const source = name ? location(read(path, file + ' > location'), path + ' (used by ' + file + ')') : undefined;
  const room: Data = source ? { ...source } : structuredClone(raw);
  const layout = layoutValidator(room.layout, path + ' > layout');
  const [dx, dz] = local?.offset ?? [0, 0];
  const origin: Point = [dx * 4, 0, dz * 4];
  const shift = (k: string, sign = 1) => k.replace(/^(-?\d+),(-?\d+)/, (_, x, z) => (Number(x) + dx * sign) + ',' + (Number(z) + dz * sign));
  const doorEdges = new Set([...edges].map(k => shift(k, -1)));
  const ids = new Set<string>();
  const groups = new Set<string>();
  const used = new Set<string>();
  const changes = new Map<string, string>();
  const bindings = new Map(Object.entries(local?.bind ?? {}));
  const fail = (message: string): never => { throw new ValidationError(file, message + ' in ' + path); };
  for (const change of local?.changes ?? []) {
    if (changes.has(change.target)) fail('conflicting changes for ' + change.target);
    changes.set(change.target, change.state);
  }
  const register = (id: string, group?: string) => {
    if (ids.has(id) || groups.has(id)) fail('duplicate key ' + id);
    ids.add(id);
    if (group) {
      if (ids.has(group)) fail('group conflicts with key ' + group);
      groups.add(group);
      if (changes.has(group) && changes.has(id)) fail('conflicting changes for ' + id);
    }
    return changes.get(id) ?? (group && changes.get(group));
  };
  const bind = (id: string, fallback: unknown) => {
    const value = bindings.get(id);
    if (value) used.add(id);
    return value ?? fallback;
  };
  if (local && source) {
    delete room.boundaries;
    delete room.extensions;
    for (const ext of source.extensions ?? []) {
      const state = register(ext.key, ext.group);
      if (state === 'missing') continue;
      if (state) fail('invalid extension state ' + ext.key);
      (layout.extraPieces ??= []).push(...ext.pieces);
    }
    const { offset: _offset, bind: _bind, changes: _changes, add: _add, anchors: _anchors, ambience, ...story } = local;
    if (ambience) room.atmosphere = { ...source.atmosphere, ambience: ambience.sound };
    Object.assign(room, story, { translation: origin });
    room.palette = source.palette ?? source.area;
    const seams: string[] = [];
    room.connectedSeams = seams;
    for (const b of source.boundaries ?? []) {
      const state = register(b.key);
      if (state && state !== 'connected') fail('invalid boundary state ' + b.key);
      const connected = state === 'connected';
      if (!/^-?\d+,-?\d+,[nesw]$/.test(b.edge) || !layout.cells.some(c => b.edge.startsWith(c.join(',') + ','))) fail('invalid boundary ' + b.key);
      if (b.kind === 'door' && connected !== doorEdges.has(b.edge)) fail('door mismatch ' + b.key);
      if (connected && b.connectedPieces) (layout.extraPieces ??= []).push(...b.connectedPieces);
      if (b.kind === 'seam' && connected) {
        (layout.open ??= []).push(b.edge);
        seams.push(shift(b.edge));
      }
      if (b.kind === 'window') ((layout.wallParams ??= {})[b.edge] ??= {}).backed = !connected;
    }
    for (const piece of layout.extraPieces ?? []) {
      if (typeof piece.params?.gateId === 'string') piece.params.gateId = String(bind(piece.params.gateId, piece.params.gateId));
    }
    if (source.atmosphere?.capture) source.atmosphere.capture = transform(source.atmosphere.capture, origin, 0);
    if (source.fogVolume) for (const k of ['min', 'max'] as const) source.fogVolume[k] = transform(source.fogVolume[k], origin, 0);
    for (const entry of [...source.water?.junk ?? [], ...source.water?.emitters ?? []]) {
      entry.at[0] += origin[0];
      entry.at[1] += origin[2];
    }
    sources.set('layout', path + ' > layout');
    sources.set('pieces', path + ' > layout');
  }

  const output: Record<Collection, Data[]> = { props: [], lights: [], npcs: [], anchors: [] };
  function append(kind: Collection, item: Data, from: string) {
    sources.set(kind + '[' + output[kind].length + ']', from);
    output[kind].push(item);
  }
  function expand(kind: Collection, item: Data, from: string, base: string, at: Point, yaw: number, prefix = '', car?: ReturnType<typeof placement>) {
    if ('prefab' in item) {
      if (kind !== 'props' || prefix) fail('nested or cyclic prefab at ' + from);
      const place = placement(item, from);
      const state = register(place.key, place.group);
      if (state === 'missing') return;
      if (state === 'carB' && place.prefab === 'train-car') place.car = 'B';
      else if (state) fail('invalid placement state ' + place.key);
      const target = 'prefabs/' + place.prefab + '.json';
      const def = prefab(read(target, from), target + ' (used by ' + file + ')');
      for (const field of ['props', 'lights', 'anchors'] as const) {
        def[field]?.forEach((child, i) => expand(field, child, target + ' > ' + field + '[' + i + ']', place.prefab,
          transform(place.pos, at, yaw), place.rot ?? 0, place.key + '_', place));
      }
      return;
    }
    const { key: tag, group, connections, ...part } = item;
    const member = prefix + key(tag ?? part.id, from + ' > key');
    const state = register(member, group === undefined ? undefined : prefix + key(group, from));
    if (state === 'missing') return;
    if (state === 'off' && kind === 'lights') part.pattern = 'off';
    else if (state === 'damaged' && kind === 'props') part.charred = true;
    else if (state) fail('invalid change for ' + member);
    if (kind === 'props') {
      part.member = member;
      if (connections !== undefined) for (const connection of arr(key)(connections, from + ' > connections')) {
        if (!source?.boundaries?.some(b => b.key === connection)) fail('unknown boundary ' + connection);
        part.params = { ...part.params as Data, [connection]: changes.get(connection) === 'connected' };
      }
    }
    if (base && kind !== 'anchors') part.visualKey = base + ':' + member.slice(prefix.length);
    if (prefix && part.id) part.id = raw.id + '_' + member;
    if (base && kind === 'lights') {
      const mount = objectData(part.mount, from + ' > mount (used by ' + file + ')');
      if (part.slot !== undefined) fail('shared fixture ' + member + ' uses a mount instead of a slot');
      part.slot = mount.kind;
      if (prefix) {
        if (typeof mount.source !== 'string') fail('missing fixture source for ' + member);
        mount.source = prefix + mount.source;
        if (car?.control) part.id = car.control + '_' + (tag ?? item.id);
      }
    }
    if (part.id || kind === 'anchors' || kind === 'npcs' || bindings.has(member) && kind === 'lights') {
      part.id = bind(member, part.id ?? raw.id + '_' + member);
    }
    if (kind === 'props') {
      const params = part.params as Data | undefined;
      if (params?.door) params.door = bind(member, params.door);
      if (params?.id) params.id = bind(member, prefix ? raw.id + '_' + member : params.id);
      if (part.kit === 'transit_train_shell' && params && car) {
        const id = bind(member, car.control ?? raw.id + '_' + member);
        if (car.aux) params.auxLights = true;
        if (car.passage) params.through = true;
        if (car.rideHeight !== undefined) params.rideHeight = car.rideHeight;
        Object.assign(params, { carId: id, id, carLabel: 'CAR ' + (car.car ?? 'B'), doorSide: car.side ?? 'right' });
      }
      const after = part.after as Data | undefined;
      if (after?.pos) after.pos = transform(vec3(after.pos, from + ' > after > pos'), at, yaw);
    }
    if (part.pos) part.pos = transform(vec3(part.pos, from + ' > pos'), at, yaw);
    if (Array.isArray(part.at)) part.at = transform(vec3(part.at, from + ' > at'), at, yaw);
    if (yaw) {
      if (kind === 'props') part.rot = Number(part.rot ?? 0) + yaw;
      if (kind === 'anchors') part.yaw = Number(part.yaw ?? 0) + yaw;
    }
    if (base && kind === 'npcs' && part.dead !== true) fail('live actor belongs to a visit');
    append(kind, part, from);
  }

  for (const kind of collections) {
    const members = room[kind] === undefined ? undefined : arr(objectData)(room[kind], path + ' > ' + kind);
    members?.forEach((item, i) => {
      const from = path + ' > ' + kind + '[' + i + ']';
      if (ref || 'prefab' in item) expand(kind, item, from, name ?? '', origin, 0);
      else append(kind, item, from);
    });
    local?.add?.[kind]?.forEach((item, i) => expand(kind, item, file + ' > add > ' + kind + '[' + i + ']', '', [0, 0, 0], 0));
    if (kind === 'anchors') local?.anchors?.forEach((a, i) => append(kind, a, file + ' > anchors[' + i + ']'));
    if (output[kind].length || members) room[kind] = output[kind];
  }
  for (const target of changes.keys()) if (!ids.has(target) && !groups.has(target)) fail('unknown target ' + target);
  for (const target of bindings.keys()) if (!used.has(target)) fail('unknown binding ' + target);
  for (const kind of collections) {
    const seen = new Set<unknown>();
    for (const item of output[kind]) {
      const id = item.id ?? (item.params as Data | undefined)?.id;
      if (id && seen.has(id)) fail('duplicate ' + kind + ' id ' + id);
      if (id) seen.add(id);
    }
  }
  // The tally and auxiliary displays subscribe to the monitor's event channel. Only
  // the monitor owns that id. Resolve listeners after checking and binding the owners.
  const channels = new Map(output.props.flatMap(prop => {
    const id = (prop.params as Data | undefined)?.id;
    return id ? [[prop.member, id] as const] : [];
  }));
  for (const prop of output.props) {
    const params = prop.params as Data | undefined;
    if (params?.listenTo === undefined) continue;
    const id = channels.get(params.listenTo);
    if (!id || params.id !== undefined) fail('invalid channel reference for ' + prop.member);
    params.id = id;
    delete params.listenTo;
  }
  const pieces = buildShell(layoutValidator(layout, path + ' > layout'), doorEdges);
  for (const piece of pieces) for (const cell of piece.cells ?? (piece.cell ? [piece.cell] : [])) {
    cell[0] += dx;
    cell[2] += dz;
  }
  for (const cell of [...layout.cells, ...layout.fixtures ?? []]) {
    cell[0] += dx;
    cell[1] += dz;
  }
  for (const piece of layout.extraPieces ?? []) for (const cell of piece.cells ?? (piece.cell ? [piece.cell] : [])) {
    cell[0] += dx;
    cell[2] += dz;
  }
  for (const k of ['floorParams', 'floorOverride', 'wallParams', 'wallOverride', 'ceilingParams'] as const) {
    const map = layout[k];
    if (map) Object.assign(layout, { [k]: Object.fromEntries(Object.entries(map).map(([id, v]) => [shift(id), v])) });
  }
  if (layout.open) layout.open = layout.open.map(s => shift(s));
  return { ...room, layout, pieces };
}
