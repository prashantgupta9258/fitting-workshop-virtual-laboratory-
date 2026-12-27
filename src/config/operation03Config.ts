import { EXERCISE_WORKPIECE_SPEC, WorkpieceEdgeId } from './operation01Config';

export type MarkingLineId = 'reference_line' | 'parallel_line_1' | 'parallel_line_2';

export type MarkingToolId =
  | 'cleaning_cloth'
  | 'marking_medium'
  | 'scriber'
  | 'vernier_height_gauge'
  | 'surface_gauge';

export interface MarkingPoint {
  u: number; // 0..1 across workpiece length (X: 0 = left, 1 = right)
  v: number; // 0..1 across workpiece width (Z: 0 = back, 1 = front)
}

export interface MarkingLineSpec {
  id: MarkingLineId;
  label: string;
  shortLabel: string;
  nominalOffsetMm: number;
  positionToleranceMm: number;
  maxParallelDeviationDeg: number;
  minCoverageFraction: number;
  recommendedTool: 'scriber' | 'vernier_height_gauge' | 'surface_gauge';
  description: string;
}

export interface MarkingStrokeRecord {
  id: MarkingLineId;
  toolUsed: 'scriber' | 'vernier_height_gauge' | 'surface_gauge';
  points: MarkingPoint[];
  nominalOffsetMm: number;
  actualOffsetMm: number;
  deviationMm: number;
  parallelDeviationDeg: number;
  spanFraction: number;
  outOfBounds: boolean;
  interrupted: boolean;
  status: 'pass' | 'retry';
  feedback: string;
  timestamp: number;
}

export const DYE_GRID_SIZE = 4;
export const DYE_READY_COVERAGE_PCT = 88;
export const DYE_DRYING_DURATION_SEC = 3.2;
export const OP03_STORAGE_KEY = 'fwvl_marking_op03_v1';

export const MARKING_TOLERANCE_CONFIG = {
  heightGaugeSettingTolMm: 0.25,
  surfaceGaugeSettingTolMm: 0.5,
  linePositionTolMm: 0.85,
  maxParallelDeviationDeg: 2.2,
  minSpanFraction: 0.72,
  maxPointGap: 0.28,
} as const;

export const OP03_EXERCISE_DRAWING = {
  drawingCode: 'DWG-03',
  title: 'Operation 03 — Parallel Surface Marking Exercise',
  note: 'Educational exercise layout referenced from the prepared Operation 01 datum edge.',
  workpieceLengthMm: EXERCISE_WORKPIECE_SPEC.lengthMm,
  workpieceWidthMm: EXERCISE_WORKPIECE_SPEC.widthMm,
  workpieceThicknessMm: EXERCISE_WORKPIECE_SPEC.thicknessMm,
} as const;

export const REQUIRED_MARKING_LINES: MarkingLineSpec[] = [
  {
    id: 'reference_line',
    label: 'Reference Baseline',
    shortLabel: 'Base 8 mm',
    nominalOffsetMm: 8.0,
    positionToleranceMm: MARKING_TOLERANCE_CONFIG.linePositionTolMm,
    maxParallelDeviationDeg: MARKING_TOLERANCE_CONFIG.maxParallelDeviationDeg,
    minCoverageFraction: MARKING_TOLERANCE_CONFIG.minSpanFraction,
    recommendedTool: 'scriber',
    description: 'Straight datum baseline scribed parallel to the prepared reference edge.',
  },
  {
    id: 'parallel_line_1',
    label: 'Parallel Offset Line 1',
    shortLabel: 'Line 25 mm',
    nominalOffsetMm: 25.0,
    positionToleranceMm: MARKING_TOLERANCE_CONFIG.linePositionTolMm,
    maxParallelDeviationDeg: MARKING_TOLERANCE_CONFIG.maxParallelDeviationDeg,
    minCoverageFraction: MARKING_TOLERANCE_CONFIG.minSpanFraction,
    recommendedTool: 'vernier_height_gauge',
    description: 'First parallel offset line transferred with the locked Vernier Height Gauge.',
  },
  {
    id: 'parallel_line_2',
    label: 'Parallel Offset Line 2',
    shortLabel: 'Line 45 mm',
    nominalOffsetMm: 45.0,
    positionToleranceMm: MARKING_TOLERANCE_CONFIG.linePositionTolMm,
    maxParallelDeviationDeg: MARKING_TOLERANCE_CONFIG.maxParallelDeviationDeg,
    minCoverageFraction: MARKING_TOLERANCE_CONFIG.minSpanFraction,
    recommendedTool: 'surface_gauge',
    description: 'Second parallel offset line scribed along the surface plate datum.',
  },
];

