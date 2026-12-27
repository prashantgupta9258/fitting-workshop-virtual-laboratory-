import { EXERCISE_WORKPIECE_SPEC } from './operation01Config';
import { TRAINING_SPECIMEN_SPEC } from './operation02Config';
import { REQUIRED_CENTRE_POINTS, REQUIRED_ANGULAR_LINE, REQUIRED_PERP_LINES } from './operation04Config';

export type InspectionCheckId =
  | 'surface_datum'
  | 'dimensions_op02'
  | 'surface_marking_op03'
  | 'geometry_layout_op04'
  | 'centre_punch_op04';

export type InspectionToolId =
  | 'steel_rule'
  | 'vernier_caliper'
  | 'outside_caliper'
  | 'try_square'
  | 'bevel_protractor'
  | 'magnifying_glass';

export type InspectionStageId =
  | 'stage_1_setup'
  | 'stage_2_dimensional'
  | 'stage_3_outside_caliper'
  | 'stage_4_squareness'
  | 'stage_5_angles'
  | 'stage_6_magnifier_punch'
  | 'stage_7_final_report';

export type ToleranceStatus = 'PASS' | 'FAIL' | 'PENDING';

export interface InspectionStageSpec {
  id: InspectionStageId;
  order: number;
  title: string;
  shortLabel: string;
  requiredTool: InspectionToolId | null;
  instruction: string;
}

export interface InspectionCheckSpec {
  id: InspectionCheckId;
  title: string;
  toolRecommended: string;
  weightPct: number;
  criteria: string;
}

export interface ToleranceCheckResult {
  id: string;
  parameter: string;
  source: string;
  nominal: number;
  actual: number | null;
  unit: 'mm' | '°';
  tolerance: number;
  error: number | null;
  absError: number | null;
  withinTolerance: boolean;
  status: ToleranceStatus;
  correctiveInstruction: string | null;
}

export const OP05_STORAGE_KEY = 'fwvl_inspection_op05_v2';
export const OP05_MIN_PASS_SCORE_PCT = 50;

export const OP05_TOLERANCE_CONFIG = {
  ruleLengthTolMm: 1.0,
  ruleWidthTolMm: 1.0,
  vernierLengthTolMm: 0.2,
  vernierWidthTolMm: 0.2,
  vernierThicknessTolMm: 0.2,
  outsideCaliperTolMm: 0.35,
  internalSlotTolMm: 0.25,
  pocketDepthTolMm: 0.25,
  markingLineTolMm: 0.85,
  squarenessTolDeg: 1.5,
  protractorAngleTolDeg: 2.0,
  radiusTolMm: 1.5,
  punchPositionTolMm: 1.8,
  minInspectionZoom: 1.0,
  maxInspectionZoom: 2.8,
  defaultInspectionZoom: 2.4,
};

export const INSPECTION_TOOL_LABELS: Record<InspectionToolId, string> = {
  steel_rule: 'Steel Rule',
  vernier_caliper: 'Vernier Caliper',
  outside_caliper: 'Outside Caliper',
  try_square: 'Try Square (90°)',
  bevel_protractor: 'Bevel Protractor',
  magnifying_glass: 'Magnifying Glass (3.5×)',
};

