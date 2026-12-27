import { EXERCISE_WORKPIECE_SPEC, WorkpieceEdgeId } from './operation01Config';
import { MarkingPoint } from './operation03Config';

export type LayoutFeatureId =
  | 'perp_line_1'
  | 'perp_line_2'
  | 'angle_line_1'
  | 'circle_1'
  | 'arc_1';

export type CentrePointId = 'centre_c1' | 'centre_c2' | 'centre_c3';

export type LayoutToolId =
  | 'try_square'
  | 'divider'
  | 'bevel_protractor'
  | 'scriber'
  | 'surface_gauge'
  | 'centre_punch'
  | 'ball_peen_hammer';

export interface MmPoint {
  xMm: number; // 0..100 along workpiece length (u = xMm / 100)
  yMm: number; // 0..60 along workpiece width from back=0 to front=60 (v = yMm / 60)
}

export interface PerpendicularLineSpec {
  id: 'perp_line_1' | 'perp_line_2';
  label: string;
  xMm: number;
  yStartMm: number;
  yEndMm: number;
  posTolMm: number;
  angleTolDeg: number;
  minSpanFraction: number;
}

export interface AngularLineSpec {
  id: 'angle_line_1';
  label: string;
  origin: MmPoint;
  angleDeg: number; // Measured from +X axis toward +Y (down on top view)
  lengthMm: number;
  angleTolDeg: number;
  posTolMm: number;
  minLengthMm: number;
}

export interface CircularFeatureSpec {
  id: 'circle_1' | 'arc_1';
  label: string;
  kind: 'circle' | 'arc';
  centre: MmPoint;
  radiusMm: number;
  radiusTolMm: number;
  centreTolMm: number;
  minSweepDeg: number;
  targetStartDeg: number;
  targetEndDeg: number;
}

export interface CentrePointSpec {
  id: CentrePointId;
  label: string;
  shortLabel: string;
  coord: MmPoint;
  alignTolMm: number;
  requiredValidStrikes: number;
  description: string;
}

export const OP04_STORAGE_KEY = 'fwvl_layout_op04_v1';

export const OP04_TOLERANCE_CONFIG = {
  trySquareAlignTolDeg: 2.5,
  protractorSettingTolDeg: 1.5,
  dividerRadiusTolMm: 1.2,
  punchAlignTolMm: 1.8,
  punchMinStableTiltDeg: 12,
  hammerMinStrikeVelocity: 0.45,
} as const;

export const OP04_EXERCISE_DRAWING = {
  drawingCode: 'DWG-04',
  title: 'Operation 04 — Geometrical Layout & Centre Punching',
  note: 'Configurable practical drawing on the same 100 × 60 × 8 mm mild-steel plate carrying Op 01–03 markings.',
  workpieceLengthMm: EXERCISE_WORKPIECE_SPEC.lengthMm,
  workpieceWidthMm: EXERCISE_WORKPIECE_SPEC.widthMm,
  workpieceThicknessMm: EXERCISE_WORKPIECE_SPEC.thicknessMm,
} as const;

export const REQUIRED_PERP_LINES: PerpendicularLineSpec[] = [
  {
    id: 'perp_line_1',
    label: 'Perpendicular Line A (X = 22 mm)',
    xMm: 22.0,
    yStartMm: 4.0,
    yEndMm: 56.0,
    posTolMm: 1.4,
    angleTolDeg: 2.5,
    minSpanFraction: 0.72,
  },
  {
    id: 'perp_line_2',
    label: 'Perpendicular Line B (X = 78 mm)',
    xMm: 78.0,
    yStartMm: 4.0,
    yEndMm: 56.0,
    posTolMm: 1.4,
    angleTolDeg: 2.5,
    minSpanFraction: 0.72,
  },
];

export const REQUIRED_ANGULAR_LINE: AngularLineSpec = {
  id: 'angle_line_1',
  label: 'Inclined Line (45° from X = 56, Y = 52)',
  origin: { xMm: 56.0, yMm: 52.0 },
  angleDeg: 45.0, // Goes from (56, 52) up-right toward (88, 20) in standard mm coordinates
  lengthMm: 36.0,
  angleTolDeg: 2.5,
  posTolMm: 2.0,
  minLengthMm: 22.0,
};

