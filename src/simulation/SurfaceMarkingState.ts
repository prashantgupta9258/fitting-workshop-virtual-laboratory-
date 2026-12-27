import { EXERCISE_WORKPIECE_SPEC, WorkpieceEdgeId } from '../config/operation01Config';
import {
  DYE_DRYING_DURATION_SEC,
  DYE_GRID_SIZE,
  DYE_READY_COVERAGE_PCT,
  evaluateMarkingStroke,
  getMarkingLineSpec,
  MARKING_TOLERANCE_CONFIG,
  MarkingLineId,
  MarkingPoint,
  MarkingStrokeRecord,
  OP03_STORAGE_KEY,
  REQUIRED_MARKING_LINES,
} from '../config/operation03Config';

export type Op03StepId =
  | 'setup_plate'
  | 'prepare_dye'
  | 'select_datum'
  | 'set_gauges'
  | 'scribe_lines'
  | 'complete';

export interface GaugeSettingState {
  heightMm: number;
  locked: boolean;
  onSurfacePlate: boolean;
  fineOffsetMm: number;
}

export interface Op03CorrectionEntry {
  lineId: MarkingLineId;
  reason: string;
  previousOffsetMm: number;
  timestamp: number;
}

export interface Op03Snapshot {
  workpieceId: string;
  step: Op03StepId;
  stepNumber: number;
  surfacePlateInspection: boolean;
  surfacePlateCleanliness: number;
  transferredToWb03: boolean;
  workpiecePosition: { x: number; y: number; z: number; rotYDeg: number } | null;
  workpieceStability: 'unplaced' | 'unstable' | 'placed' | 'verified';
  surfaceCleanliness: number;
  dyeGrid: number[];
  markingMediumApplied: boolean;
  markingMediumCoverage: number;
  dyeDryingProgress: number;
  markingMediumReady: boolean;
  datumEdge: WorkpieceEdgeId | null;
  datumConfirmed: boolean;
  heightGaugeSetting: GaugeSettingState;
  surfaceGaugeSetting: GaugeSettingState;
  referenceLine: MarkingStrokeRecord | null;
  parallelLines: MarkingStrokeRecord[];
  markingGeometry: MarkingStrokeRecord[];
  scriberPath: MarkingPoint[];
  activeTargetLineId: MarkingLineId;
  markingAccuracy: {
    completedCount: number;
    totalCount: number;
    maxDeviationMm: number;
    maxParallelDeg: number;
  };
  markingErrors: string[];
  correctionHistory: Op03CorrectionEntry[];
  surfaceMarkingComplete: boolean;
  transferredToWb04: boolean;
  instructorMessage: string;
  errorMessage: string | null;
  lastUpdatedAt: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function emptyDyeGrid(): number[] {
  return new Array(DYE_GRID_SIZE * DYE_GRID_SIZE).fill(0);
}

export class SurfaceMarkingState {
  public readonly workpieceId = EXERCISE_WORKPIECE_SPEC.canonicalId;

  private surfacePlateInspection = false;
  private surfacePlateCleanliness = 0;
  private transferredToWb03 = false;
  private workpiecePosition: { x: number; y: number; z: number; rotYDeg: number } | null = null;
  private workpieceStability: 'unplaced' | 'unstable' | 'placed' | 'verified' = 'unplaced';
  private surfaceCleanliness = 0;
  private dyeGrid: number[] = emptyDyeGrid();
  private dyeDryingProgress = 0;
  private datumEdge: WorkpieceEdgeId | null = null;
  private datumConfirmed = false;
  private heightGaugeSetting: GaugeSettingState = {
    heightMm: 0.0,
    locked: false,
    onSurfacePlate: true,
    fineOffsetMm: 0,
  };
  private surfaceGaugeSetting: GaugeSettingState = {
    heightMm: 0.0,
    locked: false,
    onSurfacePlate: true,
    fineOffsetMm: 0,
  };
  private markingGeometry: MarkingStrokeRecord[] = [];
  private scriberPath: MarkingPoint[] = [];
  private activeTargetLineId: MarkingLineId = 'reference_line';
  private markingErrors: string[] = [];
  private correctionHistory: Op03CorrectionEntry[] = [];
  private transferredToWb04 = false;
  private errorMessage: string | null = null;
  private lastUpdatedAt = 0;
  private listeners = new Set<(snap: Op03Snapshot) => void>();

