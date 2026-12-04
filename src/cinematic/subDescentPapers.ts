import * as THREE from 'three';
import { Rng } from '../core/rng.ts';
import { canvasTexture, TEXTURE_MAX } from './subDescentTextures.ts';

/**
 * What Josh carries, on paper (openspec ep02-sub-descent-cinematic D6; sub-descent-scene "The papers on the table", "The
 * manifest"): the sheets he has laid out in a half circle on the cabin's table (two grant rejections, his TAG offer
 * letter, a lab report with its findings blacked out, a station circular, Dr. Voss's printed welcome email and the dive
 * team's missing-persons notice), his provisional station badge, and the sub's passenger manifest on the console. Each
 * sheet is drawn on a canvas at 1024 px; the phrases the close-ups find are drawn again, sharper, on detail patches over
 * them (`DETAILS`). Their wording is here, as data, checked against docs/characters.md:
 * - Josh has been through them with a yellow highlighter, marking what mattered to him: his post, Batch 47, his
 *   induction, the line about the cold (the user's note, 2026-12-03);
 * - what TAG hid is under black bars; what is left showing hints, and never explains (writing rule 5: nobody explains
 *   the bloom). No sheet names an organism, a sample, a source or an origin;
 * - TAG writes in the passive (writing rule 4);
 * - the notice names the two divers of the cold open's dive (D11) and its date, seventeen days before; text only. Its
 *   status is ringed in red, by someone else's hand;
 * - the manifest lists him and one holdall, and declares no cargo, with the case beside him. Nothing points that out.
 */

/** A sheet of A4, and of A5 (the manifest), metres. */
export const SHEET = { width: 0.21, height: 0.297 } as const;
export const HALF_SHEET = { width: 0.148, height: 0.21 } as const;
/** The badge: a card of the usual size, metres. */
export const CARD = { width: 0.086, height: 0.054 } as const;

/**
 * How a sheet is set: TAG's letterhead, the notice's red banner, an institution's own letterhead, a printed email, or the
 * sub's form.
 */
export type PaperKind = 'tag' | 'notice' | 'institution' | 'email' | 'form';

/**
 * A line of a sheet: its text; a black bar where text was (`redacted`, the bar's share of the line's width); text with
 * part of it marked (`highlight`: his yellow highlighter behind it; `circle`: ringed in red pen); or a redacted line whose
 * bars fall short of a few words (`keep`), with a bar `before` and `after` them (shares of the line's width). Only the
 * words left showing are ever drawn.
 */
export type PaperLine =
  | string
  | { redacted: number }
  | { text: string; highlight?: string; circle?: string }
  | { keep: string; before: number; after: number };

/** A sheet's text: a banner, a heading over everything else, then its lines. */
export interface Paper {
  id: string;
  kind: PaperKind;
  /** The letterhead or banner over the heading. */
  banner: string;
  heading: string;
  lines: readonly PaperLine[];
  /** Small print at the foot. */
  foot: string;
}

/** The words a line shows: its text, the words a short bar leaves, or nothing for a bar. */
export function lineText(line: PaperLine): string {
  if (typeof line === 'string') return line;
  if ('text' in line) return line.text;
  if ('keep' in line) return line.keep;
  return '';
}

/** Every word a sheet shows. */
export const paperWords = (p: Paper): string[] => [p.banner, p.heading, p.foot, ...p.lines.map(lineText).filter(Boolean)];

/** A grant rejection: an institution that turned his application down (they are invented; a test checks no real one is named). */
function rejection(id: string, institution: string, office: string, ref: string, date: string): Paper {
  return {
    id,
    kind: 'institution',
    banner: institution,
    heading: 'We regret to inform you',
    lines: [
      office,
      `Ref. ${ref} · ${date}`,
      '',
      'Dear Dr. Burrill,',
      '',
      'Thank you for your application for research funding.',
      'We regret to inform you that it has not been',
      'successful in this round.',
      '',
      'Competition was exceptionally strong, and the panel',
      'was unable to support every proposal of merit.',
      '',
      'Yours sincerely,',
      'The Grants Committee',
    ],
    foot: `${institution} · Grants Office`,
  };
}

