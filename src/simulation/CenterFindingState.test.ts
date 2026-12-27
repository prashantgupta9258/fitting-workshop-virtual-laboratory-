import assert from 'node:assert/strict';
import test from 'node:test';
import { CORE_FITTING_OPERATIONS } from '../config/coreOperationsConfig';
import { CenterFindingState } from './CenterFindingState';

test('CORE_FITTING_OPERATIONS defines all 5 requested main workshop operations', () => {
  assert.equal(CORE_FITTING_OPERATIONS.length, 5);
  assert.deepEqual(
    CORE_FITTING_OPERATIONS.map((o) => o.title),
    [
      'Surface Marking',
      'Center Finding',
      'Try Square Checking',
      'Divider Usage',
      'Center Punching',
    ],
  );
  for (const op of CORE_FITTING_OPERATIONS) {
    assert.ok(op.purpose.length > 10);
    assert.ok(op.requiredTools.length > 5);
    assert.ok(op.precaution.length > 10);
    assert.ok(op.steps.length >= 3);
    assert.ok(op.beginnerTip.length > 10);
  }
});

test('CenterFindingState enforces surface plate cleaning, V-block seating, intersecting lines, and center tolerance', () => {
  const cf = new CenterFindingState(false);

  // Blocked before cleaning surface plate
  assert.equal(cf.setRoundBarSeated(true).accepted, false);
  assert.equal(cf.scribeLine().accepted, false);

  // Clean surface plate to 100%
  cf.wipeSurfacePlate(50);
  cf.wipeSurfacePlate(50);
  assert.equal(cf.getSnapshot().surfacePlateClean, true);

  // Must seat V-block flush before seating round bar
  assert.equal(cf.setRoundBarSeated(true).accepted, false);
  cf.setVBlockFlush(true);
  assert.equal(cf.setRoundBarSeated(true).accepted, true);

  // Scribe using Jenny Caliper at ~30 mm radius at 0° and 90°
  cf.selectTool('jenny_caliper');
  cf.setJennyOpening(30.0);
  cf.setBarRotation(0);
  assert.equal(cf.scribeLine().accepted, true);

  // Cannot mark center with only 1 line
  assert.equal(cf.markCenterPoint(0, 0).accepted, false);

  // Rotate 90° and scribe second intersecting line with Center Head
  cf.selectTool('center_head');
  cf.setBarRotation(90);
  assert.equal(cf.scribeLine().accepted, true);

  // Off-center mark rejected
  assert.equal(cf.markCenterPoint(5, 4).accepted, false);
  assert.equal(cf.getSnapshot().completed, false);

  // Accurate mark at intersection passes
  const res = cf.markCenterPoint(0.5, -0.4);
  assert.equal(res.accepted, true);
  assert.equal(cf.getSnapshot().completed, true);

  cf.reset();
  assert.equal(cf.getSnapshot().completed, false);
  assert.equal(cf.getSnapshot().scribedLines.length, 0);
});
