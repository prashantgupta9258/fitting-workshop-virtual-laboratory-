import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decomposeHeightGaugeVernier,
  evaluateMarkingStroke,
  getMarkingLineSpec,
} from '../config/operation03Config';
import { SurfaceMarkingState } from './SurfaceMarkingState';

test('decomposeHeightGaugeVernier computes exact main scale and 0.02 mm vernier division', () => {
  assert.deepEqual(decomposeHeightGaugeVernier(25.34, 0.02), {
    mainScaleMm: 25,
    coincidingDiv: 17,
    totalMm: 25.34,
  });
  assert.deepEqual(decomposeHeightGaugeVernier(45.0, 0.02), {
    mainScaleMm: 45,
    coincidingDiv: 0,
    totalMm: 45.0,
  });
});

test('evaluateMarkingStroke accepts accurate parallel lines and rejects tilted, offset, or short lines', () => {
  const refSpec = getMarkingLineSpec('reference_line');
  const goodV = 1 - 8 / 60;
  const good = evaluateMarkingStroke(
    [0.05, 0.25, 0.45, 0.65, 0.85, 0.95].map((u) => ({ u, v: goodV })),
    'front',
    refSpec,
  );
  assert.equal(good.passed, true);
  assert.ok(Math.abs(good.deviationMm) < 0.05);

  const wrongV = 1 - 15 / 60;
  const badOffset = evaluateMarkingStroke(
    [0.05, 0.25, 0.45, 0.65, 0.85, 0.95].map((u) => ({ u, v: wrongV })),
    'front',
    refSpec,
  );
  assert.equal(badOffset.passed, false);
  assert.match(badOffset.feedback, /Offset/);

  const tilted = evaluateMarkingStroke(
    [
      { u: 0.05, v: goodV - 0.06 },
      { u: 0.25, v: goodV - 0.033 },
      { u: 0.45, v: goodV - 0.007 },
      { u: 0.65, v: goodV + 0.02 },
      { u: 0.85, v: goodV + 0.047 },
      { u: 0.95, v: goodV + 0.06 },
    ],
    'front',
    refSpec,
  );
  assert.equal(tilted.passed, false);
  assert.match(tilted.feedback, /Non-parallel/);
});

test('Operation 03 enforces full physical surface marking sequence, errors, correction, and completion', () => {
  const op03 = new SurfaceMarkingState(false);

  const earlyPlace = op03.recordWorkpiecePlacedOnPlate({
    localPos: { x: -0.24, y: 0.96, z: 0.1 },
    rotYDeg: 0,
    onSurfacePlate: true,
  });
  assert.equal(earlyPlace.accepted, false);

  op03.applySurfacePlateCloth(1.0);
  assert.equal(op03.confirmWorkpieceStability().ok, true);

  assert.equal(op03.applyMarkingMedium(0.5, 0.5, 0.5).changed, false);
  op03.applyWorkpieceWipe(1.0);
  for (const [u, v] of [
    [0.2, 0.2],
    [0.8, 0.2],
    [0.2, 0.8],
    [0.8, 0.8],
    [0.5, 0.5],
  ]) {
    op03.applyMarkingMedium(u, v, 0.8);
    op03.applyMarkingMedium(u, v, 0.8);
  }
  assert.ok(op03.getMarkingMediumCoverage() >= 88);
  assert.equal(op03.canScribeWithTool('scriber', 'reference_line').ok, false);

  op03.advanceDyeDrying(4.0);
  assert.equal(op03.getSnapshot().markingMediumReady, true);

  assert.equal(op03.selectDatumEdge('back', 'front').ok, false);
  assert.equal(op03.selectDatumEdge('front', 'front').ok, true);

  const drawLine = (
    tool: 'scriber' | 'vernier_height_gauge' | 'surface_gauge',
    lineId: 'reference_line' | 'parallel_line_1' | 'parallel_line_2',
    offsetMm: number,
  ) => {
    const v = 1 - offsetMm / 60;
    assert.equal(op03.beginScriberStroke(tool, { u: 0.05, v }, lineId).started, true);
    for (const u of [0.25, 0.45, 0.65, 0.85, 0.95]) op03.appendScriberPoint({ u, v });
    return op03.finishScriberStroke(tool, lineId);
  };

  assert.equal(drawLine('scriber', 'reference_line', 8.0).accepted, true);

  op03.setHeightGaugeSetting({ heightMm: 20.0, locked: false, onSurfacePlate: true });
  assert.equal(op03.canScribeWithTool('vernier_height_gauge', 'parallel_line_1').ok, false);
  op03.setHeightGaugeSetting({ heightMm: 25.0, locked: true, onSurfacePlate: true });
  assert.equal(drawLine('vernier_height_gauge', 'parallel_line_1', 25.0).accepted, true);

  op03.eraseLine('parallel_line_1');
  assert.equal(op03.getSnapshot().correctionHistory.length, 1);
  assert.equal(drawLine('vernier_height_gauge', 'parallel_line_1', 25.0).accepted, true);

  op03.setSurfaceGaugeSetting({ heightMm: 45.0, locked: true, onSurfacePlate: true });
  assert.equal(drawLine('surface_gauge', 'parallel_line_2', 45.0).accepted, true);

  assert.equal(op03.isComplete(), true);
  op03.markTransferredToWb04();
  assert.equal(op03.getSnapshot().transferredToWb04, true);
});