export const REQUIRED_CIRCULAR_FEATURES: CircularFeatureSpec[] = [
  {
    id: 'circle_1',
    label: 'Pitch Circle (Ø28 mm, R14 mm)',
    kind: 'circle',
    centre: { xMm: 50.0, yMm: 30.0 },
    radiusMm: 14.0,
    radiusTolMm: 1.2,
    centreTolMm: 1.8,
    minSweepDeg: 300,
    targetStartDeg: 0,
    targetEndDeg: 360,
  },
  {
    id: 'arc_1',
    label: 'Corner Radius Arc (R10 mm)',
    kind: 'arc',
    centre: { xMm: 22.0, yMm: 30.0 },
    radiusMm: 10.0,
    radiusTolMm: 1.2,
    centreTolMm: 1.8,
    minSweepDeg: 140,
    targetStartDeg: -90,
    targetEndDeg: 90,
  },
];

export const REQUIRED_CENTRE_POINTS: CentrePointSpec[] = [
  {
    id: 'centre_c1',
    label: 'Circle Centre C1 (50, 30 mm)',
    shortLabel: 'C1 (50,30)',
    coord: { xMm: 50.0, yMm: 30.0 },
    alignTolMm: OP04_TOLERANCE_CONFIG.punchAlignTolMm,
    requiredValidStrikes: 1,
    description: 'Centre point for the Ø28 mm (R14) pitch circle.',
  },
  {
    id: 'centre_c2',
    label: 'Arc Centre C2 (22, 30 mm)',
    shortLabel: 'C2 (22,30)',
    coord: { xMm: 22.0, yMm: 30.0 },
    alignTolMm: OP04_TOLERANCE_CONFIG.punchAlignTolMm,
    requiredValidStrikes: 1,
    description: 'Intersection of Perpendicular Line A and the R10 mm arc centre.',
  },
  {
    id: 'centre_c3',
    label: 'Intersection C3 (78, 35 mm)',
    shortLabel: 'C3 (78,35)',
    coord: { xMm: 78.0, yMm: 35.0 },
    alignTolMm: OP04_TOLERANCE_CONFIG.punchAlignTolMm,
    requiredValidStrikes: 1,
    description: 'Intersection of Op 03 Parallel Line 1 (25 mm from front) and Perpendicular Line B.',
  },
];

export function normToMm(p: MarkingPoint): MmPoint {
  return {
    xMm: p.u * EXERCISE_WORKPIECE_SPEC.lengthMm,
    yMm: p.v * EXERCISE_WORKPIECE_SPEC.widthMm,
  };
}

export function mmToNorm(p: MmPoint): MarkingPoint {
  return {
    u: p.xMm / EXERCISE_WORKPIECE_SPEC.lengthMm,
    v: p.yMm / EXERCISE_WORKPIECE_SPEC.widthMm,
  };
}

export function mapObjectIdToLayoutTool(objectId: string | null): LayoutToolId | null {
  if (!objectId) return null;
  if (
    objectId === 'wb04_try_square' ||
    objectId === 'wb01_try_square' ||
    objectId === 'wb05_try_square'
  ) {
    return 'try_square';
  }
  if (objectId === 'wb04_divider') return 'divider';
  if (objectId === 'wb04_bevel_protractor' || objectId === 'wb05_protractor') {
    return 'bevel_protractor';
  }
  if (objectId === 'wb04_scriber' || objectId === 'wb03_scriber') return 'scriber';
  if (objectId === 'wb03_surface_gauge') return 'surface_gauge';
  if (objectId === 'wb04_centre_punch') return 'centre_punch';
  if (objectId === 'wb04_ball_peen_hammer') return 'ball_peen_hammer';
  return null;
}

export interface EvaluatedPerpMetrics {
  actualXMm: number;
  deviationMm: number;
  angleDeviationDeg: number; // Deviation from 90.00° perpendicular
  spanFraction: number;
  passed: boolean;
  feedback: string;
}

