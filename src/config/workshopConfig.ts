import { AABB2D, StationZone, WorkshopSettings } from '../types/workshop';

export const WORKSHOP_DIMENSIONS = {
  width: 16, // X: -8 to +8 meters
  length: 28, // Z: -14 to +14 meters
  height: 5.4, // Y: 0 to 5.4 meters
  wallThickness: 0.3,
  aisleWidth: 3.4, // Central walkway between left & right bench bays
};

export const PLAYER_CONFIG = {
  radius: 0.38,
  defaultEyeHeight: 1.65,
  minEyeHeight: 1.4,
  maxEyeHeight: 1.85,
  walkSpeed: 7.6, // 2X realistic workshop traversal speed (m/s)
  sprintMultiplier: 1.35,
  gravity: 18.0,
  floorY: 0,
  spawnPosition: { x: 0, y: 0, z: 10.0 },
  spawnYaw: 0, // Facing -Z down the central aisle
  spawnPitch: -0.05,
  maxPitch: Math.PI * 0.44,
  minPitch: -Math.PI * 0.44,
  defaultInteractionDistance: 2.8,
  benchInteractionDistance: 3.6,
};

export const DEFAULT_SETTINGS: WorkshopSettings = {
  mouseSensitivity: 1.0,
  eyeHeight: PLAYER_CONFIG.defaultEyeHeight,
  fov: 68,
  audioMuted: false,
  shadowsEnabled: true,
  forceMobileControls: false,
};

/**
 * Five physically separate industrial workbenches arranged along the
 * connected Fitting Workshop hall, separated by realistic walking aisles.
 *
 * Left bay (X = -3.65, facing +X into aisle):
 *   - Workbench 01 (z = +6.5) — Workpiece Preparation
 *   - Workbench 03 (z =  0.0) — Surface Marking
 *   - Workbench 05 (z = -6.5) — Layout Verification and Inspection
 *
 * Right bay (X = +3.65, facing -X into aisle):
 *   - Workbench 02 (z = +3.5) — Measuring Techniques
 *   - Workbench 04 (z = -3.5) — Geometrical Layout and Centre Punching
 */
export const WORKBENCH_STATIONS: StationZone[] = [
  {
    id: 'workbench_01',
    code: '01',
    title: 'Workbench 01 — Workpiece Preparation',
    shortTitle: 'WB-01 · Workpiece Prep',
    boardHeading: 'OPERATION 01',
    boardSubheading: 'WORKPIECE PREPARATION',
    center: { x: -3.65, y: 0, z: 6.5 },
    facingYaw: -Math.PI / 2,
    interactionRadius: 2.85,
    benchDimensions: { width: 2.4, depth: 1.05, height: 0.88 },
    topSurfaceType: 'hardwood',
    reservedTools: [
      'Bench Vice',
      'Steel Workpiece',
      'Flat Files',
      'Steel Brush',
      'Cleaning Cloth',
      'Steel Rule',
      'Try Square',
    ],
    hasPegboard: true,
  },
  {
    id: 'workbench_02',
    code: '02',
    title: 'Workbench 02 — Measuring Techniques',
    shortTitle: 'WB-02 · Measuring',
    boardHeading: 'OPERATION 02',
    boardSubheading: 'MEASURING TECHNIQUES',
    center: { x: 3.65, y: 0, z: 3.5 },
    facingYaw: Math.PI / 2,
    interactionRadius: 2.85,
    benchDimensions: { width: 2.4, depth: 1.05, height: 0.88 },
    topSurfaceType: 'steel',
    reservedTools: [
      'Steel Rule',
      'Vernier Caliper',
      'Outside Micrometer',
      'Inside Measuring Instruments',
      'Depth Measurement Instruments',
      'Measurement Recording Sheet',
    ],
    hasPegboard: true,
  },
  {
    id: 'workbench_03',
    code: '03',
    title: 'Workbench 03 — Surface Marking',
    shortTitle: 'WB-03 · Surface Marking',
    boardHeading: 'OPERATION 03',
    boardSubheading: 'SURFACE MARKING',
    center: { x: -3.65, y: 0, z: 0.0 },
    facingYaw: -Math.PI / 2,
    interactionRadius: 2.85,
    benchDimensions: { width: 2.4, depth: 1.05, height: 0.88 },
    topSurfaceType: 'granite',
    reservedTools: [
      'Surface Plate',
      'Marking Medium',
      'Scriber',
      'Surface Gauge',
      'Vernier Height Gauge',
      'Steel Rule',
      'Cleaning Cloth',
    ],
    hasPegboard: false,
  },
  {
    id: 'workbench_04',
    code: '04',
    title: 'Workbench 04 — Geometrical Layout & Centre Punching',
    shortTitle: 'WB-04 · Layout & Punch',
    boardHeading: 'OPERATION 04',
    boardSubheading: 'GEOMETRICAL LAYOUT AND CENTRE PUNCHING',
    center: { x: 3.65, y: 0, z: -3.5 },
    facingYaw: Math.PI / 2,
    interactionRadius: 2.95,
    benchDimensions: { width: 2.6, depth: 1.1, height: 0.88 },
    topSurfaceType: 'steel',
    reservedTools: [
      'Try Square',
      'Divider',
      'Bevel Protractor',
      'Scriber',
      'Centre Punch',
      'Ball-Peen Hammer',
      'Workpiece Support',
    ],
    hasPegboard: true,
    hasCentrePunchZone: true,
  },
  {
    id: 'workbench_05',
    code: '05',
    title: 'Workbench 05 — Final Inspection',
    shortTitle: 'WB-05 · Final Inspection',
    boardHeading: 'OPERATION 05',
    boardSubheading: 'LAYOUT VERIFICATION AND INSPECTION',
    center: { x: -3.65, y: 0, z: -6.5 },
    facingYaw: -Math.PI / 2,
    interactionRadius: 2.85,
    benchDimensions: { width: 2.4, depth: 1.05, height: 0.88 },
    topSurfaceType: 'laminate',
    reservedTools: [
      'Inspection Table',
      'Steel Rule',
      'Vernier Caliper',
      'Outside Caliper',
      'Try Square',
      'Protractor',
      'Magnifying Glass',
      'Technical Drawing',
      'Inspection Report',
    ],
    hasPegboard: false,
  },
];

