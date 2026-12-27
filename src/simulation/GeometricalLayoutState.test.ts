import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateAngularStroke,
  evaluateCircularStroke,
  evaluatePerpendicularStroke,
  REQUIRED_ANGULAR_LINE,
  REQUIRED_CIRCULAR_FEATURES,
  REQUIRED_PERP_LINES,
} from '../config/operation04Config';
import { GeometricalLayoutState } from './GeometricalLayoutState';

test('Operation 04 evaluators validate perpendicular, angular, circle, and arc geometry', () => {
  const perp = evaluatePerpendicularStroke(
    [0.08, 0.25, 0.5, 0.75, 0.92].map((v) => ({ u: 0.22, v })),
    REQUIRED_PERP_LINES[0],
  );
  assert.equal(perp.passed, true);
  assert.ok(perp.angleDeviationDeg < 0.2);

  const badPerp = evaluatePerpendicularStroke(
    [
      { u: 0.16, v: 0.1 },
      { u: 0.22, v: 0.5 },
      { u: 0.29, v: 0.9 },
    ],
    REQUIRED_PERP_LINES[0],
  );
  assert.equal(badPerp.passed, false);

  const angPts = [0, 0.25, 0.5, 0.75, 1.0].map((t) => ({
    u: (56 + t * 25) / 100,
    v: (52 - t * 25) / 60,
  }));
  const ang = evaluateAngularStroke(angPts, REQUIRED_ANGULAR_LINE);
  assert.equal(ang.passed, true);
  assert.ok(ang.angleDeviationDeg < 0.5);

  const circOk = evaluateCircularStroke({ xMm: 50, yMm: 30 }, 14.0, 355, REQUIRED_CIRCULAR_FEATURES[0]);
  assert.equal(circOk.passed, true);
  const circShort = evaluateCircularStroke({ xMm: 50, yMm: 30 }, 14.0, 120, REQUIRED_CIRCULAR_FEATURES[0]);
  assert.equal(circShort.passed, false);
});

test('Operation 04 enforces Try Square, Protractor lock, Divider sweep, and separate Punch + Hammer strike physics', () => {
  const op04 = new GeometricalLayoutState(false);

  // Place on WB-04 anvil support
  assert.equal(
    op04.recordWorkpiecePlacedOnSupport({
      localPos: { x: 0.56, y: 0.92, z: 0.06 },
      rotYDeg: 0,
      onSupport: true,
    }).accepted,
    true,
  );
  // Reject mismatched datum edge
  assert.equal(op04.confirmDatumAndStability('back', 'front').ok, false);
  assert.equal(op04.confirmDatumAndStability('front', 'front').ok, true);

  // Perpendicular lines blocked until Try Square seated
  assert.equal(op04.beginPerpStroke({ u: 0.22, v: 0.08 }).started, false);
  op04.setTrySquareState({ seatedAgainstDatum: true, bladeAligned: true, offsetXMm: 22 });
  for (const [id, xMm] of [
    ['perp_line_1', 22],
    ['perp_line_2', 78],
  ] as const) {
    assert.equal(op04.beginPerpStroke({ u: xMm / 100, v: 0.08 }).started, true);
    for (const v of [0.25, 0.45, 0.65, 0.85, 0.92]) {
      op04.appendLiveStroke({ u: xMm / 100, v });
    }
    assert.equal(op04.finishPerpStroke(id).accepted, true);
  }

  // Angular line blocked until Protractor blade set to 45° and locked
  op04.setProtractor({ angleDeg: 45, locked: false, seatedAgainstDatum: true });
  assert.equal(op04.beginAngularStroke({ u: 0.56, v: 52 / 60 }).started, false);
  op04.setProtractor({ locked: true });
  assert.equal(op04.beginAngularStroke({ u: 0.56, v: 52 / 60 }).started, true);
  for (const t of [0.25, 0.5, 0.75, 1.0]) {
    op04.appendLiveStroke({ u: (56 + t * 25) / 100, v: (52 - t * 25) / 60 });
  }
  assert.equal(op04.finishAngularStroke().accepted, true);

  // Divider circle R14 at (50, 30) & arc R10 at (22, 30)
  op04.setDivider({ activeFeatureId: 'circle_1', radiusMm: 14, pivotMm: { xMm: 50, yMm: 30 }, pivotPlaced: true });
  assert.equal(op04.beginDividerSweep(0).started, true);
  for (let a = 30; a <= 360; a += 30) op04.stepDividerSweep(a);
  assert.equal(op04.finishDividerSweep().accepted, true);

  op04.setDivider({ activeFeatureId: 'arc_1', radiusMm: 10, pivotMm: { xMm: 22, yMm: 30 }, pivotPlaced: true });
  assert.equal(op04.beginDividerSweep(-90).started, true);
  for (let a = -60; a <= 90; a += 30) op04.stepDividerSweep(a);
  assert.equal(op04.finishDividerSweep().accepted, true);

  assert.equal(op04.isGeometricalLayoutComplete(), true);

  // Centre Punch + Ball-Peen Hammer individual strikes
  // Reject strike when punch misaligned
  op04.setCentrePunchPosition({ selectedCentreId: 'centre_c1', xMm: 40, yMm: 20, inContact: true, tiltDeg: 2 });
  assert.equal(op04.performHammerStrike({ hammerVelocity: 0.85, hitPunchHead: true }).valid, false);
  assert.equal(op04.getSnapshot().punchIndentations.length, 0);

  // Reject weak/missed hammer strike
  op04.setCentrePunchPosition({ selectedCentreId: 'centre_c1', xMm: 50, yMm: 30, inContact: true, tiltDeg: 2 });
  assert.equal(op04.performHammerStrike({ hammerVelocity: 0.2, hitPunchHead: true }).valid, false);
  assert.equal(op04.performHammerStrike({ hammerVelocity: 0.85, hitPunchHead: false }).valid, false);

  // Valid individual strikes on all 3 required points
  for (const [id, xMm, yMm] of [
    ['centre_c1', 50, 30],
    ['centre_c2', 22, 30],
    ['centre_c3', 78, 35],
  ] as const) {
    op04.setCentrePunchPosition({ selectedCentreId: id, xMm, yMm, inContact: true, tiltDeg: 2 });
    const res = op04.performHammerStrike({ hammerVelocity: 0.85, hitPunchHead: true });
    assert.equal(res.valid, true);
  }

  assert.equal(op04.isCentrePunchingComplete(), true);
  assert.equal(op04.isComplete(), true);
  op04.markTransferredToWb05();
  assert.equal(op04.getSnapshot().transferredToWb05, true);
});
