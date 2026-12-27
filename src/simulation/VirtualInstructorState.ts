import {
  getOperationConfig,
  InstructorStageSpec,
  PRACTICAL_OP_ORDER,
  PracticalOpId,
} from '../config/instructorStagesConfig';
import { Op05Snapshot } from './FinalInspectionState';
import { Op04Snapshot } from './GeometricalLayoutState';
import { Op02Snapshot } from './MeasurementPracticalState';
import { Op03Snapshot } from './SurfaceMarkingState';
import { Op01Snapshot } from './WorkpiecePreparationState';

export type InstructorFeedbackKind =
  | 'intro'
  | 'demo'
  | 'practice'
  | 'success'
  | 'mistake_tool'
  | 'mistake_target'
  | 'mistake_position'
  | 'stage_complete';

export type StageAssessmentStatus =
  | 'Completed'
  | 'Incomplete'
  | 'Incorrect'
  | 'Not attempted';

export interface StagePerformanceEntry {
  stageId: string;
  stageNumber: number;
  title: string;
  status: StageAssessmentStatus;
  attempts: number;
  incorrectAttempts: number;
  demoCount: number;
}

export interface PracticalAssessmentReport {
  opId: PracticalOpId;
  opCode: string;
  title: string;
  totalStages: number;
  completedStages: number;
  incorrectAttempts: number;
  toolSelectionAccuracyPct: number;
  interactionAccuracyPct: number;
  measurementAccuracyPct: number | null;
  workpieceResult: string;
  overallStatus: 'Completed' | 'In Progress' | 'Needs Correction' | 'Not Started';
  stages: StagePerformanceEntry[];
}

export interface OpInstructorRuntime {
  safetyCleared: boolean;
  checkedSafetyItems: string[];
  correctToolPicks: number;
  wrongToolAttempts: number;
  wrongTargetAttempts: number;
  invalidPositionAttempts: number;
  demoReplays: number;
  activeStageIndex: number;
  completedStageIds: string[];
  stageAttempts: Record<string, number>;
  stageIncorrect: Record<string, number>;
  stageDemos: Record<string, number>;
  feedbackKind: InstructorFeedbackKind;
  feedbackMessage: string;
  demoActive: boolean;
  lastErrorFlashAt: number;
}

export interface VirtualInstructorSnapshot {
  activeOpId: PracticalOpId;
  opCode: string;
  opTitle: string;
  stationId: string;
  stationLabel: string;
  safetyCleared: boolean;
  checkedSafetyItems: string[];
  currentStage: InstructorStageSpec;
  currentStageIndex: number;
  totalStages: number;
  completedStagesCount: number;
  allStagesDone: boolean;
  demoActive: boolean;
  feedbackKind: InstructorFeedbackKind;
  feedbackMessage: string;
  errorFlashActive: boolean;
  report: PracticalAssessmentReport;
}

export interface AllOpsSnapshotsBundle {
  op01: Op01Snapshot | null;
  op02: Op02Snapshot | null;
  op03: Op03Snapshot | null;
  op04: Op04Snapshot | null;
  op05: Op05Snapshot | null;
}

export const INSTRUCTOR_STORAGE_KEY = 'fwvl_virtual_instructor_v1';

function createInitialRuntime(opId: PracticalOpId): OpInstructorRuntime {
  const cfg = getOperationConfig(opId);
  return {
    safetyCleared: false,
    checkedSafetyItems: [],
    correctToolPicks: 0,
    wrongToolAttempts: 0,
    wrongTargetAttempts: 0,
    invalidPositionAttempts: 0,
    demoReplays: 0,
    activeStageIndex: 0,
    completedStageIds: [],
    stageAttempts: {},
    stageIncorrect: {},
    stageDemos: {},
    feedbackKind: 'intro',
    feedbackMessage: cfg.stages[0].instructorExplanation,
    demoActive: false,
    lastErrorFlashAt: 0,
  };
}

/**
 * Deterministic stage completion evaluator strictly driven by real validated operation snapshots.
 */