  constructor(private enablePersistence = true) {
    if (this.enablePersistence) {
      this.loadFromStorage();
    }
  }

  public subscribe(listener: (snap: Op03Snapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.lastUpdatedAt = Date.now();
    if (this.enablePersistence) {
      this.saveToStorage();
    }
    const snap = this.getSnapshot();
    this.listeners.forEach((l) => l(snap));
  }

  private pushError(msg: string): void {
    this.errorMessage = msg;
    this.markingErrors = [msg, ...this.markingErrors.filter((e) => e !== msg)].slice(0, 6);
  }

  public inspectSurfacePlate(): void {
    if (!this.surfacePlateInspection) {
      this.surfacePlateInspection = true;
      this.errorMessage = null;
      this.emit();
    }
  }

  public applySurfacePlateCloth(motionAmount: number): { changed: boolean; cleanliness: number } {
    const inc = Math.max(0, motionAmount) * 100;
    if (inc <= 0.1) return { changed: false, cleanliness: this.surfacePlateCleanliness };
    const next = Math.min(100, Math.round(this.surfacePlateCleanliness + inc));
    const changed = next !== this.surfacePlateCleanliness;
    this.surfacePlateCleanliness = next;
    if (next >= 85) {
      this.surfacePlateInspection = true;
      this.errorMessage = null;
    }
    if (changed) this.emit();
    return { changed, cleanliness: next };
  }

  public recordWorkpiecePlacedOnPlate(params: {
    localPos: { x: number; y: number; z: number };
    rotYDeg: number;
    onSurfacePlate: boolean;
  }): { accepted: boolean; message: string } {
    const { localPos, rotYDeg, onSurfacePlate } = params;
    this.workpiecePosition = {
      x: Number(localPos.x.toFixed(3)),
      y: Number(localPos.y.toFixed(3)),
      z: Number(localPos.z.toFixed(3)),
      rotYDeg: Math.round(rotYDeg),
    };

    if (!onSurfacePlate) {
      this.workpieceStability = 'unstable';
      this.pushError('Workpiece is not seated flat on the cast-iron surface plate.');
      this.emit();
      return { accepted: false, message: this.errorMessage! };
    }

    this.transferredToWb03 = true;
    const plateDirty = this.surfacePlateCleanliness < 80;
    this.workpieceStability = plateDirty ? 'unstable' : 'placed';
    if (plateDirty) {
      this.pushError('Surface plate still has dust/oil. Wipe clean with the Cleaning Cloth.');
    } else {
      this.errorMessage = null;
    }
    this.emit();
    return {
      accepted: !plateDirty,
      message: plateDirty
        ? this.errorMessage!
        : 'Workpiece placed on the clean surface plate. Confirm seating stability.',
    };
  }

  public confirmWorkpieceStability(): { ok: boolean; message: string } {
    if (!this.transferredToWb03) {
      this.pushError('Transfer the prepared workpiece onto the Workbench 03 surface plate first.');
      this.emit();
      return { ok: false, message: this.errorMessage! };
    }
    if (this.surfacePlateCleanliness < 80) {
      this.workpieceStability = 'unstable';
      this.pushError('Clean the surface plate thoroughly with the Cleaning Cloth first.');
      this.emit();
      return { ok: false, message: this.errorMessage! };
    }
    this.workpieceStability = 'verified';
    this.errorMessage = null;
    this.emit();
    return { ok: true, message: 'Workpiece seated flat and stability verified on the surface plate!' };
  }

  public applyWorkpieceWipe(motionAmount: number): { changed: boolean; cleanliness: number } {
    const inc = Math.max(0, motionAmount) * 100;
    if (inc <= 0.1) return { changed: false, cleanliness: this.surfaceCleanliness };
    const next = Math.min(100, Math.round(this.surfaceCleanliness + inc));
    const changed = next !== this.surfaceCleanliness;
    this.surfaceCleanliness = next;
    if (next >= 80) this.errorMessage = null;
    if (changed) this.emit();
    return { changed, cleanliness: next };
  }

  public getMarkingMediumCoverage(): number {
    const sum = this.dyeGrid.reduce((acc, v) => acc + v, 0);
    return Math.round(sum / this.dyeGrid.length);
  }

  public applyMarkingMedium(u: number, v: number, motionAmount: number): {
    changed: boolean;
    coverage: number;
    blockedReason?: string;
  } {
    if (this.surfaceCleanliness < 80) {
      const msg = 'Wipe the workpiece surface clean with the Cleaning Cloth before applying marking dye.';
      this.pushError(msg);
      this.emit();
      return { changed: false, coverage: this.getMarkingMediumCoverage(), blockedReason: msg };
    }

    const col = Math.max(0, Math.min(DYE_GRID_SIZE - 1, Math.floor(u * DYE_GRID_SIZE)));
    const row = Math.max(0, Math.min(DYE_GRID_SIZE - 1, Math.floor(v * DYE_GRID_SIZE)));
    const delta = Math.max(8, Math.round(motionAmount * 210));
    let changed = false;

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const rr = row + dr;
        const cc = col + dc;
        if (rr < 0 || rr >= DYE_GRID_SIZE || cc < 0 || cc >= DYE_GRID_SIZE) continue;
        const idx = rr * DYE_GRID_SIZE + cc;
        const falloff = dr === 0 && dc === 0 ? 1 : Math.abs(dr) + Math.abs(dc) === 1 ? 0.52 : 0.25;
        const next = Math.min(100, Math.round(this.dyeGrid[idx] + delta * falloff));
        if (next !== this.dyeGrid[idx]) {
          this.dyeGrid[idx] = next;
          changed = true;
        }
      }
    }

