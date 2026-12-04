/**
 * Pure, data-driven CRT command switchboards (terminal-switchboard spec, openspec ep02-keeper-and-track-escape D2).
 *
 * A switchboard lists status readouts and numbered override switches. There is no grid to route: engaging a switch
 * flips its readout from `offText` to `onText`, and the board completes once every required switch is engaged.
 */

export interface SwitchDef {
  /** Stable id carried on `switchboard:toggle` (e.g. `traction_bus`). */
  readonly id: string;
  /** Action label shown on the override row, without its `[n]` key prefix. */
  readonly label: string;
  /** Status readout this switch drives (e.g. `TRACTION BUS`). */
  readonly readout: string;
  /** Readout value before the switch is engaged. */
  readonly offText: string;
  /** Readout value once engaged. */
  readonly onText: string;
  /** Required switches gate completion; optional ones only change their readout. Default true. */
  readonly required?: boolean;
}

export interface SwitchboardDef {
  readonly id: string;
  /** Small system line above the title (e.g. `THALASSA TRANSIT // SUB-STATION R16-S`). */
  readonly header: string;
  readonly title: string;
  readonly subtitle: string;
  /** Banner held over the board once every required switch is engaged. */
  readonly banner: string;
  readonly switches: readonly SwitchDef[];
}

export const SWITCHBOARDS: Readonly<Record<string, SwitchboardDef>> = {
  r16_track_override: {
    id: 'r16_track_override',
    header: 'THALASSA TRANSIT // SUB-STATION R16-S',
    title: 'MANUAL TRACK OVERRIDE',
    subtitle: 'SECTOR B HELD BY ADMIN LOCKOUT. MAINTENANCE PASS ACCEPTED.',
    banner: 'SECTOR B LIVE // CAR B RELEASED',
    switches: [
      {
        id: 'traction_bus',
        label: 'RESTORE SECTOR B TRACTION BUS',
        readout: 'TRACTION BUS',
        offText: 'CUT (ADMIN OVERRIDE)',
        onText: 'ONLINE',
      },
      {
        id: 'maint_door',
        label: 'UNLOCK PLATFORM MAINT DOOR (R16A-S)',
        readout: 'MAINT ACCESS R16A-S',
        offText: 'LOCKED',
        onText: 'UNLOCKED',
      },
      {
        id: 'car_b_interlock',
        label: 'RELEASE CAR B BOARDING INTERLOCK',
        readout: 'CAR B (R16A)',
        offText: 'DARK / SEALED',
        onText: 'OPEN',
      },
    ],
  },
};

export function getSwitchboard(id: string): SwitchboardDef {
  const def = SWITCHBOARDS[id];
  if (!def) throw new Error(`Unknown switchboard "${id}"`);
  return def;
}

/** Engaged switches of one switchboard. Switches latch: there is no way to disengage one short of a level reset. */
export class SwitchboardState {
  readonly def: SwitchboardDef;
  private readonly engagedIds = new Set<string>();

  constructor(def: SwitchboardDef, engaged: Iterable<string> = []) {
    this.def = def;
    for (const id of engaged) {
      if (def.switches.some((s) => s.id === id)) this.engagedIds.add(id);
    }
  }

  isEngaged(switchId: string): boolean {
    return this.engagedIds.has(switchId);
  }

  /** Engage a switch; false when it is unknown or already engaged. */
  engage(switchId: string): boolean {
    if (this.engagedIds.has(switchId)) return false;
    if (!this.def.switches.some((s) => s.id === switchId)) return false;
    this.engagedIds.add(switchId);
    return true;
  }

  get engaged(): readonly string[] {
    return this.def.switches.filter((s) => this.engagedIds.has(s.id)).map((s) => s.id);
  }

  /** Readout value a switch currently shows. */
  readoutText(sw: SwitchDef): string {
    return this.engagedIds.has(sw.id) ? sw.onText : sw.offText;
  }

  get complete(): boolean {
    return this.def.switches.every((s) => s.required === false || this.engagedIds.has(s.id));
  }
}
