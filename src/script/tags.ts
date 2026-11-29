/**
 * Step tags (scene-jumps spec, openspec priya-backstab-at-glass D11): a step may carry a `tag`, unique in its sequence,
 * and a sequence can be started there. This finds the way to a tag through the step lists that hold other steps:
 * `parallel` branches, `if` branches and `loop` bodies.
 */
import { isParallel } from './actions.ts';
import type { Step } from './types.ts';

/** How to reach a tag from one step: it is the step, or it sits inside one of its branches. */
export type StepPath =
  | { kind: 'tagged' }
  | { kind: 'parallel'; child: number; path: StepPath }
  | { kind: 'if'; branch: 'then' | 'else'; path: ListPath }
  | { kind: 'loop'; path: ListPath };

/** How to reach a tag from a step list: the step at `index` is the tagged one or holds it. */
export interface ListPath {
  index: number;
  step: StepPath;
}

function stepList(v: unknown): Step[] | null {
  return Array.isArray(v) ? (v as Step[]) : null;
}

function findInStep(step: Step, tag: string): StepPath | null {
  if (step.tag === tag) return { kind: 'tagged' };
  if (isParallel(step)) {
    for (const [child, kid] of step.parallel.entries()) {
      const path = findInStep(kid, tag);
      if (path) return { kind: 'parallel', child, path };
    }
    return null;
  }
  if (step.do === 'if') {
    for (const branch of ['then', 'else'] as const) {
      const list = stepList(step[branch]);
      const path = list && findTag(list, tag);
      if (path) return { kind: 'if', branch, path };
    }
    return null;
  }
  if (step.do === 'loop') {
    const list = stepList(step['steps']);
    const path = list && findTag(list, tag);
    return path ? { kind: 'loop', path } : null;
  }
  return null;
}

/** The way to the step tagged `tag` in a step list, or null when no step carries it. */
export function findTag(steps: readonly Step[], tag: string): ListPath | null {
  for (const [index, step] of steps.entries()) {
    const path = findInStep(step, tag);
    if (path) return { index, step: path };
  }
  return null;
}

/** Every tag in a step list, nested ones included, with a readable path to each, in step order. */
export function collectTags(steps: readonly Step[], where: string, out: Array<{ tag: string; at: string }> = []): Array<{ tag: string; at: string }> {
  for (const [i, step] of steps.entries()) {
    const at = `${where}[${i}]`;
    if (step.tag !== undefined) out.push({ tag: step.tag, at });
    if (isParallel(step)) collectTags(step.parallel, `${at} > parallel`, out);
    else if (step.do === 'if') {
      for (const branch of ['then', 'else'] as const) {
        const list = stepList(step[branch]);
        if (list) collectTags(list, `${at} > ${branch}`, out);
      }
    } else if (step.do === 'loop') {
      const list = stepList(step['steps']);
      if (list) collectTags(list, `${at} > steps`, out);
    }
  }
  return out;
}
