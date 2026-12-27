import { EXERCISE_WORKPIECE_SPEC } from '../config/operation01Config';
import {
  computePracticalGrade,
  evaluateToleranceCheck,
  FINAL_INSPECTION_CHECKS,
  INSPECTION_STAGES,
  InspectionCheckId,
  InspectionStageId,
  OP05_MIN_PASS_SCORE_PCT,
  OP05_STORAGE_KEY,
  OP05_TOLERANCE_CONFIG,
  ToleranceCheckResult,
  WB05_SPEC_NOMINALS,
} from '../config/operation05Config';
import { CentrePointId, REQUIRED_PERP_LINES } from '../config/operation04Config';
import { Op02Snapshot } from './MeasurementPracticalState';
import { Op03Snapshot } from './SurfaceMarkingState';
import { Op04Snapshot } from './GeometricalLayoutState';
import { Op01Snapshot } from './WorkpiecePreparationState';

export type OutsideCaliperFeature = 'length' | 'width' | 'thickness';

export type MarkingInspectId =
  | 'op03_base_8'
  | 'op03_line_25'
  | 'op03_line_45'
  | 'op04_perp_22'
  | 'op04_perp_78'
  | 'op04_angle_45';

export interface ToolAlignmentFeedback {
  status: 'good' | 'warn' | 'error';
  contactOk: boolean;
  alignedOk: boolean;
  message: string;
}

export interface InspectionResultRow {
  id: InspectionCheckId;
  title: string;
  weightPct: number;
  autoVerified: boolean;
  verifiedByStudent: boolean;
  measuredSummary: string;
  correctiveInstruction: string | null;
  earnedPct: number;
  passed: boolean;
}

export interface CentrePunchDetailRecord {
  centreId: CentrePointId;
  label: string;
  nominalXMm: number;
  nominalYMm: number;
  actualXMm: number | null;
  actualYMm: number | null;
  dxMm: number | null;
  dyMm: number | null;
  radialErrorMm: number | null;
  toleranceMm: number;
  struck: boolean;
  inspectedWithLoupe: boolean;
  verdict: 'pass' | 'rework' | null;
  status: 'PASS' | 'FAIL' | 'PENDING';
  correctiveInstruction: string | null;
}

export interface ToolReadingHistoryEntry {
  id: string;
  timestamp: number;
  station: string;
  tool: string;
  parameter: string;
  specifiedText: string;
  observedText: string;
  diffText: string;
  status: 'PASS' | 'FAIL' | 'REWORK' | 'INFO';
  note: string;
}

export interface OutsideCaliperRecord {
  feature: OutsideCaliperFeature;
  setOpeningMm: number;
  nominalMm: number;
  errorMm: number;
  passed: boolean;
  recordedAt: number;
}

export interface TrySquareCheckRecord {
  lineId: 'perp_line_1' | 'perp_line_2';
  measuredAngleDeg: number;
  deviationDeg: number;
  offsetErrorMm: number;
  passed: boolean;
  recordedAt: number;
}

export interface ProtractorCheckRecord {
  measuredAngleDeg: number;
  deviationDeg: number;
  passed: boolean;
  recordedAt: number;
}

export interface MagnifierPunchReview {
  centreId: CentrePointId;
  inspectedWithLoupe: boolean;
  verdict: 'pass' | 'rework' | null;
  deviationMm: number | null;
  actualXMm: number | null;
  actualYMm: number | null;
  recordedAt: number | null;
}

export interface MarkingLineReview {
  id: MarkingInspectId;
  label: string;
  inspectedWithLoupe: boolean;
  verdict: 'pass' | 'rework' | null;
  recordedAt: number | null;
}

export interface Op05StageStatus {
  id: InspectionStageId;
  order: number;
  shortLabel: string;
  title: string;
  complete: boolean;
}

export interface Op05Snapshot {
  workpieceId: string;
  transferredToWb05: boolean;
  setupConfirmed: boolean;
  activeStageId: InspectionStageId;
  stages: Op05StageStatus[];
  completedStagesCount: number;
  // Physical workpiece inspection orientation (syncs to 3D WB-05 mesh)
  workpieceRotationDeg: number;
  workpieceFlippedFace: 'top' | 'bottom';
  // Tool-specific physical contact & alignment states
  steelRuleAlign: {
    edgeContact: boolean;
    zeroOffsetMm: number;
    tiltDeg: number;
    alignedConfirmed: boolean;
    feedback: ToolAlignmentFeedback;
  };
  vernierJawAlign: {
    activeFeature: OutsideCaliperFeature;
    fixedJawOffsetMm: number;
    movableJawPosMm: number;
    locked: boolean;
    contactConfirmed: boolean;
    feedback: ToolAlignmentFeedback;
  };
  dimensionalChecks: {
    ruleLengthMm: number | null;
    ruleWidthMm: number | null;
    vernierLengthMm: number | null;
    vernierWidthMm: number | null;
    vernierThicknessMm: number | null;
    verified: boolean;
  };
  outsideCaliper: {
    openingMm: number;
    activeFeature: OutsideCaliperFeature;
    records: Partial<Record<OutsideCaliperFeature, OutsideCaliperRecord>>;
    feedback: ToolAlignmentFeedback;
    verified: boolean;
  };
  trySquareCheck: {
    seatedAgainstDatum: boolean;
    offsetXMm: number;
    bladeAngleDeg: number;
    records: Partial<Record<'perp_line_1' | 'perp_line_2', TrySquareCheckRecord>>;
    feedback: ToolAlignmentFeedback;
    verified: boolean;
  };
  protractorCheck: {
    seatedAgainstDatum: boolean;
    pivotOffsetMm: number;
    bladeAngleDeg: number;
    record: ProtractorCheckRecord | null;
    feedback: ToolAlignmentFeedback;
    verified: boolean;
  };
  magnifierInspection: {
    loupeXMm: number;
    loupeYMm: number;
    zoomLevel: number;
    reviews: Record<CentrePointId, MagnifierPunchReview>;
    lineReviews: Record<MarkingInspectId, MarkingLineReview>;
    feedback: ToolAlignmentFeedback;
    verified: boolean;
  };
  inspectionCameraActive: boolean;
  inspectionCameraZoom: number;
  // Tolerance & Actual vs Nominal Comparison
  toleranceChecks: ToleranceCheckResult[];
  tolerancePassCount: number;
  toleranceFailCount: number;
  tolerancePendingCount: number;
  // Detailed individual centre-punch position record (C1/C2/C3)
  punchDetailRecords: CentrePunchDetailRecord[];
  // Complete chronological historical record (WB-02 + WB-05 readings)
  readingHistory: ToolReadingHistoryEntry[];
  // Report & Strict Sign-off validation
  verifiedChecks: Record<InspectionCheckId, boolean>;
  studentSignOff: boolean;
  canSignOff: boolean;
  signOffBlockers: string[];
  minPassScorePct: number;
  rows: InspectionResultRow[];
  totalScorePct: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'INC';
  overallPassed: boolean;
  instructorMessage: string;
  lastUpdatedAt: number;
}

function getLatestOp02Reading(
  op02: Op02Snapshot | null,
  feature: 'length' | 'width' | 'thickness' | 'internal_slot' | 'pocket_depth',
  preferredInstrument?: string,
): number | null {
  if (!op02?.records?.length) return null;
  const matching = op02.records.filter(
    (r) => r.feature === feature && (!preferredInstrument || r.instrument === preferredInstrument),
  );
  if (matching.length > 0) return matching[matching.length - 1].correctedMm;
  const anyFeat = op02.records.filter((r) => r.feature === feature);
  if (anyFeat.length > 0) return anyFeat[anyFeat.length - 1].correctedMm;
  return null;
}

function createInitialPunchReviews(): Record<CentrePointId, MagnifierPunchReview> {
  return {
    centre_c1: { centreId: 'centre_c1', inspectedWithLoupe: false, verdict: null, deviationMm: null, actualXMm: null, actualYMm: null, recordedAt: null },
    centre_c2: { centreId: 'centre_c2', inspectedWithLoupe: false, verdict: null, deviationMm: null, actualXMm: null, actualYMm: null, recordedAt: null },
    centre_c3: { centreId: 'centre_c3', inspectedWithLoupe: false, verdict: null, deviationMm: null, actualXMm: null, actualYMm: null, recordedAt: null },
  };
}

export const MARKING_INSPECT_TARGETS: Array<{ id: MarkingInspectId; label: string; kind: 'h' | 'v' | 'd'; posMm: number }> = [
  { id: 'op03_base_8', label: 'Base 8 mm', kind: 'h', posMm: 52 },
  { id: 'op03_line_25', label: 'Line 25 mm', kind: 'h', posMm: 35 },
  { id: 'op03_line_45', label: 'Line 45 mm', kind: 'h', posMm: 15 },
  { id: 'op04_perp_22', label: 'Perp X=22', kind: 'v', posMm: 22 },
  { id: 'op04_perp_78', label: 'Perp X=78', kind: 'v', posMm: 78 },
  { id: 'op04_angle_45', label: 'Angle 45°', kind: 'd', posMm: 68 },
];

function createInitialLineReviews(): Record<MarkingInspectId, MarkingLineReview> {
  const out = {} as Record<MarkingInspectId, MarkingLineReview>;
  for (const t of MARKING_INSPECT_TARGETS) {
    out[t.id] = { id: t.id, label: t.label, inspectedWithLoupe: false, verdict: null, recordedAt: null };
  }
  return out;
}

