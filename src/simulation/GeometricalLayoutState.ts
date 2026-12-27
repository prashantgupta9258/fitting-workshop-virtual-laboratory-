import { EXERCISE_WORKPIECE_SPEC, WorkpieceEdgeId } from '../config/operation01Config';
import { MarkingPoint } from '../config/operation03Config';
import {
  CentrePointId,
  evaluateAngularStroke,
  evaluateCircularStroke,
  evaluatePerpendicularStroke,
  MmPoint,
  OP04_STORAGE_KEY,
  OP04_TOLERANCE_CONFIG,
  REQUIRED_ANGULAR_LINE,
  REQUIRED_CENTRE_POINTS,
  REQUIRED_CIRCULAR_FEATURES,
  REQUIRED_PERP_LINES,
} from '../config/operation04Config';

export type Op04StepId =
  | 'position_workpiece'
  | 'perpendicular'
  | 'angular'
  | 'divider_circles'
  | 'centre_punch'
  | 'complete';

export interface PerpLineRecord {
  id: 'perp_line_1' | 'perp_line_2';
  points: MarkingPoint[];
  actualXMm: number;
  deviationMm: number;
  angleDeviationDeg: number;
  spanFraction: number;
  status: 'pass' | 'retry';
  feedback: string;
  timestamp: number;
}

export interface AngularLineRecord {
  id: 'angle_line_1';
  points: MarkingPoint[];
  actualAngleDeg: number;
  angleDeviationDeg: number;
  lengthMm: number;
  originErrorMm: number;
  bladeAngleSetDeg: number;
  status: 'pass' | 'retry';
  feedback: string;
  timestamp: number;
}

export interface CircularGeometryRecord {
  id: 'circle_1' | 'arc_1';
  kind: 'circle' | 'arc';
  centre: MmPoint;
  radiusMm: number;
  nominalRadiusMm: number;
  radiusDeviationMm: number;
  centreDeviationMm: number;
  sweepDeg: number;
  points: MarkingPoint[];
  status: 'pass' | 'retry';
  feedback: string;
  timestamp: number;
}

export interface HammerStrikeEvent {
  id: string;
  targetCentreId: CentrePointId | null;
  punchCoordMm: MmPoint;
  hammerVelocity: number;
  punchAligned: boolean;
  hammerHitHead: boolean;
  valid: boolean;
  reason: string;
  timestamp: number;
}

export interface PunchIndentationRecord {
  centreId: CentrePointId;
  requiredCoordMm: MmPoint;
  actualCoordMm: MmPoint;
  deviationMm: number;
  strikeCount: number;
  indented: boolean;
  valid: boolean;
  timestamp: number;
}

export interface Op04CorrectionEntry {
  featureId: string;
  reason: string;
  timestamp: number;
}

