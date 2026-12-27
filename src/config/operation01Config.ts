export type WorkpieceEdgeId = 'front' | 'back' | 'left' | 'right';

export type InspectionRegionId =
  | 'top'
  | 'bottom'
  | 'edge_front'
  | 'edge_back'
  | 'edge_left'
  | 'edge_right'
  | 'corners';

export interface ExerciseWorkpieceSpec {
  canonicalId: string;
  label: string;
  material: string;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  initialBurredEdges: WorkpieceEdgeId[];
}

export const EXERCISE_WORKPIECE_SPEC: ExerciseWorkpieceSpec = {
  canonicalId: 'wb01_steel_workpiece',
  label: 'Mild Steel Rectangular Plate (100 × 60 × 8 mm)',
  material: 'Mild Steel (IS 2062 E250)',
  lengthMm: 100,
  widthMm: 60,
  thicknessMm: 8,
  initialBurredEdges: ['front', 'right'],
};

export const DISTRACTOR_WORKPIECES = {
  shortBlock: {
    id: 'wb01_wrong_workpiece_short',
    name: 'Undersized Steel Block (80 × 50 × 12 mm)',
    reason:
      'Incorrect workpiece! This block is 80 × 50 × 12 mm. Identify the 100 × 60 × 8 mm rectangular mild-steel plate.',
  },
  roundBar: {
    id: 'wb01_wrong_workpiece_round',
    name: 'Mild Steel Round Bar (Ø65 × 15 mm)',
    reason:
      'Incorrect workpiece! This is cylindrical bar stock. Identify the flat 100 × 60 × 8 mm rectangular steel plate.',
  },
} as const;

export const SURFACE_GRID_SIZE = 4; // 4×4 = 16 contact regions across top face
export const SURFACE_CELL_COUNT = SURFACE_GRID_SIZE * SURFACE_GRID_SIZE;

export const ALL_INSPECTION_REGIONS: InspectionRegionId[] = [
  'top',
  'bottom',
  'edge_front',
  'edge_back',
  'edge_left',
  'edge_right',
  'corners',
];

export const REGION_LABELS: Record<InspectionRegionId, string> = {
  top: 'Top Surface',
  bottom: 'Bottom Surface',
  edge_front: 'Front Edge',
  edge_back: 'Back Edge',
  edge_left: 'Left Edge',
  edge_right: 'Right Edge',
  corners: 'Corners',
};

export const EDGE_LABELS: Record<WorkpieceEdgeId, string> = {
  front: 'Front Long Edge (100 mm)',
  back: 'Back Long Edge (100 mm)',
  left: 'Left Short Edge (60 mm)',
  right: 'Right Short Edge (60 mm)',
};

export const OP01_STORAGE_KEY = 'fwvl_workpiece_op01_v1';

/**
 * Pure helper mapping close-inspection orbit angles (radians) to the actual
 * face/edge/corner region facing the student's camera.
 */
export function detectInspectionRegion(yawRad: number, pitchRad: number): InspectionRegionId {
  // High/low pitch inspects top or bottom broad face
  if (pitchRad > 0.42) return 'top';
  if (pitchRad < -0.42) return 'bottom';

  // Diagonal yaw/pitch inspects corner bevels
  const normYaw = Math.abs(yawRad);
  if (Math.abs(pitchRad) > 0.22 && normYaw > 0.4 && normYaw < 1.15) {
    return 'corners';
  }

  // Horizontal yaw wraps around all four side edges
  if (yawRad >= -0.45 && yawRad <= 0.45) return 'edge_front';
  if (yawRad > 0.45 && yawRad <= 1.45) return 'edge_right';
  if (yawRad < -0.45 && yawRad >= -1.45) return 'edge_left';
  return 'edge_back';
}