export function evaluateSteelRuleAlignment(params: {
  edgeContact: boolean;
  zeroOffsetMm: number;
  tiltDeg: number;
}): ToolAlignmentFeedback {
  if (!params.edgeContact) {
    return {
      status: 'warn',
      contactOk: false,
      alignedOk: false,
      message: 'Steel Rule floating above workpiece. Enable edge contact against the reference datum.',
    };
  }
  const absZero = Math.abs(params.zeroOffsetMm);
  const absTilt = Math.abs(params.tiltDeg);
  if (absZero > 0.6) {
    return {
      status: 'error',
      contactOk: true,
      alignedOk: false,
      message: `Zero mark offset by ${params.zeroOffsetMm >= 0 ? '+' : ''}${params.zeroOffsetMm.toFixed(1)} mm from datum edge (align within ±0.6 mm).`,
    };
  }
  if (absTilt > 1.5) {
    return {
      status: 'error',
      contactOk: true,
      alignedOk: false,
      message: `Rule tilted by ${params.tiltDeg.toFixed(1)}° — align parallel to the reference edge (±1.5° max).`,
    };
  }
  return {
    status: 'good',
    contactOk: true,
    alignedOk: true,
    message: `Good contact & datum alignment (zero Δ ${absZero.toFixed(1)} mm, tilt ${absTilt.toFixed(1)}°). Ready to verify rule reading.`,
  };
}

export function evaluateVernierJawContact(params: {
  feature: OutsideCaliperFeature;
  fixedJawOffsetMm: number;
  movableJawPosMm: number;
}): ToolAlignmentFeedback {
  const nominalMm = EXERCISE_WORKPIECE_SPEC[`${params.feature}Mm` as 'lengthMm' | 'widthMm' | 'thicknessMm'];
  const absFixed = Math.abs(params.fixedJawOffsetMm);
  if (absFixed > 0.5) {
    return {
      status: 'warn',
      contactOk: false,
      alignedOk: false,
      message: `Fixed jaw off datum edge by ${params.fixedJawOffsetMm >= 0 ? '+' : ''}${params.fixedJawOffsetMm.toFixed(1)} mm — seat fixed jaw flush at 0.0 mm.`,
    };
  }
  const gapMm = Number((params.movableJawPosMm - nominalMm).toFixed(2));
  if (gapMm < -0.35) {
    return {
      status: 'error',
      contactOk: false,
      alignedOk: false,
      message: `Jaw interference (${Math.abs(gapMm).toFixed(2)} mm past face). Back off movable jaw gently.`,
    };
  }
  if (gapMm > 0.45) {
    return {
      status: 'warn',
      contactOk: false,
      alignedOk: true,
      message: `Movable jaw ${gapMm.toFixed(2)} mm clear of workpiece face — slide inward for light contact.`,
    };
  }
  return {
    status: 'good',
    contactOk: true,
    alignedOk: true,
    message: `Two-point jaw contact verified on ${params.feature} (${params.movableJawPosMm.toFixed(2)} mm). Lock & log reading.`,
  };
}

export function evaluateTrySquareAlignment(params: {
  seated: boolean;
  offsetXMm: number;
  bladeAngleDeg: number;
}): ToolAlignmentFeedback {
  if (!params.seated) {
    return {
      status: 'warn',
      contactOk: false,
      alignedOk: false,
      message: 'Try Square stock not seated against datum edge — push firmly onto the bottom reference face.',
    };
  }
  const d1 = Math.abs(params.offsetXMm - REQUIRED_PERP_LINES[0].xMm);
  const d2 = Math.abs(params.offsetXMm - REQUIRED_PERP_LINES[1].xMm);
  const minLineDist = Math.min(d1, d2);
  const targetLabel = d1 <= d2 ? 'X=22 mm' : 'X=78 mm';
  if (minLineDist > 2.2) {
    return {
      status: 'warn',
      contactOk: true,
      alignedOk: false,
      message: `Slide Try Square blade to ${targetLabel} (currently ${minLineDist.toFixed(1)} mm away).`,
    };
  }
  const angleErr = Math.abs(params.bladeAngleDeg - 90.0);
  if (angleErr > OP05_TOLERANCE_CONFIG.squarenessTolDeg) {
    return {
      status: 'error',
      contactOk: true,
      alignedOk: false,
      message: `Light gap detected at ${targetLabel}: blade ${angleErr.toFixed(1)}° out of square (tol ±${OP05_TOLERANCE_CONFIG.squarenessTolDeg}°).`,
    };
  }
  return {
    status: 'good',
    contactOk: true,
    alignedOk: true,
    message: `Square stock seated & blade aligned with ${targetLabel} (Δ ${angleErr.toFixed(1)}°). No visible light gap.`,
  };
}

export function evaluateProtractorAlignment(params: {
  seated: boolean;
  pivotOffsetMm: number;
  bladeAngleDeg: number;
  targetAngleDeg: number;
}): ToolAlignmentFeedback {
  if (!params.seated) {
    return {
      status: 'warn',
      contactOk: false,
      alignedOk: false,
      message: 'Protractor stock not seated flat against datum edge.',
    };
  }
  if (Math.abs(params.pivotOffsetMm) > 2.0) {
    return {
      status: 'warn',
      contactOk: true,
      alignedOk: false,
      message: `Pivot origin shifted by ${params.pivotOffsetMm.toFixed(1)} mm from (56, 52) — align within ±2.0 mm.`,
    };
  }
  const err = Math.abs(params.bladeAngleDeg - params.targetAngleDeg);
  if (err > OP05_TOLERANCE_CONFIG.protractorAngleTolDeg) {
    return {
      status: 'error',
      contactOk: true,
      alignedOk: false,
      message: `Blade angle ${params.bladeAngleDeg.toFixed(1)}° deviates ${err.toFixed(1)}° from scribed ${params.targetAngleDeg.toFixed(1)}° line.`,
    };
  }
  return {
    status: 'good',
    contactOk: true,
    alignedOk: true,
    message: `Protractor blade flush along ${targetAngleDegLabel(params.targetAngleDeg)} line (Δ ${err.toFixed(1)}°). Ready to log.`,
  };
}

function targetAngleDegLabel(deg: number): string {
  return `${deg.toFixed(1)}°`;
}

export class FinalInspectionState {
  public readonly workpieceId = EXERCISE_WORKPIECE_SPEC.canonicalId;

  private transferredToWb05 = false;
  private setupConfirmed = false;
  private activeStageId: InspectionStageId = 'stage_1_setup';

  // Physical orientation on Workbench 05
  private workpieceRotationDeg = 0;
  private workpieceFlippedFace: 'top' | 'bottom' = 'top';

  // Steel Rule physical alignment
  private ruleEdgeContact = false;
  private ruleZeroOffsetMm = 2.0;
  private ruleTiltDeg = 2.2;

  // Vernier Caliper jaw positioning
  private vernierFeature: OutsideCaliperFeature = 'length';
  private vernierFixedJawOffsetMm = 1.5;
  private vernierMovableJawPosMm = 104.0;
  private vernierLocked = false;

  private ruleLengthMm: number | null = null;
  private ruleWidthMm: number | null = null;
  private vernierLengthMm: number | null = null;
  private vernierWidthMm: number | null = null;
  private vernierThicknessMm: number | null = null;

  private outsideOpeningMm = 60.0;
  private outsideActiveFeature: OutsideCaliperFeature = 'length';
  private outsideRecords: Partial<Record<OutsideCaliperFeature, OutsideCaliperRecord>> = {};

  private trySqSeated = false;
  private trySqOffsetXMm = 22.0;
  private trySqBladeAngleDeg = 90.0;
  private trySqRecords: Partial<Record<'perp_line_1' | 'perp_line_2', TrySquareCheckRecord>> = {};

  private protSeated = false;
  private protPivotOffsetMm = 0.0;
  private protBladeAngleDeg = 45.0;
  private protRecord: ProtractorCheckRecord | null = null;

  private loupeXMm = 50.0;
  private loupeYMm = 30.0;
  private loupeZoom = 3.5;
  private punchReviews: Record<CentrePointId, MagnifierPunchReview> = createInitialPunchReviews();
  private lineReviews: Record<MarkingInspectId, MarkingLineReview> = createInitialLineReviews();

  private inspectionCameraActive = false;
  private inspectionCameraZoom = OP05_TOLERANCE_CONFIG.defaultInspectionZoom;

  private verifiedChecks: Record<InspectionCheckId, boolean> = {
    surface_datum: false,
    dimensions_op02: false,
    surface_marking_op03: false,
    geometry_layout_op04: false,
    centre_punch_op04: false,
  };
  private readingHistory: ToolReadingHistoryEntry[] = [];
  private studentSignOff = false;
  private lastUpdatedAt = 0;
  private listeners = new Set<() => void>();

  private appendHistory(entry: Omit<ToolReadingHistoryEntry, 'id' | 'timestamp'>): void {
    const record: ToolReadingHistoryEntry = {
      ...entry,
      id: `wb05_${Date.now()}_${this.readingHistory.length}`,
      timestamp: Date.now(),
    };
    this.readingHistory = [record, ...this.readingHistory].slice(0, 60);
  }

  constructor(private enablePersistence = true) {
    if (this.enablePersistence) this.loadFromStorage();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.lastUpdatedAt = Date.now();
    if (this.enablePersistence) this.saveToStorage();
    this.listeners.forEach((l) => l());
  }

  public markTransferredToWb05(): void {
    if (!this.transferredToWb05) {
      this.transferredToWb05 = true;
      this.emit();
    }
  }

  public confirmSetup(): void {
    this.transferredToWb05 = true;
    this.setupConfirmed = true;
    this.activeStageId = 'stage_2_dimensional';
    this.emit();
  }

  public setActiveStage(stageId: InspectionStageId): void {
    this.activeStageId = stageId;
    this.emit();
  }

  public rotateWorkpiece(deltaDeg: number): void {
    this.workpieceRotationDeg = ((this.workpieceRotationDeg + deltaDeg) % 360 + 360) % 360;
    this.emit();
  }