export interface Op04Snapshot {
  workpieceId: string;
  step: Op04StepId;
  stepNumber: number;
  transferredToWb04: boolean;
  workpiecePosition: { x: number; y: number; z: number; rotYDeg: number } | null;
  workpieceStability: 'unplaced' | 'unstable' | 'placed' | 'verified';
  datumAlignment: {
    edge: WorkpieceEdgeId | null;
    aligned: boolean;
    orientationOk: boolean;
  };
  trySquareState: {
    seatedAgainstDatum: boolean;
    bladeAligned: boolean;
    offsetXMm: number;
  };
  perpendicularLines: PerpLineRecord[];
  protractorSettings: {
    angleDeg: number;
    locked: boolean;
    seatedAgainstDatum: boolean;
  };
  angularLines: AngularLineRecord[];
  dividerSettings: {
    radiusMm: number;
    pivotMm: MmPoint;
    pivotPlaced: boolean;
    markingLegContact: boolean;
    activeFeatureId: 'circle_1' | 'arc_1';
    liveSweepDeg: number;
    liveStartAngleDeg: number | null;
  };
  circleGeometry: CircularGeometryRecord[];
  arcGeometry: CircularGeometryRecord[];
  centreCoordinates: Array<{ id: CentrePointId; coord: MmPoint; label: string }>;
  liveStrokePath: MarkingPoint[];
  centrePunchState: {
    tipCoordMm: MmPoint;
    inContact: boolean;
    tiltDeg: number;
    selectedCentreId: CentrePointId;
    aligned: boolean;
    deviationMm: number;
  };
  centrePunchPositions: Record<CentrePointId, MmPoint | null>;
  hammerStrikeEvents: HammerStrikeEvent[];
  punchIndentations: PunchIndentationRecord[];
  punchMarkGeometry: Array<{ id: CentrePointId; u: number; v: number; radiusMm: number; valid: boolean }>;
  layoutAccuracy: {
    perpDone: number;
    perpTotal: number;
    angleDone: number;
    circularDone: number;
    circularTotal: number;
    punchDone: number;
    punchTotal: number;
    maxAngleDevDeg: number;
    maxRadiusDevMm: number;
    maxPunchDevMm: number;
  };
  alignmentErrors: string[];
  correctionHistory: Op04CorrectionEntry[];
  geometricalLayoutComplete: boolean;
  centrePunchingComplete: boolean;
  operation04Complete: boolean;
  transferredToWb05: boolean;
  instructorMessage: string;
  errorMessage: string | null;
  lastUpdatedAt: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class GeometricalLayoutState {
  public readonly workpieceId = EXERCISE_WORKPIECE_SPEC.canonicalId;

  private transferredToWb04 = false;
  private workpiecePosition: { x: number; y: number; z: number; rotYDeg: number } | null = null;
  private workpieceStability: 'unplaced' | 'unstable' | 'placed' | 'verified' = 'unplaced';
  private datumAlignment: {
    edge: WorkpieceEdgeId | null;
    aligned: boolean;
    orientationOk: boolean;
  } = { edge: null, aligned: false, orientationOk: false };

  private trySquareState = {
    seatedAgainstDatum: false,
    bladeAligned: false,
    offsetXMm: 22.0,
  };
  private perpendicularLines: PerpLineRecord[] = [];

  private protractorSettings = {
    angleDeg: 0.0,
    locked: false,
    seatedAgainstDatum: false,
  };
  private angularLines: AngularLineRecord[] = [];

  private dividerSettings: {
    radiusMm: number;
    pivotMm: MmPoint;
    pivotPlaced: boolean;
    markingLegContact: boolean;
    activeFeatureId: 'circle_1' | 'arc_1';
    liveSweepDeg: number;
    liveStartAngleDeg: number | null;
  } = {
    radiusMm: 10.0,
    pivotMm: { xMm: 50.0, yMm: 30.0 },
    pivotPlaced: false,
    markingLegContact: false,
    activeFeatureId: 'circle_1',
    liveSweepDeg: 0,
    liveStartAngleDeg: null,
  };
  private circleGeometry: CircularGeometryRecord[] = [];
  private arcGeometry: CircularGeometryRecord[] = [];
  private liveStrokePath: MarkingPoint[] = [];

  private centrePunchState: {
    tipCoordMm: MmPoint;
    inContact: boolean;
    tiltDeg: number;
    selectedCentreId: CentrePointId;
  } = {
    tipCoordMm: { xMm: 50.0, yMm: 30.0 },
    inContact: false,
    tiltDeg: 0.0,
    selectedCentreId: 'centre_c1',
  };
  private centrePunchPositions: Record<CentrePointId, MmPoint | null> = {
    centre_c1: null,
    centre_c2: null,
    centre_c3: null,
  };
  private hammerStrikeEvents: HammerStrikeEvent[] = [];
  private punchIndentations: PunchIndentationRecord[] = [];

  private alignmentErrors: string[] = [];
  private correctionHistory: Op04CorrectionEntry[] = [];
  private transferredToWb05 = false;
  private errorMessage: string | null = null;
  private lastUpdatedAt = 0;
  private listeners = new Set<(snap: Op04Snapshot) => void>();

  constructor(private enablePersistence = true) {
    if (this.enablePersistence) this.loadFromStorage();
  }

  public subscribe(listener: (snap: Op04Snapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.lastUpdatedAt = Date.now();
    if (this.enablePersistence) this.saveToStorage();
    const snap = this.getSnapshot();
    this.listeners.forEach((l) => l(snap));
  }

  private pushError(msg: string): void {
    this.errorMessage = msg;
    this.alignmentErrors = [msg, ...this.alignmentErrors.filter((e) => e !== msg)].slice(0, 8);
  }

  public recordWorkpiecePlacedOnSupport(params: {
    localPos: { x: number; y: number; z: number };
    rotYDeg: number;
    onSupport: boolean;
  }): { accepted: boolean; message: string } {
    this.workpiecePosition = {
      x: Number(params.localPos.x.toFixed(3)),
      y: Number(params.localPos.y.toFixed(3)),
      z: Number(params.localPos.z.toFixed(3)),
      rotYDeg: Math.round(params.rotYDeg),
    };
    if (!params.onSupport) {
      this.workpieceStability = 'unstable';
      this.pushError('Place the workpiece squarely on the cast-iron Workpiece Support block on Workbench 04.');
      this.emit();
      return { accepted: false, message: this.errorMessage! };
    }
    this.transferredToWb04 = true;
    const normRot = Math.abs(((params.rotYDeg % 180) + 180) % 180);
    const orientationOk = normRot < 18 || normRot > 162;
    this.datumAlignment.orientationOk = orientationOk;
    this.workpieceStability = orientationOk ? 'placed' : 'unstable';
    if (!orientationOk) {
      this.pushError('Workpiece orientation is skewed. Rotate square to the support block (R key).');
    } else {
      this.errorMessage = null;
    }
    this.emit();
    return {
      accepted: orientationOk,
      message: orientationOk
        ? 'Workpiece seated on WB-04 support. Confirm datum alignment & stability.'
        : this.errorMessage!,
    };
  }

  public confirmDatumAndStability(
    selectedEdge: WorkpieceEdgeId,
    expectedOp01Edge: WorkpieceEdgeId | null,
  ): { ok: boolean; message: string } {
    if (!this.transferredToWb04) {
      this.pushError('Place the workpiece onto the Workbench 04 support block first.');
      this.emit();
      return { ok: false, message: this.errorMessage! };
    }
    if (expectedOp01Edge && selectedEdge !== expectedOp01Edge) {
      this.datumAlignment = { edge: selectedEdge, aligned: false, orientationOk: this.datumAlignment.orientationOk };
      this.pushError(`Datum mismatch: expected ${expectedOp01Edge.toUpperCase()} from Operation 01, got ${selectedEdge.toUpperCase()}.`);
      this.emit();
      return { ok: false, message: this.errorMessage! };
    }
    this.datumAlignment = { edge: selectedEdge, aligned: true, orientationOk: true };
    this.workpieceStability = 'verified';
    this.errorMessage = null;
    this.emit();
    return { ok: true, message: `Datum (${selectedEdge.toUpperCase()}) aligned and stability verified on WB-04 support!` };
  }

  // --- Try Square (Perpendicular Layout) ---
  public setTrySquareState(partial: Partial<{ seatedAgainstDatum: boolean; bladeAligned: boolean; offsetXMm: number }>): void {
    this.trySquareState = {
      seatedAgainstDatum:
        partial.seatedAgainstDatum !== undefined
          ? partial.seatedAgainstDatum
          : this.trySquareState.seatedAgainstDatum,
      bladeAligned:
        partial.bladeAligned !== undefined
          ? partial.bladeAligned
          : this.trySquareState.bladeAligned,
      offsetXMm:
        partial.offsetXMm !== undefined
          ? Number(clamp(partial.offsetXMm, 4, 96).toFixed(1))
          : this.trySquareState.offsetXMm,
    };
    this.errorMessage = null;
    this.emit();
  }

  public beginPerpStroke(startPt: MarkingPoint): { started: boolean; reason?: string } {
    if (this.workpieceStability !== 'verified' || !this.datumAlignment.aligned) {
      const msg = 'Position workpiece on WB-04 support and confirm datum alignment first.';
      this.pushError(msg);
      this.emit();
      return { started: false, reason: msg };
    }
    if (!this.trySquareState.seatedAgainstDatum || !this.trySquareState.bladeAligned) {
      const msg = 'Seat the Try Square stock flush against the datum edge and align its blade first.';
      this.pushError(msg);
      this.emit();
      return { started: false, reason: msg };
    }
    this.liveStrokePath = [{ u: startPt.u, v: startPt.v }];
    this.errorMessage = null;
    this.emit();
    return { started: true };
  }

  public appendLiveStroke(pt: MarkingPoint): void {
    if (this.liveStrokePath.length === 0) return;
    const prev = this.liveStrokePath[this.liveStrokePath.length - 1];
    if (Math.hypot(pt.u - prev.u, pt.v - prev.v) < 0.01) return;
    this.liveStrokePath.push({ u: pt.u, v: pt.v });
    this.emit();
  }

  public finishPerpStroke(lineId: 'perp_line_1' | 'perp_line_2'): { accepted: boolean; message: string } {
    const pts = [...this.liveStrokePath];
    this.liveStrokePath = [];
    const spec = REQUIRED_PERP_LINES.find((l) => l.id === lineId) ?? REQUIRED_PERP_LINES[0];
    const metrics = evaluatePerpendicularStroke(pts, spec);

    const rec: PerpLineRecord = {
      id: lineId,
      points: pts,
      actualXMm: metrics.actualXMm,
      deviationMm: metrics.deviationMm,
      angleDeviationDeg: metrics.angleDeviationDeg,
      spanFraction: metrics.spanFraction,
      status: metrics.passed ? 'pass' : 'retry',
      feedback: metrics.feedback,
      timestamp: Date.now(),
    };
    const idx = this.perpendicularLines.findIndex((r) => r.id === lineId);
    if (idx >= 0) this.perpendicularLines[idx] = rec;
    else this.perpendicularLines.push(rec);

    if (!metrics.passed) {
      this.pushError(metrics.feedback);
      this.correctionHistory.push({ featureId: lineId, reason: metrics.feedback, timestamp: Date.now() });
    } else {
      this.errorMessage = null;
    }
    this.emit();
    return { accepted: metrics.passed, message: metrics.feedback };
  }

  // --- Bevel Protractor (Angular Layout) ---
  public setProtractor(partial: Partial<{ angleDeg: number; locked: boolean; seatedAgainstDatum: boolean }>): void {
    if (
      this.protractorSettings.locked &&
      partial.angleDeg !== undefined &&
      partial.locked === undefined &&
      Math.abs(partial.angleDeg - this.protractorSettings.angleDeg) > 0.01
    ) {
      this.pushError('Bevel Protractor blade is locked. Unlock before changing the angle.');
      this.emit();
      return;
    }
    this.protractorSettings = {
      angleDeg:
        partial.angleDeg !== undefined
          ? Number((((partial.angleDeg % 360) + 360) % 360).toFixed(1))
          : this.protractorSettings.angleDeg,
      locked: partial.locked !== undefined ? partial.locked : this.protractorSettings.locked,
      seatedAgainstDatum:
        partial.seatedAgainstDatum !== undefined
          ? partial.seatedAgainstDatum
          : this.protractorSettings.seatedAgainstDatum,
    };
    this.errorMessage = null;
    this.emit();
  }

  public beginAngularStroke(startPt: MarkingPoint): { started: boolean; reason?: string } {
    if (this.workpieceStability !== 'verified' || !this.datumAlignment.aligned) {
      const msg = 'Confirm workpiece datum alignment on WB-04 support first.';
      this.pushError(msg);
      this.emit();
      return { started: false, reason: msg };
    }
    if (!this.protractorSettings.seatedAgainstDatum) {
      const msg = 'Seat the Bevel Protractor stock flush against the datum edge first.';
      this.pushError(msg);
      this.emit();
      return { started: false, reason: msg };
    }
    if (!this.protractorSettings.locked) {
      const msg = 'Lock the Bevel Protractor blade before scribing the angular line.';
      this.pushError(msg);
      this.emit();
      return { started: false, reason: msg };
    }
    const angleDiff = Math.abs(this.protractorSettings.angleDeg - REQUIRED_ANGULAR_LINE.angleDeg);
    if (angleDiff > OP04_TOLERANCE_CONFIG.protractorSettingTolDeg) {
      const msg = `Protractor blade set to ${this.protractorSettings.angleDeg.toFixed(1)}° (required ${REQUIRED_ANGULAR_LINE.angleDeg.toFixed(1)}° ±${OP04_TOLERANCE_CONFIG.protractorSettingTolDeg}°).`;
      this.pushError(msg);
      this.emit();
      return { started: false, reason: msg };
    }
    this.liveStrokePath = [{ u: startPt.u, v: startPt.v }];
    this.errorMessage = null;
    this.emit();
    return { started: true };
  }

  public finishAngularStroke(): { accepted: boolean; message: string } {
    const pts = [...this.liveStrokePath];
    this.liveStrokePath = [];
    const metrics = evaluateAngularStroke(pts, REQUIRED_ANGULAR_LINE);
    const rec: AngularLineRecord = {
      id: 'angle_line_1',
      points: pts,
      actualAngleDeg: metrics.actualAngleDeg,
      angleDeviationDeg: metrics.angleDeviationDeg,
      lengthMm: metrics.lengthMm,
      originErrorMm: metrics.originErrorMm,
      bladeAngleSetDeg: this.protractorSettings.angleDeg,
      status: metrics.passed ? 'pass' : 'retry',
      feedback: metrics.feedback,
      timestamp: Date.now(),
    };
    this.angularLines = [rec];
    if (!metrics.passed) {
      this.pushError(metrics.feedback);
      this.correctionHistory.push({ featureId: 'angle_line_1', reason: metrics.feedback, timestamp: Date.now() });
    } else {
      this.errorMessage = null;
    }
    this.emit();
    return { accepted: metrics.passed, message: metrics.feedback };
  }

  // --- Spring Divider (Circles & Arcs) ---
  public setDivider(
    partial: Partial<{
      radiusMm: number;
      pivotMm: MmPoint;
      pivotPlaced: boolean;
      markingLegContact: boolean;
      activeFeatureId: 'circle_1' | 'arc_1';
    }>,
  ): void {
    this.dividerSettings = {
      ...this.dividerSettings,
      radiusMm:
        partial.radiusMm !== undefined
          ? Number(clamp(partial.radiusMm, 2, 40).toFixed(1))
          : this.dividerSettings.radiusMm,
      pivotMm: partial.pivotMm
        ? {
            xMm: Number(clamp(partial.pivotMm.xMm, 0, 100).toFixed(1)),
            yMm: Number(clamp(partial.pivotMm.yMm, 0, 60).toFixed(1)),
          }
        : this.dividerSettings.pivotMm,
      pivotPlaced: partial.pivotPlaced !== undefined ? partial.pivotPlaced : this.dividerSettings.pivotPlaced,
      markingLegContact:
        partial.markingLegContact !== undefined
          ? partial.markingLegContact
          : this.dividerSettings.markingLegContact,
      activeFeatureId: partial.activeFeatureId ?? this.dividerSettings.activeFeatureId,
    };
    this.errorMessage = null;
    this.emit();
  }

  public beginDividerSweep(angleDeg: number): { started: boolean; reason?: string } {
    if (this.workpieceStability !== 'verified' || !this.datumAlignment.aligned) {
      const msg = 'Confirm workpiece datum alignment on WB-04 support first.';
      this.pushError(msg);
      this.emit();
      return { started: false, reason: msg };
    }
    if (!this.dividerSettings.pivotPlaced) {
      const msg = 'Place the divider pivot leg onto the centre point first.';
      this.pushError(msg);
      this.emit();
      return { started: false, reason: msg };
    }
    this.dividerSettings.markingLegContact = true;
    this.dividerSettings.liveStartAngleDeg = angleDeg;
    this.dividerSettings.liveSweepDeg = 0;
    const rad = (angleDeg * Math.PI) / 180;
    const pMm = {
      xMm: this.dividerSettings.pivotMm.xMm + Math.cos(rad) * this.dividerSettings.radiusMm,
      yMm: this.dividerSettings.pivotMm.yMm + Math.sin(rad) * this.dividerSettings.radiusMm,
    };
    this.liveStrokePath = [{ u: pMm.xMm / 100, v: pMm.yMm / 60 }];
    this.errorMessage = null;
    this.emit();
    return { started: true };
  }

  public stepDividerSweep(angleDeg: number): void {
    if (this.dividerSettings.liveStartAngleDeg === null) return;
    const rad = (angleDeg * Math.PI) / 180;
    const pMm = {
      xMm: this.dividerSettings.pivotMm.xMm + Math.cos(rad) * this.dividerSettings.radiusMm,
      yMm: this.dividerSettings.pivotMm.yMm + Math.sin(rad) * this.dividerSettings.radiusMm,
    };
    const nextPt = { u: pMm.xMm / 100, v: pMm.yMm / 60 };
    const prevPt = this.liveStrokePath[this.liveStrokePath.length - 1];
    if (prevPt) {
      const segAngle =
        Math.atan2(
          (prevPt.v * 60 - this.dividerSettings.pivotMm.yMm) * (nextPt.u * 100 - this.dividerSettings.pivotMm.xMm) -
            (prevPt.u * 100 - this.dividerSettings.pivotMm.xMm) * (nextPt.v * 60 - this.dividerSettings.pivotMm.yMm),
          (prevPt.u * 100 - this.dividerSettings.pivotMm.xMm) * (nextPt.u * 100 - this.dividerSettings.pivotMm.xMm) +
            (prevPt.v * 60 - this.dividerSettings.pivotMm.yMm) * (nextPt.v * 60 - this.dividerSettings.pivotMm.yMm),
        ) *
        (180 / Math.PI);
      this.dividerSettings.liveSweepDeg = Math.min(360, this.dividerSettings.liveSweepDeg + Math.abs(segAngle));
    }
    this.liveStrokePath.push(nextPt);
    this.emit();
  }

  public finishDividerSweep(): { accepted: boolean; message: string } {
    const featId = this.dividerSettings.activeFeatureId;
    const spec = REQUIRED_CIRCULAR_FEATURES.find((f) => f.id === featId) ?? REQUIRED_CIRCULAR_FEATURES[0];
    const sweep = this.dividerSettings.liveSweepDeg;
    const pts = [...this.liveStrokePath];
    this.liveStrokePath = [];
    this.dividerSettings.markingLegContact = false;
    this.dividerSettings.liveStartAngleDeg = null;
    this.dividerSettings.liveSweepDeg = 0;

    const metrics = evaluateCircularStroke(this.dividerSettings.pivotMm, this.dividerSettings.radiusMm, sweep, spec);
    const rec: CircularGeometryRecord = {
      id: featId,
      kind: spec.kind,
      centre: { ...this.dividerSettings.pivotMm },
      radiusMm: metrics.actualRadiusMm,
      nominalRadiusMm: spec.radiusMm,
      radiusDeviationMm: metrics.radiusDeviationMm,
      centreDeviationMm: metrics.centreDeviationMm,
      sweepDeg: metrics.sweepDeg,
      points: pts,
      status: metrics.passed ? 'pass' : 'retry',
      feedback: metrics.feedback,
      timestamp: Date.now(),
    };

    if (spec.kind === 'circle') this.circleGeometry = [rec];
    else this.arcGeometry = [rec];

    if (!metrics.passed) {
      this.pushError(metrics.feedback);
      this.correctionHistory.push({ featureId: featId, reason: metrics.feedback, timestamp: Date.now() });
    } else {
      this.errorMessage = null;
    }
    this.emit();
    return { accepted: metrics.passed, message: metrics.feedback };
  }

  // --- Separate Centre Punch + Ball-Peen Hammer Strike System ---
  public setCentrePunchPosition(params: {
    xMm?: number;
    yMm?: number;
    inContact?: boolean;
    tiltDeg?: number;
    selectedCentreId?: CentrePointId;
  }): void {
    const centreId = params.selectedCentreId ?? this.centrePunchState.selectedCentreId;
    const nextTip = {
      xMm:
        params.xMm !== undefined
          ? Number(clamp(params.xMm, 0, 100).toFixed(1))
          : this.centrePunchState.tipCoordMm.xMm,
      yMm:
        params.yMm !== undefined
          ? Number(clamp(params.yMm, 0, 60).toFixed(1))
          : this.centrePunchState.tipCoordMm.yMm,
    };
    this.centrePunchState = {
      tipCoordMm: nextTip,
      inContact: params.inContact !== undefined ? params.inContact : this.centrePunchState.inContact,
      tiltDeg: params.tiltDeg !== undefined ? Number(clamp(params.tiltDeg, 0, 45).toFixed(1)) : this.centrePunchState.tiltDeg,
      selectedCentreId: centreId,
    };
    this.centrePunchPositions[centreId] = { ...nextTip };
    this.errorMessage = null;
    this.emit();
  }

  /**
   * Executes one individual physical ball-peen hammer strike onto the positioned centre punch head.
   * Does NOT auto-create marks for other points and rejects weak, missed, or misaligned strikes.
   */
  public performHammerStrike(params: {
    hammerVelocity: number; // 0..1 normalized swing impulse
    hitPunchHead: boolean;
  }): { valid: boolean; message: string; event: HammerStrikeEvent } {
    const spec =
      REQUIRED_CENTRE_POINTS.find((c) => c.id === this.centrePunchState.selectedCentreId) ??
      REQUIRED_CENTRE_POINTS[0];
    const tip = this.centrePunchState.tipCoordMm;
    const devMm = Number(
      Math.hypot(tip.xMm - spec.coord.xMm, tip.yMm - spec.coord.yMm).toFixed(2),
    );
    const punchAligned = devMm <= spec.alignTolMm;
    const uprightOk = this.centrePunchState.tiltDeg <= OP04_TOLERANCE_CONFIG.punchMinStableTiltDeg;
    const forceOk = params.hammerVelocity >= OP04_TOLERANCE_CONFIG.hammerMinStrikeVelocity;

    let valid = false;
    let reason = '';

    if (this.workpieceStability !== 'verified') {
      reason = 'Seat and stabilize the workpiece on the WB-04 anvil support block before hammering.';
    } else if (!this.centrePunchState.inContact) {
      reason = 'Centre punch tip is not in contact with the workpiece surface.';
    } else if (!params.hitPunchHead) {
      reason = 'Missed the centre punch head! Swing the ball-peen hammer directly onto the striking head.';
    } else if (!forceOk) {
      reason = 'Strike velocity too weak to indent mild steel. Perform a firmer downward hammer swing.';
    } else if (!uprightOk) {
      reason = `Punch tilted ${this.centrePunchState.tiltDeg.toFixed(1)}° (keep within ±${OP04_TOLERANCE_CONFIG.punchMinStableTiltDeg}° of vertical).`;
    } else if (!punchAligned) {
      reason = `Punch misaligned by ${devMm.toFixed(2)} mm from ${spec.shortLabel} (tol ±${spec.alignTolMm.toFixed(1)} mm). Re-align before striking.`;
    } else {
      valid = true;
      reason = `Valid punch indentation created at ${spec.shortLabel} (Δ ${devMm.toFixed(2)} mm).`;
    }

    const event: HammerStrikeEvent = {
      id: `strike_${Date.now()}_${this.hammerStrikeEvents.length}`,
      targetCentreId: spec.id,
      punchCoordMm: { ...tip },
      hammerVelocity: Number(params.hammerVelocity.toFixed(2)),
      punchAligned,
      hammerHitHead: params.hitPunchHead,
      valid,
      reason,
      timestamp: Date.now(),
    };
    this.hammerStrikeEvents.push(event);

    if (valid) {
      const existingIdx = this.punchIndentations.findIndex((p) => p.centreId === spec.id);
      const prevCount = existingIdx >= 0 ? this.punchIndentations[existingIdx].strikeCount : 0;
      const rec: PunchIndentationRecord = {
        centreId: spec.id,
        requiredCoordMm: { ...spec.coord },
        actualCoordMm: { ...tip },
        deviationMm: devMm,
        strikeCount: prevCount + 1,
        indented: true,
        valid: true,
        timestamp: Date.now(),
      };
      if (existingIdx >= 0) this.punchIndentations[existingIdx] = rec;
      else this.punchIndentations.push(rec);
      this.errorMessage = null;

      const nextPoint = REQUIRED_CENTRE_POINTS.find(
        (c) => !this.punchIndentations.some((p) => p.centreId === c.id && p.valid),
      );
      if (nextPoint) {
        this.centrePunchState.selectedCentreId = nextPoint.id;
      }
    } else {
      this.pushError(reason);
      this.correctionHistory.push({
        featureId: spec.id,
        reason,
        timestamp: Date.now(),
      });
    }

    this.emit();
    return { valid, message: reason, event };
  }

  public eraseFeature(featureId: string): void {
    this.perpendicularLines = this.perpendicularLines.filter((r) => r.id !== featureId);
    this.angularLines = this.angularLines.filter((r) => r.id !== featureId);
    this.circleGeometry = this.circleGeometry.filter((r) => r.id !== featureId);
    this.arcGeometry = this.arcGeometry.filter((r) => r.id !== featureId);
    this.correctionHistory.push({
      featureId,
      reason: 'Player cleared feature for re-marking.',
      timestamp: Date.now(),
    });
    this.errorMessage = null;
    this.emit();
  }

  public markTransferredToWb05(): void {
    if (!this.isComplete()) return;
    if (!this.transferredToWb05) {
      this.transferredToWb05 = true;
      this.emit();
    }
  }

  public isGeometricalLayoutComplete(): boolean {
    const perpOk = REQUIRED_PERP_LINES.every((s) =>
      this.perpendicularLines.some((r) => r.id === s.id && r.status === 'pass'),
    );
    const angleOk = this.angularLines.some((r) => r.status === 'pass');
    const circleOk = this.circleGeometry.some((r) => r.id === 'circle_1' && r.status === 'pass');
    const arcOk = this.arcGeometry.some((r) => r.id === 'arc_1' && r.status === 'pass');
    return perpOk && angleOk && circleOk && arcOk;
  }

  public isCentrePunchingComplete(): boolean {
    return REQUIRED_CENTRE_POINTS.every((c) =>
      this.punchIndentations.some(
        (p) => p.centreId === c.id && p.valid && p.strikeCount >= c.requiredValidStrikes,
      ),
    );
  }

  public isComplete(): boolean {
    return (
      this.transferredToWb04 &&
      this.workpieceStability === 'verified' &&
      this.datumAlignment.aligned &&
      this.isGeometricalLayoutComplete() &&
      this.isCentrePunchingComplete()
    );
  }

  public getCurrentStep(): { step: Op04StepId; stepNumber: number } {
    if (this.isComplete()) return { step: 'complete', stepNumber: 5 };
    if (!this.transferredToWb04 || this.workpieceStability !== 'verified' || !this.datumAlignment.aligned) {
      return { step: 'position_workpiece', stepNumber: 1 };
    }
    const perpDone = REQUIRED_PERP_LINES.every((s) =>
      this.perpendicularLines.some((r) => r.id === s.id && r.status === 'pass'),
    );
    if (!perpDone) return { step: 'perpendicular', stepNumber: 2 };
    if (!this.angularLines.some((r) => r.status === 'pass')) return { step: 'angular', stepNumber: 3 };
    const circOk =
      this.circleGeometry.some((r) => r.status === 'pass') &&
      this.arcGeometry.some((r) => r.status === 'pass');
    if (!circOk) return { step: 'divider_circles', stepNumber: 4 };
    return { step: 'centre_punch', stepNumber: 5 };
  }

  private buildInstructorMessage(step: Op04StepId): string {
    switch (step) {
      case 'position_workpiece':
        if (!this.transferredToWb04) return 'Carry the marked workpiece to the WB-04 anvil support block.';
        return 'Press G to open Layout Pad, verify stability, and confirm Op 01 datum alignment.';
      case 'perpendicular':
        return 'Use the Try Square to seat flush against the datum and scribe Perpendicular Lines A (X=22) & B (X=78).';
      case 'angular':
        return 'Unlock Bevel Protractor, set 45.0°, lock blade, and scribe the inclined line manually.';
      case 'divider_circles':
        return 'Adjust Spring Divider radius (R14 circle at 50,30 & R10 arc at 22,30) and sweep around pivot.';
      case 'centre_punch':
        return 'Align the Centre Punch on each point (C1/C2/C3) and strike individually with the Ball-Peen Hammer.';
      case 'complete':
        return 'OPERATION 04 COMPLETED! Workbench 05 unlocked — transfer this workpiece for Final Inspection.';
    }
  }

  public getSnapshot(): Op04Snapshot {
    const { step, stepNumber } = this.getCurrentStep();
    const spec =
      REQUIRED_CENTRE_POINTS.find((c) => c.id === this.centrePunchState.selectedCentreId) ??
      REQUIRED_CENTRE_POINTS[0];
    const devMm = Number(
      Math.hypot(
        this.centrePunchState.tipCoordMm.xMm - spec.coord.xMm,
        this.centrePunchState.tipCoordMm.yMm - spec.coord.yMm,
      ).toFixed(2),
    );
    const aligned = devMm <= spec.alignTolMm && this.centrePunchState.tiltDeg <= OP04_TOLERANCE_CONFIG.punchMinStableTiltDeg;

    const maxAngleDevDeg = Math.max(
      0,
      ...this.perpendicularLines.filter((r) => r.status === 'pass').map((r) => r.angleDeviationDeg),
      ...this.angularLines.filter((r) => r.status === 'pass').map((r) => r.angleDeviationDeg),
    );
    const maxRadiusDevMm = Math.max(
      0,
      ...this.circleGeometry.filter((r) => r.status === 'pass').map((r) => Math.abs(r.radiusDeviationMm)),
      ...this.arcGeometry.filter((r) => r.status === 'pass').map((r) => Math.abs(r.radiusDeviationMm)),
    );
    const maxPunchDevMm = Math.max(
      0,
      ...this.punchIndentations.filter((p) => p.valid).map((p) => p.deviationMm),
    );

    return {
      workpieceId: this.workpieceId,
      step,
      stepNumber,
      transferredToWb04: this.transferredToWb04,
      workpiecePosition: this.workpiecePosition ? { ...this.workpiecePosition } : null,
      workpieceStability: this.workpieceStability,
      datumAlignment: { ...this.datumAlignment },
      trySquareState: { ...this.trySquareState },
      perpendicularLines: this.perpendicularLines.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p })) })),
      protractorSettings: { ...this.protractorSettings },
      angularLines: this.angularLines.map((r) => ({ ...r, points: r.points.map((p) => ({ ...p })) })),
      dividerSettings: {
        ...this.dividerSettings,
        pivotMm: { ...this.dividerSettings.pivotMm },
      },
      circleGeometry: this.circleGeometry.map((r) => ({ ...r, centre: { ...r.centre }, points: r.points.map((p) => ({ ...p })) })),
      arcGeometry: this.arcGeometry.map((r) => ({ ...r, centre: { ...r.centre }, points: r.points.map((p) => ({ ...p })) })),
      centreCoordinates: REQUIRED_CENTRE_POINTS.map((c) => ({ id: c.id, coord: { ...c.coord }, label: c.shortLabel })),
      liveStrokePath: this.liveStrokePath.map((p) => ({ ...p })),
      centrePunchState: {
        ...this.centrePunchState,
        tipCoordMm: { ...this.centrePunchState.tipCoordMm },
        aligned,
        deviationMm: devMm,
      },
      centrePunchPositions: { ...this.centrePunchPositions },
      hammerStrikeEvents: [...this.hammerStrikeEvents],
      punchIndentations: this.punchIndentations.map((p) => ({
        ...p,
        requiredCoordMm: { ...p.requiredCoordMm },
        actualCoordMm: { ...p.actualCoordMm },
      })),
      punchMarkGeometry: this.punchIndentations.map((p) => ({
        id: p.centreId,
        u: p.actualCoordMm.xMm / 100,
        v: p.actualCoordMm.yMm / 60,
        radiusMm: 1.5,
        valid: p.valid,
      })),
      layoutAccuracy: {
        perpDone: REQUIRED_PERP_LINES.filter((s) => this.perpendicularLines.some((r) => r.id === s.id && r.status === 'pass')).length,
        perpTotal: REQUIRED_PERP_LINES.length,
        angleDone: this.angularLines.some((r) => r.status === 'pass') ? 1 : 0,
        circularDone:
          (this.circleGeometry.some((r) => r.status === 'pass') ? 1 : 0) +
          (this.arcGeometry.some((r) => r.status === 'pass') ? 1 : 0),
        circularTotal: REQUIRED_CIRCULAR_FEATURES.length,
        punchDone: REQUIRED_CENTRE_POINTS.filter((c) => this.punchIndentations.some((p) => p.centreId === c.id && p.valid)).length,
        punchTotal: REQUIRED_CENTRE_POINTS.length,
        maxAngleDevDeg: Number(maxAngleDevDeg.toFixed(2)),
        maxRadiusDevMm: Number(maxRadiusDevMm.toFixed(2)),
        maxPunchDevMm: Number(maxPunchDevMm.toFixed(2)),
      },
      alignmentErrors: [...this.alignmentErrors],
      correctionHistory: [...this.correctionHistory],
      geometricalLayoutComplete: this.isGeometricalLayoutComplete(),
      centrePunchingComplete: this.isCentrePunchingComplete(),
      operation04Complete: this.isComplete(),
      transferredToWb05: this.transferredToWb05,
      instructorMessage: this.buildInstructorMessage(step),
      errorMessage: this.errorMessage,
      lastUpdatedAt: this.lastUpdatedAt,
    };
  }

  public saveToStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(
        OP04_STORAGE_KEY,
        JSON.stringify({
          transferredToWb04: this.transferredToWb04,
          workpiecePosition: this.workpiecePosition,
          workpieceStability: this.workpieceStability,
          datumAlignment: this.datumAlignment,
          trySquareState: this.trySquareState,
          perpendicularLines: this.perpendicularLines,
          protractorSettings: this.protractorSettings,
          angularLines: this.angularLines,
          dividerSettings: this.dividerSettings,
          circleGeometry: this.circleGeometry,
          arcGeometry: this.arcGeometry,
          centrePunchPositions: this.centrePunchPositions,
          hammerStrikeEvents: this.hammerStrikeEvents.slice(-24),
          punchIndentations: this.punchIndentations,
          alignmentErrors: this.alignmentErrors,
          correctionHistory: this.correctionHistory,
          transferredToWb05: this.transferredToWb05,
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }

  public loadFromStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(OP04_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      this.transferredToWb04 = Boolean(data.transferredToWb04);
      if (data.workpiecePosition) this.workpiecePosition = data.workpiecePosition;
      if (data.workpieceStability) this.workpieceStability = data.workpieceStability;
      if (data.datumAlignment) this.datumAlignment = data.datumAlignment;
      if (data.trySquareState) this.trySquareState = data.trySquareState;
      if (Array.isArray(data.perpendicularLines)) this.perpendicularLines = data.perpendicularLines;
      if (data.protractorSettings) this.protractorSettings = data.protractorSettings;
      if (Array.isArray(data.angularLines)) this.angularLines = data.angularLines;
      if (data.dividerSettings) this.dividerSettings = { ...this.dividerSettings, ...data.dividerSettings, liveStartAngleDeg: null, liveSweepDeg: 0 };
      if (Array.isArray(data.circleGeometry)) this.circleGeometry = data.circleGeometry;
      if (Array.isArray(data.arcGeometry)) this.arcGeometry = data.arcGeometry;
      if (data.centrePunchPositions) this.centrePunchPositions = data.centrePunchPositions;
      if (Array.isArray(data.hammerStrikeEvents)) this.hammerStrikeEvents = data.hammerStrikeEvents;
      if (Array.isArray(data.punchIndentations)) this.punchIndentations = data.punchIndentations;
      if (Array.isArray(data.alignmentErrors)) this.alignmentErrors = data.alignmentErrors;
      if (Array.isArray(data.correctionHistory)) this.correctionHistory = data.correctionHistory;
      this.transferredToWb05 = Boolean(data.transferredToWb05);
    } catch {
      // Ignore malformed storage
    }
  }

  public reset(): void {
    this.transferredToWb04 = false;
    this.workpiecePosition = null;
    this.workpieceStability = 'unplaced';
    this.datumAlignment = { edge: null, aligned: false, orientationOk: false };
    this.trySquareState = { seatedAgainstDatum: false, bladeAligned: false, offsetXMm: 22.0 };
    this.perpendicularLines = [];
    this.protractorSettings = { angleDeg: 0.0, locked: false, seatedAgainstDatum: false };
    this.angularLines = [];
    this.dividerSettings = {
      radiusMm: 10.0,
      pivotMm: { xMm: 50.0, yMm: 30.0 },
      pivotPlaced: false,
      markingLegContact: false,
      activeFeatureId: 'circle_1',
      liveSweepDeg: 0,
      liveStartAngleDeg: null,
    };
    this.circleGeometry = [];
    this.arcGeometry = [];
    this.liveStrokePath = [];
    this.centrePunchState = {
      tipCoordMm: { xMm: 50.0, yMm: 30.0 },
      inContact: false,
      tiltDeg: 0.0,
      selectedCentreId: 'centre_c1',
    };
    this.centrePunchPositions = { centre_c1: null, centre_c2: null, centre_c3: null };
    this.hammerStrikeEvents = [];
    this.punchIndentations = [];
    this.alignmentErrors = [];
    this.correctionHistory = [];
    this.transferredToWb05 = false;
    this.errorMessage = null;
    if (this.enablePersistence && typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(OP04_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    this.emit();
  }
}