export function evaluateCompletedStages(
  opId: PracticalOpId,
  bundle: AllOpsSnapshotsBundle,
): string[] {
  const done: string[] = [];

  if (opId === 'op01' && bundle.op01) {
    const s = bundle.op01;
    if (s.identifiedCorrectly) done.push('op01_s1_identify');
    if (s.inspectedRegions.length >= 7) done.push('op01_s2_inspect');
    if (s.brushProgress >= 100 && s.clothProgress >= 100) done.push('op01_s3_clean');
    if (s.workpieceSeatedInVice && s.clamped && s.stabilityChecked) done.push('op01_s4_clamp');
    if (
      s.edges.front.burrStatus === 'smooth' &&
      s.edges.front.reinspectedAfterFiling &&
      s.edges.right.burrStatus === 'smooth' &&
      s.edges.right.reinspectedAfterFiling
    ) {
      done.push('op01_s5_deburr');
    }
    if (s.preparationComplete) done.push('op01_s6_datum');
  } else if (opId === 'op02' && bundle.op02) {
    const s = bundle.op02;
    if (s.steelRuleComplete) done.push('op02_s1_rule');
    if (s.vernierComplete) done.push('op02_s2_vernier');
    if (s.micrometerComplete) done.push('op02_s3_micrometer');
    if (s.internalComplete) done.push('op02_s4_inside');
    if (s.depthComplete) done.push('op02_s5_depth');
  } else if (opId === 'op03' && bundle.op03) {
    const s = bundle.op03;
    if (s.transferredToWb03 && s.surfacePlateCleanliness >= 80 && s.workpieceStability === 'verified') {
      done.push('op03_s1_plate');
    }
    if (s.surfaceCleanliness >= 80 && s.markingMediumReady) done.push('op03_s2_dye');
    if (s.datumConfirmed) done.push('op03_s3_datum');
    if (s.surfaceMarkingComplete) done.push('op03_s4_scribe');
  } else if (opId === 'op04' && bundle.op04) {
    const s = bundle.op04;
    if (s.transferredToWb04 && s.workpieceStability === 'verified' && s.datumAlignment.aligned) {
      done.push('op04_s1_setup');
    }
    if (s.layoutAccuracy.perpDone >= 2 && s.layoutAccuracy.angleDone >= 1) {
      done.push('op04_s2_perp');
    }
    if (s.layoutAccuracy.circularDone >= 2) done.push('op04_s3_divider');
    if (s.layoutAccuracy.punchDone >= 3) done.push('op04_s4_punch');
  } else if (opId === 'op05' && bundle.op05) {
    const s = bundle.op05;
    if (s.dimensionalChecks.verified && s.outsideCaliper.verified) done.push('op05_s1_dim');
    if (s.trySquareCheck.verified && s.protractorCheck.verified) done.push('op05_s2_geom');
    if (s.magnifierInspection.verified) done.push('op05_s3_loupe');
    if (s.studentSignOff && s.overallPassed) done.push('op05_s4_report');
  }

  return done;
}

export class VirtualInstructorState {
  private activeOpId: PracticalOpId = 'op01';
  private runtimes: Record<PracticalOpId, OpInstructorRuntime> = {
    op01: createInitialRuntime('op01'),
    op02: createInitialRuntime('op02'),
    op03: createInitialRuntime('op03'),
    op04: createInitialRuntime('op04'),
    op05: createInitialRuntime('op05'),
  };
  private latestBundle: AllOpsSnapshotsBundle = {
    op01: null,
    op02: null,
    op03: null,
    op04: null,
    op05: null,
  };
  private listeners = new Set<() => void>();

  constructor(private enablePersistence = true) {
    if (this.enablePersistence) this.loadFromStorage();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    if (this.enablePersistence) this.saveToStorage();
    this.listeners.forEach((l) => l());
  }

  public setActiveOperation(opId: PracticalOpId): void {
    if (this.activeOpId === opId) return;
    this.activeOpId = opId;
    this.syncStageProgress(this.latestBundle, false);
    this.emit();
  }