  public flipWorkpieceFace(): void {
    this.workpieceFlippedFace = this.workpieceFlippedFace === 'top' ? 'bottom' : 'top';
    this.emit();
  }

  public setSteelRuleAlign(partial: { edgeContact?: boolean; zeroOffsetMm?: number; tiltDeg?: number }): void {
    if (partial.edgeContact !== undefined) this.ruleEdgeContact = partial.edgeContact;
    if (partial.zeroOffsetMm !== undefined) this.ruleZeroOffsetMm = Math.max(-8, Math.min(8, Number(partial.zeroOffsetMm.toFixed(1))));
    if (partial.tiltDeg !== undefined) this.ruleTiltDeg = Math.max(-6, Math.min(6, Number(partial.tiltDeg.toFixed(1))));
    this.emit();
  }

  public setVernierJawAlign(partial: {
    activeFeature?: OutsideCaliperFeature;
    fixedJawOffsetMm?: number;
    movableJawPosMm?: number;
    locked?: boolean;
  }): void {
    if (partial.activeFeature !== undefined) {
      this.vernierFeature = partial.activeFeature;
    }
    if (partial.fixedJawOffsetMm !== undefined && !this.vernierLocked) {
      this.vernierFixedJawOffsetMm = Math.max(-10, Math.min(10, Number(partial.fixedJawOffsetMm.toFixed(1))));
    }
    if (partial.movableJawPosMm !== undefined && !this.vernierLocked) {
      this.vernierMovableJawPosMm = Math.max(0, Math.min(125, Number(partial.movableJawPosMm.toFixed(2))));
    }
    if (partial.locked !== undefined) {
      this.vernierLocked = partial.locked;
    }
    this.emit();
  }

  public setInspectionCamera(active: boolean, zoom?: number): void {
    this.inspectionCameraActive = active;
    if (zoom !== undefined) {
      this.inspectionCameraZoom = Math.max(
        OP05_TOLERANCE_CONFIG.minInspectionZoom,
        Math.min(OP05_TOLERANCE_CONFIG.maxInspectionZoom, Number(zoom.toFixed(2))),
      );
    }
    this.emit();
  }

  public recordDimensionalCheck(params: {
    ruleLengthMm?: number;
    ruleWidthMm?: number;
    vernierLengthMm?: number;
    vernierWidthMm?: number;
    vernierThicknessMm?: number;
  }): { accepted: boolean; message: string } {
    const ruleFb = evaluateSteelRuleAlignment({
      edgeContact: this.ruleEdgeContact,
      zeroOffsetMm: this.ruleZeroOffsetMm,
      tiltDeg: this.ruleTiltDeg,
    });
    if (!ruleFb.contactOk || !ruleFb.alignedOk) {
      return { accepted: false, message: `Rule alignment required: ${ruleFb.message}` };
    }
    if (params.ruleLengthMm !== undefined) this.ruleLengthMm = Number(params.ruleLengthMm.toFixed(2));
    if (params.ruleWidthMm !== undefined) this.ruleWidthMm = Number(params.ruleWidthMm.toFixed(2));
    if (params.vernierLengthMm !== undefined) this.vernierLengthMm = Number(params.vernierLengthMm.toFixed(2));
    if (params.vernierWidthMm !== undefined) this.vernierWidthMm = Number(params.vernierWidthMm.toFixed(2));
    if (params.vernierThicknessMm !== undefined) this.vernierThicknessMm = Number(params.vernierThicknessMm.toFixed(2));
    if (this.ruleLengthMm !== null) {
      const diff = this.ruleLengthMm - WB05_SPEC_NOMINALS.lengthMm;
      this.appendHistory({
        station: 'WB-05',
        tool: 'Steel Rule',
        parameter: 'Length',
        specifiedText: `${WB05_SPEC_NOMINALS.lengthMm.toFixed(1)} mm`,
        observedText: `${this.ruleLengthMm.toFixed(2)} mm`,
        diffText: `${diff >= 0 ? '+' : ''}${diff.toFixed(2)} mm`,
        status: Math.abs(diff) <= OP05_TOLERANCE_CONFIG.ruleLengthTolMm ? 'PASS' : 'FAIL',
        note: 'Edge-aligned & verified',
      });
    }
    if (this.ruleWidthMm !== null) {
      const diff = this.ruleWidthMm - WB05_SPEC_NOMINALS.widthMm;
      this.appendHistory({
        station: 'WB-05',
        tool: 'Steel Rule',
        parameter: 'Width',
        specifiedText: `${WB05_SPEC_NOMINALS.widthMm.toFixed(1)} mm`,
        observedText: `${this.ruleWidthMm.toFixed(2)} mm`,
        diffText: `${diff >= 0 ? '+' : ''}${diff.toFixed(2)} mm`,
        status: Math.abs(diff) <= OP05_TOLERANCE_CONFIG.ruleWidthTolMm ? 'PASS' : 'FAIL',
        note: 'Edge-aligned & verified',
      });
    }
    if (this.vernierLengthMm !== null) {
      const diff = this.vernierLengthMm - WB05_SPEC_NOMINALS.lengthMm;
      this.appendHistory({
        station: 'WB-05',
        tool: 'Vernier Caliper',
        parameter: 'Length',
        specifiedText: `${WB05_SPEC_NOMINALS.lengthMm.toFixed(2)} mm`,
        observedText: `${this.vernierLengthMm.toFixed(2)} mm`,
        diffText: `${diff >= 0 ? '+' : ''}${diff.toFixed(2)} mm`,
        status: Math.abs(diff) <= OP05_TOLERANCE_CONFIG.vernierLengthTolMm ? 'PASS' : 'FAIL',
        note: 'Two-point jaw contact',
      });
    }
    if (this.vernierWidthMm !== null) {
      const diff = this.vernierWidthMm - WB05_SPEC_NOMINALS.widthMm;
      this.appendHistory({
        station: 'WB-05',
        tool: 'Vernier Caliper',
        parameter: 'Width',
        specifiedText: `${WB05_SPEC_NOMINALS.widthMm.toFixed(2)} mm`,
        observedText: `${this.vernierWidthMm.toFixed(2)} mm`,
        diffText: `${diff >= 0 ? '+' : ''}${diff.toFixed(2)} mm`,
        status: Math.abs(diff) <= OP05_TOLERANCE_CONFIG.vernierWidthTolMm ? 'PASS' : 'FAIL',
        note: 'Re-verification log',
      });
    }
    if (this.vernierThicknessMm !== null) {
      const diff = this.vernierThicknessMm - WB05_SPEC_NOMINALS.thicknessMm;
      this.appendHistory({
        station: 'WB-05',
        tool: 'Vernier Caliper',
        parameter: 'Thickness',
        specifiedText: `${WB05_SPEC_NOMINALS.thicknessMm.toFixed(2)} mm`,
        observedText: `${this.vernierThicknessMm.toFixed(2)} mm`,
        diffText: `${diff >= 0 ? '+' : ''}${diff.toFixed(2)} mm`,
        status: Math.abs(diff) <= OP05_TOLERANCE_CONFIG.vernierThicknessTolMm ? 'PASS' : 'FAIL',
        note: 'Re-verification log',
      });
    }
    this.emit();
    return { accepted: true, message: 'Steel Rule & Vernier readings logged after physical contact & alignment verification.' };
  }

  public setOutsideCaliper(partial: { openingMm?: number; activeFeature?: OutsideCaliperFeature }): void {
    if (partial.openingMm !== undefined) {
      this.outsideOpeningMm = Math.max(0, Math.min(130, Number(partial.openingMm.toFixed(2))));
    }
    if (partial.activeFeature !== undefined) {
      this.outsideActiveFeature = partial.activeFeature;
    }
    this.emit();
  }

  public recordOutsideCaliperCheck(feature: OutsideCaliperFeature): {
    accepted: boolean;
    message: string;
    record: OutsideCaliperRecord;
  } {
    const nominalMm = EXERCISE_WORKPIECE_SPEC[`${feature}Mm` as 'lengthMm' | 'widthMm' | 'thicknessMm'];
    const errorMm = Number((this.outsideOpeningMm - nominalMm).toFixed(2));
    const passed = Math.abs(errorMm) <= OP05_TOLERANCE_CONFIG.outsideCaliperTolMm + 1e-6;
    const record: OutsideCaliperRecord = {
      feature,
      setOpeningMm: this.outsideOpeningMm,
      nominalMm,
      errorMm,
      passed,
      recordedAt: Date.now(),
    };
    this.outsideRecords = { ...this.outsideRecords, [feature]: record };
    this.appendHistory({
      station: 'WB-05',
      tool: 'Outside Caliper',
      parameter: feature.charAt(0).toUpperCase() + feature.slice(1),
      specifiedText: `${nominalMm.toFixed(2)} mm`,
      observedText: `${this.outsideOpeningMm.toFixed(2)} mm`,
      diffText: `${errorMm >= 0 ? '+' : ''}${errorMm.toFixed(2)} mm`,
      status: passed ? 'PASS' : 'FAIL',
      note: `Tol ±${OP05_TOLERANCE_CONFIG.outsideCaliperTolMm} mm`,
    });
    this.emit();
    return {
      accepted: passed,
      record,
      message: passed
        ? `Outside Caliper ${feature}: ${this.outsideOpeningMm.toFixed(2)} mm (Δ ${errorMm >= 0 ? '+' : ''}${errorMm.toFixed(2)} mm) — PASS.`
        : `Outside Caliper ${feature}: ${this.outsideOpeningMm.toFixed(2)} mm exceeds ±${OP05_TOLERANCE_CONFIG.outsideCaliperTolMm} mm tolerance (nominal ${nominalMm.toFixed(2)} mm).`,
    };
  }

