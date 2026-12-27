import {
  AUTO_TASKS,
  AutoTaskPhaseId,
  AutoTaskSpec,
  getAutoTaskById,
  getTasksForStation,
} from '../config/autoTaskConfig';
import { StationId } from '../types/workshop';

export type AutoTaskStatus =
  | 'locked'
  | 'available'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed';

export interface AutoTaskRecord {
  status: 'completed' | 'failed';
  startedAt: number;
  completedAt: number;
  completedPhases: AutoTaskPhaseId[];
  workpieceChanges: string;
  validationMessage: string;
  passed: boolean;
}

export interface AutoTaskViewItem {
  spec: AutoTaskSpec;
  status: AutoTaskStatus;
  progressPct: number;
  activePhaseId: AutoTaskPhaseId | null;
  activePhaseLabel: string | null;
  activePhaseExplanation: string | null;
  record: AutoTaskRecord | null;
  missingDependencies: string[];
}

export interface ActiveAutoTaskRuntime {
  taskId: string;
  stationId: StationId;
  paused: boolean;
  phaseIndex: number;
  phaseElapsedSec: number;
  totalElapsedSec: number;
  startedAt: number;
  completedPhases: AutoTaskPhaseId[];
  validationMessage: string | null;
}

export interface AutoTaskStepEvent {
  taskId: string;
  spec: AutoTaskSpec;
  phaseId: AutoTaskPhaseId;
  phaseProgress: number; // 0..1 within current phase
  taskProgress: number; // 0..1 across entire task
  justEnteredPhase: boolean;
  finished: boolean;
}

export interface AutoTaskSnapshot {
  records: Record<string, AutoTaskRecord>;
  active: ActiveAutoTaskRuntime | null;
  activeSpec: AutoTaskSpec | null;
  activeProgressPct: number;
  activePhaseId: AutoTaskPhaseId | null;
  activePhaseLabel: string | null;
  activePhaseExplanation: string | null;
  lastMessage: string | null;
  completedCount: number;
  totalCount: number;
}

export const AUTO_TASK_STORAGE_KEY = 'fwvl_auto_tasks_v1';

/**
 * Pure deterministic engine for Work Area task selection, dependency unlocking,
 * sequential animation timeline playback, pause/resume/cancel/replay, and persistence.
 * Zero React or Three.js dependencies.
 */
export class AutoTaskExecutionState {
  private records: Record<string, AutoTaskRecord> = {};
  private active: ActiveAutoTaskRuntime | null = null;
  private lastMessage: string | null = null;
  private lastProgressEmitSec = -1;
  private listeners = new Set<() => void>();

