import {
  GripPoseType,
  HandHoldingMode,
  ToolWeightCategory,
  Vec3,
} from '../types/workshop';

export type MechanicalKind =
  | 'bench_vice'
  | 'vernier_caliper'
  | 'outside_micrometer'
  | 'depth_micrometer'
  | 'inside_gauge'
  | 'spring_divider'
  | 'bevel_protractor'
  | 'surface_gauge'
  | 'vernier_height_gauge'
  | 'marking_medium'
  | 'bench_drawer';

export interface ToolHandlingProfile {
  holdingMode: HandHoldingMode;
  weightCategory: ToolWeightCategory;
  gripPose: GripPoseType;
  rightHandOffset: Vec3;
  rightHandRot: Vec3;
  leftSupportOffset?: Vec3;
  reachDurationSec: number;
  placeDurationSec: number;
  inspectDistance: number;
  inspectScale: number;
  halfExtentsM: Vec3;
  mechanicalKind?: MechanicalKind;
  hasLockMechanism?: boolean;
  surfaceLevel?: number;
}

const DEFAULT_PROFILE: ToolHandlingProfile = {
  holdingMode: 'one_handed',
  weightCategory: 'light',
  gripPose: 'power',
  rightHandOffset: { x: 0.0, y: 0.015, z: -0.02 },
  rightHandRot: { x: 0.12, y: -0.35, z: 0.08 },
  reachDurationSec: 0.28,
  placeDurationSec: 0.28,
  inspectDistance: 0.42,
  inspectScale: 1.0,
  halfExtentsM: { x: 0.06, y: 0.02, z: 0.06 },
};

const STEEL_RULE_PROFILE: ToolHandlingProfile = {
  holdingMode: 'one_handed',
  weightCategory: 'light',
  gripPose: 'flat',
  rightHandOffset: { x: -0.04, y: 0.025, z: -0.05 },
  rightHandRot: { x: 0.95, y: -0.25, z: 0.18 },
  reachDurationSec: 0.24,
  placeDurationSec: 0.24,
  inspectDistance: 0.44,
  inspectScale: 1.05,
  halfExtentsM: { x: 0.16, y: 0.005, z: 0.02 },
};

const SCRIBER_PROFILE: ToolHandlingProfile = {
  holdingMode: 'one_handed',
  weightCategory: 'light',
  gripPose: 'pencil',
  rightHandOffset: { x: -0.01, y: 0.03, z: -0.04 },
  rightHandRot: { x: 0.45, y: -0.22, z: 0.25 },
  reachDurationSec: 0.22,
  placeDurationSec: 0.22,
  inspectDistance: 0.34,
  inspectScale: 1.15,
  halfExtentsM: { x: 0.012, y: 0.012, z: 0.11 },
};

const TRY_SQUARE_PROFILE: ToolHandlingProfile = {
  holdingMode: 'one_handed',
  weightCategory: 'medium',
  gripPose: 'power',
  rightHandOffset: { x: -0.01, y: 0.03, z: -0.05 },
  rightHandRot: { x: 1.15, y: -0.3, z: 0.15 },
  reachDurationSec: 0.28,
  placeDurationSec: 0.28,
  inspectDistance: 0.4,
  inspectScale: 1.05,
  halfExtentsM: { x: 0.095, y: 0.012, z: 0.07 },
};

const VERNIER_CALIPER_PROFILE: ToolHandlingProfile = {
  holdingMode: 'two_handed',
  weightCategory: 'medium',
  gripPose: 'caliper',
  rightHandOffset: { x: -0.08, y: 0.04, z: -0.04 },
  rightHandRot: { x: 1.38, y: 0.02, z: 0.0 },
  leftSupportOffset: { x: -0.19, y: -0.035, z: 0.02 },
  reachDurationSec: 0.3,
  placeDurationSec: 0.3,
  inspectDistance: 0.38,
  inspectScale: 1.18,
  halfExtentsM: { x: 0.135, y: 0.01, z: 0.048 },
  mechanicalKind: 'vernier_caliper',
  hasLockMechanism: true,
};

