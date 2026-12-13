// Preview one isolated task by default. Only --run opens an interactive worker.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const root = resolve(dir, '../../../..');
const change = basename(dir);
const read = (file) => readFileSync(resolve(dir, file), 'utf8');
const tasks = new Map();
for (const [, mark, id, text] of read('tasks.md').matchAll(/^- \[([ xX])\] (\d+\.\d+) (.+)$/gm)) {
  if (tasks.has(id)) throw Error('Duplicate task ' + id);
  tasks.set(id, { done: Boolean(mark.trim()), text });
}

const jobs = new Map();
const names = new Set();
for (const row of read('agent-plan.md').split(/\r?\n/).filter((s) => /^\| \d/.test(s))) {
  const [id, name, model, after, design, focus] = row.split('|').slice(1, -1).map((s) => s.trim());
  if (!tasks.has(id) || jobs.has(id) || names.has(name) || !['Opus', 'Codex'].includes(model) || !focus) {
    throw Error('Check assignment ' + id);
  }
  const deps = after === 'start' ? [] : after.split(' ');
  if (deps.some((dep) => !jobs.has(dep))) throw Error('Missing or out-of-order dependency at ' + id);
  const pending = deps.filter((dep) => !tasks.get(dep).done);
  const status = tasks.get(id).done ? 'done' : pending.length ? 'waiting for ' + pending.join(', ') : 'ready';
  jobs.set(id, { name, model, design, focus, status, deps });
  names.add(name);
}
if (!jobs.size || jobs.size !== tasks.size) throw Error('Check assignments against tasks.md');

const [id, option, ...extra] = process.argv.slice(2);
if (!id) {
  for (const [key, j] of jobs) console.log(key, j.name, j.model, j.status);
  process.exit(0);
}
if (!jobs.has(id) || (option && option !== '--run') || extra.length) {
  throw Error('Usage: node task-agent.mjs [task-id [--run]]');
}

const job = jobs.get(id);
const prefix = 'openspec/changes/archive/' + change;
const specs = { 1: 'dock-checkpoint intro-sequence', 2: 'intro-sequence', 3: 'gallery-drop', 4: 'security-medbay', 5: 'all four' };
const art = { 1: 'docking-ring.png and arrivals.png', 2: 'commons.png', 3: 'observation-gallery.png', 4: 'medical-bay.png', 5: 'all five paintings' };
const section = id.split('.')[0];
const brief = [
  'You are ' + job.name + '. Apply only ' + change + ' task ' + id + ' under ' + prefix + '.',
  tasks.get(id).text, job.focus,
  'Evidence and handoffs live under ~/Pictures/Thalassa/' + change + '/<task-id>/. Write your own handoff.md.',
  'Prerequisite handoffs: ' + (job.deps.join(', ') || 'none') + '.',
  section === '1' ? 'For 1.7, pause for user approval before checking it off.' : 'Read the accepted dock standard in 1.7/handoff.md.',
  'Read AGENTS.md, the task preamble, agent-plan.md Coordination, design ' + job.design +
    ' and the relevant change specs (' + specs[section] + ').',
  'Visual references when needed in public/assets/episodes/ep01/concept-art/ are ' + art[section] + '.',
  'Follow the repository OpenSpec apply workflow scoped to this one checkbox. Verify the current task before editing.',
  'Use the private playtest procedure. Keep unrelated work and the saved experiment untouched.',
  'If prerequisite evidence or the required user decision is missing, report the gap and stop.',
  'Only check your own task after verification. Return a short handoff and stop. Do not commit, delegate or advance.',
].join('\n');

console.log(id, job.name, job.model, job.status);
if (!option) {
  console.log(brief);
  process.exit(0);
}
if (job.status !== 'ready') throw Error('Task unavailable: ' + job.status);
const opus = job.model === 'Opus';
const program = (opus ? 'claude' : 'codex') + (process.platform === 'win32' ? '.exe' : '');
const args = opus ? ['--model', 'claude-opus-5-5', '--effort', 'high', '--name', job.name, brief] : [brief];
const result = spawnSync(program, args, { cwd: root, stdio: 'inherit', shell: false });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