export function getMarkingLineSpec(id: MarkingLineId): MarkingLineSpec {
  return REQUIRED_MARKING_LINES.find((l) => l.id === id) ?? REQUIRED_MARKING_LINES[0];
}

export function mapObjectIdToMarkingTool(objectId: string | null): MarkingToolId | null {
  if (!objectId) return null;
  if (objectId === 'wb03_cleaning_cloth' || objectId === 'wb01_cleaning_cloth') {
    return 'cleaning_cloth';
  }
  if (objectId === 'wb03_marking_medium') return 'marking_medium';
  if (objectId === 'wb03_scriber') return 'scriber';
  if (objectId === 'wb03_vernier_height_gauge') return 'vernier_height_gauge';
  if (objectId === 'wb03_surface_gauge') return 'surface_gauge';
  return null;
}

export function getOffsetFromDatumMm(
  point: MarkingPoint,
  datumEdge: WorkpieceEdgeId,
): number {
  switch (datumEdge) {
    case 'front':
      return (1 - point.v) * EXERCISE_WORKPIECE_SPEC.widthMm;
    case 'back':
      return point.v * EXERCISE_WORKPIECE_SPEC.widthMm;
    case 'left':
      return point.u * EXERCISE_WORKPIECE_SPEC.lengthMm;
    case 'right':
      return (1 - point.u) * EXERCISE_WORKPIECE_SPEC.lengthMm;
  }
}

export function getAlongDatumCoord(
  point: MarkingPoint,
  datumEdge: WorkpieceEdgeId,
): number {
  return datumEdge === 'front' || datumEdge === 'back' ? point.u : point.v;
}

export function datumOffsetMmToLineCoords(
  offsetMm: number,
  datumEdge: WorkpieceEdgeId,
): { p1: MarkingPoint; p2: MarkingPoint } {
  const w = EXERCISE_WORKPIECE_SPEC.widthMm;
  const l = EXERCISE_WORKPIECE_SPEC.lengthMm;
  switch (datumEdge) {
    case 'front': {
      const v = Math.max(0, Math.min(1, 1 - offsetMm / w));
      return { p1: { u: 0.02, v }, p2: { u: 0.98, v } };
    }
    case 'back': {
      const v = Math.max(0, Math.min(1, offsetMm / w));
      return { p1: { u: 0.02, v }, p2: { u: 0.98, v } };
    }
    case 'left': {
      const u = Math.max(0, Math.min(1, offsetMm / l));
      return { p1: { u, v: 0.02 }, p2: { u, v: 0.98 } };
    }
    case 'right': {
      const u = Math.max(0, Math.min(1, 1 - offsetMm / l));
      return { p1: { u, v: 0.02 }, p2: { u, v: 0.98 } };
    }
  }
}

export function decomposeHeightGaugeVernier(
  rawMm: number,
  leastCountMm = 0.02,
): { mainScaleMm: number; coincidingDiv: number; totalMm: number } {
  const clamped = Math.max(0, Math.min(300, rawMm));
  const rounded = Math.round(clamped / leastCountMm) * leastCountMm;
  const mainScaleMm = Math.floor(rounded + 1e-6);
  const remainder = Math.max(0, rounded - mainScaleMm);
  const coincidingDiv = Math.min(
    Math.round(1 / leastCountMm) - 1,
    Math.round(remainder / leastCountMm),
  );
  return {
    mainScaleMm,
    coincidingDiv,
    totalMm: Number((mainScaleMm + coincidingDiv * leastCountMm).toFixed(2)),
  };
}

export interface EvaluatedStrokeMetrics {
  actualOffsetMm: number;
  deviationMm: number;
  parallelDeviationDeg: number;
  spanFraction: number;
  outOfBounds: boolean;
  interrupted: boolean;
  passed: boolean;
  feedback: string;
}

