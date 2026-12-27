import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSafetyReminderForOperation,
  GLOVES_SAFETY_NOTE,
  MANDATORY_SAFETY_PRECAUTIONS,
} from '../config/safetyPrecautionsConfig';
import { SAFETY_STORAGE_KEY, SafetyChecklistState } from './SafetyChecklistState';

test('Mandatory safety checklist defines all 13 required precautions and task-dependent gloves rule', () => {
  assert.equal(MANDATORY_SAFETY_PRECAUTIONS.length, 13);
  const ids = new Set(MANDATORY_SAFETY_PRECAUTIONS.map((i) => i.id));
  assert.equal(ids.size, 13);

  for (const item of MANDATORY_SAFETY_PRECAUTIONS) {
    assert.ok(item.title.length > 5);
    assert.ok(item.shortExplanation.length > 10);
    assert.ok(item.instructorWhy.length > 15);
    assert.ok(item.relevantOps.length > 0);
  }

  assert.match(GLOVES_SAFETY_NOTE, /rotating machinery/i);
  assert.match(GLOVES_SAFETY_NOTE, /entangled/i);

  for (const opId of ['op01', 'op02', 'op03', 'op04', 'op05'] as const) {
    assert.ok(getSafetyReminderForOperation(opId).length > 20);
  }
});

test('SafetyChecklistState starts locked, enforces individual completion, blocks early entry, and unlocks at 13/13', () => {
  const state = new SafetyChecklistState(false);
  const initial = state.getSnapshot();
  assert.equal(initial.completedCount, 0);
  assert.equal(initial.totalCount, 13);
  assert.equal(initial.progressPct, 0);
  assert.equal(initial.allCompleted, false);
  assert.equal(state.canEnterWorkshop().allowed, false);

  const warning = state.notifyBlockedStartAttempt();
  assert.match(warning, /Complete all safety precautions/i);
  assert.ok(state.getSnapshot().lastWarning);

  // Partial completion still locked
  state.markCompleted(MANDATORY_SAFETY_PRECAUTIONS[0].id);
  state.toggleItem(MANDATORY_SAFETY_PRECAUTIONS[1].id);
  const partial = state.getSnapshot();
  assert.equal(partial.completedCount, 2);
  assert.equal(partial.progressPct, Math.round((2 / 13) * 100));
  assert.equal(partial.allCompleted, false);
  assert.equal(state.canEnterWorkshop().allowed, false);

  // Unknown item rejected
  assert.equal(state.markCompleted('does_not_exist'), false);

  // Complete remaining items
  for (const item of MANDATORY_SAFETY_PRECAUTIONS) {
    state.markCompleted(item.id);
  }
  const done = state.getSnapshot();
  assert.equal(done.completedCount, 13);
  assert.equal(done.progressPct, 100);
  assert.equal(done.allCompleted, true);
  assert.equal(done.statusHeadline, 'SAFETY CHECKLIST COMPLETED');
  assert.equal(state.canEnterWorkshop().allowed, true);

  // Unchecking one re-locks workshop immediately
  state.toggleItem(MANDATORY_SAFETY_PRECAUTIONS[4].id);
  assert.equal(state.isAllCompleted(), false);
  assert.equal(state.canEnterWorkshop().allowed, false);

  // Reset clears everything cleanly
  state.resetChecklist();
  assert.equal(state.getSnapshot().completedCount, 0);
  assert.equal(state.canEnterWorkshop().allowed, false);
});

test('SafetyChecklistState persists and restores progress from localStorage', () => {
  const store = new Map<string, string>();
  const orig = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage?: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage;

  try {
    const s1 = new SafetyChecklistState(true);
    s1.markCompleted('safety_goggles');
    s1.markCompleted('safety_shoes');
    s1.markCompleted('safety_file_handles');
    assert.ok(store.has(SAFETY_STORAGE_KEY));

    const s2 = new SafetyChecklistState(true);
    assert.equal(s2.getSnapshot().completedCount, 3);
    assert.equal(s2.isItemCompleted('safety_goggles'), true);
    assert.equal(s2.isItemCompleted('safety_shoes'), true);
    assert.equal(s2.isItemCompleted('safety_file_handles'), true);
    assert.equal(s2.isItemCompleted('safety_apron'), false);
    assert.equal(s2.canEnterWorkshop().allowed, false);
  } finally {
    if (orig === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = orig;
    }
  }
});