  constructor(private enablePersistence = true) {
    if (this.enablePersistence) this.loadFromStorage();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(persist = true): void {
    if (persist && this.enablePersistence) this.saveToStorage();
    this.listeners.forEach((l) => l());
  }

  public getMissingDependencies(taskId: string): string[] {
    const spec = getAutoTaskById(taskId);
    if (!spec) return [];
    return spec.dependsOnTaskIds.filter((depId) => this.records[depId]?.status !== 'completed');
  }

  public getTaskStatus(taskId: string): AutoTaskStatus {
    if (this.active && this.active.taskId === taskId) {
      return this.active.paused ? 'paused' : 'running';
    }
    const rec = this.records[taskId];
    if (rec?.status === 'completed') return 'completed';
    if (rec?.status === 'failed') return 'failed';
    const missing = this.getMissingDependencies(taskId);
    return missing.length === 0 ? 'available' : 'locked';
  }

  public canStartTask(taskId: string): { ok: boolean; reason?: string } {
    const spec = getAutoTaskById(taskId);
    if (!spec) return { ok: false, reason: 'Unknown task.' };
    if (this.active && this.active.taskId !== taskId) {
      return { ok: false, reason: 'Another practical task is currently running. Cancel it first.' };
    }
    const missing = this.getMissingDependencies(taskId);
    if (missing.length > 0) {
      const firstTitle = getAutoTaskById(missing[0])?.title ?? missing[0];
      return { ok: false, reason: `Complete "${firstTitle}" first to unlock this task.` };
    }
    return { ok: true };
  }

  public startTask(taskId: string, nowMs = Date.now()): { ok: boolean; reason?: string } {
    const check = this.canStartTask(taskId);
    if (!check.ok) return check;
    const spec = getAutoTaskById(taskId)!;

    this.active = {
      taskId: spec.id,
      stationId: spec.stationId,
      paused: false,
      phaseIndex: 0,
      phaseElapsedSec: 0,
      totalElapsedSec: 0,
      startedAt: nowMs,
      completedPhases: [],
      validationMessage: null,
    };
    this.lastProgressEmitSec = 0;
    this.lastMessage = `Starting: ${spec.title}`;
    this.emit();
    return { ok: true };
  }

  public pauseTask(): boolean {
    if (!this.active || this.active.paused) return false;
    this.active.paused = true;
    this.lastMessage = 'Task paused. Resume anytime or cancel to restore prior state.';
    this.emit();
    return true;
  }

  public resumeTask(): boolean {
    if (!this.active || !this.active.paused) return false;
    this.active.paused = false;
    this.lastMessage = 'Resuming automatic 3D practical animation.';
    this.emit();
    return true;
  }

  public cancelTask(): { cancelledTaskId: string | null } {
    if (!this.active) return { cancelledTaskId: null };
    const cancelledTaskId = this.active.taskId;
    this.active = null;
    this.lastMessage = 'Task cancelled. Previous valid workpiece & tool state restored.';
    this.emit();
    return { cancelledTaskId };
  }

  public replayTask(taskId: string, nowMs = Date.now()): { ok: boolean; reason?: string } {
    if (this.active && this.active.taskId === taskId) {
      this.active = null;
    }
    return this.startTask(taskId, nowMs);
  }

  /**
   * Advances the active sequential animation timeline by `dt` seconds.
   * Returns a step event describing the exact active phase, normalized progress,
   * and whether the task just entered a new phase or reached completion.
   */
  public tick(dtSec: number): AutoTaskStepEvent | null {
    if (!this.active || this.active.paused) return null;
    const spec = getAutoTaskById(this.active.taskId);
    if (!spec) {
      this.active = null;
      return null;
    }

    const dt = Math.max(0, Math.min(dtSec, 0.1));
    let justEnteredPhase = false;
    if (this.active.totalElapsedSec === 0 && this.active.phaseElapsedSec === 0) {
      justEnteredPhase = true;
    }

    this.active.phaseElapsedSec += dt;
    this.active.totalElapsedSec += dt;

    let phase = spec.phases[this.active.phaseIndex];
    while (phase && this.active.phaseElapsedSec >= phase.durationSec) {
      this.active.phaseElapsedSec -= phase.durationSec;
      if (!this.active.completedPhases.includes(phase.id)) {
        this.active.completedPhases.push(phase.id);
      }
      if (this.active.phaseIndex >= spec.phases.length - 1) {
        // Reached end of final phase
        this.active.phaseElapsedSec = phase.durationSec;
        return {
          taskId: spec.id,
          spec,
          phaseId: phase.id,
          phaseProgress: 1,
          taskProgress: 1,
          justEnteredPhase: false,
          finished: true,
        };
      }
      this.active.phaseIndex += 1;
      phase = spec.phases[this.active.phaseIndex];
      justEnteredPhase = true;
    }

    const phaseProgress = Math.min(1, this.active.phaseElapsedSec / Math.max(0.01, phase.durationSec));
    const taskProgress = Math.min(
      1,
      this.active.totalElapsedSec / Math.max(0.01, spec.estimatedDurationSec),
    );

    if (justEnteredPhase) {
      this.lastProgressEmitSec = this.active.totalElapsedSec;
      this.emit(false);
    } else if (this.active.totalElapsedSec - this.lastProgressEmitSec >= 0.2) {
      this.lastProgressEmitSec = this.active.totalElapsedSec;
      this.emit(false);
    }

    return {
      taskId: spec.id,
      spec,
      phaseId: phase.id,
      phaseProgress,
      taskProgress,
      justEnteredPhase,
      finished: false,
    };
  }

  public finalizeActiveTask(
    passed: boolean,
    validationMessage: string,
    nowMs = Date.now(),
  ): AutoTaskRecord | null {
    if (!this.active) return null;
    const spec = getAutoTaskById(this.active.taskId);
    if (!spec) {
      this.active = null;
      return null;
    }

    const completedPhases = spec.phases.map((p) => p.id);
    const record: AutoTaskRecord = {
      status: passed ? 'completed' : 'failed',
      startedAt: this.active.startedAt,
      completedAt: nowMs,
      completedPhases,
      workpieceChanges: spec.workpieceChangesSummary,
      validationMessage,
      passed,
    };
    this.records[spec.id] = record;
    this.active = null;
    this.lastMessage = passed
      ? `PASS — ${spec.title}: ${validationMessage}`
      : `FAIL — ${spec.title}: ${validationMessage}`;
    this.emit();
    return record;
  }

  public getStationTasks(stationId: StationId): AutoTaskViewItem[] {
    return getTasksForStation(stationId).map((spec) => {
      const status = this.getTaskStatus(spec.id);
      const isCurrent = this.active?.taskId === spec.id;
      const activePhase = isCurrent ? spec.phases[this.active!.phaseIndex] : null;
      const progressPct = isCurrent
        ? Math.min(
            99,
            Math.round(
              (this.active!.totalElapsedSec / Math.max(0.01, spec.estimatedDurationSec)) * 100,
            ),
          )
        : status === 'completed'
          ? 100
          : 0;

      return {
        spec,
        status,
        progressPct,
        activePhaseId: activePhase?.id ?? null,
        activePhaseLabel: activePhase?.label ?? null,
        activePhaseExplanation: activePhase?.explanation ?? null,
        record: this.records[spec.id] ?? null,
        missingDependencies: this.getMissingDependencies(spec.id),
      };
    });
  }

  public getSnapshot(): AutoTaskSnapshot {
    const activeSpec = this.active ? getAutoTaskById(this.active.taskId) ?? null : null;
    const activePhase =
      this.active && activeSpec ? activeSpec.phases[this.active.phaseIndex] ?? null : null;
    const activeProgressPct =
      this.active && activeSpec
        ? Math.min(
            100,
            Math.round(
              (this.active.totalElapsedSec / Math.max(0.01, activeSpec.estimatedDurationSec)) * 100,
            ),
          )
        : 0;
    const completedCount = Object.values(this.records).filter((r) => r.status === 'completed').length;

    return {
      records: { ...this.records },
      active: this.active ? { ...this.active, completedPhases: [...this.active.completedPhases] } : null,
      activeSpec,
      activeProgressPct,
      activePhaseId: activePhase?.id ?? null,
      activePhaseLabel: activePhase?.label ?? null,
      activePhaseExplanation: activePhase?.explanation ?? null,
      lastMessage: this.lastMessage,
      completedCount,
      totalCount: AUTO_TASKS.length,
    };
  }

  public resetAll(): void {
    this.records = {};
    this.active = null;
    this.lastMessage = null;
    this.emit();
  }

  public resetStation(stationId: StationId): void {
    if (this.active?.stationId === stationId) {
      this.active = null;
    }
    for (const task of getTasksForStation(stationId)) {
      delete this.records[task.id];
    }
    this.lastMessage = `Reset tasks for ${stationId}.`;
    this.emit();
  }

  public saveToStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(
        AUTO_TASK_STORAGE_KEY,
        JSON.stringify({
          records: this.records,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  public loadFromStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(AUTO_TASK_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.records && typeof parsed.records === 'object') {
        this.records = parsed.records;
      }
    } catch {
      // Ignore malformed storage
    }
  }
}
