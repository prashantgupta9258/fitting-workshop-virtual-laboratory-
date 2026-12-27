import { StationId } from '../types/workshop';

export type PracticalOpId = 'op01' | 'op02' | 'op03' | 'op04' | 'op05';

export type DemoMotionKind =
  | 'inspect'
  | 'brush'
  | 'wipe'
  | 'file'
  | 'clamp'
  | 'measure'
  | 'scribe'
  | 'sweep'
  | 'punch';

export interface SafetyChecklistItem {
  id: string;
  label: string;
  detail: string;
}

export interface InstructorStageSpec {
  id: string;
  stageNumber: number;
  title: string;
  objective: string;
  stationId: StationId;
  requiredToolIds: string[];
  requiredToolLabel: string;
  targetObjectId: string;
  targetAreaLabel: string;
  instructorExplanation: string;
  userActionPrompt: string;
  demoMotion: DemoMotionKind;
  validationHint: string;
  successFeedback: string;
  mistakeToolFeedback: string;
  mistakePositionFeedback: string;
}

export interface InstructorOperationConfig {
  id: PracticalOpId;
  code: string;
  title: string;
  stationId: StationId;
  stationLabel: string;
  objectiveSummary: string;
  expectedOutcome: string;
  safetyItems: SafetyChecklistItem[];
  stages: InstructorStageSpec[];
}

export const COMMON_SAFETY_DISCLAIMER =
  'Educational virtual simulation only. Always complete supervised, real-world safety training before operating physical workshop tools or machinery.';

const BASE_PPE_ITEMS: SafetyChecklistItem[] = [
  {
    id: 'ppe_goggles',
    label: 'Safety Goggles / Eye Protection',
    detail: 'Protect eyes from metal chips, rust dust, burrs, and sparks.',
  },
  {
    id: 'ppe_attire',
    label: 'Fitted Workshop Apron & Safety Shoes',
    detail: 'Roll up loose sleeves, secure hair, and wear closed-toe safety footwear.',
  },
  {
    id: 'ppe_workspace',
    label: 'Clear Bench & Safe Handling Zone',
    detail: 'Keep walkways clear, inspect tool handles for cracks, and stay inside the bench boundary.',
  },
];

