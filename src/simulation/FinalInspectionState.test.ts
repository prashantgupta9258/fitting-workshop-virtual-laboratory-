import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateToleranceCheck,
  INSPECTION_STAGES,
  mapObjectIdToInspectionTool,
} from '../config/operation05Config';
import { mapObjectIdToLayoutTool } from '../config/operation04Config';
import {
  evaluateProtractorAlignment,
  evaluateSteelRuleAlignment,
  evaluateTrySquareAlignment,
  evaluateVernierJawContact,
  FinalInspectionState,
} from './FinalInspectionState';
import { GeometricalLayoutState } from './GeometricalLayoutState';
import { MeasurementPracticalState } from './MeasurementPracticalState';
import { SurfaceMarkingState } from './SurfaceMarkingState';
import { WorkpiecePreparationState } from './WorkpiecePreparationState';

test('WB-05 tool IDs map cleanly across layout and inspection tool registries', () => {
  assert.equal(mapObjectIdToLayoutTool('wb05_try_square'), 'try_square');
  assert.equal(mapObjectIdToLayoutTool('wb05_protractor'), 'bevel_protractor');
  assert.equal(mapObjectIdToInspectionTool('wb05_magnifying_glass'), 'magnifying_glass');
  assert.equal(mapObjectIdToInspectionTool('wb05_outside_caliper'), 'outside_caliper');
  assert.equal(mapObjectIdToInspectionTool('wb05_try_square'), 'try_square');
  assert.equal(mapObjectIdToInspectionTool('wb05_protractor'), 'bevel_protractor');
  assert.equal(INSPECTION_STAGES.length, 7);
});

test('Automatic contact and alignment feedback evaluators detect gaps, tilt, and contact accurately', () => {
  assert.equal(evaluateSteelRuleAlignment({ edgeContact: false, zeroOffsetMm: 0, tiltDeg: 0 }).status, 'warn');
  assert.equal(evaluateSteelRuleAlignment({ edgeContact: true, zeroOffsetMm: 1.5, tiltDeg: 0 }).status, 'error');
  assert.equal(evaluateSteelRuleAlignment({ edgeContact: true, zeroOffsetMm: 0.2, tiltDeg: 0.4 }).status, 'good');

  assert.equal(evaluateVernierJawContact({ feature: 'length', fixedJawOffsetMm: 2, movableJawPosMm: 100 }).status, 'warn');
  assert.equal(evaluateVernierJawContact({ feature: 'length', fixedJawOffsetMm: 0, movableJawPosMm: 98.5 }).status, 'error');
  assert.equal(evaluateVernierJawContact({ feature: 'length', fixedJawOffsetMm: 0, movableJawPosMm: 100.1 }).status, 'good');

  assert.equal(evaluateTrySquareAlignment({ seated: false, offsetXMm: 22, bladeAngleDeg: 90 }).status, 'warn');
  assert.equal(evaluateTrySquareAlignment({ seated: true, offsetXMm: 45, bladeAngleDeg: 90 }).status, 'warn');
  assert.equal(evaluateTrySquareAlignment({ seated: true, offsetXMm: 22, bladeAngleDeg: 93 }).status, 'error');
  assert.equal(evaluateTrySquareAlignment({ seated: true, offsetXMm: 22, bladeAngleDeg: 90.3 }).status, 'good');

  assert.equal(evaluateProtractorAlignment({ seated: true, pivotOffsetMm: 4, bladeAngleDeg: 45, targetAngleDeg: 45 }).status, 'warn');
  assert.equal(evaluateProtractorAlignment({ seated: true, pivotOffsetMm: 0.5, bladeAngleDeg: 45.2, targetAngleDeg: 45 }).status, 'good');
});

test('evaluateToleranceCheck flags PENDING, PASS, and FAIL accurately', () => {
  const pending = evaluateToleranceCheck({
    id: 't1', parameter: 'Length', source: 'WB-05', nominal: 100, actual: null, unit: 'mm', tolerance: 0.2,
  });
  assert.equal(pending.status, 'PENDING');
  assert.equal(pending.withinTolerance, false);

  const pass = evaluateToleranceCheck({
    id: 't2', parameter: 'Length', source: 'WB-05', nominal: 100, actual: 100.14, unit: 'mm', tolerance: 0.2,
  });
  assert.equal(pass.status, 'PASS');
  assert.equal(pass.error, 0.14);

  const fail = evaluateToleranceCheck({
    id: 't3', parameter: 'Angle', source: 'WB-05', nominal: 45, actual: 48.2, unit: '°', tolerance: 2.0,
  });
  assert.equal(fail.status, 'FAIL');
  assert.equal(fail.withinTolerance, false);
});

