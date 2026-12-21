export type Score = { name: 'NIC' | 'JOS'; score: number };
export const initialBoard: readonly Score[] = [
  { name: 'NIC', score: 18400 }, { name: 'JOS', score: 17950 },
  { name: 'NIC', score: 16600 }, { name: 'JOS', score: 15200 },
];

export function readBoard(value: unknown): readonly Score[] {
  if (typeof value !== 'string' || value.length > 400) return initialBoard;
  try {
    const scores = JSON.parse(value) as Score[];
    return Array.isArray(scores) && scores.length === 4 && scores.every(row =>
      ['NIC', 'JOS'].includes(row.name) && Number.isSafeInteger(row.score) && row.score >= 0)
      ? scores : initialBoard;
  } catch { return initialBoard; }
}

export function cave(x: number) {
  const y = 155 + 51 * Math.sin(x / 180) + 22 * Math.sin(x / 80);
  const gap = 85 + 10 * Math.sin(x / 62) - Math.min(x / 450, 22);
  return { top: y - gap, bottom: y + gap, y };
}

// Positions use the cabinet's 640 x 310 logical display. Rebuild only
// the targets crossing the right edge. The cave itself scrolls continuously.
export class Breakwater {
  x = 110;
  y = cave(110).y;
  scroll = 0;
  score = 0;
  power = 100;
  flicker = 0;
  private next = 2;
  private recorded = false;
  targets: { x: number; y: number; cell: boolean }[] = [];
  get speed() { return Math.min(255, 105 + 15 * Math.floor(this.scroll / 900)); }
  get over() { return this.power <= 0; }

  update(dt: number, dx: number, dy: number) {
    if (this.over || dt <= 0) return;
    this.flicker = Math.max(0, this.flicker - dt);
    this.scroll += dt * this.speed;
    this.x = Math.min(450, Math.max(42, this.x + dt * 195 * dx));
    this.y += dt * 155 * dy;
    this.power -= dt * (2.7 + Math.hypot(dx, dy));
    const { top, bottom } = cave(this.x + this.scroll);
    const inside = Math.max(top + 12, Math.min(bottom - 12, this.y));
    if (inside !== this.y && this.flicker <= 0) {
      this.power -= 12;
      this.flicker = .65;
    }
    this.y = inside;
    while (this.next * 158 < this.scroll + 670) {
      const x = this.next * 158;
      this.targets.push({ x, y: cave(x).y + Math.cos(this.next * 13) * 25, cell: this.next % 6 === 0 });
      this.next++;
    }
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const obj = this.targets[i]!;
      const x = obj.x - this.scroll;
      if (Math.hypot(this.x - x, this.y - obj.y) <= 26) {
        if (obj.cell) this.power = Math.min(100, this.power + 12);
        else this.score += 500;
      } else if (x > -20) continue;
      this.targets.splice(i, 1);
    }
    this.power = Math.max(0, this.power);
  }

  finish(board: readonly Score[]): Score[] | null {
    if (!this.over || this.recorded) return null;
    this.recorded = true;
    const result: Score[] = [...board, { name: 'JOS', score: this.score }];
    return result.sort((a, b) => b.score - a.score).slice(0, 4);
  }
}