/**
 * The sheets on the table, bottom first, in the order they are fanned round it (a later sheet lies over the edge of the
 * one before): two of his rejections at the edge, his offer, the lab report, the station circular, Voss's email, and the
 * notice on top.
 */
export const PAPERS: readonly Paper[] = [
  rejection('rejectHalvard', 'HALVARD INSTITUTE OF MARINE SCIENCES', 'Research Grants Office', 'HIMS/GR/2291', '3 June'),
  rejection('rejectNorthern', 'NORTHERN RESEARCH COUNCIL', 'Open Grants Programme', 'NRC/OG/5117', '8 September'),
  {
    id: 'letter',
    kind: 'tag',
    banner: 'TAG INDUSTRIES',
    heading: 'OFFER OF EMPLOYMENT',
    lines: [
      'Dr. Josh Burrill',
      '',
      { text: 'Position: Research Scientist, Lab B', highlight: 'Research Scientist' },
      'Station: Thalassa Deep',
      'Start date: 14 March',
      { text: 'Project: Batch 47', highlight: 'Batch 47' },
      '',
      'TAG Industries is pleased to confirm',
      'your appointment. Transport to the station',
      'has been arranged. Reporting arrangements',
      'have been agreed separately.',
      '',
      'Welcome to the TAG family.',
    ],
    foot: 'TAG Industries · Personnel · This letter is confidential.',
  },
  {
    id: 'report',
    kind: 'tag',
    banner: 'TAG INDUSTRIES · LABORATORY REPORT',
    heading: 'REF. B-47 · RESTRICTED',
    lines: [
      'Prepared for: Head office',
      'Classification: Restricted',
      '',
      'Summary of findings',
      { redacted: 0.92 },
      { keep: 'temperature above', before: 0.22, after: 0.14 },
      { redacted: 0.86 },
      '',
      'Observations',
      { redacted: 0.95 },
      { redacted: 0.66 },
      { redacted: 0.9 },
      { redacted: 0.5 },
      '',
      'Recommendation: proceed.',
    ],
    foot: 'Distribution limited. Do not copy.',
  },
  {
    id: 'circular',
    kind: 'tag',
    banner: 'TAG INDUSTRIES · THALASSA DEEP',
    heading: 'STATION CIRCULAR',
    lines: [
      'To: All station staff',
      'Date: 12 March',
      '',
      'Coolant readings above normal',
      'are to be logged, not reported.',
      '',
      'Lab B has been placed under',
      'routine quarantine. Meals for Lab B',
      'staff are to be taken separately.',
      '',
      { text: 'Lab B induction: 14 March, 0900', highlight: 'Lab B induction: 14 March' },
      '',
      'No further action is required.',
    ],
    foot: 'TAG Industries · Station Administration',
  },
  {
    id: 'email',
    kind: 'email',
    banner: 'From: Dr. Lena Voss, Lab B',
    heading: 'Welcome aboard',
    lines: [
      'To: Dr. Josh Burrill',
      'Date: 11 March',
      '',
      'Josh,',
      '',
      { text: 'Glad to have you. Lab B runs cold,', highlight: 'Lab B runs cold,' },
      { text: 'so bring a jumper.', highlight: 'so bring a jumper.' },
      '',
      'See you at the dock.',
      '',
      'Lena',
    ],
    foot: 'Printed from TAG Mail · Page 1 of 1',
  },
  {
    id: 'notice',
    kind: 'notice',
    banner: 'TAG SURVEY VESSEL',
    heading: 'MISSING PERSONS',
    lines: [
      'Dive team, trench survey',
      '',
      'LUND, Anders',
      'Saturation diver',
      '',
      'SATO, Mika',
      'Saturation diver',
      '',
      'Last contact: 25 February',
      'Survey day 11 · Trench wall',
      'Helmet channel 2',
      'Search suspended: 2 March',
      '',
      { text: 'Status: NOT RECOVERED', circle: 'NOT RECOVERED' },
      '',
      'Any information to Dive Control.',
    ],
    foot: 'Posted by order of the vessel master.',
  },
];

