import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveWorkbenchPlacement,
  VICE_CLAMP_CLEARANCE_MM,
  WORKPIECE_WIDTH_MM,
} from './placementConstraints';

test('resolves flush placement on Workbench 02 within perimeter bounds', () => {
  const res = resolveWorkbenchPlacement({
    stationId: 'workbench_02',
    targetId: 'workbench_02',
    objectId: 'wb02_vernier_caliper',
    isWorkpiece: false,
    desiredLocalX: 4.5, // far beyond bench edge
    desiredLocalZ: -3.0,
    objectHalfExtentsM: { x: 0.135, y: 0.01, z: 0.048 },
    existingFootprints: [],
  });
  assert.equal(res.valid, true);
  assert.equal(res.surfaceY, 0.88);
  assert.equal(res.localPos.y, 0.88);
  assert.ok(res.localPos.x < 1.2 && res.localPos.x > -1.2);
  assert.ok(res.localPos.z < 0.525 && res.localPos.z > -0.525);
});

test('shifts placement radially to avoid overlap with existing tools on the same surface', () => {
  const res = resolveWorkbenchPlacement({
    stationId: 'workbench_02',
    targetId: 'workbench_02',
    objectId: 'wb02_steel_rule',
    isWorkpiece: false,
    desiredLocalX: 0.0,
    desiredLocalZ: 0.1,
    objectHalfExtentsM: { x: 0.12, y: 0.01, z: 0.02 },
    existingFootprints: [
      { id: 'wb02_outside_micrometer', localX: 0.0, localZ: 0.1, radiusM: 0.08, surfaceY: 0.88 },
    ],
  });
  assert.equal(res.valid, true);
  const dist = Math.hypot(res.localPos.x - 0.0, res.localPos.z - 0.1);
  assert.ok(dist > 0.09, `Expected overlap avoidance shift > 0.09m, got ${dist}`);
});

test('elevates placement flush onto raised cast-iron surface plate on Workbench 03', () => {
  const res = resolveWorkbenchPlacement({
    stationId: 'workbench_03',
    targetId: 'wb03_surface_plate',
    objectId: 'wb03_steel_workpiece',
    isWorkpiece: true,
    desiredLocalX: -0.24,
    desiredLocalZ: 0.02,
    objectHalfExtentsM: { x: 0.056, y: 0.014, z: 0.039 },
    existingFootprints: [],
  });
  assert.equal(res.valid, true);
  assert.ok(Math.abs(res.surfaceY - 0.962) < 0.001);
});

test('enforces bench vice workpiece-only rule and jaw clearance check', () => {
  // Non-workpiece tool rejected
  const toolAttempt = resolveWorkbenchPlacement({
    stationId: 'workbench_01',
    targetId: 'wb01_bench_vice',
    objectId: 'wb01_steel_rule',
    isWorkpiece: false,
    desiredLocalX: -0.72,
    desiredLocalZ: 0.35,
    objectHalfExtentsM: { x: 0.16, y: 0.005, z: 0.02 },
    existingFootprints: [],
    viceJawOpeningMm: 120,
  });
  assert.equal(toolAttempt.valid, false);

  // Jaws too narrow
  const narrow = resolveWorkbenchPlacement({
    stationId: 'workbench_01',
    targetId: 'wb01_bench_vice',
    objectId: 'wb01_steel_workpiece',
    isWorkpiece: true,
    desiredLocalX: -0.72,
    desiredLocalZ: 0.35,
    objectHalfExtentsM: { x: 0.056, y: 0.014, z: 0.039 },
    existingFootprints: [],
    viceJawOpeningMm: WORKPIECE_WIDTH_MM - 10,
  });
  assert.equal(narrow.valid, false);

  // Jaws open enough (>= 78 mm)
  const open = resolveWorkbenchPlacement({
    stationId: 'workbench_01',
    targetId: 'wb01_bench_vice',
    objectId: 'wb01_steel_workpiece',
    isWorkpiece: true,
    desiredLocalX: -0.72,
    desiredLocalZ: 0.35,
    objectHalfExtentsM: { x: 0.056, y: 0.014, z: 0.039 },
    existingFootprints: [],
    viceJawOpeningMm: VICE_CLAMP_CLEARANCE_MM + 12,
  });
  assert.equal(open.valid, true);
  assert.equal(open.clampedInVice, true);
});
