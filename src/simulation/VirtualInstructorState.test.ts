import assert from 'node:assert/strict';
import test from 'node:test';
import { INSTRUCTOR_OPERATIONS, PRACTICAL_OP_ORDER } from '../config/instructorStagesConfig';
import { VirtualInstructorState } from './VirtualInstructorState';
import { WorkpiecePreparationState } from './WorkpiecePreparationState';

test('All 5 operations define structured stages, safety checklists, and real tool mappings', () => {
  for (const opId of PRACTICAL_OP_ORDER) {
    const cfg = INSTRUCTOR_OPERATIONS[opId];
    assert.ok(cfg.safetyItems.length >= 4);
    assert.ok(cfg.stages.length >= 4);
    for (const st of cfg.stages) {
      assert.ok(st.requiredToolIds.length >= 1);
      assert.ok(st.targetObjectId.length > 0);
      assert.ok(st.instructorExplanation.length > 10);
      assert.ok(st.userActionPrompt.length > 10);
      assert.ok(st.mistakeToolFeedback.length > 10);
    }
  }
});

test('VirtualInstructorState enforces safety checks, detects wrong 3D tools, unlocks stages strictly from real validation, and builds accurate reports', () => {
  const inst = new VirtualInstructorState(false);
  inst.setActiveOperation('op01');

  // Cannot clear safety without ticking all items
  assert.equal(inst.confirmSafetyBriefing('op01').accepted, false);
  for (const item of INSTRUCTOR_OPERATIONS.op01.safetyItems) {
    inst.toggleSafetyItem('op01', item.id);
  }
  assert.equal(inst.confirmSafetyBriefing('op01').accepted, true);
  assert.equal(inst.getSnapshot().safetyCleared, true);

  // Wrong tool triggers mistake_tool feedback + demo activation
  const wrongPick = inst.recordToolSelection('wb01_flat_file_bastard', 'op01');
  assert.equal(wrongPick.correct, false);
  assert.equal(inst.getSnapshot().feedbackKind, 'mistake_tool');
  assert.equal(inst.getSnapshot().demoActive, true);

  // Correct tool pick increments accuracy and clears demo
  const rightPick = inst.recordToolSelection('wb01_steel_workpiece', 'op01');
  assert.equal(rightPick.correct, true);
  assert.equal(inst.getSnapshot().demoActive, false);
  assert.equal(inst.getSnapshot().report.toolSelectionAccuracyPct, 50);

  // Real Op01 progression unlocks stage 1 -> stage 2 deterministically
  const op01 = new WorkpiecePreparationState(false);
  op01.confirmCorrectWorkpiece();
  inst.syncStageProgress({ op01: op01.getSnapshot(), op02: null, op03: null, op04: null, op05: null });
  assert.equal(inst.getSnapshot().completedStagesCount, 1);
  assert.equal(inst.getSnapshot().currentStage.id, 'op01_s2_inspect');
  assert.equal(inst.getSnapshot().report.stages[0].status, 'Completed');
  assert.equal(inst.getSnapshot().report.stages[1].status, 'Incomplete');
  assert.equal(inst.getSnapshot().report.stages[3].status, 'Not attempted');

  // Reset restores fresh state
  inst.resetOperation('op01');
  assert.equal(inst.getSnapshot().safetyCleared, false);
  assert.equal(inst.getSnapshot().completedStagesCount, 0);
});