    if (changed) {
      this.errorMessage = null;
      this.emit();
    }
    return { changed, coverage: this.getMarkingMediumCoverage() };
  }

  public advanceDyeDrying(dtSec: number): boolean {
    if (this.getMarkingMediumCoverage() < DYE_READY_COVERAGE_PCT) return false;
    if (this.dyeDryingProgress >= 100) return false;
    const prev = this.dyeDryingProgress;
    const next = Math.min(100, prev + (dtSec / DYE_DRYING_DURATION_SEC) * 100);
    this.dyeDryingProgress = Math.round(next * 10) / 10;
    if (Math.floor(prev / 10) !== Math.floor(this.dyeDryingProgress / 10) || this.dyeDryingProgress >= 100) {
      this.emit();
    }
    return this.dyeDryingProgress >= 100;
  }

  public selectDatumEdge(
    selectedEdge: WorkpieceEdgeId,
    expectedOp01Edge: WorkpieceEdgeId | null,
  ): { ok: boolean; message: string } {
    if (expectedOp01Edge && selectedEdge !== expectedOp01Edge) {
      this.datumEdge = selectedEdge;
      this.datumConfirmed = false;
      const msg = `Selected datum (${selectedEdge.toUpperCase()}) does not match Operation 01 reference (${expectedOp01Edge.toUpperCase()}).`;
      this.pushError(msg);
      this.emit();
      return { ok: false, message: msg };
    }

    this.datumEdge = selectedEdge;
    this.datumConfirmed = true;
    this.errorMessage = null;
    this.emit();
    return {
      ok: true,
      message: `Datum edge confirmed: ${selectedEdge.toUpperCase()}.`,
    };
  }

