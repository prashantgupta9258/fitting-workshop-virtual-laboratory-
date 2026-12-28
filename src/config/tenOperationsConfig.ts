export type TenOperationId =
  | 'drawing_interpretation'
  | 'surface_marking'
  | 'steel_rule'
  | 'scriber'
  | 'try_square'
  | 'divider'
  | 'v_block'
  | 'centre_finding'
  | 'layout'
  | 'marking_instruments';

export interface TenOperationSpec {
  id: TenOperationId;
  number: number;
  title: string;
  aim: string;
  tools: string[];
  safety: string[];
  steps: string[];
}

export const TEN_OPERATIONS: TenOperationSpec[] = [
  {
    id: 'drawing_interpretation',
    number: 1,
    title: 'Drawing interpretation',
    aim: 'Read engineering dimensions, tolerances, datum edges, and centre locations accurately from the workshop drawing before starting practical work.',
    tools: ['Engineering Drawing Sheet', 'Steel Rule', 'Pencil / Highlighter', 'Magnifying Glass'],
    safety: [
      'Keep the drawing flat and clean away from oil, dust, and metal chips.',
      'Check units (mm) and scale before marking or cutting.',
      'Verify reference/datum edges before taking any coordinates.',
    ],
    steps: [
      'Identify overall workpiece size (100 × 60 × 8 mm).',
      'Locate the primary X and Y datum edges on the drawing.',
      'Note all parallel line offsets (8, 25, 45 mm).',
      'Record perpendicular lines (X=22, X=78) and 45° angular line.',
      'Mark circular radii (R14, R10) and centre punch coordinates (C1–C3).',
    ],
  },
  {
    id: 'surface_marking',
    number: 2,
    title: 'Surface marking',
    aim: 'Prepare a clean, matte high-contrast marking coating on the steel blank so scribed layout lines remain crisp and visible.',
    tools: ['Surface Plate', 'Cleaning Cloth', 'Wire Brush', 'Prussian Blue Marking Medium', 'Brush'],
    safety: [
      'Wear workshop apron and avoid skin/eye contact with marking dye.',
      'Clean dust and burrs off the surface plate before seating stock.',
      'Allow coating to dry matte before scribing to prevent smearing.',
    ],
    steps: [
      'Wipe the granite/cast-iron surface plate completely clean.',
      'Brush loose rust/scale and wipe oil residue from the workpiece.',
      'Seat the workpiece flat and verify stability on the plate.',
      'Apply a thin uniform coat of Prussian blue across the top face.',
      'Allow the coat to dry matte before layout scribing.',
    ],
  },
  {
    id: 'steel_rule',
    number: 3,
    title: 'Steel rule',
    aim: 'Measure linear length and width directly from the datum edge with zero parallax error using a graduated steel rule.',
    tools: ['Steel Rule (150/300 mm)', 'Mild Steel Workpiece (100×60×8 mm)'],
    safety: [
      'Inspect steel rule edges for nicks or bent corners before use.',
      'Do not use the steel rule as a scraper, wedge, or screwdriver.',
      'Wipe dry and lightly oil after measurement to prevent rust.',
    ],
    steps: [
      'Align the zero mark of the steel rule flush with the datum edge.',
      'Keep the graduated edge flat against the workpiece surface.',
      'Look directly perpendicular above the scale mark to avoid parallax.',
      'Read overall length (100.0 mm) and width (60.0 mm).',
      'Record both direct measurements in the practical log.',
    ],
  },
  {
    id: 'scriber',
    number: 4,
    title: 'Scriber',
    aim: 'Draw sharp, single-stroke, permanent layout lines along straightedges without double scribing or tip slippage.',
    tools: ['Engineers Scriber', 'Steel Rule / Straightedge', 'Surface Plate'],
    safety: [
      'Always handle the sharp hardened tip pointing away from hands.',
      'Cap or sheath the scriber point when not in active use.',
      'Keep fingers behind the straightedge during each stroke.',
    ],
    steps: [
      'Check that the scriber point is sharp and firmly secured.',
      'Hold the straightedge steadily against the target reference line.',
      'Tilt the scriber slightly toward the direction of travel (~15°).',
      'Draw one clean, steady stroke with light even pressure.',
      'Verify line continuity and sharpness under good lighting.',
    ],
  },
  {
    id: 'try_square',
    number: 5,
    title: 'Try square',
    aim: 'Check edge flatness, verify 90° squareness relative to the datum edge, and guide perpendicular layout lines.',
    tools: ['Engineers Try Square', 'Scriber', 'Mild Steel Workpiece'],
    safety: [
      'Never drop or strike the try square; keep it away from rough files.',
      'Clean stock and blade faces before checking for light gaps.',
      'Store flat or hung cleanly to maintain 90° calibration.',
    ],
    steps: [
      'Wipe the workpiece datum edge and try square stock clean.',
      'Press the heavy stock firmly flush against the primary datum edge.',
      'Slide the blade gently until it contacts the adjacent edge or mark.',
      'Check for any uneven light gap along the blade face.',
      'Use the blade edge as a guide to verify or scribe X=22 and X=78.',
    ],
  },
  {
    id: 'divider',
    number: 6,
    title: 'Divider',
    aim: 'Transfer accurate circular radii (R14 and R10) and step off equal distances cleanly across the marked surface.',
    tools: ['Spring Divider', 'Steel Rule', 'Centre Punch', 'Mild Steel Workpiece'],
    safety: [
      'Keep both sharp points away from eyes and skin.',
      'Anchor the pivot leg firmly in a light punch mark before sweeping.',
      'Do not force overly heavy pressure that bends the divider legs.',
    ],
    steps: [
      'Set the divider legs to the exact radius using the steel rule.',
      'Lock or confirm steady spring tension at 14 mm / 10 mm.',
      'Seat one leg securely into the marked centre point.',
      'Sweep the scribing leg smoothly around 360° (circle) or arc range.',
      'Confirm crisp circular continuity with no radial drift.',
    ],
  },
  {
    id: 'v_block',
    number: 7,
    title: 'V-block',
    aim: 'Support cylindrical shafts and round bars securely at 90° alignment for layout marking, centre finding, and inspection.',
    tools: ['Matched V-Block Pair', 'U-Clamp', 'Surface Plate', 'Round Bar'],
    safety: [
      'Seat the V-block cleanly on a debris-free surface plate.',
      'Tighten the U-clamp evenly without over-torquing or deforming stock.',
      'Keep hands clear when seating heavy cylindrical shafts.',
    ],
    steps: [
      'Clean the V-block base and 90° V-grooves with a soft cloth.',
      'Place the V-block squarely onto the granite surface plate.',
      'Seat the cylindrical workpiece centrally inside the V-groove.',
      'Fit and tighten the U-clamp to hold the workpiece steady.',
      'Verify zero rocking before starting marking or inspection.',
    ],
  },
  {
    id: 'centre_finding',
    number: 8,
    title: 'Centre finding',
    aim: 'Locate the true geometrical centre of a cylindrical bar or rectangular blank accurately before punching and drilling.',
    tools: ['V-Block', 'Surface Gauge / Height Gauge', 'Steel Rule', 'Centre Punch', 'Surface Plate'],
    safety: [
      'Ensure the workpiece is clamped or supported firmly before scribing.',
      'Keep scribing tips guarded during indexing rotations.',
      'Check perpendicularity between intersecting layout lines.',
    ],
    steps: [
      'Seat the workpiece on the clean surface plate or V-block.',
      'Set the height gauge to approximate half the height/diameter.',
      'Scribe the first horizontal line across the end face.',
      'Rotate the workpiece 90° and scribe the intersecting line.',
      'Repeat 90° indexing to form a tight square and mark its centre.',
    ],
  },
  {
    id: 'layout',
    number: 9,
    title: 'Layout',
    aim: 'Combine datum, parallel, perpendicular, angular, and circular lines plus centre-punch marks into a complete job layout.',
    tools: ['Vernier Height Gauge', 'Try Square', 'Bevel Protractor', 'Spring Divider', 'Centre Punch', 'Ball-Peen Hammer'],
    safety: [
      'Keep the workpiece solidly backed by the anvil block while punching.',
      'Wear eye protection during centre-punch hammer strikes.',
      'Hold the punch strictly vertical and keep fingers below the head.',
    ],
    steps: [
      'Confirm the workpiece datum edge and Prussian blue coating.',
      'Scribe parallel lines at 8 mm, 25 mm, and 45 mm.',
      'Scribe 90° lines (X=22, X=78) and lock 45° bevel protractor line.',
      'Sweep Circle R14 at (50, 30) and Arc R10 at (22, 30).',
      'Indent guide points C1, C2, and C3 cleanly with punch and hammer.',
    ],
  },
  {
    id: 'marking_instruments',
    number: 10,
    title: 'Marking instruments',
    aim: 'Identify, inspect, handle, and store core fitting-shop marking instruments properly for repeatable precision.',
    tools: ['Surface Plate', 'Surface Gauge', 'Vernier Height Gauge', 'Scriber', 'Divider', 'Odd-Leg Caliper', 'Centre Punch'],
    safety: [
      'Inspect blades, tips, and vernier locking screws before use.',
      'Never stack heavy tools on top of precision marking plates.',
      'Clean and apply a light rust-preventive film after practical work.',
    ],
    steps: [
      'Lay out all marking instruments cleanly beside the surface plate.',
      'Identify each instrument and check its measuring or scribing edge.',
      'Verify zero reference setting of the Vernier Height Gauge.',
      'Check smooth sliding action and lock-screw clamping.',
      'Return sharp tools to safe holders after inspection.',
    ],
  },
];
