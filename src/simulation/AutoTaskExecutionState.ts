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

export type TaskManipulationMode = 'auto' | 'manual';

export type TaskCameraMode = 'follow' | 'closeup' | 'top' | 'side' | 'free';

export interface ManualManipulationParams {
  /** Reciprocating stroke motion: -1 (pull) to +1 (push) */
  stroke: number;
  /** Lateral traverse across workpiece: -1 to +1 */
  traverse: number;
  /** Explicit world-space X translation offset in mm (-120 to +120) */
  offsetXMm: number;
  /** Vertical contact offset (Y) in mm relative to exact Box3 flush surface (0 = touching) */
  contactOffsetMm: number;
  /** Explicit world-space Z translation offset in mm (-120 to +120) */
  offsetZMm: number;
  /** Tool horizontal X–Z rotation (yaw around Y axis) in degrees (-180 to +180) */
  toolYawDeg: number;
  /** Tool tilt / rocking angle in degrees (-45 to +45) */
  toolAngleDeg: number;
  /** Workpiece rotation around Y axis in degrees (-180 to +180) */
  workpieceYawDeg: number;
  /** Optional mechanical jaw/caliper/micrometer override in mm */
  jawOpeningMm: number | null;
}

export const DEFAULT_MANUAL_PARAMS: ManualManipulationParams = {
  stroke: 0,
  traverse: 0,
  offsetXMm: 0,
  contactOffsetMm: 0,
  offsetZMm: 0,
  toolYawDeg: 0,
  toolAngleDeg: 0,
  workpieceYawDeg: 0,
  jawOpeningMm: null,
};