  public setHeightGaugeSetting(partial: Partial<GaugeSettingState>): void {
    const next: GaugeSettingState = {
      heightMm:
        partial.heightMm !== undefined
          ? Number(clamp(partial.heightMm, 0, 300).toFixed(2))
          : this.heightGaugeSetting.heightMm,
      locked: partial.locked !== undefined ? partial.locked : this.heightGaugeSetting.locked,
      onSurfacePlate:
        partial.onSurfacePlate !== undefined
          ? partial.onSurfacePlate
          : this.heightGaugeSetting.onSurfacePlate,
      fineOffsetMm:
        partial.fineOffsetMm !== undefined
          ? Number(clamp(partial.fineOffsetMm, -2, 2).toFixed(2))
          : this.heightGaugeSetting.fineOffsetMm,
    };

    if (
      this.heightGaugeSetting.locked &&
      partial.heightMm !== undefined &&
      partial.locked === undefined &&
      Math.abs(partial.heightMm - this.heightGaugeSetting.heightMm) > 0.001
    ) {
      this.pushError('Vernier Height Gauge carriage is locked. Unlock before adjusting height.');
      this.emit();
      return;
    }

    this.heightGaugeSetting = next;
    this.errorMessage = null;
    this.emit();
  }

  public setSurfaceGaugeSetting(partial: Partial<GaugeSettingState>): void {
    const next: GaugeSettingState = {
      heightMm:
        partial.heightMm !== undefined
          ? Number(clamp(partial.heightMm, 0, 230).toFixed(2))
          : this.surfaceGaugeSetting.heightMm,
      locked: partial.locked !== undefined ? partial.locked : this.surfaceGaugeSetting.locked,
      onSurfacePlate:
        partial.onSurfacePlate !== undefined
          ? partial.onSurfacePlate
          : this.surfaceGaugeSetting.onSurfacePlate,
      fineOffsetMm:
        partial.fineOffsetMm !== undefined
          ? Number(clamp(partial.fineOffsetMm, -2, 2).toFixed(2))
          : this.surfaceGaugeSetting.fineOffsetMm,
    };

    if (
      this.surfaceGaugeSetting.locked &&
      partial.heightMm !== undefined &&
      partial.locked === undefined &&
      Math.abs(partial.heightMm - this.surfaceGaugeSetting.heightMm) > 0.001
    ) {
      this.pushError('Surface Gauge clamp is locked. Unlock before adjusting spindle height.');
      this.emit();
      return;
    }

    this.surfaceGaugeSetting = next;
    this.errorMessage = null;
    this.emit();
  }

  public setActiveTargetLine(lineId: MarkingLineId): void {
    if (this.activeTargetLineId === lineId) return;
    this.activeTargetLineId = lineId;
    this.errorMessage = null;
    this.emit();
  }