  public getActiveOperationId(): PracticalOpId {
    return this.activeOpId;
  }

  public toggleSafetyItem(opId: PracticalOpId, itemId: string): void {
    const rt = this.runtimes[opId];
    const has = rt.checkedSafetyItems.includes(itemId);
    rt.checkedSafetyItems = has
      ? rt.checkedSafetyItems.filter((id) => id !== itemId)
      : [...rt.checkedSafetyItems, itemId];
    this.emit();
  }

  public confirmSafetyBriefing(opId: PracticalOpId): { accepted: boolean; message: string } {
    const cfg = getOperationConfig(opId);
    const rt = this.runtimes[opId];
    const missing = cfg.safetyItems.filter((item) => !rt.checkedSafetyItems.includes(item.id));
    if (missing.length > 0) {
      return {
        accepted: false,
        message: `Check all ${cfg.safetyItems.length} safety & PPE items before starting ${cfg.code}.`,
      };
    }
    rt.safetyCleared = true;
    rt.feedbackKind = 'practice';
    const stage = cfg.stages[rt.activeStageIndex] ?? cfg.stages[0];
    rt.feedbackMessage = `Safety briefing cleared. Stage ${stage.stageNumber}: ${stage.userActionPrompt}`;
    this.emit();
    return { accepted: true, message: rt.feedbackMessage };
  }

  public triggerDemo(opId: PracticalOpId = this.activeOpId): void {
    const cfg = getOperationConfig(opId);
    const rt = this.runtimes[opId];
    const stage = cfg.stages[rt.activeStageIndex] ?? cfg.stages[0];
    rt.demoActive = true;
    rt.demoReplays += 1;
    rt.stageDemos[stage.id] = (rt.stageDemos[stage.id] ?? 0) + 1;
    rt.feedbackKind = 'demo';
    rt.feedbackMessage = `Demonstration active: Watch the translucent ${stage.requiredToolLabel} on ${stage.targetAreaLabel}. ${stage.userActionPrompt}`;
    this.emit();
  }

  public stopDemo(opId: PracticalOpId = this.activeOpId): void {
    const rt = this.runtimes[opId];
    if (!rt.demoActive) return;
    rt.demoActive = false;
    this.emit();
  }

  public recordToolSelection(
    objectId: string,
    opId: PracticalOpId = this.activeOpId,
  ): { correct: boolean; message: string } {
    const cfg = getOperationConfig(opId);
    const rt = this.runtimes[opId];
    const stage = cfg.stages[rt.activeStageIndex] ?? cfg.stages[0];

    // Ignore bench zones / document sheets / unrelated stations gracefully
    if (objectId.startsWith('wb') && !objectId.startsWith(opId.replace('op', 'wb'))) {
      return { correct: true, message: rt.feedbackMessage };
    }

    rt.stageAttempts[stage.id] = (rt.stageAttempts[stage.id] ?? 0) + 1;

    if (stage.requiredToolIds.includes(objectId)) {
      rt.correctToolPicks += 1;
      rt.demoActive = false;
      rt.feedbackKind = 'success';
      rt.feedbackMessage = `${stage.successFeedback} Next action: ${stage.userActionPrompt}`;
      this.emit();
      return { correct: true, message: rt.feedbackMessage };
    }

    rt.wrongToolAttempts += 1;
    rt.stageIncorrect[stage.id] = (rt.stageIncorrect[stage.id] ?? 0) + 1;
    rt.lastErrorFlashAt = Date.now();
    rt.demoActive = true;
    rt.feedbackKind = 'mistake_tool';
    rt.feedbackMessage = `${stage.mistakeToolFeedback} Reviewing 3D highlight & demonstration.`;
    this.emit();
    return { correct: false, message: rt.feedbackMessage };
  }