const WORKPIECE_PROFILE: ToolHandlingProfile = {
  holdingMode: 'two_handed',
  weightCategory: 'medium',
  gripPose: 'workpiece',
  rightHandOffset: { x: -0.07, y: 0.025, z: -0.03 },
  rightHandRot: { x: 0.32, y: -0.18, z: 0.0 },
  leftSupportOffset: { x: -0.16, y: -0.02, z: 0.01 },
  reachDurationSec: 0.32,
  placeDurationSec: 0.32,
  inspectDistance: 0.34,
  inspectScale: 1.25,
  halfExtentsM: { x: 0.056, y: 0.014, z: 0.039 },
};

const FLAT_FILE_PROFILE: ToolHandlingProfile = {
  holdingMode: 'two_handed',
  weightCategory: 'medium',
  gripPose: 'power',
  rightHandOffset: { x: -0.01, y: 0.015, z: 0.05 },
  rightHandRot: { x: -0.12, y: 2.95, z: 0.06 },
  leftSupportOffset: { x: -0.18, y: -0.01, z: -0.05 },
  reachDurationSec: 0.3,
  placeDurationSec: 0.3,
  inspectDistance: 0.48,
  inspectScale: 1.0,
  halfExtentsM: { x: 0.022, y: 0.018, z: 0.21 },
};

const CLOTH_PROFILE: ToolHandlingProfile = {
  holdingMode: 'one_handed',
  weightCategory: 'light',
  gripPose: 'flat',
  rightHandOffset: { x: -0.01, y: 0.02, z: -0.03 },
  rightHandRot: { x: 0.28, y: -0.2, z: 0.0 },
  reachDurationSec: 0.24,
  placeDurationSec: 0.24,
  inspectDistance: 0.4,
  inspectScale: 1.0,
  halfExtentsM: { x: 0.082, y: 0.015, z: 0.068 },
};

const BEVEL_PROTRACTOR_PROFILE: ToolHandlingProfile = {
  holdingMode: 'two_handed',
  weightCategory: 'medium',
  gripPose: 'caliper',
  rightHandOffset: { x: -0.06, y: 0.04, z: -0.03 },
  rightHandRot: { x: 1.32, y: 0.0, z: 0.0 },
  leftSupportOffset: { x: -0.17, y: -0.03, z: 0.01 },
  reachDurationSec: 0.3,
  placeDurationSec: 0.3,
  inspectDistance: 0.4,
  inspectScale: 1.15,
  halfExtentsM: { x: 0.12, y: 0.015, z: 0.06 },
  mechanicalKind: 'bevel_protractor',
  hasLockMechanism: true,
};

