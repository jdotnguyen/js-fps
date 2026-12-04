import test from 'node:test';
import assert from 'node:assert/strict';
import { getSwitchboard, SwitchboardState, SWITCHBOARDS } from './switchboard.ts';

test('r16_track_override lists the three track overrides with their readouts', () => {
  const def = getSwitchboard('r16_track_override');
  assert.equal(def.header, 'THALASSA TRANSIT // SUB-STATION R16-S');
  assert.deepEqual(
    def.switches.map((s) => s.label),
    ['RESTORE SECTOR B TRACTION BUS', 'UNLOCK PLATFORM MAINT DOOR (R16A-S)', 'RELEASE CAR B BOARDING INTERLOCK'],
  );
  assert.deepEqual(
    def.switches.map((s) => `${s.readout}: ${s.offText}`),
    ['TRACTION BUS: CUT (ADMIN OVERRIDE)', 'MAINT ACCESS R16A-S: LOCKED', 'CAR B (R16A): DARK / SEALED'],
  );
  assert.deepEqual(def.switches.map((s) => s.onText), ['ONLINE', 'UNLOCKED', 'OPEN']);
});

test('switches latch, update their readouts and complete the board once all required are engaged', () => {
  const s = new SwitchboardState(getSwitchboard('r16_track_override'));
  const [bus, door, car] = s.def.switches;
  assert.equal(s.complete, false);
  assert.equal(s.readoutText(bus!), 'CUT (ADMIN OVERRIDE)');
  assert.equal(s.engage('traction_bus'), true);
  assert.equal(s.engage('traction_bus'), false, 'an engaged switch stays engaged');
  assert.equal(s.engage('nope'), false);
  assert.equal(s.readoutText(bus!), 'ONLINE');
  assert.equal(s.engage('car_b_interlock'), true);
  assert.equal(s.complete, false);
  assert.deepEqual(s.engaged, ['traction_bus', 'car_b_interlock']);
  assert.equal(s.engage('maint_door'), true);
  assert.equal(s.readoutText(door!), 'UNLOCKED');
  assert.equal(s.readoutText(car!), 'OPEN');
  assert.equal(s.complete, true);
});

test('a state restored from engaged ids keeps them and ignores unknown ones', () => {
  const s = new SwitchboardState(getSwitchboard('r16_track_override'), ['maint_door', 'bogus']);
  assert.deepEqual(s.engaged, ['maint_door']);
});

test('every switchboard has unique switch ids and an unknown id throws', () => {
  for (const def of Object.values(SWITCHBOARDS)) {
    const ids = def.switches.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length, def.id);
    assert.ok(ids.length > 0 && ids.length <= 9, `${def.id} fits the number keys`);
  }
  assert.throws(() => getSwitchboard('missing'));
});
