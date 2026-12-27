export type CoreOperationId =
  | 'surface_marking'
  | 'center_finding'
  | 'try_square_checking'
  | 'divider_usage'
  | 'center_punching';

export interface CoreOperationSpec {
  id: CoreOperationId;
  order: number;
  title: string;
  shortLabel: string;
  purpose: string;
  requiredTools: string;
  precaution: string;
  stationLabel: string;
  actionLabel: string;
  steps: string[];
  beginnerTip: string;
}

export const CORE_FITTING_OPERATIONS: CoreOperationSpec[] = [
  {
    id: 'surface_marking',
    order: 1,
    title: 'Surface Marking',
    shortLabel: 'Surface Marking',
    purpose:
      'Drawing layout lines on the workpiece according to the engineering drawing.',
    requiredTools:
      'Steel rule, scriber, marking media (e.g., chalk or Prussian blue).',
    precaution:
      'Hold the steel rule firmly against the workpiece and keep the scriber tilted slightly so you draw a sharp, single, accurate line.',
    stationLabel: 'Workbench 03',
    actionLabel: 'Start Surface Marking',
    steps: ['Place & clean plate', 'Brush blue dye & dry', 'Confirm datum edge', 'Scribe line on guide'],
    beginnerTip: 'Always clean dust off the plate and apply thin Prussian blue so scribed lines show clearly.',
  },
  {
    id: 'center_finding',
    order: 2,
    title: 'Center Finding',
    shortLabel: 'Center Finding',
    purpose:
      'Locating the exact center point of a cylindrical or round workpiece.',
    requiredTools:
      'V-block, surface plate, jenny caliper (or center head of a combination set).',
    precaution:
      'Seat the round workpiece securely in the V-block and ensure the surface plate is clean before taking any readings.',
    stationLabel: 'Surface Plate / V-Block',
    actionLabel: 'Start Center Finding',
    steps: ['Wipe plate 100%', 'Seat V-block & bar', 'Scribe 2 lines (0° & 90°)', 'Tap line intersection'],
    beginnerTip: 'Set Jenny Caliper to 30 mm (half of Ø60 mm), scribe at 0°, rotate to 90°, then tap where the two lines cross.',
  },
  {
    id: 'try_square_checking',
    order: 3,
    title: 'Try Square Checking',
    shortLabel: 'Try Square Check',
    purpose:
      'Checking 90-degree (right) angles and verifying the flatness and straightness of workpiece edges.',
    requiredTools: 'Try square.',
    precaution:
      'Place the stock of the try square flush against the reference edge without applying excessive pressure, and hold it up to a light source to spot any gaps.',
    stationLabel: 'Workbench 05',
    actionLabel: 'Start Try Square Check',
    steps: ['Seat stock on edge', 'Slide to X=22 & X=78', 'Set blade to 90.0°', 'Check both lines'],
    beginnerTip: 'Keep the blade at 90.0° so zero light gap appears between the steel blade and the scribed line.',
  },
  {
    id: 'divider_usage',
    order: 4,
    title: 'Divider Usage',
    shortLabel: 'Divider Usage',
    purpose:
      'Drawing circles or arcs and transferring exact measurements from one point to another.',
    requiredTools: 'Divider, steel rule.',
    precaution:
      'Keep the divider points sharp and handle them carefully to avoid injury or slipping on the metal surface.',
    stationLabel: 'Workbench 04',
    actionLabel: 'Start Divider Usage',
    steps: ['Place workpiece & datum', 'Anchor pivot at center', 'Set exact radius', 'Drag circle / arc'],
    beginnerTip: 'First place the steel plate on WB-04 anvil, anchor the fixed leg on the marked center, set R=14 mm (circle) or R=10 mm (arc), then sweep around.',
  },
  {
    id: 'center_punching',
    order: 5,
    title: 'Center Punching',
    shortLabel: 'Center Punching',
    purpose:
      'Making a permanent indentation at the marked center point so the drill bit does not slip during drilling.',
    requiredTools: 'Center punch, ball-peen hammer.',
    precaution:
      'Hold the punch strictly vertical (perpendicular to the surface) directly on the intersection line, and strike it lightly and cleanly with the hammer.',
    stationLabel: 'Workbench 04',
    actionLabel: 'Start Center Punching',
    steps: ['Place workpiece & datum', 'Align punch tip on C1–C3', 'Contact & tilt ≤5°', 'Strike with hammer'],
    beginnerTip: 'Hold the punch straight up (0° tilt), touch the exact yellow target ring, aim the hammer dead-center, and strike firmly.',
  },
];