export interface ContactTelemetry {
  gapMm: number;
  isTouching: boolean;
  isClipping: boolean;
  label: string;
  strokePhase: 'push' | 'pull' | 'contact' | 'approach' | 'idle';
}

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
  playbackSpeed: number;
  mode: TaskManipulationMode;
  cameraMode: TaskCameraMode;
  manualParams: ManualManipulationParams;
  contact: ContactTelemetry;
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
  private playbackSpeed = 1.0;
  private mode: TaskManipulationMode = 'auto';
  private cameraMode: TaskCameraMode = 'follow';
  private manualParams: ManualManipulationParams = { ...DEFAULT_MANUAL_PARAMS };
  private contact: ContactTelemetry = {
    gapMm: 0,
    isTouching: false,
    isClipping: false,
    label: 'Idle',
    strokePhase: 'idle',
  };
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
    this.manualParams = { ...DEFAULT_MANUAL_PARAMS };
    this.lastMessage = `Starting: ${spec.title}`;
    this.emit();
    return { ok: true };
  }

  public setPlaybackSpeed(speed: number): void {
    const clamped = Math.max(0.25, Math.min(3, Number(speed.toFixed(2))));
    if (this.playbackSpeed === clamped) return;
    this.playbackSpeed = clamped;
    this.emit(false);
  }

  public getPlaybackSpeed(): number {
    return this.playbackSpeed;
  }

  public setMode(mode: TaskManipulationMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    if (mode === 'manual' && this.active) {
      // Jump straight to the interactive `operate` phase so the user can manipulate tool contact immediately!
      const spec = getAutoTaskById(this.active.taskId);
      if (spec) {
        const opIdx = spec.phases.findIndex((p) => p.id === 'operate');
        if (opIdx >= 0 && this.active.phaseIndex < opIdx) {
          this.active.phaseIndex = opIdx;
          this.active.phaseElapsedSec = spec.phases[opIdx].durationSec * 0.5;
          this.recomputeTotalElapsed(spec);
        }
      }
      this.active.paused = true;
      this.lastMessage = 'Manual mode active — use Motion, Traverse, Contact Offset & Angle sliders to manipulate.';
    } else if (mode === 'auto' && this.active) {
      this.active.paused = false;
      this.lastMessage = 'Auto mode active — playing synchronized animation timeline.';
    }
    this.emit(false);
  }

  public getMode(): TaskManipulationMode {
    return this.mode;
  }

  public setCameraMode(cameraMode: TaskCameraMode): void {
    if (this.cameraMode === cameraMode) return;
    this.cameraMode = cameraMode;
    this.emit(false);
  }

  public getCameraMode(): TaskCameraMode {
    return this.cameraMode;
  }

  public updateManualParams(partial: Partial<ManualManipulationParams>): void {
    this.manualParams = {
      ...this.manualParams,
      ...partial,
      stroke: partial.stroke !== undefined ? Math.max(-1, Math.min(1, partial.stroke)) : this.manualParams.stroke,
      traverse: partial.traverse !== undefined ? Math.max(-1, Math.min(1, partial.traverse)) : this.manualParams.traverse,
      offsetXMm:
        partial.offsetXMm !== undefined
          ? Math.max(-120, Math.min(120, partial.offsetXMm))
          : this.manualParams.offsetXMm,
      contactOffsetMm:
        partial.contactOffsetMm !== undefined
          ? Math.max(-20, Math.min(80, partial.contactOffsetMm))
          : this.manualParams.contactOffsetMm,
      offsetZMm:
        partial.offsetZMm !== undefined
          ? Math.max(-120, Math.min(120, partial.offsetZMm))
          : this.manualParams.offsetZMm,
      toolYawDeg:
        partial.toolYawDeg !== undefined
          ? Math.max(-180, Math.min(180, partial.toolYawDeg))
          : this.manualParams.toolYawDeg,
      toolAngleDeg:
        partial.toolAngleDeg !== undefined
          ? Math.max(-45, Math.min(45, partial.toolAngleDeg))
          : this.manualParams.toolAngleDeg,
      workpieceYawDeg:
        partial.workpieceYawDeg !== undefined
          ? Math.max(-180, Math.min(180, partial.workpieceYawDeg))
          : this.manualParams.workpieceYawDeg,
    };
    this.emit(false);
  }

  public resetManualParams(): void {
    this.manualParams = { ...DEFAULT_MANUAL_PARAMS };
    this.emit(false);
  }

  public getManualParams(): ManualManipulationParams {
    return { ...this.manualParams };
  }

  public setContactTelemetry(next: ContactTelemetry): void {
    const changed =
      Math.abs(next.gapMm - this.contact.gapMm) >= 0.4 ||
      next.isTouching !== this.contact.isTouching ||
      next.isClipping !== this.contact.isClipping ||
      next.strokePhase !== this.contact.strokePhase ||
      next.label !== this.contact.label;
    this.contact = next;
    if (changed) this.emit(false);
  }

  private recomputeTotalElapsed(spec: AutoTaskSpec): void {
    if (!this.active) return;
    let sum = 0;
    for (let i = 0; i < this.active.phaseIndex; i++) {
      sum += spec.phases[i].durationSec;
    }
    sum += this.active.phaseElapsedSec;
    this.active.totalElapsedSec = Math.min(spec.estimatedDurationSec, Math.max(0, sum));
  }

  /** Scrubs the active animation timeline to any normalized position (0..1). */
  public seekProgress(ratio: number): AutoTaskStepEvent | null {
    if (!this.active) return null;
    const spec = getAutoTaskById(this.active.taskId);
    if (!spec) return null;
    const clamped = Math.max(0, Math.min(0.999, ratio));
    const targetSec = clamped * spec.estimatedDurationSec;

    let acc = 0;
    let phaseIdx = 0;
    let phaseElapsed = 0;
    const completedPhases: AutoTaskPhaseId[] = [];
    for (let i = 0; i < spec.phases.length; i++) {
      const dur = spec.phases[i].durationSec;
      if (targetSec < acc + dur || i === spec.phases.length - 1) {
        phaseIdx = i;
        phaseElapsed = Math.max(0, Math.min(dur, targetSec - acc));
        break;
      }
      completedPhases.push(spec.phases[i].id);
      acc += dur;
    }

    this.active.phaseIndex = phaseIdx;
    this.active.phaseElapsedSec = phaseElapsed;
    this.active.totalElapsedSec = targetSec;
    this.active.completedPhases = completedPhases;
    const phase = spec.phases[phaseIdx];
    this.emit(false);
    return {
      taskId: spec.id,
      spec,
      phaseId: phase.id,
      phaseProgress: Math.min(1, phaseElapsed / Math.max(0.01, phase.durationSec)),
      taskProgress: clamped,
      justEnteredPhase: true,
      finished: false,
    };
  }

  /** Steps forward or backward by whole phases (-1 or +1). */
  public stepPhase(delta: -1 | 1): AutoTaskStepEvent | null {
    if (!this.active) return null;
    const spec = getAutoTaskById(this.active.taskId);
    if (!spec) return null;
    const nextIdx = Math.max(0, Math.min(spec.phases.length - 1, this.active.phaseIndex + delta));
    this.active.phaseIndex = nextIdx;
    this.active.phaseElapsedSec = spec.phases[nextIdx].id === 'operate' ? spec.phases[nextIdx].durationSec * 0.5 : 0;
    this.active.completedPhases = spec.phases.slice(0, nextIdx).map((p) => p.id);
    this.recomputeTotalElapsed(spec);
    const phase = spec.phases[nextIdx];
    this.emit(false);
    return {
      taskId: spec.id,
      spec,
      phaseId: phase.id,
      phaseProgress: Math.min(1, this.active.phaseElapsedSec / Math.max(0.01, phase.durationSec)),
      taskProgress: Math.min(1, this.active.totalElapsedSec / Math.max(0.01, spec.estimatedDurationSec)),
      justEnteredPhase: true,
      finished: false,
    };
  }

  /** Builds a step event for the current paused/manual frame without advancing time. */
  public getCurrentStepEvent(): AutoTaskStepEvent | null {
    if (!this.active) return null;
    const spec = getAutoTaskById(this.active.taskId);
    if (!spec) return null;
    const phase = spec.phases[this.active.phaseIndex];
    if (!phase) return null;
    return {
      taskId: spec.id,
      spec,
      phaseId: phase.id,
      phaseProgress: Math.min(1, this.active.phaseElapsedSec / Math.max(0.01, phase.durationSec)),
      taskProgress: Math.min(1, this.active.totalElapsedSec / Math.max(0.01, spec.estimatedDurationSec)),
      justEnteredPhase: false,
      finished: false,
    };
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

    const dt = Math.max(0, Math.min(dtSec, 0.1)) * this.playbackSpeed;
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
      playbackSpeed: this.playbackSpeed,
      mode: this.mode,
      cameraMode: this.cameraMode,
      manualParams: { ...this.manualParams },
      contact: { ...this.contact },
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
      const parsed: unknown = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        Array.isArray(parsed) ||
        !('records' in parsed)
      ) {
        return;
      }
      const rawRecords = (parsed as { records: unknown }).records;
      if (!rawRecords || typeof rawRecords !== 'object' || Array.isArray(rawRecords)) {
        return;
      }

      // Guard against prototype pollution & malformed record entries
      const sanitized: Record<string, AutoTaskRecord> = Object.create(null);
      for (const [key, value] of Object.entries(rawRecords as Record<string, unknown>)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
        if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
        const rec = value as Partial<AutoTaskRecord>;
        if (
          (rec.status !== 'completed' && rec.status !== 'failed') ||
          typeof rec.passed !== 'boolean' ||
          typeof rec.startedAt !== 'number' ||
          typeof rec.completedAt !== 'number'
        ) {
          continue;
        }
        sanitized[key] = {
          status: rec.status,
          startedAt: rec.startedAt,
          completedAt: rec.completedAt,
          completedPhases: Array.isArray(rec.completedPhases) ? rec.completedPhases : [],
          workpieceChanges: typeof rec.workpieceChanges === 'string' ? rec.workpieceChanges : '',
          validationMessage: typeof rec.validationMessage === 'string' ? rec.validationMessage : '',
          passed: rec.passed,
        };
      }
      this.records = sanitized;
    } catch {
      // Ignore malformed storage and keep safe empty state
    }
  }
}