export function evaluateMarkingStroke(
  points: MarkingPoint[],
  datumEdge: WorkpieceEdgeId,
  spec: MarkingLineSpec,
): EvaluatedStrokeMetrics {
  if (points.length < 2) {
    return {
      actualOffsetMm: 0,
      deviationMm: spec.nominalOffsetMm,
      parallelDeviationDeg: 90,
      spanFraction: 0,
      outOfBounds: false,
      interrupted: true,
      passed: false,
      feedback: 'Stroke too short. Move the scriber steadily across the coated surface.',
    };
  }

  let outOfBounds = false;
  let interrupted = false;
  let sumOffsetMm = 0;
  let minAlong = Infinity;
  let maxAlong = -Infinity;

  const isHorizontal = datumEdge === 'front' || datumEdge === 'back';
  const spanLenMm = isHorizontal
    ? EXERCISE_WORKPIECE_SPEC.lengthMm
    : EXERCISE_WORKPIECE_SPEC.widthMm;

  const xs: number[] = [];
  const ys: number[] = [];

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.u < 0 || p.u > 1 || p.v < 0 || p.v > 1) {
      outOfBounds = true;
    }
    const offset = getOffsetFromDatumMm(p, datumEdge);
    const along = getAlongDatumCoord(p, datumEdge);
    sumOffsetMm += offset;
    if (along < minAlong) minAlong = along;
    if (along > maxAlong) maxAlong = along;
    xs.push(along * spanLenMm);
    ys.push(offset);

    if (i > 0) {
      const prev = points[i - 1];
      const gap = Math.hypot(p.u - prev.u, p.v - prev.v);
      if (gap > MARKING_TOLERANCE_CONFIG.maxPointGap) {
        interrupted = true;
      }
    }
  }

  const actualOffsetMm = Number((sumOffsetMm / points.length).toFixed(2));
  const deviationMm = Number((actualOffsetMm - spec.nominalOffsetMm).toFixed(2));
  const spanFraction = Number(Math.max(0, Math.min(1, maxAlong - minAlong)).toFixed(2));

  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) * (xs[i] - meanX);
  }
  const slope = den > 1e-4 ? num / den : 0;
  const parallelDeviationDeg = Number(
    Math.abs((Math.atan(slope) * 180) / Math.PI).toFixed(2),
  );

  if (outOfBounds) {
    return {
      actualOffsetMm,
      deviationMm,
      parallelDeviationDeg,
      spanFraction,
      outOfBounds,
      interrupted,
      passed: false,
      feedback: 'Scriber moved outside the workpiece boundary. Keep contact inside the coated plate.',
    };
  }
  if (interrupted) {
    return {
      actualOffsetMm,
      deviationMm,
      parallelDeviationDeg,
      spanFraction,
      outOfBounds,
      interrupted,
      passed: false,
      feedback: 'Interrupted marking line detected. Maintain steady contact across the full pass.',
    };
  }
  if (spanFraction < spec.minCoverageFraction) {
    return {
      actualOffsetMm,
      deviationMm,
      parallelDeviationDeg,
      spanFraction,
      outOfBounds,
      interrupted,
      passed: false,
      feedback: `Line covers only ${Math.round(spanFraction * 100)}% of the edge (need at least ${Math.round(spec.minCoverageFraction * 100)}%).`,
    };
  }
  if (Math.abs(deviationMm) > spec.positionToleranceMm) {
    return {
      actualOffsetMm,
      deviationMm,
      parallelDeviationDeg,
      spanFraction,
      outOfBounds,
      interrupted,
      passed: false,
      feedback: `Offset ${actualOffsetMm.toFixed(2)} mm is off by ${Math.abs(deviationMm).toFixed(2)} mm from ${spec.nominalOffsetMm.toFixed(2)} mm (tol ±${spec.positionToleranceMm.toFixed(2)} mm).`,
    };
  }
  if (parallelDeviationDeg > spec.maxParallelDeviationDeg) {
    return {
      actualOffsetMm,
      deviationMm,
      parallelDeviationDeg,
      spanFraction,
      outOfBounds,
      interrupted,
      passed: false,
      feedback: `Non-parallel line (${parallelDeviationDeg.toFixed(2)}° tilt, max ${spec.maxParallelDeviationDeg.toFixed(1)}°). Keep the gauge steady against the datum.`,
    };
  }

  return {
    actualOffsetMm,
    deviationMm,
    parallelDeviationDeg,
    spanFraction,
    outOfBounds,
    interrupted,
    passed: true,
    feedback: `${spec.label} scribed at ${actualOffsetMm.toFixed(2)} mm (Δ ${deviationMm >= 0 ? '+' : ''}${deviationMm.toFixed(2)} mm, ${parallelDeviationDeg.toFixed(2)}°) — PASS`,
  };
}