export const INSTRUCTOR_OPERATIONS: Record<PracticalOpId, InstructorOperationConfig> = {
  op01: {
    id: 'op01',
    code: 'OP 01',
    title: 'Workpiece Preparation',
    stationId: 'workbench_01',
    stationLabel: 'Workbench 01',
    objectiveSummary:
      'Identify, inspect, clean, clamp, deburr, and establish the datum reference edge on the 100 × 60 × 8 mm mild-steel workpiece.',
    expectedOutcome: 'Clean, burr-free mild-steel blank with a verified reference datum edge.',
    safetyItems: [
      ...BASE_PPE_ITEMS,
      {
        id: 'op01_file_guard',
        label: 'File Handle & Sharp Edge Check',
        detail: 'Verify flat files have tight handles and hold steel away from bare skin.',
      },
    ],
    stages: [
      {
        id: 'op01_s1_identify',
        stageNumber: 1,
        title: 'Identify Assigned Blank',
        objective: 'Pick up the correct 100 × 60 × 8 mm mild-steel workpiece instead of distractor blanks.',
        stationId: 'workbench_01',
        requiredToolIds: ['wb01_steel_workpiece'],
        requiredToolLabel: 'Mild-Steel Workpiece (100 × 60 × 8 mm)',
        targetObjectId: 'wb01_steel_workpiece',
        targetAreaLabel: 'Workbench 01 Workpiece Tray',
        instructorExplanation:
          'Start by identifying the assigned rectangular mild-steel blank. Avoid the shorter block or round bar distractors.',
        userActionPrompt: 'Look at the highlighted steel workpiece on WB-01 and press E (or tap Pick Up).',
        demoMotion: 'inspect',
        validationHint: 'Requires picking up wb01_steel_workpiece.',
        successFeedback: 'Correct 100 × 60 × 8 mm mild-steel blank identified.',
        mistakeToolFeedback: 'Wrong object selected. Pick up the highlighted 100 × 60 × 8 mm mild-steel blank on WB-01.',
        mistakePositionFeedback: 'Move closer to Workbench 01 and aim directly at the steel workpiece.',
      },
      {
        id: 'op01_s2_inspect',
        stageNumber: 2,
        title: 'Inspect Faces, Edges & Corners',
        objective: 'Visually inspect the raw workpiece to locate rust, oil, and rough burrs.',
        stationId: 'workbench_01',
        requiredToolIds: ['wb01_steel_workpiece'],
        requiredToolLabel: 'Mild-Steel Workpiece',
        targetObjectId: 'wb01_steel_workpiece',
        targetAreaLabel: 'All 7 Regions (Faces, Edges, Corners)',
        instructorExplanation:
          'Inspect every surface before filing or measuring so you know exactly where burrs and scale are located.',
        userActionPrompt: 'While holding the workpiece, press I (or Inspect) and rotate to examine all 7 regions.',
        demoMotion: 'inspect',
        validationHint: 'Requires inspecting all 7 workpiece regions.',
        successFeedback: 'Full visual inspection recorded. Burrs and scale mapped accurately.',
        mistakeToolFeedback: 'Hold the mild-steel workpiece to complete the close visual inspection.',
        mistakePositionFeedback: 'Rotate the workpiece further in close inspection to cover unchecked edges and corners.',
      },
      {
        id: 'op01_s3_clean',
        stageNumber: 3,
        title: 'Clean Scale & Oil',
        objective: 'Scrub loose rust with the steel brush and wipe oil residue using the cleaning cloth.',
        stationId: 'workbench_01',
        requiredToolIds: ['wb01_steel_brush', 'wb01_cleaning_cloth'],
        requiredToolLabel: 'Steel Brush & Cleaning Cloth',
        targetObjectId: 'wb01_steel_workpiece',
        targetAreaLabel: 'Top Broad Face',
        instructorExplanation:
          'Use the steel brush first to lift dry scale, then wipe clean with the cloth so dye and tools contact bare metal.',
        userActionPrompt: 'Pick up the Steel Brush, hold LMB and scrub across the workpiece, then wipe with the Cleaning Cloth.',
        demoMotion: 'brush',
        validationHint: 'Brush progress and cloth wipe progress must both reach completion.',
        successFeedback: 'Workpiece surface is clean, dry, and ready for bench-vice clamping.',
        mistakeToolFeedback: 'Wrong tool for cleaning. Pick up the highlighted Steel Brush or Cleaning Cloth.',
        mistakePositionFeedback: 'Hold the brush directly over the steel workpiece face and sweep side to side.',
      },
      {
        id: 'op01_s4_clamp',
        stageNumber: 4,
        title: 'Clamp Safely in Bench Vice',
        objective: 'Open the vice jaws, seat the workpiece squarely, clamp firmly, and verify stability.',
        stationId: 'workbench_01',
        requiredToolIds: ['wb01_bench_vice', 'wb01_steel_workpiece'],
        requiredToolLabel: 'Bench Vice',
        targetObjectId: 'wb01_bench_vice',
        targetAreaLabel: 'Vice Jaws',
        instructorExplanation:
          'Never file loose steel. Seat the blank parallel between the vice jaws and tighten evenly before checking stability.',
        userActionPrompt: 'Open the Bench Vice, place the workpiece inside, tighten the handle, and verify stability.',
        demoMotion: 'clamp',
        validationHint: 'Workpiece must be seated, clamped, and stability checked.',
        successFeedback: 'Workpiece clamped securely and stability verified.',
        mistakeToolFeedback: 'Use the Bench Vice handle on Workbench 01 to clamp the workpiece.',
        mistakePositionFeedback: 'Open the vice jaws wider before seating the workpiece squarely.',
      },
      {
        id: 'op01_s5_deburr',
        stageNumber: 5,
        title: 'Deburr Rough Edges',
        objective: 'File down front and right edge burrs smoothly and re-inspect both edges.',
        stationId: 'workbench_01',
        requiredToolIds: ['wb01_flat_file_bastard', 'wb01_flat_file_smooth'],
        requiredToolLabel: 'Flat File (Bastard / Smooth)',
        targetObjectId: 'wb01_steel_workpiece',
        targetAreaLabel: 'Front & Right Edges',
        instructorExplanation:
          'Apply steady forward strokes with the flat file to remove sharp burrs without rounding the edge corners.',
        userActionPrompt: 'Pick up the Flat File, stroke along the Front and Right edges, then re-inspect.',
        demoMotion: 'file',
        validationHint: 'Front and right edges must be smooth and re-inspected.',
        successFeedback: 'Sharp burrs removed cleanly on both working edges.',
        mistakeToolFeedback: 'Pick up the highlighted Flat File (Bastard or Smooth) for deburring.',
        mistakePositionFeedback: 'Keep the file aligned straight along the Front or Right edge during forward strokes.',
      },
      {
        id: 'op01_s6_datum',
        stageNumber: 6,
        title: 'Verify & Select Datum Edge',
        objective: 'Check flatness and squareness using Steel Rule & Try Square, then declare the datum edge.',
        stationId: 'workbench_01',
        requiredToolIds: ['wb01_try_square', 'wb01_steel_rule'],
        requiredToolLabel: 'Steel Rule & Try Square',
        targetObjectId: 'wb01_steel_workpiece',
        targetAreaLabel: 'Primary Datum Edge',
        instructorExplanation:
          'All later measurements and markings reference this single verified datum edge.',
        userActionPrompt: 'Verify edge contact with the Steel Rule or Try Square, then select your datum edge.',
        demoMotion: 'measure',
        validationHint: 'Edge check complete and reference datum edge declared.',
        successFeedback: 'Operation 01 complete! Prepared workpiece carries this datum forward.',
        mistakeToolFeedback: 'Use the highlighted Steel Rule or Try Square to check edge flatness and squareness.',
        mistakePositionFeedback: 'Seat the Try Square stock flush against the reference face before confirming datum.',
      },
    ],
  },
  op02: {
    id: 'op02',
    code: 'OP 02',
    title: 'Measuring Techniques',
    stationId: 'workbench_02',
    stationLabel: 'Workbench 02',
    objectiveSummary:
      'Measure length, width, thickness, internal slot, and pocket depth accurately using five precision instruments.',
    expectedOutcome: 'Validated readings recorded in LAB-02 with zero-error compensation.',
    safetyItems: [
      ...BASE_PPE_ITEMS,
      {
        id: 'op02_precision_care',
        label: 'Precision Instrument Handling',
        detail: 'Never drop vernier calipers or micrometers, and close jaws gently using the ratchet stop.',
      },
    ],
    stages: [
      {
        id: 'op02_s1_rule',
        stageNumber: 1,
        title: 'Steel Rule Measurement',
        objective: 'Measure coarse workpiece length/width aligned from the zero mark.',
        stationId: 'workbench_02',
        requiredToolIds: ['wb02_steel_rule'],
        requiredToolLabel: 'Steel Rule',
        targetObjectId: 'wb02_steel_workpiece',
        targetAreaLabel: 'Datum End to Opposite Edge',
        instructorExplanation:
          'Align the rule zero mark flush with the datum edge and read vertically to avoid parallax error.',
        userActionPrompt: 'Pick up the WB-02 Steel Rule, press M to align, and record your reading.',
        demoMotion: 'measure',
        validationHint: 'Valid Steel Rule measurement logged in Op 02.',
        successFeedback: 'Steel Rule reading validated and logged to LAB-02.',
        mistakeToolFeedback: 'Pick up the highlighted Steel Rule on Workbench 02.',
        mistakePositionFeedback: 'Check zero-offset alignment against the workpiece edge before logging.',
      },
      {
        id: 'op02_s2_vernier',
        stageNumber: 2,
        title: 'Vernier Caliper (0.02 mm)',
        objective: 'Close jaws gently on the workpiece, lock the slider, and enter the vernier reading.',
        stationId: 'workbench_02',
        requiredToolIds: ['wb02_vernier_caliper'],
        requiredToolLabel: 'Vernier Caliper',
        targetObjectId: 'wb02_steel_workpiece',
        targetAreaLabel: 'External Length / Width Faces',
        instructorExplanation:
          'Slide the movable jaw smoothly until light contact is achieved, lock the screw, then read main scale + coinciding division.',
        userActionPrompt: 'Pick up the Vernier Caliper, press M, adjust jaws flush, lock, and submit reading.',
        demoMotion: 'clamp',
        validationHint: 'Valid Vernier Caliper reading logged.',
        successFeedback: 'Vernier Caliper measurement verified accurately.',
        mistakeToolFeedback: 'Select the highlighted Vernier Caliper on Workbench 02.',
        mistakePositionFeedback: 'Seat both jaws squarely without interference and lock before reading.',
      },
      {
        id: 'op02_s3_micrometer',
        stageNumber: 3,
        title: 'Outside Micrometer (0.01 mm)',
        objective: 'Measure workpiece thickness accurately using the ratchet stop.',
        stationId: 'workbench_02',
        requiredToolIds: ['wb02_outside_micrometer'],
        requiredToolLabel: 'Outside Micrometer',
        targetObjectId: 'wb02_steel_workpiece',
        targetAreaLabel: 'Top & Bottom Faces (8 mm)',
        instructorExplanation:
          'Use the ratchet stop for uniform measuring pressure and always subtract zero error before logging.',
        userActionPrompt: 'Pick up the Outside Micrometer, press M, engage ratchet stop, and record thickness.',
        demoMotion: 'clamp',
        validationHint: 'Valid Outside Micrometer reading with ratchet stop engaged.',
        successFeedback: 'Micrometer thickness verified with uniform ratchet pressure.',
        mistakeToolFeedback: 'Pick up the highlighted Outside Micrometer on Workbench 02.',
        mistakePositionFeedback: 'Engage the ratchet stop gently to confirm proper anvil/spindle contact.',
      },
      {
        id: 'op02_s4_inside',
        stageNumber: 4,
        title: 'Inside Slot Gauge',
        objective: 'Measure the internal slot width on the WB-02 training specimen.',
        stationId: 'workbench_02',
        requiredToolIds: ['wb02_inside_gauge'],
        requiredToolLabel: 'Inside Caliper / Gauge',
        targetObjectId: 'wb02_training_specimen',
        targetAreaLabel: 'Internal Slot Walls',
        instructorExplanation:
          'Expand the inside legs gently across the slot walls until you feel light slip contact.',
        userActionPrompt: 'Pick up the Inside Gauge, press M, align across the slot, and log the reading.',
        demoMotion: 'measure',
        validationHint: 'Valid internal slot measurement logged.',
        successFeedback: 'Internal slot width accurately recorded.',
        mistakeToolFeedback: 'Pick up the highlighted Inside Gauge on Workbench 02.',
        mistakePositionFeedback: 'Keep the gauge centered perpendicular to the slot walls.',
      },
      {
        id: 'op02_s5_depth',
        stageNumber: 5,
        title: 'Depth Micrometer',
        objective: 'Seat the bridge base flat and verify the stepped pocket depth.',
        stationId: 'workbench_02',
        requiredToolIds: ['wb02_depth_micrometer'],
        requiredToolLabel: 'Depth Micrometer',
        targetObjectId: 'wb02_training_specimen',
        targetAreaLabel: 'Pocket Datum Rim & Floor',
        instructorExplanation:
          'Hold the depth base flat against the upper rim while lowering the rod carefully to the pocket floor.',
        userActionPrompt: 'Pick up the Depth Micrometer, press M, verify base alignment, and log depth.',
        demoMotion: 'punch',
        validationHint: 'Depth base aligned and valid pocket depth logged.',
        successFeedback: 'Operation 02 complete! All 5 precision measurements verified.',
        mistakeToolFeedback: 'Pick up the highlighted Depth Micrometer on Workbench 02.',
        mistakePositionFeedback: 'Seat the depth bridge flat against the top rim before extending the spindle.',
      },
    ],
  },
  op03: {
    id: 'op03',
    code: 'OP 03',
    title: 'Surface Marking',
    stationId: 'workbench_03',
    stationLabel: 'Workbench 03',
    objectiveSummary:
      'Prepare the surface plate, apply Prussian blue marking medium, confirm datum, and scribe accurate layout lines.',
    expectedOutcome: 'Persistent sharp white scribed layout lines parallel to the prepared datum.',
    safetyItems: [
      ...BASE_PPE_ITEMS,
      {
        id: 'op03_scriber_tip',
        label: 'Sharp Scriber & Height Gauge Safety',
        detail: 'Keep scriber points angled away from your hands and never leave tips overhanging bench edges.',
      },
    ],
    stages: [
      {
        id: 'op03_s1_plate',
        stageNumber: 1,
        title: 'Clean Plate & Seat Workpiece',
        objective: 'Wipe the cast-iron surface plate dust-free and verify workpiece seating stability.',
        stationId: 'workbench_03',
        requiredToolIds: ['wb03_cleaning_cloth'],
        requiredToolLabel: 'Cleaning Cloth',
        targetObjectId: 'wb03_surface_plate',
        targetAreaLabel: 'Granite / Cast-Iron Surface Plate',
        instructorExplanation:
          'Even tiny metal specks under the workpiece tilt every scribed line. Clean the plate before placing steel.',
        userActionPrompt: 'Pick up the WB-03 Cleaning Cloth (or open MARK), wipe plate ≥80%, and verify stability.',
        demoMotion: 'wipe',
        validationHint: 'Workpiece on WB-03 plate, clean ≥80%, stability verified.',
        successFeedback: 'Surface plate is clean and workpiece sits flat with zero rock.',
        mistakeToolFeedback: 'Use the highlighted Cleaning Cloth to wipe the surface plate first.',
        mistakePositionFeedback: 'Place the workpiece squarely on the surface plate before verifying stability.',
      },
      {
        id: 'op03_s2_dye',
        stageNumber: 2,
        title: 'Apply Prussian Blue Dye',
        objective: 'Brush a thin uniform coat of marking medium and wait for it to dry matte.',
        stationId: 'workbench_03',
        requiredToolIds: ['wb03_marking_medium'],
        requiredToolLabel: 'Marking Medium (Prussian Blue)',
        targetObjectId: 'wb03_steel_workpiece',
        targetAreaLabel: 'Top Face',
        instructorExplanation:
          'Prussian blue creates high contrast so thin scribed lines remain razor-sharp under workshop lighting.',
        userActionPrompt: 'Pick up the Marking Medium (or open MARK), brush ≥88% coverage, and let it dry matte.',
        demoMotion: 'brush',
        validationHint: 'Workpiece clean, dye coverage ≥88%, drying 100%.',
        successFeedback: 'Uniform matte blue marking coat ready for scribing.',
        mistakeToolFeedback: 'Pick up the highlighted Marking Medium brush on Workbench 03.',
        mistakePositionFeedback: 'Cover missed patches evenly across the workpiece face before waiting to dry.',
      },
      {
        id: 'op03_s3_datum',
        stageNumber: 3,
        title: 'Confirm Reference Datum',
        objective: 'Select the matching datum edge carried over from Operation 01.',
        stationId: 'workbench_03',
        requiredToolIds: ['wb03_steel_rule'],
        requiredToolLabel: 'Steel Rule',
        targetObjectId: 'wb03_steel_workpiece',
        targetAreaLabel: 'Prepared Datum Edge',
        instructorExplanation:
          'Using the same datum edge ensures every parallel layout line matches the engineering drawing.',
        userActionPrompt: 'Open MARK (K) and confirm the matching Op 01 datum edge.',
        demoMotion: 'inspect',
        validationHint: 'Datum edge confirmed matching Operation 01.',
        successFeedback: 'Datum confirmed! Parallel line coordinates are now locked in.',
        mistakeToolFeedback: 'Select the highlighted Steel Rule / Marking Pad to verify your datum.',
        mistakePositionFeedback: 'Choose the exact datum edge established in Operation 01.',
      },
      {
        id: 'op03_s4_scribe',
        stageNumber: 4,
        title: 'Scribe Parallel Layout Lines',
        objective: 'Set gauges accurately and draw single crisp lines at 8 mm, 25 mm, and 45 mm.',
        stationId: 'workbench_03',
        requiredToolIds: ['wb03_scriber', 'wb03_vernier_height_gauge', 'wb03_surface_gauge'],
        requiredToolLabel: 'Scriber / Height Gauge / Surface Gauge',
        targetObjectId: 'wb03_steel_workpiece',
        targetAreaLabel: '8 mm, 25 mm & 45 mm Guide Lines',
        instructorExplanation:
          'Keep the steel rule firmly pressed and draw each line in one smooth tilted stroke — never scratch back and forth.',
        userActionPrompt: 'Pick up the Scriber or open MARK (K) Tab 3 and drag steadily along each dashed guide.',
        demoMotion: 'scribe',
        validationHint: 'All 3 required marking lines scribed within tolerance.',
        successFeedback: 'Operation 03 complete! Persistent layout lines are visible on the workpiece.',
        mistakeToolFeedback: 'Pick up the highlighted Scriber, Vernier Height Gauge, or Surface Gauge.',
        mistakePositionFeedback: 'Lock your height gauge carriage and drag steadily along the yellow dashed line.',
      },
    ],
  },
  op04: {
    id: 'op04',
    code: 'OP 04',
    title: 'Geometrical Layout & Centre Punching',
    stationId: 'workbench_04',
    stationLabel: 'Workbench 04',
    objectiveSummary:
      'Construct perpendicular lines, a 45° angle, R14 circle, R10 arc, and punch C1–C3 centre marks on the anvil support.',
    expectedOutcome: 'Complete geometrical blueprint scribed on steel with 3 accurate punch indentations.',
    safetyItems: [
      ...BASE_PPE_ITEMS,
      {
        id: 'op04_hammer_check',
        label: 'Hammer Face & Divider Point Check',
        detail: 'Check hammer wedge tightness and keep fingers clear when striking the centre punch head.',
      },
    ],
    stages: [
      {
        id: 'op04_s1_setup',
        stageNumber: 1,
        title: 'Seat Workpiece on Anvil Support',
        objective: 'Place workpiece squarely on WB-04 anvil support and confirm datum alignment.',
        stationId: 'workbench_04',
        requiredToolIds: ['wb04_workpiece_support', 'wb04_steel_workpiece'],
        requiredToolLabel: 'Anvil Support Block',
        targetObjectId: 'wb04_workpiece_support',
        targetAreaLabel: 'WB-04 Support Surface',
        instructorExplanation:
          'Solid anvil backing absorbs hammer shock and prevents the workpiece from bouncing during layout.',
        userActionPrompt: 'Open LAYOUT (G), click "Place Workpiece on WB-04 Anvil", and confirm the datum edge.',
        demoMotion: 'clamp',
        validationHint: 'Transferred to WB-04, stability verified, datum aligned.',
        successFeedback: 'Workpiece firmly backed and datum verified on WB-04.',
        mistakeToolFeedback: 'Use the WB-04 Anvil Support to seat the marked workpiece.',
        mistakePositionFeedback: 'Align the workpiece square to the support edges before confirming datum.',
      },
      {
        id: 'op04_s2_perp',
        stageNumber: 2,
        title: 'Perpendicular & Angular Lines',
        objective: 'Scribe 90° lines (X=22, X=78) using Try Square and a 45° line using Bevel Protractor.',
        stationId: 'workbench_04',
        requiredToolIds: ['wb04_try_square', 'wb04_bevel_protractor', 'wb04_scriber'],
        requiredToolLabel: 'Try Square & Bevel Protractor',
        targetObjectId: 'wb04_steel_workpiece',
        targetAreaLabel: 'X=22, X=78 & 45° Guide Lines',
        instructorExplanation:
          'Hold the Try Square stock flush against the datum edge, then lock the Bevel Protractor at 45°.',
        userActionPrompt: 'Pick up Try Square / Protractor or open LAYOUT (G) Tab 2 and scribe all three lines.',
        demoMotion: 'scribe',
        validationHint: '2 perpendicular lines and 1 angular line passed.',
        successFeedback: 'Perpendicular and 45° reference lines constructed accurately.',
        mistakeToolFeedback: 'Select the highlighted Try Square or Bevel Protractor.',
        mistakePositionFeedback: 'Seat stock flush against the datum and lock protractor blade before scribing.',
      },
      {
        id: 'op04_s3_divider',
        stageNumber: 3,
        title: 'Divider Circle & Arc',
        objective: 'Scribe Circle R14 at (50, 30) and Arc R10 at (78, 35) with the Spring Divider.',
        stationId: 'workbench_04',
        requiredToolIds: ['wb04_divider'],
        requiredToolLabel: 'Spring Divider',
        targetObjectId: 'wb04_steel_workpiece',
        targetAreaLabel: 'Circle R14 & Arc R10 Centres',
        instructorExplanation:
          'Anchor the fixed divider leg firmly at the marked intersection, set exact radius, and sweep cleanly.',
        userActionPrompt: 'Pick up the Divider or open LAYOUT (G) Tab 3, anchor pivot, set radius, and drag around.',
        demoMotion: 'sweep',
        validationHint: 'Both circle_1 and arc_1 swept within tolerance.',
        successFeedback: 'Circle R14 and Arc R10 scribed cleanly.',
        mistakeToolFeedback: 'Pick up the highlighted Spring Divider on Workbench 04.',
        mistakePositionFeedback: 'Anchor the fixed pivot leg at the exact target centre before sweeping.',
      },
      {
        id: 'op04_s4_punch',
        stageNumber: 4,
        title: 'Centre Punching (C1, C2, C3)',
        objective: 'Align the 90° centre punch vertically on each point and strike cleanly with the ball-peen hammer.',
        stationId: 'workbench_04',
        requiredToolIds: ['wb04_centre_punch', 'wb04_ball_peen_hammer'],
        requiredToolLabel: 'Centre Punch & Ball-Peen Hammer',
        targetObjectId: 'wb04_steel_workpiece',
        targetAreaLabel: 'Target Rings C1, C2 & C3',
        instructorExplanation:
          'Keep the centre punch perpendicular (≤5° tilt) so indentations stay centered for future drilling.',
        userActionPrompt: 'Open LAYOUT (G) Tab 4, align punch tip on C1–C3, keep tilt ≤5°, and strike with hammer.',
        demoMotion: 'punch',
        validationHint: 'All 3 valid punch indentations (C1, C2, C3) recorded.',
        successFeedback: 'Operation 04 complete! All 3 centre marks are permanently indented.',
        mistakeToolFeedback: 'Pick up the highlighted Centre Punch or Ball-Peen Hammer.',
        mistakePositionFeedback: 'Keep punch tip touching the yellow target ring and strictly vertical before striking.',
      },
    ],
  },
  op05: {
    id: 'op05',
    code: 'OP 05',
    title: 'Final Inspection & Quality Assurance',
    stationId: 'workbench_05',
    stationLabel: 'Workbench 05',
    objectiveSummary:
      'Perform dimensional, squareness, angular, and magnified loupe inspection and complete LAB-05 sign-off.',
    expectedOutcome: 'Verified LAB-05 Final Inspection Report with PASS tolerances and sign-off.',
    safetyItems: [
      ...BASE_PPE_ITEMS,
      {
        id: 'op05_optical',
        label: 'Clean Bench & Proper Lighting',
        detail: 'Ensure the magnifier lens is clear and keep the inspection pad clean before grading.',
      },
    ],
    stages: [
      {
        id: 'op05_s1_dim',
        stageNumber: 1,
        title: 'Dimensional Check (Rule & Vernier)',
        objective: 'Verify overall length, width, and thickness using Steel Rule & Vernier Caliper.',
        stationId: 'workbench_05',
        requiredToolIds: ['wb05_steel_rule', 'wb05_vernier_caliper', 'wb05_outside_caliper'],
        requiredToolLabel: 'Steel Rule / Vernier / Outside Caliper',
        targetObjectId: 'wb05_steel_workpiece',
        targetAreaLabel: 'Length, Width & Thickness Edges',
        instructorExplanation:
          'Compare physical workpiece dimensions directly against the 100 × 60 × 8 mm engineering drawing.',
        userActionPrompt: 'Pick up WB-05 inspection tool or open INSPECT (V) to verify dimensional tolerances.',
        demoMotion: 'measure',
        validationHint: 'Setup confirmed, dimensional and outside caliper checks completed.',
        successFeedback: 'Dimensional inspection logged and checked against tolerances.',
        mistakeToolFeedback: 'Select the highlighted Steel Rule, Vernier Caliper, or Outside Caliper on WB-05.',
        mistakePositionFeedback: 'Ensure edge contact and zero alignment before logging readings.',
      },
      {
        id: 'op05_s2_geom',
        stageNumber: 2,
        title: 'Squareness & Angle Check',
        objective: 'Verify 90° edges with the Try Square and the 45° layout line with the Protractor.',
        stationId: 'workbench_05',
        requiredToolIds: ['wb05_try_square', 'wb05_protractor'],
        requiredToolLabel: 'Try Square & Protractor',
        targetObjectId: 'wb05_steel_workpiece',
        targetAreaLabel: 'X=22, X=78 & 45° Lines',
        instructorExplanation:
          'Look closely along the blade edge for light gaps indicating out-of-squareness.',
        userActionPrompt: 'Open INSPECT (V) Stages 4–5, seat stock flush, and check X=22, X=78, and 45°.',
        demoMotion: 'scribe',
        validationHint: 'Try Square and Protractor checks both verified.',
        successFeedback: 'Geometrical squareness and angle checks passed.',
        mistakeToolFeedback: 'Select the highlighted Try Square or Protractor on WB-05.',
        mistakePositionFeedback: 'Slide Try Square stock firmly onto the datum edge and keep blade at 90.0°.',
      },
      {
        id: 'op05_s3_loupe',
        stageNumber: 3,
        title: 'Magnified Loupe Inspection',
        objective: 'Inspect marking lines and C1–C3 punch indentations under 3.5× magnification.',
        stationId: 'workbench_05',
        requiredToolIds: ['wb05_magnifying_glass'],
        requiredToolLabel: 'Magnifying Glass',
        targetObjectId: 'wb05_steel_workpiece',
        targetAreaLabel: 'Marking Lines & Punch Points',
        instructorExplanation:
          'Check sharpness, continuity, and punch centering using the optical magnifying loupe.',
        userActionPrompt: 'Pick up the Magnifying Glass or open INSPECT (V) Stage 6 to review punch marks & lines.',
        demoMotion: 'inspect',
        validationHint: 'All centre-punch reviews recorded under magnification.',
        successFeedback: 'Magnified visual inspection recorded for all centre points.',
        mistakeToolFeedback: 'Pick up the highlighted Magnifying Glass on Workbench 05.',
        mistakePositionFeedback: 'Move the loupe directly over each C1, C2, and C3 punch indentation.',
      },
      {
        id: 'op05_s4_report',
        stageNumber: 4,
        title: 'Final Report Sign-Off',
        objective: 'Review all 18 tolerance rows and sign off LAB-05 once requirements pass.',
        stationId: 'workbench_05',
        requiredToolIds: ['wb05_inspection_report'],
        requiredToolLabel: 'LAB-05 Final Inspection Report',
        targetObjectId: 'wb05_inspection_report',
        targetAreaLabel: 'Inspection Desk Pad',
        instructorExplanation:
          'Verify that zero critical tolerances failed and your overall score passes before signing off.',
        userActionPrompt: 'Open LAB-05 to review comparison tables and complete student sign-off.',
        demoMotion: 'inspect',
        validationHint: 'LAB-05 strictly validated sign-off complete.',
        successFeedback: 'All 5 operations completed and certified in LAB-05!',
        mistakeToolFeedback: 'Open LAB-05 on the inspection desk to finalize your report.',
        mistakePositionFeedback: 'Complete pending or failed inspection parameters before signing off.',
      },
    ],
  },
};

export const PRACTICAL_OP_ORDER: PracticalOpId[] = ['op01', 'op02', 'op03', 'op04', 'op05'];

export function getOperationConfig(opId: PracticalOpId): InstructorOperationConfig {
  return INSTRUCTOR_OPERATIONS[opId];
}
