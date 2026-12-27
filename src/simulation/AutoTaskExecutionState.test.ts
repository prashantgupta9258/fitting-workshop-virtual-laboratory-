import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTO_TASKS, getTasksForStation } from '../config/autoTaskConfig';
import { AutoTaskExecutionState } from './AutoTaskExecutionState';

test('All 5 workbenches expose unique sequential auto-tasks with valid tools and durations', () => {
  const stations = ['workbench_01', 'workbench_02', 'workbench_03', 'workbench_04', 'workbench_05'] as const;
  const seenIds = new Set<string>();

  for (const st of stations) {
    const tasks = getTasksForStation(st);
    assert.ok(tasks.length >= 4, `Expected >=4 tasks on ${st}`);
    for (const t of tasks) {
      assert.ok(!seenIds.has(t.id), `Duplicate task ID: ${t.id}`);
      seenIds.add(t.id);
      assert.ok(t.primaryToolId.length > 0, `${t.id} missing primaryToolId`);
      assert.ok(t.phases.length >= 6, `${t.id} missing sequential phases`);
      assert.ok(t.estimatedDurationSec > 4, `${t.id} duration too short`);
      for (const dep of t.dependsOnTaskIds) {
        assert.ok(AUTO_TASKS.some((x) => x.id === dep), `Missing dependency ${dep} on ${t.id}`);
      }
    }
  }
});

test('AutoTaskExecutionState enforces dependencies, pause/resume, cancel, replay, and strict finalization', () => {
  const engine = new AutoTaskExecutionState(false);

  // Task 2 on WB-01 starts locked until Task 1 completes
  assert.equal(engine.getTaskStatus('wb01_t1_identify_inspect'), 'available');
  assert.equal(engine.getTaskStatus('wb01_t2_clean_surface'), 'locked');
  assert.equal(engine.startTask('wb01_t2_clean_surface').ok, false);

  // Start Task 1
  const started = engine.startTask('wb01_t1_identify_inspect', 1000);
  assert.equal(started.ok, true);
  assert.equal(engine.getTaskStatus('wb01_t1_identify_inspect'), 'running');

  // Cannot start another task while one is running
  assert.equal(engine.startTask('wb02_t1_steel_rule').ok, false);

  // Pause blocks progression
  assert.equal(engine.pauseTask(), true);
  assert.equal(engine.getTaskStatus('wb01_t1_identify_inspect'), 'paused');
  assert.equal(engine.tick(0.05), null);

  // Resume progresses sequentially through phases
  assert.equal(engine.resumeTask(), true);
  const firstStep = engine.tick(0.05);
  assert.ok(firstStep && firstStep.phaseId === 'explain' && firstStep.justEnteredPhase);

  // Cancel resets active cleanly without marking completed
  const cancelRes = engine.cancelTask();
  assert.equal(cancelRes.cancelledTaskId, 'wb01_t1_identify_inspect');
  assert.equal(engine.getTaskStatus('wb01_t1_identify_inspect'), 'available');
  assert.equal(engine.getTaskStatus('wb01_t2_clean_surface'), 'locked');

  // Replay runs through every phase to finish
  assert.equal(engine.replayTask('wb01_t1_identify_inspect', 2000).ok, true);
  let finished = false;
  for (let i = 0; i < 400; i++) {
    const ev = engine.tick(0.05);
    if (ev?.finished) {
      finished = true;
      break;
    }
  }
  assert.equal(finished, true, 'Expected task timeline to reach finished');

  // Still not marked completed until finalizeActiveTask validates it
  assert.notEqual(engine.getTaskStatus('wb01_t1_identify_inspect'), 'completed');
  const rec = engine.finalizeActiveTask(true, 'Blank identified & 7 regions inspected.', 9000);
  assert.ok(rec && rec.passed && rec.status === 'completed');
  assert.equal(engine.getTaskStatus('wb01_t1_identify_inspect'), 'completed');
  assert.equal(engine.getTaskStatus('wb01_t2_clean_surface'), 'available');
});
