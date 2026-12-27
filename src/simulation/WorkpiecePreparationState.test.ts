import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_INSPECTION_REGIONS,
  detectInspectionRegion,
  SURFACE_GRID_SIZE,
} from '../config/operation01Config';
import { WorkpiecePreparationState } from './WorkpiecePreparationState';

test('Operation 01 enforces full physical workflow from identification through completion', () => {
  const op = new WorkpiecePreparationState(false);

  // Initially Step 1: Identify
  assert.equal(op.getSnapshot().step, 'identify');
  op.reportWrongWorkpiece('Wrong blank');
  assert.equal(op.getSnapshot().errorMessage, 'Wrong blank');
  assert.equal(op.getSnapshot().identifiedCorrectly, false);

  op.confirmCorrectWorkpiece();
  assert.equal(op.getSnapshot().identifiedCorrectly, true);
  assert.equal(op.getSnapshot().step, 'inspect');

  // Step 2: Inspect all 7 regions
  for (const r of ALL_INSPECTION_REGIONS.slice(0, 6)) {
    op.recordInspectionRegion(r);
  }
  assert.equal(op.isInitialInspectionComplete(), false);
  op.recordInspectionRegion('corners');
  assert.equal(op.isInitialInspectionComplete(), true);
  assert.equal(op.getSnapshot().step, 'clean');

  // Step 3: Cloth before brushing is rejected
  const earlyCloth = op.applyClothContact(0.5, 0.5, 0.25);
  assert.equal(earlyCloth.changed, false);
  assert.ok(op.getSnapshot().errorMessage?.includes('steel wire brush'));

  // Brush all 4x4 cells gradually
  for (let row = 0; row < SURFACE_GRID_SIZE; row++) {
    for (let col = 0; col < SURFACE_GRID_SIZE; col++) {
      const u = (col + 0.5) / SURFACE_GRID_SIZE;
      const v = (row + 0.5) / SURFACE_GRID_SIZE;
      for (let s = 0; s < 4; s++) op.applyBrushContact(u, v, 0.25);
    }
  }
  assert.ok(op.getBrushProgress() >= 82);
  assert.equal(op.isSurfaceCleaningComplete(), false);

  // Wipe with cleaning cloth
  for (let row = 0; row < SURFACE_GRID_SIZE; row++) {
    for (let col = 0; col < SURFACE_GRID_SIZE; col++) {
      const u = (col + 0.5) / SURFACE_GRID_SIZE;
      const v = (row + 0.5) / SURFACE_GRID_SIZE;
      for (let s = 0; s < 4; s++) op.applyClothContact(u, v, 0.25);
    }
  }
  assert.equal(op.isSurfaceCleaningComplete(), true);
  assert.equal(op.getSnapshot().step, 'edges');

  // Step 4: Inspect & file burred edges (front & right)
  op.inspectEdge('front');
  op.inspectEdge('back');
  op.inspectEdge('left');
  op.inspectEdge('right');
  assert.equal(op.isEdgeInspectionComplete(), true);
  assert.equal(op.isEdgePreparationComplete(), false);

  for (let s = 0; s < 6; s++) {
    op.applyFileStroke('front', 0.2);
    op.applyFileStroke('right', 0.2);
  }
  // Must re-inspect filed edges before step completes
  assert.equal(op.isEdgePreparationComplete(), false);
  op.inspectEdge('front');
  op.inspectEdge('right');
  assert.equal(op.isEdgePreparationComplete(), true);
  assert.equal(op.getSnapshot().step, 'vice');

  // Step 5: Bench vice setup (cannot check stability before clamping)
  assert.equal(op.confirmStabilityChecked(), false);
  op.setViceJawOpened(75);
  op.setWorkpieceSeatedInVice(true, true);
  op.setClampedState(true);
  assert.equal(op.confirmStabilityChecked(), true);
  assert.equal(op.getSnapshot().step, 'reference');

  // Step 6: Cannot select reference edge without Steel Rule or Try Square check
  assert.equal(op.selectReferenceEdge('front'), false);
  op.recordSquareCheckOnEdge();
  assert.equal(op.selectReferenceEdge('front'), true);

  assert.equal(op.getSnapshot().preparationComplete, true);
  assert.equal(op.getSnapshot().step, 'complete');
  assert.ok(op.getSnapshot().instructorMessage.includes('COMPLETED'));
});

test('detectInspectionRegion maps close-inspect angles to top, bottom, edges, and corners', () => {
  assert.equal(detectInspectionRegion(0, 0.6), 'top');
  assert.equal(detectInspectionRegion(0, -0.6), 'bottom');
  assert.equal(detectInspectionRegion(0, 0), 'edge_front');
  assert.equal(detectInspectionRegion(0.9, 0), 'edge_right');
  assert.equal(detectInspectionRegion(-0.9, 0), 'edge_left');
  assert.equal(detectInspectionRegion(1.9, 0), 'edge_back');
  assert.equal(detectInspectionRegion(0.75, 0.3), 'corners');
});
