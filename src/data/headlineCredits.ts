/**
 * The headline credits, kept once: the end credits open on them (`src/ui/credits.ts`) and the intro shows them one at a
 * time as its opening credits (`src/ui/openingCredits.ts`, intro-sequence spec "Opening credits"). Index 0 is the logo.
 */
export interface HeadlineCredit {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  accent?: boolean;
}

export const HEADLINE_CREDITS: readonly HeadlineCredit[] = [
  {
    eyebrow: 'SECTION 07 // DEPTH 3,840M',
    title: 'THALASSA',
    accent: true,
  },
  {
    eyebrow: 'DIRECTED & CREATED BY',
    title: 'JUSTIN NGUYEN',
  },
  {
    eyebrow: 'STORY, DESIGN & PROGRAMMING',
    title: 'JUSTIN NGUYEN',
  },
  {
    eyebrow: 'ENGINE & RENDERING',
    title: 'JUSTIN NGUYEN',
    subtitle: 'JUST-IN-TIME 3D ENGINE // J00K80',
  },
  {
    eyebrow: 'MUSIC & SOUND DESIGN',
    title: 'JUSTIN NGUYEN',
    subtitle: '"PRESSURE" · "LAB B" · "MEDICAL BAY" · "TAG FM" · "TAG FM 02"',
  },
];