  public setTrySquareCheck(partial: {
    seatedAgainstDatum?: boolean;
    offsetXMm?: number;
    bladeAngleDeg?: number;
  }): void {
    if (partial.seatedAgainstDatum !== undefined) this.trySqSeated = partial.seatedAgainstDatum;
    if (partial.offsetXMm !== undefined) this.trySqOffsetXMm = Math.max(0, Math.min(100, Number(partial.offsetXMm.toFixed(1))));
    if (partial.bladeAngleDeg !== undefined) this.trySqBladeAngleDeg = Math.max(80, Math.min(100, Number(partial.bladeAngleDeg.toFixed(1))));
    this.emit();
  }

  public recordTrySquareVerification(
    lineId: 'perp_line_1' | 'perp_line_2',
    op04: Op04Snapshot | null,
  ): { accepted: boolean; message: string } {
    if (!this.trySqSeated) {
      return { accepted: false, message: 'Seat the Try Square stock firmly against the datum edge first.' };
    }
    const targetX = lineId === 'perp_line_1' ? REQUIRED_PERP_LINES[0].xMm : REQUIRED_PERP_LINES[1].xMm;
    const offsetErrorMm = Number(Math.abs(this.trySqOffsetXMm - targetX).toFixed(2));
    if (offsetErrorMm > 2.2) {
      return {
        accepted: false,
        message: `Slide the Try Square blade to X=${targetX} mm first (currently ${offsetErrorMm.toFixed(1)} mm off target).`,
      };
    }
    const op04Rec = op04?.perpendicularLines.find((l) => l.id === lineId);
    const scribedDevDeg = op04Rec ? op04Rec.angleDeviationDeg : 0;
    const bladeDevDeg = Math.abs(this.trySqBladeAngleDeg - 90.0);
    const totalDevDeg = Number((bladeDevDeg + scribedDevDeg).toFixed(2));
    const measuredAngleDeg = Number((90.0 - scribedDevDeg + (this.trySqBladeAngleDeg - 90.0)).toFixed(2));
    const passed = totalDevDeg <= OP05_TOLERANCE_CONFIG.squarenessTolDeg;

    this.trySqRecords = {
      ...this.trySqRecords,
      [lineId]: {
        lineId,
        measuredAngleDeg,
        deviationDeg: totalDevDeg,
        offsetErrorMm,
        passed,
        recordedAt: Date.now(),
      },
    };
    this.appendHistory({
      station: 'WB-05',
      tool: 'Try Square (90°)',
      parameter: `Perp X=${targetX} mm`,
      specifiedText: '90.0°',
      observedText: `${measuredAngleDeg.toFixed(1)}°`,
      diffText: `${totalDevDeg.toFixed(2)}°`,
      status: passed ? 'PASS' : 'FAIL',
      note: `Offset Δ ${offsetErrorMm.toFixed(1)} mm`,
    });
    this.emit();
    return {
      accepted: passed,
      message: passed
        ? `Try Square verified X=${targetX} mm: ${measuredAngleDeg.toFixed(1)}° (Δ ${totalDevDeg.toFixed(2)}°) — PASS.`
        : `Squareness error ${totalDevDeg.toFixed(2)}° exceeds ±${OP05_TOLERANCE_CONFIG.squarenessTolDeg}° tolerance.`,
    };
  }

  public setProtractorCheck(partial: {
    seatedAgainstDatum?: boolean;
    pivotOffsetMm?: number;
    bladeAngleDeg?: number;
  }): void {
    if (partial.seatedAgainstDatum !== undefined) this.protSeated = partial.seatedAgainstDatum;
    if (partial.pivotOffsetMm !== undefined) this.protPivotOffsetMm = Math.max(-8, Math.min(8, Number(partial.pivotOffsetMm.toFixed(1))));
    if (partial.bladeAngleDeg !== undefined) {
      this.protBladeAngleDeg = Math.max(0, Math.min(180, Number(partial.bladeAngleDeg.toFixed(1))));
    }
    this.emit();
  }

  public recordProtractorVerification(op04: Op04Snapshot | null): { accepted: boolean; message: string } {
    const op04Ang = op04?.angularLines[0];
    const targetDeg = op04Ang ? op04Ang.actualAngleDeg : WB05_SPEC_NOMINALS.angularLine.angleDeg;
    const fb = evaluateProtractorAlignment({
      seated: this.protSeated,
      pivotOffsetMm: this.protPivotOffsetMm,
      bladeAngleDeg: this.protBladeAngleDeg,
      targetAngleDeg: targetDeg,
    });
    if (!fb.contactOk || Math.abs(this.protPivotOffsetMm) > 2.0) {
      return { accepted: false, message: fb.message };
    }
    const devFromNominal = Number(Math.abs(this.protBladeAngleDeg - WB05_SPEC_NOMINALS.angularLine.angleDeg).toFixed(2));
    const bladeMatchError = Number(Math.abs(this.protBladeAngleDeg - targetDeg).toFixed(2));
    const totalError = Number(Math.max(devFromNominal, bladeMatchError).toFixed(2));
    const passed = totalError <= OP05_TOLERANCE_CONFIG.protractorAngleTolDeg;

    this.protRecord = {
      measuredAngleDeg: this.protBladeAngleDeg,
      deviationDeg: totalError,
      passed,
      recordedAt: Date.now(),
    };
    this.appendHistory({
      station: 'WB-05',
      tool: 'Bevel Protractor',
      parameter: 'Angular Line (45°)',
      specifiedText: '45.0°',
      observedText: `${this.protBladeAngleDeg.toFixed(1)}°`,
      diffText: `${totalError.toFixed(2)}°`,
      status: passed ? 'PASS' : 'FAIL',
      note: `Pivot Δ ${this.protPivotOffsetMm.toFixed(1)} mm`,
    });
    this.emit();
    return {
      accepted: passed,
      message: passed
        ? `Protractor verified angular line: ${this.protBladeAngleDeg.toFixed(1)}° (Δ ${totalError.toFixed(2)}°) — PASS.`
        : `Protractor reading ${this.protBladeAngleDeg.toFixed(1)}° deviates by ${totalError.toFixed(2)}° (limit ±${OP05_TOLERANCE_CONFIG.protractorAngleTolDeg}°).`,
    };
  }

  public moveMagnifierLoupe(xMm: number, yMm: number, op04?: Op04Snapshot | null): void {
    this.loupeXMm = Math.max(0, Math.min(100, Number(xMm.toFixed(1))));
    this.loupeYMm = Math.max(0, Math.min(60, Number(yMm.toFixed(1))));

    // Mark any centre point viewed closely under the loupe lens
    for (const spec of WB05_SPEC_NOMINALS.centres) {
      const dist = Math.hypot(this.loupeXMm - spec.coord.xMm, this.loupeYMm - spec.coord.yMm);
      if (dist <= 9.0) {
        const punchRec = op04?.punchIndentations.find((p) => p.centreId === spec.id && p.valid);
        this.punchReviews[spec.id] = {
          ...this.punchReviews[spec.id],
          inspectedWithLoupe: true,
          deviationMm: punchRec ? punchRec.deviationMm : this.punchReviews[spec.id].deviationMm,
          actualXMm: punchRec ? punchRec.actualCoordMm.xMm : null,
          actualYMm: punchRec ? punchRec.actualCoordMm.yMm : null,
        };
      }
    }

    // Mark any marking line passing under the loupe lens
    for (const lt of MARKING_INSPECT_TARGETS) {
      const near =
        lt.kind === 'h'
          ? Math.abs(this.loupeYMm - lt.posMm) <= 6.5
          : lt.kind === 'v'
            ? Math.abs(this.loupeXMm - lt.posMm) <= 6.5
            : Math.abs(this.loupeXMm - (56 + (52 - this.loupeYMm))) <= 8.0 && this.loupeYMm <= 54;
      if (near) {
        this.lineReviews[lt.id] = {
          ...this.lineReviews[lt.id],
          inspectedWithLoupe: true,
        };
      }
    }
    this.emit();
  }

  public recordMagnifierLineVerdict(id: MarkingInspectId, verdict: 'pass' | 'rework'): { accepted: boolean; message: string } {
    const rev = this.lineReviews[id];
    if (!rev.inspectedWithLoupe) {
      return { accepted: false, message: `Move the 3.5× magnifying loupe over ${rev.label} before logging its verdict.` };
    }
    this.lineReviews = {
      ...this.lineReviews,
      [id]: { ...rev, verdict, recordedAt: Date.now() },
    };
    this.appendHistory({
      station: 'WB-05',
      tool: 'Magnifier (3.5×)',
      parameter: rev.label,
      specifiedText: 'Clear & sharp',
      observedText: verdict === 'pass' ? 'Verified clear' : 'Needs rework',
      diffText: 'Visual',
      status: verdict === 'pass' ? 'PASS' : 'REWORK',
      note: 'Marking line loupe check',
    });
    this.emit();
    return { accepted: true, message: `Magnified line check logged for ${rev.label}: ${verdict.toUpperCase()}.` };
  }