export const INSPECTION_STAGES: InspectionStageSpec[] = [
  {
    id: 'stage_1_setup',
    order: 1,
    title: 'Workpiece Setup & Datum Confirmation',
    shortLabel: '1. Setup',
    requiredTool: null,
    instruction: 'Seat wb01_steel_workpiece on the WB-05 Inspection Table Pad and confirm the Op 01 datum edge.',
  },
  {
    id: 'stage_2_dimensional',
    order: 2,
    title: 'Steel Rule & Vernier Verification',
    shortLabel: '2. Rule/Vernier',
    requiredTool: 'vernier_caliper',
    instruction: 'Re-verify length (100 mm), width (60 mm), and thickness (8 mm) with Steel Rule and Vernier Caliper.',
  },
  {
    id: 'stage_3_outside_caliper',
    order: 3,
    title: 'Outside Caliper External Comparison',
    shortLabel: '3. Out Caliper',
    requiredTool: 'outside_caliper',
    instruction: 'Adjust the bow Outside Caliper legs to match workpiece length, width, and thickness and record each check.',
  },
  {
    id: 'stage_4_squareness',
    order: 4,
    title: 'Try Square Perpendicularity Check (90°)',
    shortLabel: '4. Try Square',
    requiredTool: 'try_square',
    instruction: 'Seat the WB-05 Try Square against the datum edge to verify perpendicular lines at X=22 mm and X=78 mm.',
  },
  {
    id: 'stage_5_angles',
    order: 5,
    title: 'Protractor Angular Layout Check (45°)',
    shortLabel: '5. Protractor',
    requiredTool: 'bevel_protractor',
    instruction: 'Align the WB-05 Inspection Protractor blade to measure the scribed 45.0° angular layout line.',
  },
  {
    id: 'stage_6_magnifier_punch',
    order: 6,
    title: 'Magnified Visual Centre-Punch Inspection',
    shortLabel: '6. Magnifier',
    requiredTool: 'magnifying_glass',
    instruction: 'Drag the 3.5× magnifying loupe over C1, C2, and C3 to visually inspect indentation sharpness and centering.',
  },
  {
    id: 'stage_7_final_report',
    order: 7,
    title: 'Tolerance Verification & LAB-05 Sign-Off',
    shortLabel: '7. Report',
    requiredTool: null,
    instruction: 'Review actual vs. nominal comparisons and live tolerances on LAB-05, verify all rows, and sign off.',
  },
];

export const FINAL_INSPECTION_CHECKS: InspectionCheckSpec[] = [
  {
    id: 'surface_datum',
    title: 'Surface Prep & Datum Edge',
    toolRecommended: 'Try Square / Steel Rule',
    weightPct: 15,
    criteria: 'Mill scale/oil removed, burrs filed smooth, datum edge confirmed.',
  },
  {
    id: 'dimensions_op02',
    title: 'Dimensional Verification (LAB-02 + Outside Caliper)',
    toolRecommended: 'Vernier Caliper / Outside Caliper',
    weightPct: 20,
    criteria: '100 × 60 × 8 mm workpiece and specimen measurements verified within tolerance.',
  },
  {
    id: 'surface_marking_op03',
    title: 'Parallel Marking Lines (DWG-03)',
    toolRecommended: 'Steel Rule / Height Gauge',
    weightPct: 20,
    criteria: 'Prussian-blue dye coated cleanly and 3 parallel lines within ±0.85 mm.',
  },
  {
    id: 'geometry_layout_op04',
    title: 'Geometrical Layout (DWG-04 · Square & Protractor)',
    toolRecommended: 'Try Square / Bevel Protractor',
    weightPct: 25,
    criteria: '2 perpendicular lines (±1.5°), 45° angular line (±2.0°), R14 circle & R10 arc verified.',
  },
  {
    id: 'centre_punch_op04',
    title: 'Centre-Punch Indentations (3.5× Magnifier)',
    toolRecommended: 'Magnifying Inspection Glass',
    weightPct: 20,
    criteria: 'All 3 centre points visually inspected under 3.5× magnification within ±1.8 mm.',
  },
];

export const WB05_OUTSIDE_CALIPER_TARGETS = [
  { id: 'length' as const, label: 'Length', nominalMm: EXERCISE_WORKPIECE_SPEC.lengthMm, tolMm: OP05_TOLERANCE_CONFIG.outsideCaliperTolMm },
  { id: 'width' as const, label: 'Width', nominalMm: EXERCISE_WORKPIECE_SPEC.widthMm, tolMm: OP05_TOLERANCE_CONFIG.outsideCaliperTolMm },
  { id: 'thickness' as const, label: 'Thickness', nominalMm: EXERCISE_WORKPIECE_SPEC.thicknessMm, tolMm: OP05_TOLERANCE_CONFIG.outsideCaliperTolMm },
];

