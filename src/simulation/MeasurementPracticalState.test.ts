import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessReadingAccuracy,
  decomposeMicrometerReading,
  decomposeVernierReading,
  INSTRUMENT_SPECS,
  TRAINING_SPECIMEN_SPEC,
} from '../config/operation02Config';
import { MeasurementPracticalState } from './MeasurementPracticalState';

test('decomposeVernierReading derives main scale and 0.02 mm coinciding division accurately', () => {
  const r1 = decomposeVernierReading(100.04, 0.02);
  assert.equal(r1.mainScaleMm, 100);
  assert.equal(r1.coincidingDiv, 2);
  assert.equal(r1.totalMm, 100.04);

  const r2 = decomposeVernierReading(59.98, 0.02);
  assert.equal(r2.mainScaleMm, 59);
  assert.equal(r2.coincidingDiv, 49);
  assert.equal(r2.totalMm, 59.98);
});

test('decomposeMicrometerReading derives sleeve 0.5 mm and thimble 0.01 mm divisions accurately', () => {
  const r1 = decomposeMicrometerReading(8.0);
  assert.equal(r1.sleeveMainMm, 8);
  assert.equal(r1.hasHalfMm, false);
  assert.equal(r1.thimbleDiv, 0);
  assert.equal(r1.totalMm, 8.0);

  const r2 = decomposeMicrometerReading(8.73);
  assert.equal(r2.sleeveMainMm, 8);
  assert.equal(r2.hasHalfMm, true);
  assert.equal(r2.sleeveReadingMm, 8.5);
  assert.equal(r2.thimbleDiv, 23);
  assert.equal(r2.totalMm, 8.73);
});

test('assessReadingAccuracy flags missing zero-error correction clearly', () => {
  const bad = assessReadingAccuracy({
    enteredMm: 100.14,
    trueMm: 100,
    zeroErrorMm: 0.04,
    toleranceMm: 0.08,
  });
  assert.equal(bad.passed, false);

  const good = assessReadingAccuracy({
    enteredMm: 100.04,
    trueMm: 100,
    zeroErrorMm: 0.04,
    toleranceMm: 0.08,
  });
  assert.equal(good.passed, true);
  assert.equal(good.correctedMm, 100);
});

test('Operation 02 enforces real contact, alignment, ratchet, calibration, and full completion', () => {
  const state = new MeasurementPracticalState(false);

  // Blocked before transfer to WB-02
  const early = state.submitMeasurement({
    instrument: 'steel_rule',
    feature: 'length',
    actualDisplacementMm: 100,
    enteredReadingMm: 100,
  });
  assert.equal(early.accepted, false);

  state.markTransferredToWb02();
  assert.equal(state.getSnapshot().step, 'steel_rule');

  // Misaligned steel rule rejected
  const misaligned = state.submitMeasurement({
    instrument: 'steel_rule',
    feature: 'length',
    actualDisplacementMm: 100,
    enteredReadingMm: 100,
  });
  assert.equal(misaligned.accepted, false);

  // Align zero mark & record L/W/T
  state.setRuleZeroOffset(0);
  assert.equal(
    state.submitMeasurement({ instrument: 'steel_rule', feature: 'length', actualDisplacementMm: 100, enteredReadingMm: 100 }).accepted,
    true,
  );
  assert.equal(
    state.submitMeasurement({ instrument: 'steel_rule', feature: 'width', actualDisplacementMm: 60, enteredReadingMm: 60 }).accepted,
    true,
  );
  assert.equal(
    state.submitMeasurement({ instrument: 'steel_rule', feature: 'thickness', actualDisplacementMm: 8, enteredReadingMm: 8 }).accepted,
    true,
  );
  assert.equal(state.getSnapshot().step, 'vernier');

  // Vernier open jaw rejected
  const vZeroErr = INSTRUMENT_SPECS.vernier_caliper.zeroErrorMm;
  assert.equal(
    state.submitMeasurement({ instrument: 'vernier_caliper', feature: 'length', actualDisplacementMm: 105, enteredReadingMm: 100.04 }).accepted,
    false,
  );
  // Vernier overforce rejected
  assert.equal(
    state.submitMeasurement({ instrument: 'vernier_caliper', feature: 'length', actualDisplacementMm: 99.5, enteredReadingMm: 100.04 }).accepted,
    false,
  );
  // Valid vernier contact + zero-error corrected readings
  assert.equal(
    state.submitMeasurement({ instrument: 'vernier_caliper', feature: 'length', actualDisplacementMm: 100 + vZeroErr, enteredReadingMm: 100 + vZeroErr }).accepted,
    true,
  );
  assert.equal(
    state.submitMeasurement({ instrument: 'vernier_caliper', feature: 'width', actualDisplacementMm: 60 + vZeroErr, enteredReadingMm: 60 + vZeroErr }).accepted,
    true,
  );
  assert.equal(
    state.submitMeasurement({ instrument: 'vernier_caliper', feature: 'thickness', actualDisplacementMm: 8 + vZeroErr, enteredReadingMm: 8 + vZeroErr }).accepted,
    true,
  );
  assert.equal(state.getSnapshot().step, 'micrometer');

  // Micrometer without ratchet rejected
  assert.equal(
    state.submitMeasurement({ instrument: 'outside_micrometer', feature: 'thickness', actualDisplacementMm: 8.0, enteredReadingMm: 8.0 }).accepted,
    false,
  );
  // Engage ratchet & record
  assert.equal(state.engageMicrometerRatchet(8.0, 'thickness').engaged, true);
  assert.equal(
    state.submitMeasurement({ instrument: 'outside_micrometer', feature: 'thickness', actualDisplacementMm: 8.0, enteredReadingMm: 8.0 }).accepted,
    true,
  );
  assert.equal(state.getSnapshot().step, 'internal');

  // Internal slot measurement on dedicated specimen
  assert.equal(
    state.submitMeasurement({
      instrument: 'inside_caliper',
      feature: 'internal_slot',
      actualDisplacementMm: TRAINING_SPECIMEN_SPEC.internalSlotWidthMm,
      enteredReadingMm: TRAINING_SPECIMEN_SPEC.internalSlotWidthMm,
    }).accepted,
    true,
  );
  assert.equal(state.getSnapshot().step, 'depth');

  // Depth gauge requires aligned base
  assert.equal(
    state.submitMeasurement({
      instrument: 'depth_micrometer',
      feature: 'pocket_depth',
      actualDisplacementMm: TRAINING_SPECIMEN_SPEC.pocketDepthMm,
      enteredReadingMm: TRAINING_SPECIMEN_SPEC.pocketDepthMm,
    }).accepted,
    false,
  );
  state.setDepthBaseAligned(true);
  assert.equal(
    state.submitMeasurement({
      instrument: 'depth_micrometer',
      feature: 'pocket_depth',
      actualDisplacementMm: TRAINING_SPECIMEN_SPEC.pocketDepthMm,
      enteredReadingMm: TRAINING_SPECIMEN_SPEC.pocketDepthMm,
    }).accepted,
    true,
  );

  const snap = state.getSnapshot();
  assert.equal(snap.operationComplete, true);
  assert.equal(snap.step, 'complete');
  assert.equal(snap.records.length, 9);
  assert.ok(snap.instructorMessage.includes('OPERATION 02 — MEASURING TECHNIQUES COMPLETED'));
});