/**
 * The phrases the close-ups find, by sheet: the lines `from` to `to` (indices into its lines), drawn again on detail
 * patches so they hold up a hand's breadth from the lens (`detailTextures`), from the left margin to `right` (a share of
 * the width; the far margin if not given). The report's bar that falls short, the
 * circular's line about the coolant, the cold Voss promised, and the notice's ringed status.
 */
export const DETAILS: Readonly<Record<'report' | 'circular' | 'email' | 'notice', { from: number; to: number; right?: number }>> = {
  report: { from: 4, to: 6, right: 0.6 },
  circular: { from: 3, to: 4, right: 0.7 },
  email: { from: 5, to: 6, right: 0.78 },
  notice: { from: 11, to: 13 },
};

/** The sub's passenger manifest, clipped to the console. One passenger, one holdall, and no cargo declared. */
export const MANIFEST: Paper = {
  id: 'manifest',
  kind: 'form',
  banner: 'PERSONNEL TRANSFER',
  heading: 'PS-2 · PASSENGER MANIFEST',
  lines: [
    'Vessel: PS-2 personnel sub',
    'Pilot: Autonomous',
    'From: Surface support',
    'To: Thalassa Deep · Moon pool 1',
    '',
    'PAX 1: BURRILL, J. (Dr.)',
    'Baggage: 1 holdall',
    'Cargo: NIL',
    '',
    'Checked: ________',
  ],
  foot: 'Retain on board.',
};

/** His provisional station pass: no photo yet, so it never shows his face (D8). */
export const BADGE = {
  station: 'THALASSA DEEP',
  name: 'BURRILL, J.',
  post: 'LAB B',
  status: 'PROVISIONAL',
  photo: 'PHOTO PENDING',
} as const;

/** The 2D calls a sheet makes (a canvas's context, or a recorder in tests). */
export type PaperContext = Pick<
  CanvasRenderingContext2D,
  'fillRect' | 'fillText' | 'strokeRect' | 'beginPath' | 'arc' | 'ellipse' | 'fill' | 'stroke' | 'moveTo' | 'lineTo' | 'setLineDash' | 'measureText'
> & {
  fillStyle: CanvasRenderingContext2D['fillStyle'];
  strokeStyle: CanvasRenderingContext2D['strokeStyle'];
  lineWidth: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  globalAlpha: number;
};