export const WB05_SPEC_NOMINALS = {
  lengthMm: EXERCISE_WORKPIECE_SPEC.lengthMm,
  widthMm: EXERCISE_WORKPIECE_SPEC.widthMm,
  thicknessMm: EXERCISE_WORKPIECE_SPEC.thicknessMm,
  internalSlotMm: TRAINING_SPECIMEN_SPEC.internalSlotWidthMm,
  pocketDepthMm: TRAINING_SPECIMEN_SPEC.pocketDepthMm,
  perpLines: REQUIRED_PERP_LINES,
  angularLine: REQUIRED_ANGULAR_LINE,
  centres: REQUIRED_CENTRE_POINTS,
};

export function mapObjectIdToInspectionTool(objectId: string | null): InspectionToolId | null {
  if (!objectId) return null;
  if (objectId === 'wb05_steel_rule' || objectId === 'wb02_steel_rule' || objectId === 'wb01_steel_rule') {
    return 'steel_rule';
  }
  if (objectId === 'wb05_vernier_caliper' || objectId === 'wb02_vernier_caliper') {
    return 'vernier_caliper';
  }
  if (objectId === 'wb05_outside_caliper') {
    return 'outside_caliper';
  }
  if (objectId === 'wb05_try_square' || objectId === 'wb04_try_square' || objectId === 'wb01_try_square') {
    return 'try_square';
  }
  if (objectId === 'wb05_protractor' || objectId === 'wb04_bevel_protractor') {
    return 'bevel_protractor';
  }
  if (objectId === 'wb05_magnifying_glass') {
    return 'magnifying_glass';
  }
  return null;
}

export function evaluateToleranceCheck(params: {
  id: string;
  parameter: string;
  source: string;
  nominal: number;
  actual: number | null | undefined;
  unit: 'mm' | '°';
  tolerance: number;
  correctiveHint?: string;
}): ToleranceCheckResult {
  if (params.actual === null || params.actual === undefined || Number.isNaN(params.actual)) {
    return {
      id: params.id,
      parameter: params.parameter,
      source: params.source,
      nominal: params.nominal,
      actual: null,
      unit: params.unit,
      tolerance: params.tolerance,
      error: null,
      absError: null,
      withinTolerance: false,
      status: 'PENDING',
      correctiveInstruction:
        params.correctiveHint ??
        `Measure ${params.parameter} at ${params.source} (target ${params.nominal.toFixed(2)} ±${params.tolerance.toFixed(2)} ${params.unit}).`,
    };
  }
  const error = Number((params.actual - params.nominal).toFixed(3));
  const absError = Number(Math.abs(error).toFixed(3));
  const withinTolerance = absError <= params.tolerance + 1e-6;
  return {
    id: params.id,
    parameter: params.parameter,
    source: params.source,
    nominal: params.nominal,
    actual: Number(params.actual.toFixed(2)),
    unit: params.unit,
    tolerance: params.tolerance,
    error,
    absError,
    withinTolerance,
    status: withinTolerance ? 'PASS' : 'FAIL',
    correctiveInstruction: withinTolerance
      ? null
      : params.correctiveHint
        ? `Re-check (${error >= 0 ? '+' : ''}${error.toFixed(2)} ${params.unit} exceeds ±${params.tolerance.toFixed(2)}): ${params.correctiveHint}`
        : `Adjust & re-measure ${params.parameter} at ${params.source} within ±${params.tolerance.toFixed(2)} ${params.unit}.`,
  };
}

export function computePracticalGrade(scorePct: number): {
  grade: 'A+' | 'A' | 'B' | 'C' | 'INC';
  passed: boolean;
} {
  if (scorePct >= 92) return { grade: 'A+', passed: true };
  if (scorePct >= 80) return { grade: 'A', passed: true };
  if (scorePct >= 65) return { grade: 'B', passed: true };
  if (scorePct >= 50) return { grade: 'C', passed: true };
  return { grade: 'INC', passed: false };
}