  public recordMagnifierPunchVerdict(
    centreId: CentrePointId,
    verdict: 'pass' | 'rework',
    op04: Op04Snapshot | null,
  ): { accepted: boolean; message: string } {
    const existing = this.punchReviews[centreId];
    if (!existing.inspectedWithLoupe) {
      return {
        accepted: false,
        message: 'Drag the 3.5× magnifying loupe over this centre point before logging an inspection verdict.',
      };
    }
    const punchRec = op04?.punchIndentations.find((p) => p.centreId === centreId && p.valid);
    this.punchReviews = {
      ...this.punchReviews,
      [centreId]: {
        centreId,
        inspectedWithLoupe: true,
        verdict,
        deviationMm: punchRec ? punchRec.deviationMm : null,
        actualXMm: punchRec ? punchRec.actualCoordMm.xMm : null,
        actualYMm: punchRec ? punchRec.actualCoordMm.yMm : null,
        recordedAt: Date.now(),
      },
    };
    const label = centreId === 'centre_c1' ? 'C1' : centreId === 'centre_c2' ? 'C2' : 'C3';
    this.appendHistory({
      station: 'WB-05',
      tool: 'Magnifier (3.5×)',
      parameter: `Punch ${label}`,
      specifiedText: `Tol ±${OP05_TOLERANCE_CONFIG.punchPositionTolMm} mm`,
      observedText: punchRec ? `(${punchRec.actualCoordMm.xMm.toFixed(1)}, ${punchRec.actualCoordMm.yMm.toFixed(1)})` : 'Visual review',
      diffText: punchRec ? `Δ ${punchRec.deviationMm.toFixed(2)} mm` : '—',
      status: verdict === 'pass' ? 'PASS' : 'REWORK',
      note: 'Individual centre-punch inspection',
    });
    this.emit();
    return {
      accepted: true,
      message: `Visual 3.5× loupe check logged for ${label}: ${verdict.toUpperCase()}.`,
    };
  }

  public toggleCheckVerified(
    id: InspectionCheckId,
    op01: Op01Snapshot | null = null,
    op02: Op02Snapshot | null = null,
    op03: Op03Snapshot | null = null,
    op04: Op04Snapshot | null = null,
  ): { accepted: boolean; message: string } {
    if (!op01 && !op02 && !op03 && !op04) {
      return {
        accepted: false,
        message: 'Checklist rows auto-verify from real tool inspections and cannot be manually bypassed.',
      };
    }
    const snap = this.computeSnapshot(op01, op02, op03, op04);
    const row = snap.rows.find((r) => r.id === id);
    if (!row || !row.autoVerified) {
      return {
        accepted: false,
        message: row?.correctiveInstruction ?? 'Complete the actual workshop tool inspection first to auto-verify this row.',
      };
    }
    this.verifiedChecks[id] = true;
    this.emit();
    return { accepted: true, message: `${row.title} is auto-verified from completed tool inspection.` };
  }

  public signOffReport(
    op01: Op01Snapshot | null = null,
    op02: Op02Snapshot | null = null,
    op03: Op03Snapshot | null = null,
    op04: Op04Snapshot | null = null,
  ): { accepted: boolean; message: string; blockers: string[] } {
    const snap = this.computeSnapshot(op01, op02, op03, op04);
    if (!snap.canSignOff) {
      return {
        accepted: false,
        message: `Sign-off blocked: ${snap.signOffBlockers[0] ?? 'Complete all required inspections first.'}`,
        blockers: snap.signOffBlockers,
      };
    }
    this.studentSignOff = true;
    this.appendHistory({
      station: 'WB-05',
      tool: 'Form LAB-05',
      parameter: 'Final Sign-Off',
      specifiedText: `≥ ${OP05_MIN_PASS_SCORE_PCT}% & 0 FAIL`,
      observedText: `${snap.totalScorePct.toFixed(1)}% (${snap.grade})`,
      diffText: `${snap.tolerancePassCount} PASS`,
      status: 'PASS',
      note: 'Strictly validated practical sign-off',
    });
    this.emit();
    return {
      accepted: true,
      message: `LAB-05 signed off! Score ${snap.totalScorePct.toFixed(1)}% (Grade ${snap.grade}).`,
      blockers: [],
    };
  }