test('FinalInspectionState enforces physical alignment, rotation, marking-line loupe, and punch reviews', () => {
  const op01 = new WorkpiecePreparationState(false);
  const op02 = new MeasurementPracticalState(false);
  const op03 = new SurfaceMarkingState(false);
  const op04 = new GeometricalLayoutState(false);
  const op05 = new FinalInspectionState(false);

  // Rotation & flip
  op05.rotateWorkpiece(90);
  op05.flipWorkpieceFace();
  const rotSnap = op05.computeSnapshot(op01.getSnapshot(), op02.getSnapshot(), op03.getSnapshot(), op04.getSnapshot());
  assert.equal(rotSnap.workpieceRotationDeg, 90);
  assert.equal(rotSnap.workpieceFlippedFace, 'bottom');

  op05.confirmSetup();

  // Steel Rule must be physically aligned before logging dimensional check
  assert.equal(op05.recordDimensionalCheck({ ruleLengthMm: 100 }).accepted, false);
  op05.setSteelRuleAlign({ edgeContact: true, zeroOffsetMm: 0.0, tiltDeg: 0.0 });
  op05.setVernierJawAlign({ activeFeature: 'length', fixedJawOffsetMm: 0, movableJawPosMm: 100.04, locked: true });
  assert.equal(
    op05.recordDimensionalCheck({
      ruleLengthMm: 100.0,
      ruleWidthMm: 60.0,
      vernierLengthMm: 100.04,
      vernierWidthMm: 59.96,
      vernierThicknessMm: 8.02,
    }).accepted,
    true,
  );

  // Outside Caliper checks
  op05.setOutsideCaliper({ openingMm: 100.1, activeFeature: 'length' });
  assert.equal(op05.recordOutsideCaliperCheck('length').accepted, true);
  op05.setOutsideCaliper({ openingMm: 59.9, activeFeature: 'width' });
  assert.equal(op05.recordOutsideCaliperCheck('width').accepted, true);
  op05.setOutsideCaliper({ openingMm: 8.05, activeFeature: 'thickness' });
  assert.equal(op05.recordOutsideCaliperCheck('thickness').accepted, true);

  // Try Square must be seated AND slid onto X=22 / X=78 mm
  op05.setTrySquareCheck({ seatedAgainstDatum: true, offsetXMm: 50, bladeAngleDeg: 90 });
  assert.equal(op05.recordTrySquareVerification('perp_line_1', op04.getSnapshot()).accepted, false);
  op05.setTrySquareCheck({ offsetXMm: 22.0, bladeAngleDeg: 90.2 });
  assert.equal(op05.recordTrySquareVerification('perp_line_1', op04.getSnapshot()).accepted, true);
  op05.setTrySquareCheck({ offsetXMm: 78.0, bladeAngleDeg: 89.9 });
  assert.equal(op05.recordTrySquareVerification('perp_line_2', op04.getSnapshot()).accepted, true);

  // Protractor alignment
  op05.setProtractorCheck({ seatedAgainstDatum: true, pivotOffsetMm: 0.0, bladeAngleDeg: 45.2 });
  assert.equal(op05.recordProtractorVerification(op04.getSnapshot()).accepted, true);

  // Magnifier reviews BOTH marking lines AND individual punch marks
  assert.equal(op05.recordMagnifierLineVerdict('op04_perp_22', 'pass').accepted, false);
  op05.moveMagnifierLoupe(50, 30, op04.getSnapshot());
  op05.moveMagnifierLoupe(22, 30, op04.getSnapshot());
  op05.moveMagnifierLoupe(78, 35, op04.getSnapshot());
  assert.equal(op05.recordMagnifierLineVerdict('op04_perp_22', 'pass').accepted, true);
  assert.equal(op05.recordMagnifierPunchVerdict('centre_c1', 'pass', op04.getSnapshot()).accepted, true);
  assert.equal(op05.recordMagnifierPunchVerdict('centre_c2', 'pass', op04.getSnapshot()).accepted, true);
  assert.equal(op05.recordMagnifierPunchVerdict('centre_c3', 'pass', op04.getSnapshot()).accepted, true);

  const after = op05.computeSnapshot(
    op01.getSnapshot(),
    op02.getSnapshot(),
    op03.getSnapshot(),
    op04.getSnapshot(),
  );
  assert.equal(after.completedStagesCount, 6);
  assert.equal(after.toleranceFailCount, 0);
  // 18 parameters include Steel Rule L/W, Vernier, Outside Caliper, Inside/Depth, Try Square, Protractor, Circle/Arc, and Punches C1-C3
  assert.equal(after.toleranceChecks.length, 18);
  // Auto-verification prevents manually checking incomplete Op 01 row
  assert.equal(after.rows.find((r) => r.id === 'surface_datum')?.autoVerified, false);
  assert.equal(
    op05.toggleCheckVerified(
      'surface_datum',
      op01.getSnapshot(),
      op02.getSnapshot(),
      op03.getSnapshot(),
      op04.getSnapshot(),
    ).accepted,
    false,
  );
  // Strict sign-off rejects incomplete practicals even after WB-05 stages 1–6 pass
  const blockedSignOff = op05.signOffReport(
    op01.getSnapshot(),
    op02.getSnapshot(),
    op03.getSnapshot(),
    op04.getSnapshot(),
  );
  assert.equal(blockedSignOff.accepted, false);
  assert.ok(blockedSignOff.blockers.length >= 1);
  // Corrective instructions exist for incomplete rows and pending tolerance parameters
  assert.ok(after.rows.find((r) => r.id === 'surface_datum')?.correctiveInstruction);
  assert.ok(after.toleranceChecks.find((t) => t.status === 'PENDING')?.correctiveInstruction);
  // Individual centre-punch detail records cover C1, C2, and C3
  assert.equal(after.punchDetailRecords.length, 3);
  assert.deepEqual(after.punchDetailRecords.map((p) => p.label), ['C1', 'C2', 'C3']);
  assert.equal(after.punchDetailRecords[0].inspectedWithLoupe, true);
  // Complete historical reading log captured Rule + Vernier + Outside Caliper + Try Sq + Protractor + Magnifier events
  assert.ok(after.readingHistory.length >= 12);
});
