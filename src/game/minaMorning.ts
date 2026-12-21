import type { SessionJumpTable } from '../app/episodeSession.ts';
import type { Flags } from '../script/types.ts';
import documents from '../data/episodes/ep03/documents.json' with { type: 'json' };

// The order also defines what a jump or restored visit has already witnessed.
export const stages = [
  'desk', 'card', 'place', 'visitor', 'officer',
  'manifest', 'pages', 'greeting', 'staff', 'stairs',
  'walk', 'lift', 'ride', 'garden', 'phone',
  'dial', 'list', 'register', 'door', 'sign',
  'bridge', 'wait',
] as const;
export type MorningStage = typeof stages[number];
export const saves = ['desk', 'card', 'manifest', 'staff', 'lift', 'garden', 'phone', 'list', 'door', 'bridge'] as const;
export const visitors = ['holm', 'ferreira', 'oyelaran', 'duval', 'brandt', 'abara'] as const;
export type Visitor = typeof visitors[number];
export const extensions = { operations: '2100', security: '2201', medbay: '1304', director: '9011' };
export type Contact = keyof typeof extensions;

// The clipboard and the later readable have one source for the actual appointment rows.
export const appointments = documents.ep03_waiting_signin.lines.filter(line => /^\d\d:\d\d/.test(line));
export function reached(stage: MorningStage, start: MorningStage): boolean {
  return stages.indexOf(stage) >= stages.indexOf(start);
}

export function jumpState(stage: MorningStage): Flags {
  return {
    mina_stage: stage, mina_bag: reached(stage, 'garden'),
    mina_ops: reached(stage, 'list'), mina_security: reached(stage, 'list'),
    mina_rows: reached(stage, 'bridge') ? 63 : reached(stage, 'door') ? 31 : 0,
  };
}

export const morningJumps: SessionJumpTable = {
  clearFlags: [], takeItems: [],
  jumps: Object.fromEntries(saves.map(stage => ['mina_' + stage,
    { anchor: null, checkpoint: 'cp_mina_' + stage, flags: jumpState(stage) }])),
};

/** No running timers, control locks or unresolved promises go into saves. */
export class Morning {
  private readonly flags: () => Flags;
  constructor(flags: () => Flags) { this.flags = flags; }

  get stage(): MorningStage {
    const saved = this.flags().mina_stage as MorningStage;
    return stages.includes(saved) ? saved : 'desk';
  }
  has(start: MorningStage): boolean { return reached(this.stage, start); }
  get mask(): number { return Number(this.flags().mina_rows ?? 0); }
  listed(who: Visitor): boolean { return !!(this.mask & (1 << visitors.indexOf(who))); }
  get directorReady(): boolean { return !!this.flags().mina_ops && !!this.flags().mina_security; }
  get canCallMedbay(): boolean { return this.listed('duval') && !this.flags().mina_medbay && !this.has('bridge'); }
  get canReport(): boolean { return !!this.flags().mina_medbay && !this.flags().mina_reported && !this.has('bridge'); }

  contact(number: string): Contact | null {
    const contact = (Object.keys(extensions) as Contact[]).find(c => extensions[c] === number);
    if (contact === 'medbay') return this.canCallMedbay ? contact : null;
    if (this.stage !== 'dial' || !contact || (contact === 'director' && !this.directorReady)) return null;
    return contact;
  }

  // Commit only once the attempt has finished. Hanging up early is harmless.
  connect(contact: Contact): boolean {
    if (this.contact(extensions[contact]) !== contact) return false;
    if (contact === 'director') return this.advance('dial');
    this.flags()[contact === 'operations' ? 'mina_ops' : 'mina_' + contact] = true;
    return true;
  }

  interview(who: Visitor): boolean {
    const stage = who === 'abara' ? 'door' : 'register';
    if (this.stage !== stage || this.listed(who)) return false;
    this.flags().mina_rows = this.mask | (1 << visitors.indexOf(who));
    if (this.mask === 31 || this.mask === 63) this.advance(stage);
    return true;
  }

  advance(from: MorningStage): boolean {
    if (this.stage !== from || (from === 'register' && this.mask !== 31) ||
        (from === 'door' && this.mask !== 63) || (from === 'dial' && !this.directorReady)) return false;
    const next = stages[stages.indexOf(from) + 1];
    if (!next) return false;
    if (from === 'ride') this.flags().mina_bag = true;
    this.flags().mina_stage = next;
    return true;
  }
}
