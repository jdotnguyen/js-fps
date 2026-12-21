/** Small immutable payload carried within Episode 4. Pixel data is expendable on quota pressure. */
export interface EveningResult {
  readonly version: 1;
  readonly josh: number;
  readonly nick: number;
  readonly opened: boolean;
  readonly portrait: 'pair' | 'solo';
  readonly offset: number;
  readonly still?: string;
}
export const maxStill = 65000;

export function eveningResult(raw: unknown): EveningResult | undefined {
  if (!raw || typeof raw !== 'object') return;
  const v = raw as Partial<EveningResult>;
  if (v.version !== 1) return;
  const wins = (n: unknown) => (typeof n === 'number' && Number.isSafeInteger(n) && n >= 38 ? n : 38);
  const still =
    typeof v.still === 'string' &&
    v.still.length <= maxStill &&
    /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(v.still)
      ? v.still
      : undefined;
  return Object.freeze({
    version: 1,
    josh: wins(v.josh),
    nick: wins(v.nick),
    opened: v.opened === true,
    portrait: v.portrait === 'solo' ? 'solo' : 'pair',
    offset: typeof v.offset === 'number' && Math.abs(v.offset) <= 1 ? v.offset : 0,
    ...(still && { still }),
  });
}