export function evaluatePerpendicularStroke(
  points: MarkingPoint[],
  spec: PerpendicularLineSpec,
): EvaluatedPerpMetrics {
  if (points.length < 3) {
    return {
      actualXMm: 0,
      deviationMm: spec.xMm,
      angleDeviationDeg: 90,
      spanFraction: 0,
      passed: false,
      feedback: 'Stroke too short. Move the scriber steadily along the try-square blade.',
    };
  }
  const mmPts = points.map(normToMm);
  const xs = mmPts.map((p) => p.xMm);
  const ys = mmPts.map((p) => p.yMm);
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanFraction = Number(
    Math.max(0, Math.min(1, (maxY - minY) / (spec.yEndMm - spec.yStartMm))).toFixed(2),
  );

  // Regress x on y (dx/dy = 0 for a perfectly vertical perpendicular line)
  let num = 0;
  let den = 0;
  for (let i = 0; i < ys.length; i++) {
    num += (ys[i] - meanY) * (xs[i] - meanX);
    den += (ys[i] - meanY) * (ys[i] - meanY);
  }
  const slopeDxDy = den > 1e-4 ? num / den : 0;
  const angleDeviationDeg = Number(
    Math.abs((Math.atan(slopeDxDy) * 180) / Math.PI).toFixed(2),
  );
  const actualXMm = Number(meanX.toFixed(2));
  const deviationMm = Number((actualXMm - spec.xMm).toFixed(2));

  if (spanFraction < spec.minSpanFraction) {
    return {
      actualXMm,
      deviationMm,
      angleDeviationDeg,
      spanFraction,
      passed: false,
      feedback: `Perpendicular line covers only ${Math.round(spanFraction * 100)}% (need ≥${Math.round(spec.minSpanFraction * 100)}%).`,
    };
  }
  if (Math.abs(deviationMm) > spec.posTolMm) {
    return {
      actualXMm,
      deviationMm,
      angleDeviationDeg,
      spanFraction,
      passed: false,
      feedback: `X offset ${actualXMm.toFixed(1)} mm is off by ${Math.abs(deviationMm).toFixed(1)} mm from ${spec.xMm.toFixed(1)} mm.`,
    };
  }
  if (angleDeviationDeg > spec.angleTolDeg) {
    return {
      actualXMm,
      deviationMm,
      angleDeviationDeg,
      spanFraction,
      passed: false,
      feedback: `Line deviates ${angleDeviationDeg.toFixed(2)}° from true 90° perpendicular (max ${spec.angleTolDeg.toFixed(1)}°).`,
    };
  }
  return {
    actualXMm,
    deviationMm,
    angleDeviationDeg,
    spanFraction,
    passed: true,
    feedback: `${spec.label} scribed at X=${actualXMm.toFixed(2)} mm (${angleDeviationDeg.toFixed(2)}° off 90°) — PASS`,
  };
}

export interface EvaluatedAngleMetrics {
  actualAngleDeg: number;
  angleDeviationDeg: number;
  lengthMm: number;
  originErrorMm: number;
  passed: boolean;
  feedback: string;
}

