import assert from 'node:assert/strict';
import test from 'node:test';
import { WORKPIECE_WIDTH_MM } from '../physics/placementConstraints';
import { MechanicalInteractions } from './MechanicalInteractions';

test('bench vice stops closing at seated workpiece width collision limit', () => {
  const mech = new MechanicalInteractions();
  mech.setViceWorkpiece('wb01_bench_vice', 'wb01_steel_workpiece');

  // Open jaws wide first
  for (let i = 0; i < 6; i++) {
    mech.stepMechanism('wb01_bench_vice', 1);
  }
  assert.ok(mech.getValue('wb01_bench_vice') >= 95);

  // Close repeatedly and verify collision limit prevents crushing past workpiece width
  for (let i = 0; i < 10; i++) {
    mech.stepMechanism('wb01_bench_vice', -1);
  }
  assert.equal(mech.getValue('wb01_bench_vice'), WORKPIECE_WIDTH_MM);
  assert.equal(mech.isWorkpieceClamped('wb01_bench_vice', 'wb01_steel_workpiece'), true);
});

test('vernier caliper lock screw blocks slider movement until unlocked', () => {
  const mech = new MechanicalInteractions();
  const initial = mech.getValue('wb02_vernier_caliper');

  const locked = mech.toggleLock('wb02_vernier_caliper');
  assert.equal(locked.changed, true);
  assert.equal(locked.locked, true);

  const blocked = mech.stepMechanism('wb02_vernier_caliper', 1);
  assert.equal(blocked.changed, false);
  assert.ok(blocked.blockedReason);
  assert.equal(mech.getValue('wb02_vernier_caliper'), initial);
  assert.ok(mech.getReadout('wb02_vernier_caliper')?.includes('[LOCKED]'));

  mech.toggleLock('wb02_vernier_caliper');
  const moved = mech.stepMechanism('wb02_vernier_caliper', 1);
  assert.equal(moved.changed, true);
  assert.ok(mech.getValue('wb02_vernier_caliper') > initial);
});

test('outside micrometer, spring divider, bevel protractor, and drawer stay within joint limits', () => {
  const mech = new MechanicalInteractions();

  // Micrometer clamped 0..25 mm
  for (let i = 0; i < 20; i++) mech.stepMechanism('wb02_outside_micrometer', 1);
  assert.equal(mech.getValue('wb02_outside_micrometer'), 25);
  for (let i = 0; i < 30; i++) mech.stepMechanism('wb02_outside_micrometer', -1);
  assert.equal(mech.getValue('wb02_outside_micrometer'), 0);

  // Spring divider clamped 5..110 mm
  for (let i = 0; i < 20; i++) mech.stepMechanism('wb04_divider', 1);
  assert.equal(mech.getValue('wb04_divider'), 110);

  // Bevel protractor wraps cleanly 0..360 deg
  mech.stepMechanism('wb04_bevel_protractor', -1);
  assert.equal(mech.getValue('wb04_bevel_protractor'), 5);
  mech.stepMechanism('wb04_bevel_protractor', -1);
  assert.equal(mech.getValue('wb04_bevel_protractor'), 350);

  // Drawer toggles open/closed
  mech.stepMechanism('bench_drawer_workbench_01', 0);
  assert.equal(mech.getReadout('bench_drawer_workbench_01'), 'Drawer: Open');
  mech.stepMechanism('bench_drawer_workbench_01', 0);
  assert.equal(mech.getReadout('bench_drawer_workbench_01'), 'Drawer: Closed');
});