  public canScribeWithTool(
    tool: 'scriber' | 'vernier_height_gauge' | 'surface_gauge',
    targetLineId: MarkingLineId,
  ): { ok: boolean; reason?: string } {
    if (!this.transferredToWb03) {
      return { ok: false, reason: 'Transfer the prepared workpiece onto the Workbench 03 surface plate first.' };
    }
    if (this.workpieceStability !== 'verified') {
      return { ok: false, reason: 'Verify workpiece stability on the clean surface plate first.' };
    }
    if (this.getMarkingMediumCoverage() < DYE_READY_COVERAGE_PCT) {
      return { ok: false, reason: `Marking medium coverage is only ${this.getMarkingMediumCoverage()}%. Cover missed areas first.` };
    }
    if (this.dyeDryingProgress < 100) {
      return { ok: false, reason: `Marking medium is still drying (${Math.round(this.dyeDryingProgress)}%).` };
    }
    if (!this.datumConfirmed || !this.datumEdge) {
      return { ok: false, reason: 'Select and confirm the correct datum edge from Operation 01 first.' };
    }

    const spec = getMarkingLineSpec(targetLineId);
    if (tool === 'vernier_height_gauge') {
      if (!this.heightGaugeSetting.onSurfacePlate) {
        return { ok: false, reason: 'Place the Vernier Height Gauge base flat on the surface plate first.' };
      }
      if (!this.heightGaugeSetting.locked) {
        return { ok: false, reason: 'Lock the Vernier Height Gauge carriage before scribing.' };
      }
      const totalH = this.heightGaugeSetting.heightMm + this.heightGaugeSetting.fineOffsetMm;
      if (Math.abs(totalH - spec.nominalOffsetMm) > MARKING_TOLERANCE_CONFIG.heightGaugeSettingTolMm) {
        return {
          ok: false,
          reason: `Height gauge is set to ${totalH.toFixed(2)} mm (required ${spec.nominalOffsetMm.toFixed(2)} mm).`,
        };
      }
    } else if (tool === 'surface_gauge') {
      if (!this.surfaceGaugeSetting.onSurfacePlate) {
        return { ok: false, reason: 'Place the Surface Gauge base flat on the surface plate first.' };
      }
      if (!this.surfaceGaugeSetting.locked) {
        return { ok: false, reason: 'Lock the Surface Gauge clamp before scribing.' };
      }
      const totalH = this.surfaceGaugeSetting.heightMm + this.surfaceGaugeSetting.fineOffsetMm;
      if (Math.abs(totalH - spec.nominalOffsetMm) > MARKING_TOLERANCE_CONFIG.surfaceGaugeSettingTolMm) {
        return {
          ok: false,
          reason: `Surface gauge is set to ${totalH.toFixed(2)} mm (required ${spec.nominalOffsetMm.toFixed(2)} mm).`,
        };
      }
    }
    return { ok: true };
  }

  public beginScriberStroke(
    tool: 'scriber' | 'vernier_height_gauge' | 'surface_gauge',
    startPoint: MarkingPoint,
    targetLineId: MarkingLineId = this.activeTargetLineId,
  ): { started: boolean; reason?: string } {
    const gate = this.canScribeWithTool(tool, targetLineId);
    if (!gate.ok) {
      this.pushError(gate.reason!);
      this.emit();
      return { started: false, reason: gate.reason };
    }
    this.activeTargetLineId = targetLineId;
    this.scriberPath = [{ u: startPoint.u, v: startPoint.v }];
    this.errorMessage = null;
    this.emit();
    return { started: true };
  }

  public appendScriberPoint(point: MarkingPoint): void {
    if (this.scriberPath.length === 0) return;
    const prev = this.scriberPath[this.scriberPath.length - 1];
    if (Math.hypot(point.u - prev.u, point.v - prev.v) < 0.012) return;
    this.scriberPath.push({ u: point.u, v: point.v });
    this.emit();
  }

  public finishScriberStroke(
    tool: 'scriber' | 'vernier_height_gauge' | 'surface_gauge',
    targetLineId: MarkingLineId = this.activeTargetLineId,
  ): { accepted: boolean; record?: MarkingStrokeRecord; message: string } {
    const pts = [...this.scriberPath];
    this.scriberPath = [];

    const gate = this.canScribeWithTool(tool, targetLineId);
    if (!gate.ok || !this.datumEdge) {
      const msg = gate.reason ?? 'Confirm the datum edge before scribing.';
      this.pushError(msg);
      this.emit();
      return { accepted: false, message: msg };
    }

    const spec = getMarkingLineSpec(targetLineId);
    const metrics = evaluateMarkingStroke(pts, this.datumEdge, spec);

    const record: MarkingStrokeRecord = {
      id: targetLineId,
      toolUsed: tool,
      points: pts,
      nominalOffsetMm: spec.nominalOffsetMm,
      actualOffsetMm: metrics.actualOffsetMm,
      deviationMm: metrics.deviationMm,
      parallelDeviationDeg: metrics.parallelDeviationDeg,
      spanFraction: metrics.spanFraction,
      outOfBounds: metrics.outOfBounds,
      interrupted: metrics.interrupted,
      status: metrics.passed ? 'pass' : 'retry',
      feedback: metrics.feedback,
      timestamp: Date.now(),
    };

    const existingIdx = this.markingGeometry.findIndex((r) => r.id === targetLineId);
    if (existingIdx >= 0) this.markingGeometry[existingIdx] = record;
    else this.markingGeometry.push(record);

    if (!metrics.passed) {
      this.pushError(metrics.feedback);
      this.correctionHistory.push({
        lineId: targetLineId,
        reason: metrics.feedback,
        previousOffsetMm: metrics.actualOffsetMm,
        timestamp: Date.now(),
      });
    } else {
      this.errorMessage = null;
      const nextLine = REQUIRED_MARKING_LINES.find(
        (l) => !this.markingGeometry.some((r) => r.id === l.id && r.status === 'pass'),
      );
      if (nextLine) this.activeTargetLineId = nextLine.id;
    }

    this.emit();
    return { accepted: metrics.passed, record, message: metrics.feedback };
  }