const TOOL_PROFILES: Record<string, ToolHandlingProfile> = {
  // Workbench 01 — Workpiece Preparation
  wb01_bench_vice: {
    holdingMode: 'two_handed',
    weightCategory: 'heavy',
    gripPose: 'power',
    rightHandOffset: { x: 0, y: 0, z: 0 },
    rightHandRot: { x: 0, y: 0, z: 0 },
    reachDurationSec: 0.4,
    placeDurationSec: 0.4,
    inspectDistance: 0.55,
    inspectScale: 1.0,
    halfExtentsM: { x: 0.148, y: 0.12, z: 0.21 },
    mechanicalKind: 'bench_vice',
    surfaceLevel: 0.12,
  },
  wb01_steel_workpiece: {
    ...WORKPIECE_PROFILE,
    halfExtentsM: { x: 0.052, y: 0.012, z: 0.032 },
  },
  wb01_wrong_workpiece_short: {
    ...WORKPIECE_PROFILE,
    halfExtentsM: { x: 0.042, y: 0.014, z: 0.027 },
  },
  wb01_wrong_workpiece_round: {
    ...WORKPIECE_PROFILE,
    halfExtentsM: { x: 0.034, y: 0.014, z: 0.034 },
  },
  wb01_workpiece_support: {
    ...DEFAULT_PROFILE,
    weightCategory: 'heavy',
    surfaceLevel: 0.039,
    halfExtentsM: { x: 0.075, y: 0.022, z: 0.06 },
  },
  wb01_flat_file_bastard: FLAT_FILE_PROFILE,
  wb01_flat_file_smooth: FLAT_FILE_PROFILE,
  wb01_steel_brush: {
    holdingMode: 'one_handed',
    weightCategory: 'light',
    gripPose: 'power',
    rightHandOffset: { x: 0.0, y: 0.018, z: -0.03 },
    rightHandRot: { x: 0.15, y: 2.9, z: 0.08 },
    reachDurationSec: 0.25,
    placeDurationSec: 0.25,
    inspectDistance: 0.42,
    inspectScale: 1.05,
    halfExtentsM: { x: 0.022, y: 0.022, z: 0.135 },
  },
  wb01_cleaning_cloth: CLOTH_PROFILE,
  wb01_steel_rule: STEEL_RULE_PROFILE,
  wb01_try_square: TRY_SQUARE_PROFILE,

  // Workbench 02 — Measuring Techniques
  wb02_steel_rule: STEEL_RULE_PROFILE,
  wb02_vernier_caliper: VERNIER_CALIPER_PROFILE,
  wb02_outside_micrometer: {
    holdingMode: 'two_handed',
    weightCategory: 'medium',
    gripPose: 'micrometer',
    rightHandOffset: { x: -0.06, y: 0.04, z: -0.03 },
    rightHandRot: { x: 1.4, y: 0.08, z: 0.05 },
    leftSupportOffset: { x: -0.17, y: -0.035, z: 0.01 },
    reachDurationSec: 0.3,
    placeDurationSec: 0.3,
    inspectDistance: 0.34,
    inspectScale: 1.25,
    halfExtentsM: { x: 0.085, y: 0.015, z: 0.048 },
    mechanicalKind: 'outside_micrometer',
    hasLockMechanism: true,
  },
  wb02_inside_gauge: {
    holdingMode: 'two_handed',
    weightCategory: 'light',
    gripPose: 'pinch',
    rightHandOffset: { x: -0.04, y: 0.035, z: -0.03 },
    rightHandRot: { x: 1.28, y: 0.0, z: 0.08 },
    leftSupportOffset: { x: -0.14, y: -0.03, z: 0.01 },
    reachDurationSec: 0.27,
    placeDurationSec: 0.27,
    inspectDistance: 0.36,
    inspectScale: 1.15,
    halfExtentsM: { x: 0.05, y: 0.012, z: 0.075 },
    mechanicalKind: 'inside_gauge',
    hasLockMechanism: true,
  },
  wb02_depth_micrometer: {
    holdingMode: 'two_handed',
    weightCategory: 'medium',
    gripPose: 'micrometer',
    rightHandOffset: { x: -0.05, y: -0.02, z: -0.03 },
    rightHandRot: { x: 0.08, y: -0.25, z: 0.06 },
    leftSupportOffset: { x: -0.15, y: -0.04, z: 0.01 },
    reachDurationSec: 0.3,
    placeDurationSec: 0.3,
    inspectDistance: 0.36,
    inspectScale: 1.2,
    halfExtentsM: { x: 0.065, y: 0.055, z: 0.028 },
    mechanicalKind: 'depth_micrometer',
    hasLockMechanism: true,
  },
  wb02_steel_workpiece: WORKPIECE_PROFILE,
  wb02_workpiece_support: {
    ...DEFAULT_PROFILE,
    weightCategory: 'heavy',
    surfaceLevel: 0.039,
    halfExtentsM: { x: 0.075, y: 0.022, z: 0.06 },
  },
  wb02_training_specimen: {
    ...WORKPIECE_PROFILE,
    halfExtentsM: { x: 0.048, y: 0.016, z: 0.032 },
  },
  wb02_recording_sheet: {
    ...DEFAULT_PROFILE,
    halfExtentsM: { x: 0.135, y: 0.008, z: 0.165 },
  },

  // Workbench 03 — Surface Marking
  wb03_surface_plate: {
    ...DEFAULT_PROFILE,
    weightCategory: 'heavy',
    surfaceLevel: 0.082,
    halfExtentsM: { x: 0.31, y: 0.041, z: 0.24 },
  },
  wb03_vernier_height_gauge: {
    holdingMode: 'two_handed',
    weightCategory: 'heavy',
    gripPose: 'power',
    rightHandOffset: { x: -0.04, y: -0.1, z: -0.05 },
    rightHandRot: { x: 0.05, y: -0.3, z: 0.0 },
    reachDurationSec: 0.36,
    placeDurationSec: 0.36,
    inspectDistance: 0.56,
    inspectScale: 1.0,
    halfExtentsM: { x: 0.06, y: 0.17, z: 0.05 },
    mechanicalKind: 'vernier_height_gauge',
    hasLockMechanism: true,
  },
  wb03_surface_gauge: {
    holdingMode: 'two_handed',
    weightCategory: 'medium',
    gripPose: 'power',
    rightHandOffset: { x: -0.05, y: -0.08, z: -0.04 },
    rightHandRot: { x: 0.08, y: -0.35, z: 0.0 },
    leftSupportOffset: { x: -0.16, y: -0.05, z: 0.01 },
    reachDurationSec: 0.32,
    placeDurationSec: 0.32,
    inspectDistance: 0.48,
    inspectScale: 1.05,
    halfExtentsM: { x: 0.05, y: 0.13, z: 0.075 },
    mechanicalKind: 'surface_gauge',
    hasLockMechanism: true,
  },
  wb03_steel_workpiece: WORKPIECE_PROFILE,
  wb03_marking_medium: {
    holdingMode: 'one_handed',
    weightCategory: 'light',
    gripPose: 'power',
    rightHandOffset: { x: -0.01, y: -0.03, z: -0.02 },
    rightHandRot: { x: 0.05, y: 0.0, z: 0.0 },
    reachDurationSec: 0.25,
    placeDurationSec: 0.25,
    inspectDistance: 0.34,
    inspectScale: 1.15,
    halfExtentsM: { x: 0.035, y: 0.056, z: 0.035 },
    mechanicalKind: 'marking_medium',
  },
  wb03_scriber: SCRIBER_PROFILE,
  wb03_steel_rule: STEEL_RULE_PROFILE,
  wb03_cleaning_cloth: CLOTH_PROFILE,

  // Workbench 04 — Geometrical Layout & Centre Punching
  wb04_try_square: TRY_SQUARE_PROFILE,
  wb04_divider: {
    holdingMode: 'two_handed',
    weightCategory: 'light',
    gripPose: 'pinch',
    rightHandOffset: { x: -0.05, y: 0.04, z: -0.03 },
    rightHandRot: { x: 1.25, y: 0.0, z: 0.08 },
    leftSupportOffset: { x: -0.15, y: -0.03, z: 0.01 },
    reachDurationSec: 0.27,
    placeDurationSec: 0.27,
    inspectDistance: 0.38,
    inspectScale: 1.18,
    halfExtentsM: { x: 0.05, y: 0.012, z: 0.095 },
    mechanicalKind: 'spring_divider',
  },
  wb04_bevel_protractor: BEVEL_PROTRACTOR_PROFILE,
  wb04_scriber: SCRIBER_PROFILE,
  wb04_workpiece_support: {
    ...DEFAULT_PROFILE,
    weightCategory: 'heavy',
    surfaceLevel: 0.039,
    halfExtentsM: { x: 0.068, y: 0.032, z: 0.058 },
  },
  wb04_steel_workpiece: WORKPIECE_PROFILE,
  wb04_centre_punch: {
    holdingMode: 'one_handed',
    weightCategory: 'light',
    gripPose: 'punch_vertical',
    rightHandOffset: { x: -0.01, y: 0.01, z: -0.03 },
    rightHandRot: { x: 1.55, y: 0.0, z: 0.0 },
    reachDurationSec: 0.24,
    placeDurationSec: 0.24,
    inspectDistance: 0.34,
    inspectScale: 1.22,
    halfExtentsM: { x: 0.012, y: 0.012, z: 0.07 },
  },
  wb04_ball_peen_hammer: {
    holdingMode: 'one_handed',
    weightCategory: 'medium',
    gripPose: 'hammer',
    rightHandOffset: { x: 0.0, y: 0.02, z: -0.03 },
    rightHandRot: { x: 1.22, y: 0.12, z: -0.08 },
    reachDurationSec: 0.32,
    placeDurationSec: 0.32,
    inspectDistance: 0.44,
    inspectScale: 1.0,
    halfExtentsM: { x: 0.06, y: 0.022, z: 0.145 },
  },

  // Workbench 05 — Final Inspection
  wb05_inspection_table: {
    ...DEFAULT_PROFILE,
    weightCategory: 'heavy',
    surfaceLevel: 0.022,
    halfExtentsM: { x: 0.34, y: 0.011, z: 0.26 },
  },
  wb05_steel_workpiece: WORKPIECE_PROFILE,
  wb05_steel_rule: STEEL_RULE_PROFILE,
  wb05_vernier_caliper: VERNIER_CALIPER_PROFILE,
  wb05_try_square: TRY_SQUARE_PROFILE,
  wb05_protractor: BEVEL_PROTRACTOR_PROFILE,
  wb05_outside_caliper: {
    holdingMode: 'one_handed',
    weightCategory: 'light',
    gripPose: 'pinch',
    rightHandOffset: { x: 0.01, y: 0.02, z: -0.02 },
    rightHandRot: { x: 0.25, y: 0.15, z: -0.1 },
    reachDurationSec: 0.26,
    placeDurationSec: 0.26,
    inspectDistance: 0.36,
    inspectScale: 1.15,
    halfExtentsM: { x: 0.055, y: 0.012, z: 0.088 },
  },
  wb05_magnifying_glass: {
    holdingMode: 'one_handed',
    weightCategory: 'light',
    gripPose: 'pinch',
    rightHandOffset: { x: -0.01, y: 0.03, z: -0.03 },
    rightHandRot: { x: 0.35, y: 0.0, z: 0.08 },
    reachDurationSec: 0.24,
    placeDurationSec: 0.24,
    inspectDistance: 0.32,
    inspectScale: 1.25,
    halfExtentsM: { x: 0.048, y: 0.015, z: 0.11 },
  },
  wb05_technical_drawing: {
    ...DEFAULT_PROFILE,
    halfExtentsM: { x: 0.18, y: 0.008, z: 0.135 },
  },
  wb05_inspection_report: {
    ...DEFAULT_PROFILE,
    halfExtentsM: { x: 0.135, y: 0.008, z: 0.165 },
  },
};

export function getToolHandlingProfile(id: string): ToolHandlingProfile {
  if (id.startsWith('bench_drawer_')) {
    return {
      holdingMode: 'one_handed',
      weightCategory: 'heavy',
      gripPose: 'power',
      rightHandOffset: { x: 0, y: 0, z: 0 },
      rightHandRot: { x: 0, y: 0, z: 0 },
      reachDurationSec: 0.32,
      placeDurationSec: 0.32,
      inspectDistance: 0.6,
      inspectScale: 1.0,
      halfExtentsM: { x: 0.48, y: 0.12, z: 0.42 },
      mechanicalKind: 'bench_drawer',
    };
  }
  return TOOL_PROFILES[id] ?? DEFAULT_PROFILE;
}