  public computeSnapshot(
    op01: Op01Snapshot | null,
    op02: Op02Snapshot | null,
    op03: Op03Snapshot | null,
    op04: Op04Snapshot | null,
  ): Op05Snapshot {
    const ruleFeedback = evaluateSteelRuleAlignment({
      edgeContact: this.ruleEdgeContact,
      zeroOffsetMm: this.ruleZeroOffsetMm,
      tiltDeg: this.ruleTiltDeg,
    });
    const vernierFeedback = evaluateVernierJawContact({
      feature: this.vernierFeature,
      fixedJawOffsetMm: this.vernierFixedJawOffsetMm,
      movableJawPosMm: this.vernierMovableJawPosMm,
    });
    const outSpecMm = EXERCISE_WORKPIECE_SPEC[`${this.outsideActiveFeature}Mm` as 'lengthMm' | 'widthMm' | 'thicknessMm'];
    const outErr = Math.abs(this.outsideOpeningMm - outSpecMm);
    const outsideFeedback: ToolAlignmentFeedback =
      outErr <= OP05_TOLERANCE_CONFIG.outsideCaliperTolMm
        ? { status: 'good', contactOk: true, alignedOk: true, message: `Outside Caliper legs snug on ${this.outsideActiveFeature} (Δ ${outErr.toFixed(2)} mm).` }
        : this.outsideOpeningMm < outSpecMm
          ? { status: 'error', contactOk: false, alignedOk: false, message: `Legs tighter than ${this.outsideActiveFeature} (${outSpecMm} mm) by ${outErr.toFixed(2)} mm.` }
          : { status: 'warn', contactOk: false, alignedOk: true, message: `Legs ${outErr.toFixed(2)} mm wider than ${this.outsideActiveFeature} (${outSpecMm} mm).` };

    const trySqFeedback = evaluateTrySquareAlignment({
      seated: this.trySqSeated,
      offsetXMm: this.trySqOffsetXMm,
      bladeAngleDeg: this.trySqBladeAngleDeg,
    });
    const targetAng = op04?.angularLines[0]?.actualAngleDeg ?? WB05_SPEC_NOMINALS.angularLine.angleDeg;
    const protFeedback = evaluateProtractorAlignment({
      seated: this.protSeated,
      pivotOffsetMm: this.protPivotOffsetMm,
      bladeAngleDeg: this.protBladeAngleDeg,
      targetAngleDeg: targetAng,
    });

    const punchInspectedCount = (['centre_c1', 'centre_c2', 'centre_c3'] as CentrePointId[]).filter(
      (id) => this.punchReviews[id].inspectedWithLoupe,
    ).length;
    const lineInspectedCount = MARKING_INSPECT_TARGETS.filter((t) => this.lineReviews[t.id].inspectedWithLoupe).length;
    const magFeedback: ToolAlignmentFeedback =
      punchInspectedCount === 3 && lineInspectedCount >= 3
        ? { status: 'good', contactOk: true, alignedOk: true, message: `All 3 punch marks & ${lineInspectedCount}/6 marking lines viewed under 3.5× magnification.` }
        : { status: 'warn', contactOk: true, alignedOk: false, message: `Loupe progress: ${punchInspectedCount}/3 punch marks & ${lineInspectedCount}/6 marking lines inspected.` };

    const dimensionalVerified = Boolean(
      (this.vernierLengthMm !== null || getLatestOp02Reading(op02, 'length', 'vernier_caliper') !== null) &&
      (this.vernierWidthMm !== null || getLatestOp02Reading(op02, 'width', 'vernier_caliper') !== null) &&
      (this.vernierThicknessMm !== null || getLatestOp02Reading(op02, 'thickness', 'outside_micrometer') !== null) &&
      (this.ruleLengthMm !== null || getLatestOp02Reading(op02, 'length', 'steel_rule') !== null),
    );
    const outsideVerified =
      Boolean(this.outsideRecords.length) &&
      Boolean(this.outsideRecords.width) &&
      Boolean(this.outsideRecords.thickness);
    const trySquareVerified =
      Boolean(this.trySqRecords.perp_line_1) && Boolean(this.trySqRecords.perp_line_2);
    const protractorVerified = Boolean(this.protRecord);
    const magnifierVerified = (['centre_c1', 'centre_c2', 'centre_c3'] as CentrePointId[]).every(
      (id) => this.punchReviews[id].inspectedWithLoupe && this.punchReviews[id].verdict !== null,
    );

    const stages: Op05StageStatus[] = INSPECTION_STAGES.map((spec) => {
      let complete = false;
      switch (spec.id) {
        case 'stage_1_setup':
          complete = this.setupConfirmed || this.transferredToWb05;
          break;
        case 'stage_2_dimensional':
          complete = dimensionalVerified;
          break;
        case 'stage_3_outside_caliper':
          complete = outsideVerified;
          break;
        case 'stage_4_squareness':
          complete = trySquareVerified;
          break;
        case 'stage_5_angles':
          complete = protractorVerified;
          break;
        case 'stage_6_magnifier_punch':
          complete = magnifierVerified;
          break;
        case 'stage_7_final_report':
          complete = this.studentSignOff && Object.values(this.verifiedChecks).every(Boolean);
          break;
      }
      return { id: spec.id, order: spec.order, shortLabel: spec.shortLabel, title: spec.title, complete };
    });

    const completedStagesCount = stages.filter((s) => s.complete).length;

    const perp1 = op04?.perpendicularLines.find((p) => p.id === 'perp_line_1');
    const perp2 = op04?.perpendicularLines.find((p) => p.id === 'perp_line_2');
    const ang1 = op04?.angularLines[0];
    const circ1 = op04?.circleGeometry[0];
    const arc1 = op04?.arcGeometry[0];
    const punch1 = op04?.punchIndentations.find((p) => p.centreId === 'centre_c1' && p.valid);
    const punch2 = op04?.punchIndentations.find((p) => p.centreId === 'centre_c2' && p.valid);
    const punch3 = op04?.punchIndentations.find((p) => p.centreId === 'centre_c3' && p.valid);

    const toleranceChecks: ToleranceCheckResult[] = [
      evaluateToleranceCheck({
        id: 'tol_length_rule',
        parameter: 'Length (Steel Rule)',
        source: 'WB-02/05',
        nominal: WB05_SPEC_NOMINALS.lengthMm,
        actual: this.ruleLengthMm ?? getLatestOp02Reading(op02, 'length', 'steel_rule'),
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.ruleLengthTolMm,
        correctiveHint: 'WB-05 Stage 2 → Align Steel Rule edge & zero, then log Length.',
      }),
      evaluateToleranceCheck({
        id: 'tol_width_rule',
        parameter: 'Width (Steel Rule)',
        source: 'WB-02/05',
        nominal: WB05_SPEC_NOMINALS.widthMm,
        actual: this.ruleWidthMm ?? getLatestOp02Reading(op02, 'width', 'steel_rule'),
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.ruleWidthTolMm,
        correctiveHint: 'WB-05 Stage 2 → Align Steel Rule edge & zero, then log Width.',
      }),
      evaluateToleranceCheck({
        id: 'tol_length_vernier',
        parameter: 'Length (Vernier)',
        source: 'WB-02/05',
        nominal: WB05_SPEC_NOMINALS.lengthMm,
        actual: this.vernierLengthMm ?? getLatestOp02Reading(op02, 'length', 'vernier_caliper'),
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.vernierLengthTolMm,
        correctiveHint: 'WB-05 Stage 2 → Seat Vernier fixed/movable jaws on Length (100±0.2 mm).',
      }),
      evaluateToleranceCheck({
        id: 'tol_width_vernier',
        parameter: 'Width (Vernier)',
        source: 'WB-02/05',
        nominal: WB05_SPEC_NOMINALS.widthMm,
        actual: this.vernierWidthMm ?? getLatestOp02Reading(op02, 'width', 'vernier_caliper'),
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.vernierWidthTolMm,
        correctiveHint: 'WB-05 Stage 2 → Seat Vernier jaws on Width (60±0.2 mm) and log.',
      }),
      evaluateToleranceCheck({
        id: 'tol_thick_vernier',
        parameter: 'Thickness (Mic/Vernier)',
        source: 'WB-02/05',
        nominal: WB05_SPEC_NOMINALS.thicknessMm,
        actual: this.vernierThicknessMm ?? getLatestOp02Reading(op02, 'thickness', 'outside_micrometer'),
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.vernierThicknessTolMm,
        correctiveHint: 'WB-05 Stage 2 / WB-02 → Measure Thickness (8±0.2 mm) and log.',
      }),
      evaluateToleranceCheck({
        id: 'tol_outside_len',
        parameter: 'Length (Outside Caliper)',
        source: 'WB-05',
        nominal: WB05_SPEC_NOMINALS.lengthMm,
        actual: this.outsideRecords.length?.setOpeningMm ?? null,
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.outsideCaliperTolMm,
        correctiveHint: 'WB-05 Stage 3 → Set bow Outside Caliper to 100.00 mm and log Length.',
      }),
      evaluateToleranceCheck({
        id: 'tol_outside_wid',
        parameter: 'Width (Outside Caliper)',
        source: 'WB-05',
        nominal: WB05_SPEC_NOMINALS.widthMm,
        actual: this.outsideRecords.width?.setOpeningMm ?? null,
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.outsideCaliperTolMm,
        correctiveHint: 'WB-05 Stage 3 → Set bow Outside Caliper to 60.00 mm and log Width.',
      }),
      evaluateToleranceCheck({
        id: 'tol_outside_thk',
        parameter: 'Thickness (Outside Caliper)',
        source: 'WB-05',
        nominal: WB05_SPEC_NOMINALS.thicknessMm,
        actual: this.outsideRecords.thickness?.setOpeningMm ?? null,
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.outsideCaliperTolMm,
        correctiveHint: 'WB-05 Stage 3 → Set bow Outside Caliper to 8.00 mm and log Thickness.',
      }),
      evaluateToleranceCheck({
        id: 'tol_slot',
        parameter: 'Internal Slot Width',
        source: 'LAB-02',
        nominal: WB05_SPEC_NOMINALS.internalSlotMm,
        actual: getLatestOp02Reading(op02, 'internal_slot', 'inside_caliper'),
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.internalSlotTolMm,
        correctiveHint: 'WB-02 → Measure specimen internal slot with Inside Caliper.',
      }),
      evaluateToleranceCheck({
        id: 'tol_pocket',
        parameter: 'Blind Pocket Depth',
        source: 'LAB-02',
        nominal: WB05_SPEC_NOMINALS.pocketDepthMm,
        actual: getLatestOp02Reading(op02, 'pocket_depth', 'depth_micrometer'),
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.pocketDepthTolMm,
        correctiveHint: 'WB-02 → Measure specimen blind pocket with Depth Micrometer.',
      }),
      evaluateToleranceCheck({
        id: 'tol_perp_1',
        parameter: 'Perpendicularity X=22 (Try Sq)',
        source: 'WB-05',
        nominal: 90.0,
        actual: this.trySqRecords.perp_line_1?.measuredAngleDeg ?? (perp1 ? Number((90 - perp1.angleDeviationDeg).toFixed(2)) : null),
        unit: '°',
        tolerance: OP05_TOLERANCE_CONFIG.squarenessTolDeg,
        correctiveHint: 'WB-05 Stage 4 → Seat Try Square, slide to X=22 mm, check 90° ±1.5°.',
      }),
      evaluateToleranceCheck({
        id: 'tol_perp_2',
        parameter: 'Perpendicularity X=78 (Try Sq)',
        source: 'WB-05',
        nominal: 90.0,
        actual: this.trySqRecords.perp_line_2?.measuredAngleDeg ?? (perp2 ? Number((90 - perp2.angleDeviationDeg).toFixed(2)) : null),
        unit: '°',
        tolerance: OP05_TOLERANCE_CONFIG.squarenessTolDeg,
        correctiveHint: 'WB-05 Stage 4 → Seat Try Square, slide to X=78 mm, check 90° ±1.5°.',
      }),
      evaluateToleranceCheck({
        id: 'tol_angle_45',
        parameter: 'Angular Line (Protractor)',
        source: 'WB-05',
        nominal: WB05_SPEC_NOMINALS.angularLine.angleDeg,
        actual: this.protRecord?.measuredAngleDeg ?? (ang1 ? ang1.actualAngleDeg : null),
        unit: '°',
        tolerance: OP05_TOLERANCE_CONFIG.protractorAngleTolDeg,
        correctiveHint: 'WB-05 Stage 5 → Align Protractor pivot (Δ≤2 mm) & blade to 45° ±2.0°.',
      }),
      evaluateToleranceCheck({
        id: 'tol_circle_r14',
        parameter: 'Circle Radius R14',
        source: 'DWG-04',
        nominal: 14.0,
        actual: circ1 ? circ1.radiusMm : null,
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.radiusTolMm,
        correctiveHint: 'WB-04 → Scribe R14 mm circle at C1 (50, 30) using Spring Divider.',
      }),
      evaluateToleranceCheck({
        id: 'tol_arc_r10',
        parameter: 'Arc Radius R10',
        source: 'DWG-04',
        nominal: 10.0,
        actual: arc1 ? arc1.radiusMm : null,
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.radiusTolMm,
        correctiveHint: 'WB-04 → Scribe R10 mm arc at C3 (78, 35) using Spring Divider.',
      }),
      evaluateToleranceCheck({
        id: 'tol_punch_c1',
        parameter: 'Centre Punch C1 Pos Δ',
        source: 'DWG-04',
        nominal: 0,
        actual: punch1 ? punch1.deviationMm : null,
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.punchPositionTolMm,
        correctiveHint: 'WB-04 → Strike centre punch at C1 (50, 30) within ±1.8 mm.',
      }),
      evaluateToleranceCheck({
        id: 'tol_punch_c2',
        parameter: 'Centre Punch C2 Pos Δ',
        source: 'DWG-04',
        nominal: 0,
        actual: punch2 ? punch2.deviationMm : null,
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.punchPositionTolMm,
        correctiveHint: 'WB-04 → Strike centre punch at C2 (22, 30) within ±1.8 mm.',
      }),
      evaluateToleranceCheck({
        id: 'tol_punch_c3',
        parameter: 'Centre Punch C3 Pos Δ',
        source: 'DWG-04',
        nominal: 0,
        actual: punch3 ? punch3.deviationMm : null,
        unit: 'mm',
        tolerance: OP05_TOLERANCE_CONFIG.punchPositionTolMm,
        correctiveHint: 'WB-04 → Strike centre punch at C3 (78, 35) within ±1.8 mm.',
      }),
    ];

    const tolerancePassCount = toleranceChecks.filter((t) => t.status === 'PASS').length;
    const toleranceFailCount = toleranceChecks.filter((t) => t.status === 'FAIL').length;
    const tolerancePendingCount = toleranceChecks.filter((t) => t.status === 'PENDING').length;

    const punchDetailRecords: CentrePunchDetailRecord[] = WB05_SPEC_NOMINALS.centres.map((spec) => {
      const punch = op04?.punchIndentations.find((p) => p.centreId === spec.id && p.valid) ?? null;
      const rev = this.punchReviews[spec.id];
      const dxMm = punch ? Number((punch.actualCoordMm.xMm - spec.coord.xMm).toFixed(2)) : null;
      const dyMm = punch ? Number((punch.actualCoordMm.yMm - spec.coord.yMm).toFixed(2)) : null;
      const radialErrorMm = punch ? Number(punch.deviationMm.toFixed(2)) : null;
      const withinPos = radialErrorMm !== null && radialErrorMm <= OP05_TOLERANCE_CONFIG.punchPositionTolMm;
      const status: 'PASS' | 'FAIL' | 'PENDING' = !punch
        ? 'PENDING'
        : withinPos && rev.verdict !== 'rework'
          ? 'PASS'
          : 'FAIL';
      let correctiveInstruction: string | null = null;
      if (!punch) {
        correctiveInstruction = `WB-04 → Position Centre Punch at (${spec.coord.xMm}, ${spec.coord.yMm}) and strike with Ball-Pein Hammer.`;
      } else if (!withinPos) {
        correctiveInstruction = `Re-align punch mark (${radialErrorMm?.toFixed(2)} mm error exceeds ±${OP05_TOLERANCE_CONFIG.punchPositionTolMm} mm).`;
      } else if (!rev.inspectedWithLoupe || rev.verdict === null) {
        correctiveInstruction = `WB-05 Stage 6 → Move 3.5× magnifying loupe over ${spec.shortLabel.split(' ')[0]} and log PASS/RWK.`;
      } else if (rev.verdict === 'rework') {
        correctiveInstruction = `Marked REWORK under 3.5× loupe — re-strike & re-inspect ${spec.shortLabel.split(' ')[0]}.`;
      }
      return {
        centreId: spec.id,
        label: spec.shortLabel.split(' ')[0],
        nominalXMm: spec.coord.xMm,
        nominalYMm: spec.coord.yMm,
        actualXMm: punch ? Number(punch.actualCoordMm.xMm.toFixed(2)) : null,
        actualYMm: punch ? Number(punch.actualCoordMm.yMm.toFixed(2)) : null,
        dxMm,
        dyMm,
        radialErrorMm,
        toleranceMm: OP05_TOLERANCE_CONFIG.punchPositionTolMm,
        struck: Boolean(punch),
        inspectedWithLoupe: rev.inspectedWithLoupe,
        verdict: rev.verdict,
        status,
        correctiveInstruction,
      };
    });

    // Combine persisted WB-05 inspection tool readings with historical WB-02 MeasurementRecords
    const op02History: ToolReadingHistoryEntry[] = (op02?.records ?? []).map((r) => ({
      id: `op02_${r.id}`,
      timestamp: Date.parse(r.sessionDate) || 0,
      station: 'WB-02',
      tool: r.instrument.replace(/_/g, ' '),
      parameter: r.feature.replace(/_/g, ' '),
      specifiedText: `${r.nominalMm.toFixed(2)} mm`,
      observedText: `${r.correctedMm.toFixed(2)} mm`,
      diffText: `${r.differenceMm >= 0 ? '+' : ''}${r.differenceMm.toFixed(2)} mm`,
      status: r.status === 'pass' ? 'PASS' : 'FAIL',
      note: r.zeroErrorMm ? `Zero err ${r.zeroErrorMm >= 0 ? '+' : ''}${r.zeroErrorMm.toFixed(2)} mm` : 'LAB-02 logged',
    }));
    const readingHistory: ToolReadingHistoryEntry[] = [...this.readingHistory, ...op02History].sort(
      (a, b) => b.timestamp - a.timestamp,
    );

    const rows: InspectionResultRow[] = FINAL_INSPECTION_CHECKS.map((spec) => {
      let ratio = 0;
      let measuredSummary = 'Not started';
      let correctiveInstruction: string | null = null;

      switch (spec.id) {
        case 'surface_datum': {
          const clean = ((op01?.brushProgress ?? 0) + (op01?.clothProgress ?? 0)) / 200;
          const refOk = op01?.referenceEdge ? 1 : 0;
          ratio = op01?.preparationComplete ? 1 : Math.min(0.85, clean * 0.65 + refOk * 0.25);
          measuredSummary = op01?.preparationComplete
            ? `Clean, deburred · Datum ${op01.referenceEdge?.toUpperCase() ?? 'OK'}`
            : `Brush ${op01?.brushProgress ?? 0}% · Cloth ${op01?.clothProgress ?? 0}%`;
          if (!op01?.preparationComplete) {
            correctiveInstruction = 'Go to WB-01 → Deburr with Flat File, clean with Brush & Cloth, and confirm the reference datum edge.';
          }
          break;
        }
        case 'dimensions_op02': {
          const done = op02?.requiredCompletedCount ?? 0;
          const total = op02?.requiredTotalCount ?? 9;
          const calCount = Object.keys(this.outsideRecords).length;
          ratio = (total > 0 ? done / total : 0) * 0.75 + (calCount / 3) * 0.25;
          measuredSummary = `${done}/${total} LAB-02 · ${calCount}/3 Out. Caliper`;
          if (ratio < 0.99) {
            correctiveInstruction = `Complete ${total - done} remaining LAB-02 readings on WB-02 and ${3 - calCount} Outside Caliper checks on WB-05 Stage 3.`;
          }
          break;
        }
        case 'surface_marking_op03': {
          const done = op03?.markingAccuracy.completedCount ?? 0;
          const total = op03?.markingAccuracy.totalCount ?? 3;
          ratio = total > 0 ? done / total : 0;
          measuredSummary = `${done}/${total} lines · max Δ ${(op03?.markingAccuracy.maxDeviationMm ?? 0).toFixed(2)} mm`;
          if (ratio < 0.99) {
            correctiveInstruction = `Go to WB-03 → Coat dye and scribe ${total - done} remaining parallel marking line(s) within ±0.85 mm.`;
          }
          break;
        }
        case 'geometry_layout_op04': {
          const done =
            (op04?.layoutAccuracy.perpDone ?? 0) +
            (op04?.layoutAccuracy.angleDone ?? 0) +
            (op04?.layoutAccuracy.circularDone ?? 0);
          const total = (op04?.layoutAccuracy.perpTotal ?? 2) + 1 + (op04?.layoutAccuracy.circularTotal ?? 2);
          const wb05Checks = (trySquareVerified ? 0.5 : 0) + (protractorVerified ? 0.5 : 0);
          ratio = (total > 0 ? done / total : 0) * 0.75 + wb05Checks * 0.25;
          measuredSummary = `${done}/${total} DWG-04 · Sq ${trySquareVerified ? 'OK' : '—'} · Prot ${protractorVerified ? 'OK' : '—'}`;
          if (ratio < 0.99) {
            const parts: string[] = [];
            if (done < total) parts.push(`${total - done} DWG-04 layout feature(s) on WB-04`);
            if (!trySquareVerified) parts.push('Try Square check (WB-05 Stage 4)');
            if (!protractorVerified) parts.push('Protractor 45° check (WB-05 Stage 5)');
            correctiveInstruction = `Complete: ${parts.join(', ')}.`;
          }
          break;
        }
        case 'centre_punch_op04': {
          const done = op04?.layoutAccuracy.punchDone ?? 0;
          const total = op04?.layoutAccuracy.punchTotal ?? 3;
          const loupeDone = (['centre_c1', 'centre_c2', 'centre_c3'] as CentrePointId[]).filter(
            (id) => this.punchReviews[id].verdict !== null,
          ).length;
          ratio = (total > 0 ? done / total : 0) * 0.7 + (loupeDone / 3) * 0.3;
          measuredSummary = `${done}/${total} struck · ${loupeDone}/3 Loupe reviewed`;
          if (ratio < 0.99) {
            const parts: string[] = [];
            if (done < total) parts.push(`${total - done} hammer punch strike(s) on WB-04`);
            if (loupeDone < 3) parts.push(`${3 - loupeDone} 3.5× loupe punch verdict(s) on WB-05 Stage 6`);
            correctiveInstruction = `Complete: ${parts.join(' and ')}.`;
          }
          break;
        }
      }

      const autoVerified = ratio >= 0.99;
      const earnedPct = Number((spec.weightPct * Math.min(1, ratio)).toFixed(1));
      return {
        id: spec.id,
        title: spec.title,
        weightPct: spec.weightPct,
        autoVerified,
        verifiedByStudent: autoVerified,
        measuredSummary,
        correctiveInstruction,
        earnedPct,
        passed: autoVerified,
      };
    });

    const totalScorePct = Number(rows.reduce((acc, r) => acc + r.earnedPct, 0).toFixed(1));
    const { grade, passed } = computePracticalGrade(totalScorePct);
    const allVerified = rows.every((r) => r.autoVerified);

    const signOffBlockers: string[] = [];
    if (completedStagesCount < 6) {
      signOffBlockers.push(`Complete WB-05 inspection stages 1–6 (${Math.min(completedStagesCount, 6)}/6 done).`);
    }
    if (!allVerified) {
      const pendingTitles = rows.filter((r) => !r.autoVerified).map((r) => r.title);
      signOffBlockers.push(`Auto-verification pending for: ${pendingTitles.join(', ')}.`);
    }
    if (toleranceFailCount > 0) {
      signOffBlockers.push(`Resolve ${toleranceFailCount} out-of-tolerance (FAIL) measurement(s).`);
    }
    if (!passed) {
      signOffBlockers.push(`Practical score ${totalScorePct.toFixed(1)}% is below minimum passing threshold (${OP05_MIN_PASS_SCORE_PCT}%).`);
    }
    const canSignOff = signOffBlockers.length === 0;
    const overallPassed = canSignOff && this.studentSignOff;

    const currentStageSpec = INSPECTION_STAGES.find((s) => s.id === this.activeStageId);
    const instructorMessage = overallPassed
      ? `FINAL INSPECTION PASSED (${totalScorePct}% · Grade ${grade}). Practical LAB-05 signed off!`
      : `Stage ${currentStageSpec?.order ?? 1}/7: ${currentStageSpec?.instruction ?? 'Complete WB-05 inspection stages.'}`;

    return {
      workpieceId: this.workpieceId,
      transferredToWb05: this.transferredToWb05,
      setupConfirmed: this.setupConfirmed,
      activeStageId: this.activeStageId,
      stages,
      completedStagesCount,
      workpieceRotationDeg: this.workpieceRotationDeg,
      workpieceFlippedFace: this.workpieceFlippedFace,
      steelRuleAlign: {
        edgeContact: this.ruleEdgeContact,
        zeroOffsetMm: this.ruleZeroOffsetMm,
        tiltDeg: this.ruleTiltDeg,
        alignedConfirmed: ruleFeedback.contactOk && ruleFeedback.alignedOk,
        feedback: ruleFeedback,
      },
      vernierJawAlign: {
        activeFeature: this.vernierFeature,
        fixedJawOffsetMm: this.vernierFixedJawOffsetMm,
        movableJawPosMm: this.vernierMovableJawPosMm,
        locked: this.vernierLocked,
        contactConfirmed: vernierFeedback.contactOk && vernierFeedback.alignedOk,
        feedback: vernierFeedback,
      },
      dimensionalChecks: {
        ruleLengthMm: this.ruleLengthMm,
        ruleWidthMm: this.ruleWidthMm,
        vernierLengthMm: this.vernierLengthMm,
        vernierWidthMm: this.vernierWidthMm,
        vernierThicknessMm: this.vernierThicknessMm,
        verified: dimensionalVerified,
      },
      outsideCaliper: {
        openingMm: this.outsideOpeningMm,
        activeFeature: this.outsideActiveFeature,
        records: { ...this.outsideRecords },
        feedback: outsideFeedback,
        verified: outsideVerified,
      },
      trySquareCheck: {
        seatedAgainstDatum: this.trySqSeated,
        offsetXMm: this.trySqOffsetXMm,
        bladeAngleDeg: this.trySqBladeAngleDeg,
        records: { ...this.trySqRecords },
        feedback: trySqFeedback,
        verified: trySquareVerified,
      },
      protractorCheck: {
        seatedAgainstDatum: this.protSeated,
        pivotOffsetMm: this.protPivotOffsetMm,
        bladeAngleDeg: this.protBladeAngleDeg,
        record: this.protRecord,
        feedback: protFeedback,
        verified: protractorVerified,
      },
      magnifierInspection: {
        loupeXMm: this.loupeXMm,
        loupeYMm: this.loupeYMm,
        zoomLevel: this.loupeZoom,
        reviews: {
          centre_c1: { ...this.punchReviews.centre_c1 },
          centre_c2: { ...this.punchReviews.centre_c2 },
          centre_c3: { ...this.punchReviews.centre_c3 },
        },
        lineReviews: Object.fromEntries(
          MARKING_INSPECT_TARGETS.map((t) => [t.id, { ...this.lineReviews[t.id] }]),
        ) as Record<MarkingInspectId, MarkingLineReview>,
        feedback: magFeedback,
        verified: magnifierVerified,
      },
      inspectionCameraActive: this.inspectionCameraActive,
      inspectionCameraZoom: this.inspectionCameraZoom,
      toleranceChecks,
      tolerancePassCount,
      toleranceFailCount,
      tolerancePendingCount,
      punchDetailRecords,
      readingHistory,
      verifiedChecks: Object.fromEntries(rows.map((r) => [r.id, r.autoVerified])) as Record<InspectionCheckId, boolean>,
      studentSignOff: this.studentSignOff,
      canSignOff,
      signOffBlockers,
      minPassScorePct: OP05_MIN_PASS_SCORE_PCT,
      rows,
      totalScorePct,
      grade,
      overallPassed,
      instructorMessage,
      lastUpdatedAt: this.lastUpdatedAt,
    };
  }

