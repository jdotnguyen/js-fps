import type { SessionServices } from '../../episodeSession.ts';
import chapter from '../../../data/episodes/ep04/dialogue/one_for_the_road.json' with { type: 'json' };

const exchanges = new Map<string, string[]>();
for (const line of chapter.lines) {
  const name = line.id.slice(5, -3).replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  if (!exchanges.has(name)) exchanges.set(name, []);
  exchanges.get(name)!.push(line.id);
}
exchanges.set('recordOther', ['road_record18500_01', 'road_record18500_02', 'road_read_01', 'road_record18500_04']);

/** Keep the next unheard line of story exchanges. Passing comments expire as their subject moves on. */
export function roadTalk(s: SessionServices) {
  let current = '',
    group = '',
    life = 0,
    serial = 0;
  const optional: { name: string; until: number }[] = [];
  const f = () => s.game.flags;
  const pending = () =>
    String(f().road_talk || '')
      .split(' ')
      .filter(Boolean);
  function stop() {
    serial++;
    if (current) s.speech?.stop(current);
    group = current = '';
  }
  function say(name: string, required = false, replay = false) {
    if (
      !exchanges.has(name) ||
      (!replay && f()['heard_' + name]) ||
      pending().includes(name) ||
      optional.some((q) => q.name === name) ||
      group === name
    )
      return;
    if (replay) delete f()['line_' + name];
    if (required) {
      if (group && !pending().includes(group)) stop();
      f().road_talk = [...pending(), name].join(' ');
    } else {
      optional.push({ name, until: life + (replay ? 45 : 12) });
      if (replay) f()['heard_' + name] = false;
    }
  }
  function update(dt: number) {
    life += dt;
    if (current) return;
    const queue = pending();
    while (optional.length && optional[0]!.until < life && optional[0]!.name !== group) optional.shift();
    const name = queue[0] ?? optional[0]?.name;
    if (!name) return;
    const pos = s.npcs?.actor('nick', false)?.position;
    if (queue.length && pos && pos.distanceTo(s.camera.position) > 8 && name !== 'keys') return;
    if (name === 'letter' && pos && pos.distanceTo(s.camera.position) > 4.8) return;
    const idx = Number(f()['line_' + name] || 0);
    const id = exchanges.get(name)?.[idx];
    if (!id) {
      f()['heard_' + name] = true;
      delete f()['line_' + name];
      if (queue.length) f().road_talk = queue.slice(1).join(' ');
      else optional.shift();
      group = '';
      return;
    }
    current = id;
    group = name;
    const stamp = ++serial;
    const line = s.dialogue.line(id);
    const nick = line.speaker === 'nick' && line.channel === 'local';
    const request = s.speech?.say(id, {
      channel: 'road',
      recording: line.channel === 'radio',
      stillValid: () => stamp === serial,
      ...(nick && pos && { at: () => s.npcs?.head('nick') ?? null }),
    });
    void Promise.resolve(request?.done).then(() => {
      if (stamp !== serial) return;
      f()['line_' + name] = idx + 1;
      current = '';
    });
  }
  return {
    update,
    say,
    get group() {
      return group;
    },
    get current() {
      return current;
    },
    busy: () => !!current || !!f().road_talk || optional.length > 0,
    reset() {
      stop();
      optional.length = 0;
    },
    interrupt() {
      if (!pending().includes(group)) stop();
      optional.length = 0;
    },
  };
}
