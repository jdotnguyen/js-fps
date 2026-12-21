import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DialogueLibrary } from '../../../dialogue/library.ts';
import { LINE_LABELS } from '../../../world/kit/signalsWing.ts';
import { chapterFiles } from '../../contentFolders.ts';
import speakers from '../../dialogue/speakers.json' with { type: 'json' };
import { audioUrls } from '../../types/dialogue.ts';
import research from '../ep02/documents.json' with { type: 'json' };
import receipt from '../ep04/cinematic/surface_packets.json' with { type: 'json' };
import relay from './documents.json' with { type: 'json' };
import { minaLines } from './minaLines.ts';

const chapters = chapterFiles().map(({ key, url }) => [key, JSON.parse(readFileSync(url, 'utf8'))] as const);
const morning = new DialogueLibrary(speakers, Object.fromEntries(chapters.filter(([key]) => !key.startsWith('episodes/') || key.startsWith('episodes/ep03/'))));

test('every exchange resolves with Episode 3 alone, with a speaker, a readable subtitle and any referenced recordings', () => {
  const ids = Object.values(minaLines).flat();
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(new Set(ids.filter(id => id.startsWith('byl_'))), new Set(morning.allLines().map(l => l.id).filter(id => id.startsWith('byl_'))));
  for (const id of ids) {
    const line = morning.line(id);
    assert.ok(morning.speaker(line.speaker).name, id);
    assert.ok(line.direction && line.text && line.minDuration > 0 && line.subtitle !== false, id);
    for (const path of audioUrls(line.audio)) assert.ok(existsSync('public/' + path), path);
  }
});

test('the same heard exchanges use the same files and words across episodes, with names revealed in Mina’s visit', () => {
  const campaign = new DialogueLibrary(speakers, Object.fromEntries(chapters));
  const revealed: Record<string, string> = { crew_assistant: 'mina', crew_exec_1: 'elias' };
  const shared = [minaLines.variance, minaLines.visitor, minaLines.officer, minaLines.jayHale].flat();
  for (const id of shared) {
    const line = morning.line(id);
    const original = campaign.allLines().find(l => l.audio === line.audio && !l.id.startsWith('byl_'));
    assert.ok(line.audio && original, id);
    assert.equal(line.text, original.text);
    assert.equal(line.speaker, revealed[original.speaker] ?? original.speaker);
    if (original.speaker in revealed) {
      assert.equal(campaign.speaker(original.speaker).name, 'Crew');
      assert.notEqual(morning.speaker(line.speaker).name, 'Crew');
    }
  }
});

const audit = relay.ep03_hale_override_log.lines;
const timeOf = (rows: string[], label: string): string => {
  const time = rows.find(row => row.includes(label))?.match(/\b\d\d:\d\d\b/)?.[0];
  assert.ok(time, label);
  return time;
};

test('seven distress packets keep their order, station aliases and times on the patch board, audit and surface receipt', () => {
  const aliases: Record<string, string> = {
    'DIR. OFFICE': 'FRONT OFFICE',
    'DIRECTOR’S OFFICE': 'FRONT OFFICE',
    'MEDBAY   /   P. ANAND': 'MEDBAY',
  };
  const packet = (time: string, station: string) => ({ time, station: aliases[station] ?? station });
  const board = Object.values(LINE_LABELS).map(([station, time]) => packet(time, station));
  const logged = audit.filter(line => line.includes('DISTRESS PACKET')).map((line, index) => {
    const [, time, station, number] = /^(\d\d:\d\d) · (.+?)\s+· DISTRESS PACKET #(\d\d) QUEUED$/.exec(line) ?? [];
    assert.equal(Number(number), index + 1, line);
    return packet(time!, station!);
  });
  assert.equal(board.length, 7);
  assert.deepEqual(logged, board);
  assert.deepEqual(receipt.packets.map(({ time, station }) => packet(time, station)), board);
});

test('the vault visit precedes lockdown, arrivals finish before the lock and Tokyo only completes after all seven calls', () => {
  const vault = research.wing_vault_signin.lines;
  const appointments = relay.ep03_waiting_signin.lines.filter(row => /^\d\d:\d\d/.test(row)).map(row => row.slice(0, 5));
  const ordered = [
    timeOf(audit, 'ADMINISTRATIVE HOLD'), timeOf(vault, 'HALE,'), timeOf(vault, 'room cleared'),
    timeOf(audit, '#01'), timeOf(audit, '#02'), ...appointments, timeOf(audit, 'H02 BOOTH SEALED'),
    timeOf(audit, '#07'), timeOf(audit, '7 PACKETS HELD'), timeOf(audit, 'CALL TO TOKYO HQ'),
  ];
  for (const times of [ordered, audit.filter(row => /^\d\d:\d\d/.test(row)).map(row => row.slice(0, 5))]) {
    assert.deepEqual(times, [...new Set(times)].sort());
  }
});