/**
 * Generates static 2D AABB colliders for all 5 workbenches and room perimeter walls / cabinets.
 * Note: benches are rotated ±90° around Y so local width runs along Z and local depth runs along X.
 */
export function buildStaticColliders(): AABB2D[] {
  const halfW = WORKSHOP_DIMENSIONS.width / 2;
  const halfL = WORKSHOP_DIMENSIONS.length / 2;
  const wallMargin = 0.25;

  const colliders: AABB2D[] = [
    // Perimeter walls (inward collision bounds handled + explicit wall boxes)
    { id: 'wall_west', minX: -halfW - 1, maxX: -halfW + wallMargin, minZ: -halfL - 1, maxZ: halfL + 1, label: 'West Wall' },
    { id: 'wall_east', minX: halfW - wallMargin, maxX: halfW + 1, minZ: -halfL - 1, maxZ: halfL + 1, label: 'East Wall' },
    { id: 'wall_north', minX: -halfW - 1, maxX: halfW + 1, minZ: -halfL - 1, maxZ: -halfL + wallMargin, label: 'North Wall' },
    { id: 'wall_south', minX: -halfW - 1, maxX: halfW + 1, minZ: halfL - wallMargin, maxZ: halfL + 1, label: 'South Wall' },
    // Storage cabinets, drill press, grinder stand & shop seating along perimeter walls
    { id: 'cabinet_north_west', minX: -6.8, maxX: -3.4, minZ: -13.6, maxZ: -12.65, label: 'Tool Storage Cabinet' },
    { id: 'pillar_drill_north_east', minX: 4.5, maxX: 6.2, minZ: -13.5, maxZ: -12.1, label: 'Pillar Drill Press' },
    { id: 'grinder_stand_east', minX: 6.6, maxX: 7.85, minZ: 7.8, maxZ: 9.2, label: 'Bench Grinder Stand' },
    { id: 'stool_east', minX: 6.4, maxX: 7.4, minZ: 6.2, maxZ: 7.1, label: 'Workshop Wooden Stool' },
    { id: 'chair_west_1', minX: -7.65, maxX: -6.75, minZ: 7.9, maxZ: 8.8, label: 'Workshop Chair' },
    { id: 'chair_west_2', minX: -7.65, maxX: -6.75, minZ: 1.6, maxZ: 2.5, label: 'Workshop Chair' },
  ];

  for (const station of WORKBENCH_STATIONS) {
    // Bench is oriented parallel to Z aisle (length = benchDimensions.width along Z, depth = benchDimensions.depth along X)
    const halfBenchX = station.benchDimensions.depth / 2 + 0.06;
    const halfBenchZ = station.benchDimensions.width / 2 + 0.06;
    colliders.push({
      id: `collider_${station.id}`,
      minX: station.center.x - halfBenchX,
      maxX: station.center.x + halfBenchX,
      minZ: station.center.z - halfBenchZ,
      maxZ: station.center.z + halfBenchZ,
      minY: 0,
      maxY: station.benchDimensions.height + 0.8,
      label: station.title,
    });
  }

  return colliders;
}