  public eraseLine(lineId: MarkingLineId): void {
    const existing = this.markingGeometry.find((r) => r.id === lineId);
    if (!existing) return;
    this.correctionHistory.push({
      lineId,
      reason: 'Player cleared line for re-marking.',
      previousOffsetMm: existing.actualOffsetMm,
      timestamp: Date.now(),
    });
    this.markingGeometry = this.markingGeometry.filter((r) => r.id !== lineId);
    this.activeTargetLineId = lineId;
    this.errorMessage = null;
    this.emit();
  }

  public markTransferredToWb04(): void {
    if (!this.isComplete()) return;
    if (!this.transferredToWb04) {
      this.transferredToWb04 = true;
      this.emit();
    }
  }

  public isComplete(): boolean {
    if (
      !this.transferredToWb03 ||
      this.workpieceStability !== 'verified' ||
      this.getMarkingMediumCoverage() < DYE_READY_COVERAGE_PCT ||
      this.dyeDryingProgress < 100 ||
      !this.datumConfirmed
    ) {
      return false;
    }
    return REQUIRED_MARKING_LINES.every((l) =>
      this.markingGeometry.some((r) => r.id === l.id && r.status === 'pass'),
    );
  }

  private hasPassedLine(id: MarkingLineId): boolean {
    return this.markingGeometry.some((r) => r.id === id && r.status === 'pass');
  }

  public getCurrentStep(): { step: Op03StepId; stepNumber: number } {
    if (this.isComplete()) return { step: 'complete', stepNumber: 5 };
    if (!this.transferredToWb03 || this.surfacePlateCleanliness < 80 || this.workpieceStability !== 'verified') {
      return { step: 'setup_plate', stepNumber: 1 };
    }
    if (
      this.surfaceCleanliness < 80 ||
      this.getMarkingMediumCoverage() < DYE_READY_COVERAGE_PCT ||
      this.dyeDryingProgress < 100
    ) {
      return { step: 'prepare_dye', stepNumber: 2 };
    }
    if (!this.datumConfirmed) return { step: 'select_datum', stepNumber: 3 };
    const needGaugeSet =
      !this.hasPassedLine('parallel_line_1') &&
      (!this.heightGaugeSetting.locked ||
        Math.abs(this.heightGaugeSetting.heightMm + this.heightGaugeSetting.fineOffsetMm - 25) >
          MARKING_TOLERANCE_CONFIG.heightGaugeSettingTolMm) &&
      this.hasPassedLine('reference_line');
    if (needGaugeSet) return { step: 'set_gauges', stepNumber: 4 };
    return { step: 'scribe_lines', stepNumber: 5 };
  }