  public saveToStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(
        OP05_STORAGE_KEY,
        JSON.stringify({
          transferredToWb05: this.transferredToWb05,
          setupConfirmed: this.setupConfirmed,
          activeStageId: this.activeStageId,
          workpieceRotationDeg: this.workpieceRotationDeg,
          workpieceFlippedFace: this.workpieceFlippedFace,
          ruleEdgeContact: this.ruleEdgeContact,
          ruleZeroOffsetMm: this.ruleZeroOffsetMm,
          ruleTiltDeg: this.ruleTiltDeg,
          vernierFeature: this.vernierFeature,
          vernierFixedJawOffsetMm: this.vernierFixedJawOffsetMm,
          vernierMovableJawPosMm: this.vernierMovableJawPosMm,
          vernierLocked: this.vernierLocked,
          ruleLengthMm: this.ruleLengthMm,
          ruleWidthMm: this.ruleWidthMm,
          vernierLengthMm: this.vernierLengthMm,
          vernierWidthMm: this.vernierWidthMm,
          vernierThicknessMm: this.vernierThicknessMm,
          outsideOpeningMm: this.outsideOpeningMm,
          outsideActiveFeature: this.outsideActiveFeature,
          outsideRecords: this.outsideRecords,
          trySqSeated: this.trySqSeated,
          trySqOffsetXMm: this.trySqOffsetXMm,
          trySqBladeAngleDeg: this.trySqBladeAngleDeg,
          trySqRecords: this.trySqRecords,
          protSeated: this.protSeated,
          protPivotOffsetMm: this.protPivotOffsetMm,
          protBladeAngleDeg: this.protBladeAngleDeg,
          protRecord: this.protRecord,
          punchReviews: this.punchReviews,
          lineReviews: this.lineReviews,
          readingHistory: this.readingHistory,
          verifiedChecks: this.verifiedChecks,
          studentSignOff: this.studentSignOff,
        }),
      );
    } catch {
      // Ignore
    }
  }

  public loadFromStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(OP05_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      this.transferredToWb05 = Boolean(data.transferredToWb05);
      this.setupConfirmed = Boolean(data.setupConfirmed);
      if (data.activeStageId) this.activeStageId = data.activeStageId;
      if (typeof data.workpieceRotationDeg === 'number') this.workpieceRotationDeg = data.workpieceRotationDeg;
      if (data.workpieceFlippedFace === 'bottom') this.workpieceFlippedFace = 'bottom';
      this.ruleEdgeContact = Boolean(data.ruleEdgeContact);
      if (typeof data.ruleZeroOffsetMm === 'number') this.ruleZeroOffsetMm = data.ruleZeroOffsetMm;
      if (typeof data.ruleTiltDeg === 'number') this.ruleTiltDeg = data.ruleTiltDeg;
      if (data.vernierFeature) this.vernierFeature = data.vernierFeature;
      if (typeof data.vernierFixedJawOffsetMm === 'number') this.vernierFixedJawOffsetMm = data.vernierFixedJawOffsetMm;
      if (typeof data.vernierMovableJawPosMm === 'number') this.vernierMovableJawPosMm = data.vernierMovableJawPosMm;
      this.vernierLocked = Boolean(data.vernierLocked);
      this.ruleLengthMm = data.ruleLengthMm ?? null;
      this.ruleWidthMm = data.ruleWidthMm ?? null;
      this.vernierLengthMm = data.vernierLengthMm ?? null;
      this.vernierWidthMm = data.vernierWidthMm ?? null;
      this.vernierThicknessMm = data.vernierThicknessMm ?? null;
      if (typeof data.outsideOpeningMm === 'number') this.outsideOpeningMm = data.outsideOpeningMm;
      if (data.outsideActiveFeature) this.outsideActiveFeature = data.outsideActiveFeature;
      if (data.outsideRecords) this.outsideRecords = data.outsideRecords;
      this.trySqSeated = Boolean(data.trySqSeated);
      if (typeof data.trySqOffsetXMm === 'number') this.trySqOffsetXMm = data.trySqOffsetXMm;
      if (typeof data.trySqBladeAngleDeg === 'number') this.trySqBladeAngleDeg = data.trySqBladeAngleDeg;
      if (data.trySqRecords) this.trySqRecords = data.trySqRecords;
      this.protSeated = Boolean(data.protSeated);
      if (typeof data.protPivotOffsetMm === 'number') this.protPivotOffsetMm = data.protPivotOffsetMm;
      if (typeof data.protBladeAngleDeg === 'number') this.protBladeAngleDeg = data.protBladeAngleDeg;
      this.protRecord = data.protRecord ?? null;
      if (data.punchReviews) this.punchReviews = { ...createInitialPunchReviews(), ...data.punchReviews };
      if (data.lineReviews) this.lineReviews = { ...createInitialLineReviews(), ...data.lineReviews };
      if (Array.isArray(data.readingHistory)) this.readingHistory = data.readingHistory;
      if (data.verifiedChecks) this.verifiedChecks = { ...this.verifiedChecks, ...data.verifiedChecks };
      this.studentSignOff = Boolean(data.studentSignOff);
    } catch {
      // Ignore
    }
  }

  public reset(): void {
    this.transferredToWb05 = false;
    this.setupConfirmed = false;
    this.activeStageId = 'stage_1_setup';
    this.workpieceRotationDeg = 0;
    this.workpieceFlippedFace = 'top';
    this.ruleEdgeContact = false;
    this.ruleZeroOffsetMm = 2.0;
    this.ruleTiltDeg = 2.2;
    this.vernierFeature = 'length';
    this.vernierFixedJawOffsetMm = 1.5;
    this.vernierMovableJawPosMm = 104.0;
    this.vernierLocked = false;
    this.ruleLengthMm = null;
    this.ruleWidthMm = null;
    this.vernierLengthMm = null;
    this.vernierWidthMm = null;
    this.vernierThicknessMm = null;
    this.outsideOpeningMm = 60.0;
    this.outsideActiveFeature = 'length';
    this.outsideRecords = {};
    this.trySqSeated = false;
    this.trySqOffsetXMm = 22.0;
    this.trySqBladeAngleDeg = 90.0;
    this.trySqRecords = {};
    this.protSeated = false;
    this.protPivotOffsetMm = 0.0;
    this.protBladeAngleDeg = 45.0;
    this.protRecord = null;
    this.loupeXMm = 50.0;
    this.loupeYMm = 30.0;
    this.punchReviews = createInitialPunchReviews();
    this.lineReviews = createInitialLineReviews();
    this.readingHistory = [];
    this.inspectionCameraActive = false;
    this.verifiedChecks = {
      surface_datum: false,
      dimensions_op02: false,
      surface_marking_op03: false,
      geometry_layout_op04: false,
      centre_punch_op04: false,
    };
    this.studentSignOff = false;
    if (this.enablePersistence && typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(OP05_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    this.emit();
  }
}