  public recordMistake(
    kind: 'wrong_target' | 'invalid_position',
    detailMessage?: string,
    opId: PracticalOpId = this.activeOpId,
  ): void {
    const cfg = getOperationConfig(opId);
    const rt = this.runtimes[opId];
    const stage = cfg.stages[rt.activeStageIndex] ?? cfg.stages[0];
    rt.stageAttempts[stage.id] = (rt.stageAttempts[stage.id] ?? 0) + 1;
    rt.stageIncorrect[stage.id] = (rt.stageIncorrect[stage.id] ?? 0) + 1;
    rt.lastErrorFlashAt = Date.now();
    rt.demoActive = true;

    if (kind === 'wrong_target') {
      rt.wrongTargetAttempts += 1;
      rt.feedbackKind = 'mistake_target';
      rt.feedbackMessage =
        detailMessage ?? `Incorrect target area. Focus on ${stage.targetAreaLabel}.`;
    } else {
      rt.invalidPositionAttempts += 1;
      rt.feedbackKind = 'mistake_position';
      rt.feedbackMessage = detailMessage ?? stage.mistakePositionFeedback;
    }
    this.emit();
  }

  public syncStageProgress(bundle: AllOpsSnapshotsBundle, shouldEmit = true): void {
    this.latestBundle = bundle;
    let changed = false;

    for (const opId of PRACTICAL_OP_ORDER) {
      const cfg = getOperationConfig(opId);
      const rt = this.runtimes[opId];
      const nextDone = evaluateCompletedStages(opId, bundle);

      const prevCount = rt.completedStageIds.length;
      const same =
        prevCount === nextDone.length &&
        nextDone.every((id) => rt.completedStageIds.includes(id));

      if (!same) {
        rt.completedStageIds = nextDone;
        changed = true;
      }

      // Advance active stage strictly to the first incomplete stage
      const firstIncompleteIdx = cfg.stages.findIndex((st) => !nextDone.includes(st.id));
      const nextIdx = firstIncompleteIdx === -1 ? cfg.stages.length - 1 : firstIncompleteIdx;
      if (nextIdx !== rt.activeStageIndex) {
        rt.activeStageIndex = nextIdx;
        changed = true;
      }

      if (nextDone.length > prevCount) {
        rt.demoActive = false;
        if (nextDone.length >= cfg.stages.length) {
          rt.feedbackKind = 'stage_complete';
          rt.feedbackMessage = `${cfg.code} complete! All ${cfg.stages.length} stages validated. Open Report to review performance.`;
        } else {
          const nextStage = cfg.stages[rt.activeStageIndex];
          rt.feedbackKind = 'stage_complete';
          rt.feedbackMessage = `Stage completed! Next — Stage ${nextStage.stageNumber}: ${nextStage.title}. ${nextStage.userActionPrompt}`;
        }
        changed = true;
      }
    }

    if (changed && shouldEmit) this.emit();
  }

