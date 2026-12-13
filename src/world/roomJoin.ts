// Joins two local architectural room studies at a shared opening. Each study
// marks its opening with a Socket in its own local frame; joinOffset returns the
// translation that, applied to the guest study only, makes the guest's opening
// sit exactly on the host's. Translation only: no rotation, so the two openings
// must already face each other.
//
// Frame: Y up, east +X, north -Z. `at` is the bottom centre of the opening.

export type SocketFacing = 'n' | 's' | 'e' | 'w';
export type SocketKind = 'window' | 'door' | 'passage';

export interface Socket {
  facing: SocketFacing;
  at: [number, number, number];
  width: number;
  height: number;
  kind: SocketKind;
}

/** Largest width or height difference, in metres, two joined openings may have. */
export const JOIN_TOLERANCE = 1e-3;

const OPPOSITE: Record<SocketFacing, SocketFacing> = { n: 's', s: 'n', e: 'w', w: 'e' };
const KINDS: readonly SocketKind[] = ['window', 'door', 'passage'];

function checkSocket(socket: Socket, role: 'host' | 'guest'): void {
  if (!(socket.facing in OPPOSITE)) throw new Error(`roomJoin: ${role} socket has unknown facing "${String(socket.facing)}"`);
  if (!KINDS.includes(socket.kind)) throw new Error(`roomJoin: ${role} socket has unknown kind "${String(socket.kind)}"`);
  const at = socket.at;
  if (!Array.isArray(at) || at.length !== 3 || !at.every((v) => Number.isFinite(v))) {
    throw new Error(`roomJoin: ${role} socket "at" must be three finite numbers`);
  }
  for (const key of ['width', 'height'] as const) {
    const v = socket[key];
    if (!Number.isFinite(v) || v <= 0) throw new Error(`roomJoin: ${role} socket ${key} must be a finite number above 0, got ${v}`);
  }
}

/**
 * The translation to add to every point of the guest study so its socket meets
 * the host's. Throws when either socket is invalid, the kinds differ, the
 * openings do not face each other, or their sizes differ by more than
 * JOIN_TOLERANCE.
 */
export function joinOffset(host: Socket, guest: Socket): [number, number, number] {
  checkSocket(host, 'host');
  checkSocket(guest, 'guest');
  if (host.kind !== guest.kind) throw new Error(`roomJoin: cannot join a ${host.kind} to a ${guest.kind}`);
  if (OPPOSITE[host.facing] !== guest.facing) {
    throw new Error(`roomJoin: openings must face each other (host faces ${host.facing}, guest faces ${guest.facing})`);
  }
  if (Math.abs(host.width - guest.width) > JOIN_TOLERANCE) {
    throw new Error(`roomJoin: opening widths differ (${host.width} vs ${guest.width})`);
  }
  if (Math.abs(host.height - guest.height) > JOIN_TOLERANCE) {
    throw new Error(`roomJoin: opening heights differ (${host.height} vs ${guest.height})`);
  }
  // `+ 0` turns a -0 into 0.
  return [host.at[0] - guest.at[0] + 0, host.at[1] - guest.at[1] + 0, host.at[2] - guest.at[2] + 0];
}