export function evaluateAngularStroke(
  points: MarkingPoint[],
  spec: AngularLineSpec,
): EvaluatedAngleMetrics {
  if (points.length < 3) {
    return {
      actualAngleDeg: 0,
      angleDeviationDeg: 90,
      lengthMm: 0,
      originErrorMm: 99,
      passed: false,
      feedback: 'Stroke too short. Guide the scriber steadily along the locked bevel protractor blade.',
    };
  }
  const mmPts = points.map(normToMm);
  const first = mmPts[0];
  const last = mmPts[mmPts.length - 1];
  const dx = last.xMm - first.xMm;
  const dy = first.yMm - last.yMm; // +Y upward in engineering view
  const lengthMm = Number(Math.hypot(dx, dy).toFixed(2));
  const rawAngle = (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI;
  const actualAngleDeg = Number(rawAngle.toFixed(2));
  const angleDeviationDeg = Number(Math.abs(actualAngleDeg - spec.angleDeg).toFixed(2));

  // Minimum distance of stroke endpoints to nominal origin
  const dFirst = Math.hypot(first.xMm - spec.origin.xMm, first.yMm - spec.origin.yMm);
  const dLast = Math.hypot(last.xMm - spec.origin.xMm, last.yMm - spec.origin.yMm);
  const originErrorMm = Number(Math.min(dFirst, dLast).toFixed(2));

  if (lengthMm < spec.minLengthMm) {
    return {
      actualAngleDeg,
      angleDeviationDeg,
      lengthMm,
      originErrorMm,
      passed: false,
      feedback: `Angular line length ${lengthMm.toFixed(1)} mm is too short (need ≥${spec.minLengthMm} mm).`,
    };
  }
  if (originErrorMm > spec.posTolMm * 2.5) {
    return {
      actualAngleDeg,
      angleDeviationDeg,
      lengthMm,
      originErrorMm,
      passed: false,
      feedback: `Line misses datum corner (${spec.origin.xMm}, ${spec.origin.yMm} mm) by ${originErrorMm.toFixed(1)} mm.`,
    };
  }
  if (angleDeviationDeg > spec.angleTolDeg) {
    return {
      actualAngleDeg,
      angleDeviationDeg,
      lengthMm,
      originErrorMm,
      passed: false,
      feedback: `Angular deviation ${angleDeviationDeg.toFixed(2)}° from ${spec.angleDeg.toFixed(1)}° (tol ±${spec.angleTolDeg.toFixed(1)}°).`,
    };
  }
  return {
    actualAngleDeg,
    angleDeviationDeg,
    lengthMm,
    originErrorMm,
    passed: true,
    feedback: `Angular line scribed at ${actualAngleDeg.toFixed(2)}° (Δ ${angleDeviationDeg.toFixed(2)}°, ${lengthMm.toFixed(1)} mm) — PASS`,
  };
}

export interface EvaluatedCircleMetrics {
  centreDeviationMm: number;
  actualRadiusMm: number;
  radiusDeviationMm: number;
  sweepDeg: number;
  passed: boolean;
  feedback: string;
}

export function evaluateCircularStroke(
  pivotMm: MmPoint,
  setRadiusMm: number,
  sweepDeg: number,
  spec: CircularFeatureSpec,
): EvaluatedCircleMetrics {
  const centreDeviationMm = Number(
    Math.hypot(pivotMm.xMm - spec.centre.xMm, pivotMm.yMm - spec.centre.yMm).toFixed(2),
  );
  const actualRadiusMm = Number(setRadiusMm.toFixed(2));
  const radiusDeviationMm = Number((actualRadiusMm - spec.radiusMm).toFixed(2));
  const cleanSweep = Number(Math.max(0, Math.min(360, sweepDeg)).toFixed(1));

  if (centreDeviationMm > spec.centreTolMm) {
    return {
      centreDeviationMm,
      actualRadiusMm,
      radiusDeviationMm,
      sweepDeg: cleanSweep,
      passed: false,
      feedback: `Divider pivot is off-centre by ${centreDeviationMm.toFixed(2)} mm (tol ±${spec.centreTolMm.toFixed(1)} mm).`,
    };
  }
  if (Math.abs(radiusDeviationMm) > spec.radiusTolMm) {
    return {
      centreDeviationMm,
      actualRadiusMm,
      radiusDeviationMm,
      sweepDeg: cleanSweep,
      passed: false,
      feedback: `Divider radius ${actualRadiusMm.toFixed(2)} mm differs from ${spec.radiusMm.toFixed(2)} mm by ${Math.abs(radiusDeviationMm).toFixed(2)} mm.`,
    };
  }
  if (cleanSweep < spec.minSweepDeg) {
    return {
      centreDeviationMm,
      actualRadiusMm,
      radiusDeviationMm,
      sweepDeg: cleanSweep,
      passed: false,
      feedback: `Incomplete ${spec.kind}: rotated ${Math.round(cleanSweep)}° (need ≥${spec.minSweepDeg}°).`,
    };
  }
  return {
    centreDeviationMm,
    actualRadiusMm,
    radiusDeviationMm,
    sweepDeg: cleanSweep,
    passed: true,
    feedback: `${spec.label} scribed (R=${actualRadiusMm.toFixed(2)} mm, ${Math.round(cleanSweep)}° sweep) — PASS`,
  };
}

export function getExpectedDatumLabel(edge: WorkpieceEdgeId | null): string {
  return edge ? edge.toUpperCase() : 'FRONT';
}