const serif = (px: number, weight = 400): string => `${weight} ${px}px "Georgia", "Times New Roman", serif`;
const sans = (px: number, weight = 600): string => `${weight} ${px}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
const mono = (px: number, weight = 400): string => `${weight} ${px}px "Consolas", "Courier New", monospace`;

/** TAG's mark: a ring with the three letters, as on the decals. */
function tagMark(g: PaperContext, x: number, y: number, r: number): void {
  g.strokeStyle = '#1d2a33';
  g.lineWidth = r * 0.14;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#1d2a33';
  g.font = sans(Math.round(r * 0.8), 800);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('TAG', x, y + r * 0.04);
  // Left as the rest of the sheet is set: the banner and heading after it start at their own margin.
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
}

/** An institution's crest: a plain shield outline with a bar, no letters (so nothing reads as a real crest). */
function crest(g: PaperContext, x: number, y: number, s: number): void {
  g.strokeStyle = '#2c3d52';
  g.lineWidth = s * 0.08;
  g.beginPath();
  g.moveTo(x - s * 0.5, y - s * 0.55);
  g.lineTo(x + s * 0.5, y - s * 0.55);
  g.lineTo(x + s * 0.5, y + s * 0.05);
  g.lineTo(x, y + s * 0.6);
  g.lineTo(x - s * 0.5, y + s * 0.05);
  g.lineTo(x - s * 0.5, y - s * 0.55);
  g.stroke();
  g.fillStyle = '#2c3d52';
  g.fillRect(x - s * 0.5, y - s * 0.12, s, s * 0.12);
}

/** Paper-white with a little handling: a faint fold across the middle and soft grey smudges. */
function handled(g: PaperContext, w: number, h: number, rng: Rng | undefined, tint = '#e9e5da'): void {
  g.fillStyle = tint;
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.06;
  g.fillStyle = '#5a5244';
  g.fillRect(0, h * 0.5, w, 2);
  for (let i = 0; i < 14; i++) {
    const x = (rng?.range(0, 1) ?? i / 14) * w;
    const y = (rng?.range(0, 1) ?? ((i * 7) % 14) / 14) * h;
    g.beginPath();
    g.arc(x, y, w * 0.02 + (rng?.range(0, w * 0.05) ?? 0), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

/** Where a sheet's lines fall on its canvas: each line's baseline, and the step between lines, px. */
export interface PaperLayout {
  baselines: number[];
  lineHeight: number;
}

/** His highlighter, and the red pen that ringed the notice's status. */
const HIGHLIGHTER = '#f3dc3a';
const RED_PEN = '#b3221b';

/**
 * Draw `paper` on a `w` x `h` canvas: paper-white with a little handling, its banner, heading and lines, black bars for
 * redactions, his highlighter and the red pen, and its foot. The only text drawn is the paper's own (a test reads it
 * back); nothing else is drawn but rules, marks and bars: no photographs and no empty photo boxes. Returns where its lines
 * fell.
 */
export function drawPaper(g: PaperContext, w: number, h: number, paper: Paper, rng?: Rng): PaperLayout {
  handled(g, w, h, rng, paper.kind === 'email' ? '#eeece6' : paper.kind === 'form' ? '#e6e2cf' : '#e9e5da');
  const left = w * 0.1;
  let y = h * 0.06;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  let lineHeight = w * 0.05;
  let body = serif(Math.round(w * 0.032));
  if (paper.kind === 'notice') {
    // A banner in red across the top, the heading huge; then text only.
    g.fillStyle = '#8c1d18';
    g.fillRect(0, 0, w, h * 0.04);
    g.fillStyle = '#1b1b1b';
    g.font = sans(Math.round(w * 0.04), 700);
    g.fillText(paper.banner, left, y + w * 0.04);
    y += w * 0.15;
    g.font = sans(Math.round(w * 0.1), 900);
    g.fillText(paper.heading, left, y);
    g.fillStyle = '#8c1d18';
    g.fillRect(left, y + w * 0.03, w * 0.8, 4);
    y += w * 0.12;
    lineHeight = w * 0.056;
    body = sans(Math.round(w * 0.038), 600);
  } else if (paper.kind === 'institution') {
    crest(g, left + w * 0.04, y + w * 0.05, w * 0.07);
    g.fillStyle = '#2c3d52';
    g.font = serif(Math.round(w * 0.036), 700);
    g.fillText(paper.banner, left + w * 0.11, y + w * 0.065);
    g.fillRect(left, y + w * 0.12, w * 0.8, 2);
    y += w * 0.21;
    g.fillStyle = '#141414';
    g.font = serif(Math.round(w * 0.055), 700);
    g.fillText(paper.heading, left, y);
    y += w * 0.08;
  } else if (paper.kind === 'email') {
    // A printed email: its header block in type, a rule, then the message.
    g.fillStyle = '#1e1e1e';
    g.font = mono(Math.round(w * 0.032), 700);
    g.fillText(paper.banner, left, y + w * 0.04);
    y += w * 0.1;
    g.font = sans(Math.round(w * 0.06), 700);
    g.fillText(paper.heading, left, y);
    y += w * 0.03;
    g.fillRect(left, y, w * 0.8, 2);
    y += w * 0.07;
    body = sans(Math.round(w * 0.034), 400);
  } else {
    if (paper.kind === 'tag') tagMark(g, left + w * 0.05, y + w * 0.05, w * 0.05);
    g.fillStyle = '#1d2a33';
    g.font = sans(Math.round(w * 0.035), 700);
    g.fillText(paper.banner, paper.kind === 'tag' ? left + w * 0.14 : left, y + w * 0.065);
    g.fillRect(left, y + w * 0.12, w * 0.8, 3);
    y += w * 0.24;
    g.fillStyle = '#141414';
    g.font = sans(Math.round(w * (paper.kind === 'form' ? 0.055 : paper.id === 'report' ? 0.06 : 0.065)), 800);
    g.fillText(paper.heading, left, y);
    y += w * 0.09;
    if (paper.kind === 'form') {
      lineHeight = w * 0.062;
      body = mono(Math.round(w * 0.04), 600);
    }
  }
  g.font = body;
  const baselines: number[] = [];
  const bar = (x: number, width: number): void => {
    g.fillStyle = '#050505';
    g.fillRect(x, y - lineHeight * 0.62, width, lineHeight * 0.78);
  };
  for (const line of paper.lines) {
    baselines.push(y);
    if (typeof line === 'string' || 'text' in line) {
      const text = lineText(line);
      const marked = typeof line === 'string' ? undefined : (line.highlight ?? line.circle);
      const from = marked ? left + g.measureText(text.slice(0, text.indexOf(marked))).width : 0;
      const span = marked ? g.measureText(marked).width : 0;
      if (typeof line !== 'string' && line.highlight) {
        // A highlighter stroke: two passes, a little uneven, over-running the words at either end.
        g.globalAlpha = 0.5;
        g.fillStyle = HIGHLIGHTER;
        g.fillRect(from - w * 0.006, y - lineHeight * 0.66, span + w * 0.012, lineHeight * 0.8);
        g.fillRect(from - w * 0.002, y - lineHeight * 0.6, span + w * 0.01, lineHeight * 0.72);
        g.globalAlpha = 1;
      }
      if (text) {
        g.fillStyle = '#202020';
        g.fillText(text, left, y);
      }
      if (typeof line !== 'string' && line.circle) {
        // Ringed by hand: twice round, not quite closing.
        g.strokeStyle = RED_PEN;
        g.lineWidth = Math.max(2, w * 0.005);
        for (const [grow, turn] of [[0, -0.1], [0.04, 0.12]] as const) {
          g.beginPath();
          g.ellipse(from + span / 2, y - lineHeight * 0.3, span / 2 + w * (0.03 + grow * 0.3), lineHeight * (0.75 + grow), turn * 0.3, 0.3 + turn, Math.PI * 2 + 0.1 + turn);
          g.stroke();
        }
      }
    } else if ('keep' in line) {
      // A redaction whose bars fall short of a few words.
      const width = w * 0.8;
      bar(left, width * line.before);
      const at = left + width * line.before + w * 0.012;
      g.fillStyle = '#202020';
      g.fillText(line.keep, at, y);
      bar(at + g.measureText(line.keep).width + w * 0.012, width * line.after);
    } else {
      bar(left, w * 0.8 * line.redacted);
    }
    y += lineHeight;
  }
  g.fillStyle = '#4a4a4a';
  g.font = sans(Math.round(w * 0.022), 500);
  g.fillText(paper.foot, left, h * 0.95);
  return { baselines, lineHeight };
}

/** A context that draws nothing, for measuring where a sheet's lines fall. */
const measuring = new Proxy({ measureText: (t: string) => ({ width: t.length }) as TextMetrics }, {
  get: (o, key) => (key in o ? o[key as keyof typeof o] : () => undefined),
  set: () => true,
}) as unknown as PaperContext;

/**
 * The part of a sheet a detail patch covers, as shares of its width and height from its top-left corner: the lines `from`
 * to `to` (`DETAILS`), from the left margin to `right`.
 */
export function detailRegion(paper: Paper, from: number, to: number, right = 0.95): { u0: number; u1: number; v0: number; v1: number } {
  const w = 1000;
  const h = (w * SHEET.height) / SHEET.width;
  const { baselines, lineHeight } = drawPaper(measuring, w, h, paper);
  // Its edges fall between lines, clear of the line over it and the line under it; a blank line beside it gives room
  // (the red ring round the notice's status reaches into the blank under it).
  const blank = (i: number): boolean => i < 0 || i >= paper.lines.length || lineText(paper.lines[i]!) === '' && typeof paper.lines[i] === 'string';
  const over = blank(from - 1) ? 1.2 : 0.7;
  const under = blank(to + 1) ? 0.85 : 0.33;
  return { u0: 0.05, u1: right, v0: (baselines[from]! - lineHeight * over) / h, v1: (baselines[to]! + lineHeight * under) / h };
}

/** How many patches side by side carry a detail, each at most `TEXTURE_MAX` px wide. */
export const DETAIL_COLUMNS = 2;

/**
 * A detail's patches, left to right: the sheet drawn again at `DETAIL_COLUMNS` x `TEXTURE_MAX` px across the region, with
 * the same handling marks as its own texture (the same seed), so a patch is the sheet itself, only sharper.
 */
export function detailTextures(paper: Paper, region: { u0: number; u1: number; v0: number; v1: number }): THREE.Texture[] {
  const columnU = (region.u1 - region.u0) / DETAIL_COLUMNS;
  const sheetW = TEXTURE_MAX / columnU;
  const sheetH = (sheetW * SHEET.height) / SHEET.width;
  const h = Math.min(TEXTURE_MAX, Math.round((region.v1 - region.v0) * sheetH));
  return Array.from({ length: DETAIL_COLUMNS }, (_, k) =>
    canvasTexture(
      TEXTURE_MAX,
      h,
      (g) => {
        g.translate(-(region.u0 + k * columnU) * sheetW, -region.v0 * sheetH);
        drawPaper(g as unknown as PaperContext, sheetW, sheetH, paper, new Rng(`paper-${paper.id}`));
      },
      `detail-${paper.id}-${k}`,
    ),
  );
}

/**
 * Draw the badge on a `w` x `h` card: the station's band, an outlined place for the photo with "PHOTO PENDING" in it (no
 * face, no silhouette), his name, his post, and a red PROVISIONAL stripe.
 */
export function drawBadge(g: PaperContext, w: number, h: number): void {
  g.fillStyle = '#eef0ee';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#163a44';
  g.fillRect(0, 0, w, h * 0.22);
  g.fillStyle = '#e8f1f2';
  g.font = sans(Math.round(h * 0.12), 800);
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillText(BADGE.station, w * 0.05, h * 0.155);
  // Where the photo goes: a dashed outline, the words in it, nothing drawn as a face.
  const px = w * 0.05;
  const py = h * 0.3;
  const pw = w * 0.27;
  const ph = h * 0.5;
  g.strokeStyle = '#8a8f8d';
  g.lineWidth = Math.max(2, w * 0.006);
  g.setLineDash([w * 0.015, w * 0.012]);
  g.strokeRect(px, py, pw, ph);
  g.setLineDash([]);
  g.fillStyle = '#7a7f7d';
  g.font = sans(Math.round(h * 0.055), 700);
  g.textAlign = 'center';
  g.fillText('PHOTO', px + pw / 2, py + ph * 0.46);
  g.fillText('PENDING', px + pw / 2, py + ph * 0.62);
  g.textAlign = 'left';
  g.fillStyle = '#121212';
  g.font = sans(Math.round(h * 0.13), 800);
  g.fillText(BADGE.name, w * 0.38, h * 0.43);
  g.fillStyle = '#2a2a2a';
  g.font = sans(Math.round(h * 0.09), 600);
  g.fillText(BADGE.post, w * 0.38, h * 0.6);
  g.fillStyle = '#a3241d';
  g.fillRect(0, h * 0.84, w, h * 0.16);
  g.fillStyle = '#ffffff';
  g.font = sans(Math.round(h * 0.1), 800);
  g.fillText(BADGE.status, w * 0.05, h * 0.955);
}

/** The folder lying open: two manila panels either side of the crease, the left with TAG's stamp and his name on its tab. */
export const FOLDER = { width: 0.46, depth: 0.31, stamp: 'TAG · PERSONNEL', tab: 'BURRILL, J.' } as const;

export function drawFolder(g: PaperContext, w: number, h: number, rng?: Rng): void {
  g.fillStyle = '#c4a56b';
  g.fillRect(0, 0, w, h);
  // Wear: darker scuffs at the edges, a lighter band where hands hold it.
  g.globalAlpha = 0.08;
  g.fillStyle = '#5c4524';
  for (let i = 0; i < 20; i++) {
    const x = (rng?.range(0, 1) ?? i / 20) * w;
    const y = (rng?.range(0, 1) ?? ((i * 7) % 20) / 20) * h;
    g.beginPath();
    g.arc(x, y, w * 0.01 + (rng?.range(0, w * 0.03) ?? 0), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // The crease.
  g.fillStyle = '#9d814f';
  g.fillRect(w * 0.5 - 2, 0, 4, h);
  g.fillStyle = '#d7bd87';
  g.fillRect(w * 0.5 + 2, 0, 3, h);
  // The tab along the left panel's top edge, with his name typed on a label.
  g.fillStyle = '#efe8d4';
  g.fillRect(w * 0.06, h * 0.04, w * 0.2, h * 0.07);
  g.fillStyle = '#222222';
  g.font = mono(Math.round(h * 0.04), 700);
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillText(FOLDER.tab, w * 0.075, h * 0.09);
  // The stamp, in red, a little faded.
  g.globalAlpha = 0.75;
  g.strokeStyle = '#9b2a22';
  g.lineWidth = h * 0.008;
  g.strokeRect(w * 0.08, h * 0.62, w * 0.3, h * 0.12);
  g.fillStyle = '#9b2a22';
  g.font = sans(Math.round(h * 0.05), 800);
  g.fillText(FOLDER.stamp, w * 0.1, h * 0.7);
  g.globalAlpha = 1;
}

export function folderTexture(): THREE.Texture {
  const w = TEXTURE_MAX;
  const h = Math.round((w * FOLDER.depth) / FOLDER.width);
  return canvasTexture(w, h, (g, cw, ch, rng) => drawFolder(g as unknown as PaperContext, cw, ch, rng), 'folder');
}

/** A sheet's texture: 1024 px tall, at its own proportions. */
export function paperTexture(paper: Paper, size: { width: number; height: number } = SHEET): THREE.Texture {
  const h = TEXTURE_MAX;
  const w = Math.round((h * size.width) / size.height);
  return canvasTexture(w, h, (g, cw, ch, rng) => drawPaper(g as unknown as PaperContext, cw, ch, paper, rng), `paper-${paper.id}`);
}

/** The badge's texture: 512 px wide. */
export function badgeTexture(): THREE.Texture {
  const w = TEXTURE_MAX / 2;
  const h = Math.round((w * CARD.height) / CARD.width);
  return canvasTexture(w, h, (g, cw, ch) => drawBadge(g as unknown as PaperContext, cw, ch), 'badge');
}