  private buildInstructorMessage(step: Op03StepId): string {
    switch (step) {
      case 'setup_plate':
        if (this.surfacePlateCleanliness < 80) return 'Inspect and wipe the cast-iron Surface Plate clean with the Cleaning Cloth.';
        if (!this.transferredToWb03) return 'Carry the measured 100 × 60 × 8 mm workpiece from WB-02 onto the Surface Plate.';
        return 'Inspect the workpiece on the Surface Plate and confirm seating stability.';
      case 'prepare_dye':
        if (this.surfaceCleanliness < 80) return 'Wipe the workpiece top surface clean with the Cleaning Cloth (press K for Marking Pad).';
        if (this.getMarkingMediumCoverage() < DYE_READY_COVERAGE_PCT) return `Apply blue Marking Medium evenly across the workpiece (${this.getMarkingMediumCoverage()}%).`;
        return `Waiting for simulated layout dye to dry (${Math.round(this.dyeDryingProgress)}%)...`;
      case 'select_datum':
        return 'Select and confirm the datum edge matching your prepared Operation 01 reference edge.';
      case 'set_gauges':
        return 'Unlock, adjust the Vernier Height Gauge to 25.00 mm (or Surface Gauge to 45.00 mm), then lock it.';
      case 'scribe_lines': {
        const next = REQUIRED_MARKING_LINES.find((l) => !this.hasPassedLine(l.id));
        if (!next) return 'All marking lines verified!';
        return `Scribe ${next.label} at ${next.nominalOffsetMm.toFixed(1)} mm from datum (${next.recommendedTool.replace(/_/g, ' ')}).`;
      }
      case 'complete':
        return 'OPERATION 03 — SURFACE MARKING COMPLETED. Carry this workpiece to Workbench 04 for Layout & Punching.';
    }
  }