  public buildReport(opId: PracticalOpId = this.activeOpId): PracticalAssessmentReport {
    const cfg = getOperationConfig(opId);
    const rt = this.runtimes[opId];
    const doneSet = new Set(rt.completedStageIds);
    const incorrectAttempts =
      rt.wrongToolAttempts + rt.wrongTargetAttempts + rt.invalidPositionAttempts;

    const totalToolActions = rt.correctToolPicks + rt.wrongToolAttempts;
    const toolSelectionAccuracyPct =
      totalToolActions === 0
        ? doneSet.size > 0
          ? 100
          : 0
        : Math.round((rt.correctToolPicks / totalToolActions) * 100);

    const totalInteractionActions = doneSet.size + rt.correctToolPicks + incorrectAttempts;
    const interactionAccuracyPct =
      totalInteractionActions === 0
        ? 0
        : Math.round(((doneSet.size + rt.correctToolPicks) / totalInteractionActions) * 100);

    let measurementAccuracyPct: number | null = null;
    if (opId === 'op02' && this.latestBundle.op02) {
      const recs = this.latestBundle.op02.records;
      if (recs.length > 0) {
        const passed = recs.filter((r) => r.status === 'pass').length;
        measurementAccuracyPct = Math.round((passed / recs.length) * 100);
      }
    } else if (opId === 'op05' && this.latestBundle.op05) {
      measurementAccuracyPct = Math.round(this.latestBundle.op05.totalScorePct);
    }

    const stages: StagePerformanceEntry[] = cfg.stages.map((st, idx) => {
      const attempts = rt.stageAttempts[st.id] ?? 0;
      const incorrect = rt.stageIncorrect[st.id] ?? 0;
      const demoCount = rt.stageDemos[st.id] ?? 0;
      let status: StageAssessmentStatus = 'Not attempted';
      if (doneSet.has(st.id)) status = 'Completed';
      else if (incorrect > 0) status = 'Incorrect';
      else if (attempts > 0 || (idx === rt.activeStageIndex && rt.safetyCleared)) {
        status = 'Incomplete';
      }
      return {
        stageId: st.id,
        stageNumber: st.stageNumber,
        title: st.title,
        status,
        attempts,
        incorrectAttempts: incorrect,
        demoCount,
      };
    });

    const completedStages = doneSet.size;
    const overallStatus: PracticalAssessmentReport['overallStatus'] =
      completedStages >= cfg.stages.length
        ? 'Completed'
        : incorrectAttempts > 0 && completedStages === 0
          ? 'Needs Correction'
          : completedStages > 0 || rt.safetyCleared || incorrectAttempts > 0
            ? 'In Progress'
            : 'Not Started';

    return {
      opId,
      opCode: cfg.code,
      title: cfg.title,
      totalStages: cfg.stages.length,
      completedStages,
      incorrectAttempts,
      toolSelectionAccuracyPct,
      interactionAccuracyPct,
      measurementAccuracyPct,
      workpieceResult:
        completedStages >= cfg.stages.length
          ? cfg.expectedOutcome
          : `${completedStages}/${cfg.stages.length} validated stages completed.`,
      overallStatus,
      stages,
    };
  }

  public getSnapshot(nowMs = Date.now()): VirtualInstructorSnapshot {
    const cfg = getOperationConfig(this.activeOpId);
    const rt = this.runtimes[this.activeOpId];
    const currentStage = cfg.stages[rt.activeStageIndex] ?? cfg.stages[0];
    return {
      activeOpId: this.activeOpId,
      opCode: cfg.code,
      opTitle: cfg.title,
      stationId: cfg.stationId,
      stationLabel: cfg.stationLabel,
      safetyCleared: rt.safetyCleared,
      checkedSafetyItems: [...rt.checkedSafetyItems],
      currentStage,
      currentStageIndex: rt.activeStageIndex,
      totalStages: cfg.stages.length,
      completedStagesCount: rt.completedStageIds.length,
      allStagesDone: rt.completedStageIds.length >= cfg.stages.length,
      demoActive: rt.demoActive,
      feedbackKind: rt.feedbackKind,
      feedbackMessage: rt.feedbackMessage,
      errorFlashActive: nowMs - rt.lastErrorFlashAt < 1800,
      report: this.buildReport(this.activeOpId),
    };
  }

  public resetOperation(opId: PracticalOpId = this.activeOpId): void {
    this.runtimes[opId] = createInitialRuntime(opId);
    this.emit();
  }

  public saveToStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(
        INSTRUCTOR_STORAGE_KEY,
        JSON.stringify({
          activeOpId: this.activeOpId,
          runtimes: this.runtimes,
        }),
      );
    } catch {
      // Ignore quota errors
    }
  }

  public loadFromStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(INSTRUCTOR_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      if (PRACTICAL_OP_ORDER.includes(data.activeOpId)) {
        this.activeOpId = data.activeOpId;
      }
      if (data.runtimes && typeof data.runtimes === 'object') {
        for (const opId of PRACTICAL_OP_ORDER) {
          const saved = data.runtimes[opId];
          if (saved && typeof saved === 'object') {
            this.runtimes[opId] = {
              ...createInitialRuntime(opId),
              ...saved,
              demoActive: false,
            };
          }
        }
      }
    } catch {
      // Ignore malformed storage
    }
  }
}