  public getSnapshot(): Op03Snapshot {
    const { step, stepNumber } = this.getCurrentStep();
    const coverage = this.getMarkingMediumCoverage();
    const passed = this.markingGeometry.filter((r) => r.status === 'pass');
    return {
      workpieceId: this.workpieceId,
      step,
      stepNumber,
      surfacePlateInspection: this.surfacePlateInspection,
      surfacePlateCleanliness: this.surfacePlateCleanliness,
      transferredToWb03: this.transferredToWb03,
      workpiecePosition: this.workpiecePosition ? { ...this.workpiecePosition } : null,
      workpieceStability: this.workpieceStability,
      surfaceCleanliness: this.surfaceCleanliness,
      dyeGrid: [...this.dyeGrid],
      markingMediumApplied: coverage >= 20,
      markingMediumCoverage: coverage,
      dyeDryingProgress: this.dyeDryingProgress,
      markingMediumReady: coverage >= DYE_READY_COVERAGE_PCT && this.dyeDryingProgress >= 100,
      datumEdge: this.datumEdge,
      datumConfirmed: this.datumConfirmed,
      heightGaugeSetting: { ...this.heightGaugeSetting },
      surfaceGaugeSetting: { ...this.surfaceGaugeSetting },
      referenceLine: this.markingGeometry.find((r) => r.id === 'reference_line') ?? null,
      parallelLines: this.markingGeometry.filter((r) => r.id !== 'reference_line'),
      markingGeometry: this.markingGeometry.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p })) })),
      scriberPath: this.scriberPath.map((p) => ({ ...p })),
      activeTargetLineId: this.activeTargetLineId,
      markingAccuracy: {
        completedCount: REQUIRED_MARKING_LINES.filter((l) => this.hasPassedLine(l.id)).length,
        totalCount: REQUIRED_MARKING_LINES.length,
        maxDeviationMm: Number(passed.reduce((m, r) => Math.max(m, Math.abs(r.deviationMm)), 0).toFixed(2)),
        maxParallelDeg: Number(passed.reduce((m, r) => Math.max(m, r.parallelDeviationDeg), 0).toFixed(2)),
      },
      markingErrors: [...this.markingErrors],
      correctionHistory: [...this.correctionHistory],
      surfaceMarkingComplete: this.isComplete(),
      transferredToWb04: this.transferredToWb04,
      instructorMessage: this.buildInstructorMessage(step),
      errorMessage: this.errorMessage,
      lastUpdatedAt: this.lastUpdatedAt,
    };
  }

  public saveToStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(
        OP03_STORAGE_KEY,
        JSON.stringify({
          surfacePlateInspection: this.surfacePlateInspection,
          surfacePlateCleanliness: this.surfacePlateCleanliness,
          transferredToWb03: this.transferredToWb03,
          workpiecePosition: this.workpiecePosition,
          workpieceStability: this.workpieceStability,
          surfaceCleanliness: this.surfaceCleanliness,
          dyeGrid: this.dyeGrid,
          dyeDryingProgress: this.dyeDryingProgress,
          datumEdge: this.datumEdge,
          datumConfirmed: this.datumConfirmed,
          heightGaugeSetting: this.heightGaugeSetting,
          surfaceGaugeSetting: this.surfaceGaugeSetting,
          markingGeometry: this.markingGeometry,
          activeTargetLineId: this.activeTargetLineId,
          markingErrors: this.markingErrors,
          correctionHistory: this.correctionHistory,
          transferredToWb04: this.transferredToWb04,
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }

  public loadFromStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(OP03_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      this.surfacePlateInspection = Boolean(data.surfacePlateInspection);
      if (typeof data.surfacePlateCleanliness === 'number') this.surfacePlateCleanliness = data.surfacePlateCleanliness;
      this.transferredToWb03 = Boolean(data.transferredToWb03);
      if (data.workpiecePosition) this.workpiecePosition = data.workpiecePosition;
      if (data.workpieceStability) this.workpieceStability = data.workpieceStability;
      if (typeof data.surfaceCleanliness === 'number') this.surfaceCleanliness = data.surfaceCleanliness;
      if (Array.isArray(data.dyeGrid) && data.dyeGrid.length === DYE_GRID_SIZE * DYE_GRID_SIZE) this.dyeGrid = data.dyeGrid;
      if (typeof data.dyeDryingProgress === 'number') this.dyeDryingProgress = data.dyeDryingProgress;
      if (data.datumEdge) this.datumEdge = data.datumEdge;
      this.datumConfirmed = Boolean(data.datumConfirmed);
      if (data.heightGaugeSetting) this.heightGaugeSetting = data.heightGaugeSetting;
      if (data.surfaceGaugeSetting) this.surfaceGaugeSetting = data.surfaceGaugeSetting;
      if (Array.isArray(data.markingGeometry)) this.markingGeometry = data.markingGeometry;
      if (data.activeTargetLineId) this.activeTargetLineId = data.activeTargetLineId;
      if (Array.isArray(data.markingErrors)) this.markingErrors = data.markingErrors;
      if (Array.isArray(data.correctionHistory)) this.correctionHistory = data.correctionHistory;
      this.transferredToWb04 = Boolean(data.transferredToWb04);
    } catch {
      // Ignore malformed storage
    }
  }

  public reset(): void {
    this.surfacePlateInspection = false;
    this.surfacePlateCleanliness = 0;
    this.transferredToWb03 = false;
    this.workpiecePosition = null;
    this.workpieceStability = 'unplaced';
    this.surfaceCleanliness = 0;
    this.dyeGrid = emptyDyeGrid();
    this.dyeDryingProgress = 0;
    this.datumEdge = null;
    this.datumConfirmed = false;
    this.heightGaugeSetting = { heightMm: 0, locked: false, onSurfacePlate: true, fineOffsetMm: 0 };
    this.surfaceGaugeSetting = { heightMm: 0, locked: false, onSurfacePlate: true, fineOffsetMm: 0 };
    this.markingGeometry = [];
    this.scriberPath = [];
    this.activeTargetLineId = 'reference_line';
    this.markingErrors = [];
    this.correctionHistory = [];
    this.transferredToWb04 = false;
    this.errorMessage = null;
    if (this.enablePersistence && typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(OP03_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    this.emit();
  }
}
