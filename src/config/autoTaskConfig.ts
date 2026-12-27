import { StationId } from '../types/workshop';
import { PracticalOpId } from './instructorStagesConfig';

export type AutoTaskPhaseId =
  | 'explain'
  | 'reach_tool'
  | 'pickup_tool'
  | 'move_to_workpiece'
  | 'operate'
  | 'validate'
  | 'place_back'
  | 'complete';

export type AutoTaskMotionKind =
  | 'inspect_rotate'
  | 'brush_scrub'
  | 'cloth_wipe'
  | 'vice_clamp'
  | 'file_stroke'
  | 'rule_check'
  | 'caliper_measure'
  | 'micrometer_measure'
  | 'inside_measure'
  | 'depth_measure'
  | 'plate_wipe'
  | 'dye_brush'
  | 'datum_confirm'
  | 'height_scribe'
  | 'anvil_seat'
  | 'square_protractor_scribe'
  | 'divider_sweep'
  | 'punch_hammer'
  | 'inspect_dimensional'
  | 'inspect_geom'
  | 'loupe_scan'
  | 'report_signoff';

export interface AutoTaskPhaseSpec {
  id: AutoTaskPhaseId;
  label: string;
  explanation: string;
  durationSec: number;
}

export interface AutoTaskSpec {
  id: string;
  opId: PracticalOpId;
  stationId: StationId;
  order: number;
  title: string;
  description: string;
  objective: string;
  expectedResult: string;
  requiredToolIds: string[];
  requiredToolLabels: string[];
  primaryToolId: string;
  secondaryToolId?: string;
  targetObjectId: string;
  motionKind: AutoTaskMotionKind;
  dependsOnTaskIds: string[];
  estimatedDurationSec: number;
  workpieceChangesSummary: string;
  phases: AutoTaskPhaseSpec[];
}

function buildStandardPhases(opts: {
  explain: string;
  reach: string;
  pickup: string;
  move: string;
  operate: string;
  validate: string;
  placeBack: string;
  complete: string;
  operateDurationSec: number;
}): AutoTaskPhaseSpec[] {
  return [
    { id: 'explain', label: 'Briefing', explanation: opts.explain, durationSec: 1.4 },
    { id: 'reach_tool', label: 'Reach Tool', explanation: opts.reach, durationSec: 1.0 },
    { id: 'pickup_tool', label: 'Pick Up', explanation: opts.pickup, durationSec: 0.9 },
    { id: 'move_to_workpiece', label: 'Position', explanation: opts.move, durationSec: 1.0 },
    {
      id: 'operate',
      label: 'Execute Action',
      explanation: opts.operate,
      durationSec: opts.operateDurationSec,
    },
    { id: 'validate', label: 'Validate', explanation: opts.validate, durationSec: 1.0 },
    { id: 'place_back', label: 'Return Tool', explanation: opts.placeBack, durationSec: 1.0 },
    { id: 'complete', label: 'Completed', explanation: opts.complete, durationSec: 0.8 },
  ];
}

function totalDuration(phases: AutoTaskPhaseSpec[]): number {
  return Number(phases.reduce((sum, p) => sum + p.durationSec, 0).toFixed(1));
}

function makeTask(
  spec: Omit<AutoTaskSpec, 'estimatedDurationSec' | 'phases'> & {
    phaseCopy: Parameters<typeof buildStandardPhases>[0];
  },
): AutoTaskSpec {
  const { phaseCopy, ...rest } = spec;
  const phases = buildStandardPhases(phaseCopy);
  return {
    ...rest,
    phases,
    estimatedDurationSec: totalDuration(phases),
  };
}

export const AUTO_TASKS: AutoTaskSpec[] = [
  // =========================================================================
  // WORKBENCH 01 — WORKPIECE PREPARATION
  // =========================================================================
  makeTask({
    id: 'wb01_t1_identify_inspect',
    opId: 'op01',
    stationId: 'workbench_01',
    order: 1,
    title: 'Identify & Inspect Steel Blank',
    description: 'Select the 100 × 60 × 8 mm mild-steel workpiece and examine all 7 faces, edges, and corners.',
    objective: 'Confirm the assigned blank and map rust, scale, and burr locations.',
    expectedResult: 'Canonical blank verified; all 7 regions inspected.',
    requiredToolIds: ['wb01_steel_workpiece'],
    requiredToolLabels: ['Mild-Steel Workpiece (100×60×8 mm)'],
    primaryToolId: 'wb01_steel_workpiece',
    targetObjectId: 'wb01_steel_workpiece',
    motionKind: 'inspect_rotate',
    dependsOnTaskIds: [],
    workpieceChangesSummary: 'Identifies blank and records all 7 inspection regions.',
    phaseCopy: {
      explain: 'We will pick up the 100 × 60 × 8 mm mild-steel blank and inspect every surface before work begins.',
      reach: 'Right and left hands reach toward the canonical steel workpiece on the WB-01 tray.',
      pickup: 'Fingers close around the blank edges and lift it smoothly into close inspection view.',
      move: 'Holding the workpiece centered in front of the eyes for two-handed visual inspection.',
      operate: 'Slowly rotating the workpiece across top, bottom, all four edges, and corner burrs.',
      validate: 'Checking that the blank dimensions match spec and all 7 regions are logged.',
      placeBack: 'Lowering the inspected steel blank gently back onto Workbench 01.',
      complete: 'Blank identified and full initial surface inspection completed!',
      operateDurationSec: 3.4,
    },
  }),
  makeTask({
    id: 'wb01_t2_clean_surface',
    opId: 'op01',
    stationId: 'workbench_01',
    order: 2,
    title: 'Clean Rust & Oil Residue',
    description: 'Scrub loose scale using the steel brush, then wipe oil residue clean with the shop cloth.',
    objective: 'Remove surface contamination for accurate clamping and marking.',
    expectedResult: 'Workpiece top face brushed (100%) and wiped dry (100%).',
    requiredToolIds: ['wb01_steel_brush', 'wb01_cleaning_cloth'],
    requiredToolLabels: ['Steel Brush', 'Cleaning Cloth'],
    primaryToolId: 'wb01_steel_brush',
    secondaryToolId: 'wb01_cleaning_cloth',
    targetObjectId: 'wb01_steel_workpiece',
    motionKind: 'brush_scrub',
    dependsOnTaskIds: ['wb01_t1_identify_inspect'],
    workpieceChangesSummary: 'Rust and oil progressively disappear across the steel surface.',
    phaseCopy: {
      explain: 'Next, we scrub away loose rust with the steel brush and finish with the cleaning cloth.',
      reach: 'Right hand extends toward the steel brush resting on Workbench 01.',
      pickup: 'Grip closes firmly around the wooden brush handle.',
      move: 'Bringing the steel bristles smoothly down to contact the workpiece face.',
      operate: 'Repeated sweeping brush strokes lift rust, followed by cloth wiping to leave bare metal.',
      validate: 'Verifying brush coverage (100%) and cloth wipe cleanliness (100%).',
      placeBack: 'Returning the cleaning tool neatly to its resting spot on WB-01.',
      complete: 'Workpiece surface is clean, bright, and free of scale and oil!',
      operateDurationSec: 4.8,
    },
  }),
  makeTask({
    id: 'wb01_t3_clamp_vice',
    opId: 'op01',
    stationId: 'workbench_01',
    order: 3,
    title: 'Clamp Workpiece in Bench Vice',
    description: 'Open bench vice jaws, seat the cleaned workpiece squarely, tighten securely, and check stability.',
    objective: 'Immobilize the workpiece safely before filing edges.',
    expectedResult: 'Vice open cleared, workpiece seated squarely, clamped & stability verified.',
    requiredToolIds: ['wb01_bench_vice', 'wb01_steel_workpiece'],
    requiredToolLabels: ['Bench Vice', 'Steel Workpiece'],
    primaryToolId: 'wb01_steel_workpiece',
    secondaryToolId: 'wb01_bench_vice',
    targetObjectId: 'wb01_bench_vice',
    motionKind: 'vice_clamp',
    dependsOnTaskIds: ['wb01_t2_clean_surface'],
    workpieceChangesSummary: 'Opens vice jaws, seats workpiece inside, and clamps tightly.',
    phaseCopy: {
      explain: 'Never file loose metal. We will open the vice jaws, seat the blank level, and tighten evenly.',
      reach: 'Hands reach out to open the bench vice handle and lift the steel workpiece.',
      pickup: 'Lifting the cleaned mild-steel workpiece with a steady two-handed grip.',
      move: 'Aligning the workpiece parallel between the hardened bench vice jaws.',
      operate: 'Seating the blank flush, turning the vice handle tight, and testing grip stability.',
      validate: 'Confirming jaw contact force, square seating, and zero movement.',
      placeBack: 'Releasing hands cleanly from the tightened vice handle.',
      complete: 'Workpiece is securely clamped inside the bench vice!',
      operateDurationSec: 4.0,
    },
  }),
  makeTask({
    id: 'wb01_t4_deburr_edges',
    opId: 'op01',
    stationId: 'workbench_01',
    order: 4,
    title: 'Deburr Rough Edges (Flat File)',
    description: 'Perform steady forward filing strokes along the front and right edges and re-inspect smoothness.',
    objective: 'Remove sharp burrs without rounding reference corners.',
    expectedResult: 'Front and right edges smooth and re-inspected after filing.',
    requiredToolIds: ['wb01_flat_file_bastard', 'wb01_flat_file_smooth'],
    requiredToolLabels: ['Flat File (Bastard)', 'Flat File (Smooth)'],
    primaryToolId: 'wb01_flat_file_bastard',
    secondaryToolId: 'wb01_flat_file_smooth',
    targetObjectId: 'wb01_steel_workpiece',
    motionKind: 'file_stroke',
    dependsOnTaskIds: ['wb01_t3_clamp_vice'],
    workpieceChangesSummary: 'Front and right edge burr roughness reduces smoothly to 100%.',
    phaseCopy: {
      explain: 'Now we hold the flat file with both hands and draw steady forward strokes across sharp burrs.',
      reach: 'Both hands reach toward the flat file on the Workbench 01 rack.',
      pickup: 'Right hand grips the wooden handle while the left supports the file tip.',
      move: 'Positioning the flat file face squarely onto the clamped workpiece edge.',
      operate: 'Executing repeated forward cutting strokes along front and right edges, then checking smoothness.',
      validate: 'Re-inspecting both filed edges to confirm zero remaining sharp burrs.',
      placeBack: 'Setting the flat file carefully back on the workbench.',
      complete: 'Both working edges are smoothly deburred and safe to handle!',
      operateDurationSec: 4.6,
    },
  }),
  makeTask({
    id: 'wb01_t5_verify_datum',
    opId: 'op01',
    stationId: 'workbench_01',
    order: 5,
    title: 'Verify Flatness & Set Datum Edge',
    description: 'Check edge straightness with the steel rule, verify 90° squareness with the try square, and declare datum.',
    objective: 'Establish the single reference edge carried into OP 02–05.',
    expectedResult: 'Rule & square verified; Front edge declared as primary datum (OP 01 complete).',
    requiredToolIds: ['wb01_steel_rule', 'wb01_try_square'],
    requiredToolLabels: ['Steel Rule', 'Try Square'],
    primaryToolId: 'wb01_try_square',
    secondaryToolId: 'wb01_steel_rule',
    targetObjectId: 'wb01_steel_workpiece',
    motionKind: 'rule_check',
    dependsOnTaskIds: ['wb01_t4_deburr_edges'],
    workpieceChangesSummary: 'Locks primary datum edge and marks OP 01 complete.',
    phaseCopy: {
      explain: 'All future measurements reference this datum. We will verify straightness and 90° squareness.',
      reach: 'Right hand reaches for the precision try square and steel rule.',
      pickup: 'Lifting the try square gently by the heavy brass-bound stock.',
      move: 'Seating the stock flush against the prepared workpiece edge.',
      operate: 'Checking along the edge with the steel rule and try square blade for zero light gap.',
      validate: 'Declaring the verified Front edge as the master reference datum for OP 01.',
      placeBack: 'Returning the try square flat on Workbench 01.',
      complete: 'OP 01 complete! Workpiece is prepared with a verified reference datum.',
      operateDurationSec: 3.4,
    },
  }),

  // =========================================================================
  // WORKBENCH 02 — MEASURING TECHNIQUES
  // =========================================================================
  makeTask({
    id: 'wb02_t1_steel_rule',
    opId: 'op02',
    stationId: 'workbench_02',
    order: 1,
    title: 'Steel Rule Measurement',
    description: 'Align zero mark flush with the datum edge and measure workpiece length (100.0 mm) and width (60.0 mm).',
    objective: 'Take accurate direct linear readings without parallax error.',
    expectedResult: 'Length & width logged to LAB-02.',
    requiredToolIds: ['wb02_steel_rule'],
    requiredToolLabels: ['Steel Rule'],
    primaryToolId: 'wb02_steel_rule',
    targetObjectId: 'wb02_steel_workpiece',
    motionKind: 'rule_check',
    dependsOnTaskIds: [],
    workpieceChangesSummary: 'Records verified coarse length & width readings in LAB-02.',
    phaseCopy: {
      explain: 'We align the steel rule zero mark flush with the datum end to avoid zero-offset error.',
      reach: 'Hand reaches toward the stainless steel rule on WB-02.',
      pickup: 'Picking up the flat steel rule cleanly from the bench top.',
      move: 'Positioning the graduated edge straight across the steel workpiece.',
      operate: 'Aligning zero offset to 0.0 mm and reading overall length (100.0 mm) and width (60.0 mm).',
      validate: 'Checking readings against engineering tolerance and recording in LAB-02.',
      placeBack: 'Placing the steel rule neatly back on Workbench 02.',
      complete: 'Steel Rule readings validated and recorded in LAB-02!',
      operateDurationSec: 3.6,
    },
  }),
  makeTask({
    id: 'wb02_t2_vernier_caliper',
    opId: 'op02',
    stationId: 'workbench_02',
    order: 2,
    title: 'Vernier Caliper (0.02 mm)',
    description: 'Open external jaws, close squarely across the workpiece, lock the slider, and record 0.02 mm readings.',
    objective: 'Measure external length and width with vernier precision.',
    expectedResult: 'Locked vernier readings logged accurately.',
    requiredToolIds: ['wb02_vernier_caliper'],
    requiredToolLabels: ['Vernier Caliper'],
    primaryToolId: 'wb02_vernier_caliper',
    targetObjectId: 'wb02_steel_workpiece',
    motionKind: 'caliper_measure',
    dependsOnTaskIds: ['wb02_t1_steel_rule'],
    workpieceChangesSummary: 'Closes jaws, engages slider lock, and logs vernier readings.',
    phaseCopy: {
      explain: 'With two hands, we open the vernier jaws, gently contact the faces, lock, and read the scale.',
      reach: 'Both hands reach toward the vernier caliper on Workbench 02.',
      pickup: 'Holding the beam in the right hand while guiding the thumb roller.',
      move: 'Advancing the opened jaws cleanly around the mild-steel workpiece.',
      operate: 'Sliding movable jaw to flush contact, engaging the lock screw, and reading 100.00 / 60.00 mm.',
      validate: 'Verifying main scale + coinciding 0.02 mm vernier division.',
      placeBack: 'Returning the unlocked vernier caliper safely to WB-02.',
      complete: 'Vernier Caliper precision readings logged to LAB-02!',
      operateDurationSec: 4.2,
    },
  }),
  makeTask({
    id: 'wb02_t3_outside_micrometer',
    opId: 'op02',
    stationId: 'workbench_02',
    order: 3,
    title: 'Outside Micrometer (0.01 mm)',
    description: 'Position anvil and spindle across workpiece thickness, engage ratchet stop, and record 8.00 mm.',
    objective: 'Obtain uniform-pressure thickness reading with zero-error compensation.',
    expectedResult: 'Ratchet-verified thickness logged in LAB-02.',
    requiredToolIds: ['wb02_outside_micrometer'],
    requiredToolLabels: ['Outside Micrometer'],
    primaryToolId: 'wb02_outside_micrometer',
    targetObjectId: 'wb02_steel_workpiece',
    motionKind: 'micrometer_measure',
    dependsOnTaskIds: ['wb02_t2_vernier_caliper'],
    workpieceChangesSummary: 'Engages ratchet stop and records 8.00 mm thickness.',
    phaseCopy: {
      explain: 'Always use the ratchet stop on a micrometer to apply consistent measuring force.',
      reach: 'Hands reach carefully for the outside micrometer frame.',
      pickup: 'Supporting the insulated C-frame while fingers rest near the thimble.',
      move: 'Guiding the anvil and spindle squarely over the 8 mm thickness face.',
      operate: 'Rotating the thimble inward and engaging the ratchet stop cleanly to read sleeve + thimble.',
      validate: 'Checking zero-error compensation and verifying 8.00 mm thickness.',
      placeBack: 'Setting the outside micrometer gently on the WB-02 pad.',
      complete: 'Outside Micrometer thickness verified and recorded!',
      operateDurationSec: 4.0,
    },
  }),
  makeTask({
    id: 'wb02_t4_inside_gauge',
    opId: 'op02',
    stationId: 'workbench_02',
    order: 4,
    title: 'Inside Slot Gauge',
    description: 'Expand inside measuring legs across the internal slot of the training specimen and log slot width.',
    objective: 'Measure internal cavity width accurately without tilting.',
    expectedResult: 'Internal slot measurement validated.',
    requiredToolIds: ['wb02_inside_gauge'],
    requiredToolLabels: ['Inside Slot Gauge'],
    primaryToolId: 'wb02_inside_gauge',
    targetObjectId: 'wb02_training_specimen',
    motionKind: 'inside_measure',
    dependsOnTaskIds: ['wb02_t3_outside_micrometer'],
    workpieceChangesSummary: 'Records internal slot width reading from the WB-02 specimen.',
    phaseCopy: {
      explain: 'We place the inside gauge centered inside the specimen slot and expand until light slip contact.',
      reach: 'Hands reach toward the inside slot gauge on Workbench 02.',
      pickup: 'Holding the delicate inside gauge lightly by the knurled stem.',
      move: 'Lowering the measuring tips squarely inside the training specimen slot.',
      operate: 'Expanding the legs evenly to touch both internal walls cleanly.',
      validate: 'Confirming perpendicular contact and logging slot width in LAB-02.',
      placeBack: 'Returning the inside gauge flat onto WB-02.',
      complete: 'Internal slot width measurement logged!',
      operateDurationSec: 3.6,
    },
  }),
  makeTask({
    id: 'wb02_t5_depth_micrometer',
    opId: 'op02',
    stationId: 'workbench_02',
    order: 5,
    title: 'Depth Micrometer',
    description: 'Seat the bridge base flat across the specimen rim and lower the spindle rod to measure pocket depth.',
    objective: 'Verify flat datum contact and record accurate pocket depth.',
    expectedResult: 'Depth reading logged; OP 02 complete.',
    requiredToolIds: ['wb02_depth_micrometer'],
    requiredToolLabels: ['Depth Micrometer'],
    primaryToolId: 'wb02_depth_micrometer',
    targetObjectId: 'wb02_training_specimen',
    motionKind: 'depth_measure',
    dependsOnTaskIds: ['wb02_t4_inside_gauge'],
    workpieceChangesSummary: 'Verifies base alignment, records depth, completes OP 02.',
    phaseCopy: {
      explain: 'Press the depth bridge flat against the upper rim before lowering the rod to the pocket floor.',
      reach: 'Hands reach toward the depth micrometer standing on WB-02.',
      pickup: 'Holding the steel bridge firmly to keep the base parallel.',
      move: 'Positioning the depth base across the stepped pocket opening.',
      operate: 'Confirming flush rim contact and extending the rod down to touch the pocket floor.',
      validate: 'Checking base alignment and logging depth reading into LAB-02.',
      placeBack: 'Setting the depth micrometer back upright on Workbench 02.',
      complete: 'OP 02 complete! All 5 precision instruments validated.',
      operateDurationSec: 3.8,
    },
  }),

  // =========================================================================
  // WORKBENCH 03 — SURFACE MARKING
  // =========================================================================
  makeTask({
    id: 'wb03_t1_clean_plate',
    opId: 'op03',
    stationId: 'workbench_03',
    order: 1,
    title: 'Clean Surface Plate & Seat Workpiece',
    description: 'Wipe the granite/cast-iron surface plate clean with cloth, seat the workpiece flat, and verify stability.',
    objective: 'Eliminate dust or chips beneath the workpiece before marking.',
    expectedResult: 'Surface plate ≥80% clean; workpiece seated & stable.',
    requiredToolIds: ['wb03_cleaning_cloth', 'wb03_surface_plate'],
    requiredToolLabels: ['Cleaning Cloth', 'Surface Plate'],
    primaryToolId: 'wb03_cleaning_cloth',
    targetObjectId: 'wb03_surface_plate',
    motionKind: 'plate_wipe',
    dependsOnTaskIds: [],
    workpieceChangesSummary: 'Transfers workpiece to WB-03 plate, cleans plate, confirms stability.',
    phaseCopy: {
      explain: 'Even one metal speck under the workpiece tilts every layout line. Clean the plate thoroughly first.',
      reach: 'Right hand reaches for the cleaning cloth on Workbench 03.',
      pickup: 'Folding the clean cloth evenly under the palm.',
      move: 'Sweeping down onto the cast-iron surface plate datum plane.',
      operate: 'Wiping dust across the surface plate, seating the workpiece flat, and testing for zero rock.',
      validate: 'Confirming surface plate cleanliness and verified workpiece stability.',
      placeBack: 'Placing the cleaning cloth neatly off the surface plate.',
      complete: 'Surface plate cleaned and workpiece seated flat!',
      operateDurationSec: 3.8,
    },
  }),
  makeTask({
    id: 'wb03_t2_apply_dye',
    opId: 'op03',
    stationId: 'workbench_03',
    order: 2,
    title: 'Apply Prussian Blue Marking Medium',
    description: 'Wipe workpiece dry, brush thin uniform Prussian blue dye over the top face, and allow it to dry matte.',
    objective: 'Create a high-contrast coating so scribed layout lines stay crisp.',
    expectedResult: 'Dye coverage ≥88% and fully matte dry (100%).',
    requiredToolIds: ['wb03_marking_medium'],
    requiredToolLabels: ['Marking Medium (Prussian Blue)'],
    primaryToolId: 'wb03_marking_medium',
    targetObjectId: 'wb03_steel_workpiece',
    motionKind: 'dye_brush',
    dependsOnTaskIds: ['wb03_t1_clean_plate'],
    workpieceChangesSummary: 'Top steel face progressively coats with vivid Prussian blue dye.',
    phaseCopy: {
      explain: 'A thin, even coat of Prussian blue makes hairline scribed marks stand out sharply.',
      reach: 'Right hand reaches for the Prussian blue marking medium bottle.',
      pickup: 'Holding the applicator brush smoothly above the workpiece.',
      move: 'Bringing the dyed brush tip down onto the steel face.',
      operate: 'Brushing overlapping even strokes until the entire face is blue and dry to a matte finish.',
      validate: 'Confirming uniform coverage ≥88% and matte drying state 100%.',
      placeBack: 'Returning the marking medium container securely to WB-03.',
      complete: 'Uniform matte Prussian blue coat ready for scribing!',
      operateDurationSec: 4.8,
    },
  }),
  makeTask({
    id: 'wb03_t3_confirm_datum',
    opId: 'op03',
    stationId: 'workbench_03',
    order: 3,
    title: 'Confirm Reference Datum Edge',
    description: 'Align the steel rule along the workpiece edge to confirm the matching datum established in OP 01.',
    objective: 'Lock coordinate origins so every parallel line matches DWG-03.',
    expectedResult: 'Datum edge confirmed matching OP 01.',
    requiredToolIds: ['wb03_steel_rule'],
    requiredToolLabels: ['Steel Rule'],
    primaryToolId: 'wb03_steel_rule',
    targetObjectId: 'wb03_steel_workpiece',
    motionKind: 'datum_confirm',
    dependsOnTaskIds: ['wb03_t2_apply_dye'],
    workpieceChangesSummary: 'Confirms datum alignment against OP 01 reference edge.',
    phaseCopy: {
      explain: 'Confirming the same datum edge guarantees zero accumulated dimensional error.',
      reach: 'Hand reaches toward the steel rule beside the surface plate.',
      pickup: 'Lifting the steel rule steadily in one hand.',
      move: 'Aligning the rule cleanly along the blue-coated reference datum edge.',
      operate: 'Checking alignment with the prepared OP 01 datum edge and locking coordinate zero.',
      validate: 'Confirming exact datum match for Workbench 03 marking.',
      placeBack: 'Setting the steel rule neatly back on the bench.',
      complete: 'Reference datum confirmed! Ready to scribe layout lines.',
      operateDurationSec: 3.0,
    },
  }),
  makeTask({
    id: 'wb03_t4_scribe_lines',
    opId: 'op03',
    stationId: 'workbench_03',
    order: 4,
    title: 'Scribe Parallel Lines (8, 25, 45 mm)',
    description: 'Set gauges accurately and draw crisp parallel layout lines at 8 mm, 25 mm, and 45 mm.',
    objective: 'Produce persistent, single-stroke layout lines within drawing tolerance.',
    expectedResult: 'All 3 lines scribed & passed; OP 03 complete.',
    requiredToolIds: ['wb03_vernier_height_gauge', 'wb03_scriber'],
    requiredToolLabels: ['Vernier Height Gauge', 'Scriber'],
    primaryToolId: 'wb03_vernier_height_gauge',
    secondaryToolId: 'wb03_scriber',
    targetObjectId: 'wb03_steel_workpiece',
    motionKind: 'height_scribe',
    dependsOnTaskIds: ['wb03_t3_confirm_datum'],
    workpieceChangesSummary: 'Progressively scribes 8 mm, 25 mm & 45 mm white lines on blue dye.',
    phaseCopy: {
      explain: 'Slide the locked height gauge smoothly across the surface plate to draw one crisp line per height.',
      reach: 'Hands reach toward the vernier height gauge and sharp scriber.',
      pickup: 'Gripping the weighted gauge base cleanly against the plate.',
      move: 'Sliding the scriber tip into light contact with the matte blue workpiece face.',
      operate: 'Locking at 8 mm, 25 mm, and 45 mm and drawing each parallel layout line in one steady pass.',
      validate: 'Checking line straightness, spacing, and tolerance against DWG-03.',
      placeBack: 'Sliding the vernier height gauge safely back beside the surface plate.',
      complete: 'OP 03 complete! Persistent parallel layout lines are visible on the steel.',
      operateDurationSec: 5.0,
    },
  }),

  // =========================================================================
  // WORKBENCH 04 — GEOMETRICAL LAYOUT & CENTRE PUNCHING
  // =========================================================================
  makeTask({
    id: 'wb04_t1_seat_anvil',
    opId: 'op04',
    stationId: 'workbench_04',
    order: 1,
    title: 'Seat Workpiece on Anvil Support',
    description: 'Transfer the marked workpiece onto the solid WB-04 anvil support block and align the datum edge.',
    objective: 'Provide rigid shock-absorbing backing for layout and punching.',
    expectedResult: 'Workpiece stable on anvil support; datum aligned.',
    requiredToolIds: ['wb04_workpiece_support', 'wb04_steel_workpiece'],
    requiredToolLabels: ['Anvil Support Block', 'Steel Workpiece'],
    primaryToolId: 'wb04_steel_workpiece',
    targetObjectId: 'wb04_workpiece_support',
    motionKind: 'anvil_seat',
    dependsOnTaskIds: [],
    workpieceChangesSummary: 'Seats workpiece onto WB-04 anvil support and locks datum.',
    phaseCopy: {
      explain: 'Solid anvil support prevents bouncing during layout scribing and centre punching.',
      reach: 'Both hands reach for the marked mild-steel workpiece.',
      pickup: 'Lifting carefully by the outer edges to avoid smudging blue dye.',
      move: 'Carrying the workpiece cleanly over the WB-04 anvil block.',
      operate: 'Seating squarely onto the support surface and aligning the datum edge.',
      validate: 'Confirming stability and verified datum alignment.',
      placeBack: 'Settling hands back cleanly beside the anvil support.',
      complete: 'Workpiece firmly seated on WB-04 anvil support!',
      operateDurationSec: 3.2,
    },
  }),
  makeTask({
    id: 'wb04_t2_perp_angular',
    opId: 'op04',
    stationId: 'workbench_04',
    order: 2,
    title: 'Scribe 90° & 45° Reference Lines',
    description: 'Use the Try Square for X=22 and X=78 perpendicular lines, then lock the Bevel Protractor at 45°.',
    objective: 'Construct accurate orthogonal and angular geometry.',
    expectedResult: '2 perpendicular lines + 1 angular 45° line passed.',
    requiredToolIds: ['wb04_try_square', 'wb04_bevel_protractor', 'wb04_scriber'],
    requiredToolLabels: ['Try Square', 'Bevel Protractor', 'Scriber'],
    primaryToolId: 'wb04_try_square',
    secondaryToolId: 'wb04_bevel_protractor',
    targetObjectId: 'wb04_steel_workpiece',
    motionKind: 'square_protractor_scribe',
    dependsOnTaskIds: ['wb04_t1_seat_anvil'],
    workpieceChangesSummary: 'Draws X=22, X=78 (90°) lines and 45° diagonal on steel.',
    phaseCopy: {
      explain: 'We seat the try square flush for 90° lines, then lock the bevel protractor at 45° to scribe the bevel line.',
      reach: 'Hands reach for the try square and bevel protractor on WB-04.',
      pickup: 'Lifting the try square cleanly against the workpiece datum.',
      move: 'Positioning stock flush along the bottom edge at X=22 mm.',
      operate: 'Scribing X=22 and X=78 perpendicular lines, then locking the protractor at 45° and drawing the diagonal.',
      validate: 'Verifying perpendicularity and 45° angle tolerance against DWG-04.',
      placeBack: 'Returning try square and bevel protractor neatly to WB-04.',
      complete: 'Perpendicular and 45° geometrical layout lines passed!',
      operateDurationSec: 5.0,
    },
  }),
  makeTask({
    id: 'wb04_t3_divider_arcs',
    opId: 'op04',
    stationId: 'workbench_04',
    order: 3,
    title: 'Scribe Circle R14 & Arc R10',
    description: 'Anchor the Spring Divider at marked centres and sweep Circle R14 at (50, 30) and Arc R10 at (22, 30).',
    objective: 'Transfer exact circular radii cleanly onto the workpiece.',
    expectedResult: 'Circle R14 & Arc R10 passed.',
    requiredToolIds: ['wb04_divider'],
    requiredToolLabels: ['Spring Divider'],
    primaryToolId: 'wb04_divider',
    targetObjectId: 'wb04_steel_workpiece',
    motionKind: 'divider_sweep',
    dependsOnTaskIds: ['wb04_t2_perp_angular'],
    workpieceChangesSummary: 'Draws crisp R14 circle and R10 arc on the workpiece surface.',
    phaseCopy: {
      explain: 'Anchor one divider leg firmly at the intersection and tilt slightly while sweeping smoothly.',
      reach: 'Hands reach toward the spring divider on Workbench 04.',
      pickup: 'Holding the knurled adjustment bow steady between thumb and fingers.',
      move: 'Lowering the pivot leg precisely onto (50, 30) mm.',
      operate: 'Sweeping Circle R14 (360°), resetting radius to 10 mm, and sweeping Arc R10 at (22, 30).',
      validate: 'Checking circular radius accuracy and closure against DWG-04.',
      placeBack: 'Placing the spring divider carefully flat on WB-04.',
      complete: 'Circle R14 and Arc R10 accurately scribed!',
      operateDurationSec: 4.8,
    },
  }),
  makeTask({
    id: 'wb04_t4_centre_punch',
    opId: 'op04',
    stationId: 'workbench_04',
    order: 4,
    title: 'Centre Punch Points C1, C2 & C3',
    description: 'Hold the 90° centre punch strictly vertical on each point and strike cleanly with the ball-peen hammer.',
    objective: 'Create permanent accurate guide indentations for drilling.',
    expectedResult: 'All 3 centre marks (C1, C2, C3) indented; OP 04 complete.',
    requiredToolIds: ['wb04_centre_punch', 'wb04_ball_peen_hammer'],
    requiredToolLabels: ['Centre Punch', 'Ball-Peen Hammer'],
    primaryToolId: 'wb04_ball_peen_hammer',
    secondaryToolId: 'wb04_centre_punch',
    targetObjectId: 'wb04_steel_workpiece',
    motionKind: 'punch_hammer',
    dependsOnTaskIds: ['wb04_t3_divider_arcs'],
    workpieceChangesSummary: 'Punches permanent metallic indentations at C1, C2 & C3.',
    phaseCopy: {
      explain: 'Keep the punch strictly vertical (≤5° tilt) and give one crisp hammer tap on each centre intersection.',
      reach: 'Left hand grabs the centre punch; right hand reaches for the ball-peen hammer.',
      pickup: 'Gripping the punch shaft steadily and raising the hammer handle cleanly.',
      move: 'Aligning the punch tip directly over point C1 with zero lean.',
      operate: 'Striking C1, C2, and C3 sequentially with controlled ball-peen hammer blows.',
      validate: 'Checking indentation positions and concentric accuracy for all 3 points.',
      placeBack: 'Setting both hammer and centre punch safely back onto WB-04.',
      complete: 'OP 04 complete! All 3 centre punch indentations are permanently marked.',
      operateDurationSec: 4.8,
    },
  }),

  // =========================================================================
  // WORKBENCH 05 — FINAL INSPECTION & QUALITY ASSURANCE
  // =========================================================================
  makeTask({
    id: 'wb05_t1_dimensional',
    opId: 'op05',
    stationId: 'workbench_05',
    order: 1,
    title: 'Dimensional & Caliper Verification',
    description: 'Confirm WB-05 setup, verify Steel Rule, Vernier Caliper, and Outside Caliper against 100×60×8 mm spec.',
    objective: 'Verify overall outer dimensions against engineering tolerances.',
    expectedResult: 'Dimensional and outside caliper checks passed.',
    requiredToolIds: ['wb05_steel_rule', 'wb05_vernier_caliper', 'wb05_outside_caliper'],
    requiredToolLabels: ['Steel Rule', 'Vernier Caliper', 'Outside Caliper'],
    primaryToolId: 'wb05_vernier_caliper',
    secondaryToolId: 'wb05_steel_rule',
    targetObjectId: 'wb05_steel_workpiece',
    motionKind: 'inspect_dimensional',
    dependsOnTaskIds: [],
    workpieceChangesSummary: 'Confirms WB-05 setup & logs dimensional/caliper tolerance checks.',
    phaseCopy: {
      explain: 'On the inspection desk, we verify finished workpiece dimensions against the drawing tolerances.',
      reach: 'Hands reach toward the inspection vernier caliper and steel rule.',
      pickup: 'Picking up the vernier caliper cleanly above the white inspection pad.',
      move: 'Aligning measurement jaws across length, width, and thickness faces.',
      operate: 'Performing Steel Rule, Vernier Caliper, and Outside Caliper checks sequentially.',
      validate: 'Confirming all outer dimension tolerances pass specification.',
      placeBack: 'Returning measuring instruments neatly beside the inspection pad.',
      complete: 'Dimensional & Outside Caliper verification passed!',
      operateDurationSec: 4.4,
    },
  }),
  makeTask({
    id: 'wb05_t2_geom_verify',
    opId: 'op05',
    stationId: 'workbench_05',
    order: 2,
    title: 'Squareness & Angle Verification',
    description: 'Verify 90° perpendicular lines (X=22, X=78) using Try Square and 45° angle using Protractor.',
    objective: 'Confirm geometrical layout accuracy against DWG-05.',
    expectedResult: 'Try Square & Protractor checks passed.',
    requiredToolIds: ['wb05_try_square', 'wb05_protractor'],
    requiredToolLabels: ['Try Square', 'Protractor'],
    primaryToolId: 'wb05_try_square',
    secondaryToolId: 'wb05_protractor',
    targetObjectId: 'wb05_steel_workpiece',
    motionKind: 'inspect_geom',
    dependsOnTaskIds: ['wb05_t1_dimensional'],
    workpieceChangesSummary: 'Logs verified 90° squareness and 45° angular checks.',
    phaseCopy: {
      explain: 'We slide the try square along the datum edge for 90° checks, then align the protractor at 45°.',
      reach: 'Hand reaches toward the WB-05 try square and protractor.',
      pickup: 'Lifting the inspection try square carefully.',
      move: 'Seating the stock squarely against the finished workpiece datum edge.',
      operate: 'Verifying perpendicular lines X=22 and X=78, then checking the 45° diagonal angle.',
      validate: 'Checking angular deviations fall strictly within tolerance.',
      placeBack: 'Returning inspection gauges flat to Workbench 05.',
      complete: 'Squareness and 45° angle verification passed!',
      operateDurationSec: 4.2,
    },
  }),
  makeTask({
    id: 'wb05_t3_loupe_inspect',
    opId: 'op05',
    stationId: 'workbench_05',
    order: 3,
    title: 'Magnified Loupe Inspection (3.5×)',
    description: 'Scan the magnifying glass over scribed lines and C1–C3 centre-punch points and log visual verdicts.',
    objective: 'Confirm line clarity, continuity, and centered punch marks.',
    expectedResult: 'All lines & punch points visually verified.',
    requiredToolIds: ['wb05_magnifying_glass'],
    requiredToolLabels: ['Magnifying Glass'],
    primaryToolId: 'wb05_magnifying_glass',
    targetObjectId: 'wb05_steel_workpiece',
    motionKind: 'loupe_scan',
    dependsOnTaskIds: ['wb05_t2_geom_verify'],
    workpieceChangesSummary: 'Inspects marking lines and C1–C3 punch dents under 3.5× loupe.',
    phaseCopy: {
      explain: 'Using the 3.5× magnifying glass, we inspect every marking line and punch crater closely.',
      reach: 'Right hand reaches for the wooden-handled magnifying glass.',
      pickup: 'Holding the optical loupe gently above the inspection desk.',
      move: 'Positioning the glass lens steadily above the finished steel workpiece.',
      operate: 'Scanning slowly over scribed lines and centre-punch points C1, C2, and C3.',
      validate: 'Recording visual Pass verdicts for every line and punch indentation.',
      placeBack: 'Setting the magnifying glass safely back onto WB-05.',
      complete: 'Magnified visual inspection recorded for all features!',
      operateDurationSec: 4.4,
    },
  }),
  makeTask({
    id: 'wb05_t4_final_signoff',
    opId: 'op05',
    stationId: 'workbench_05',
    order: 4,
    title: 'Final LAB-05 Report Sign-Off',
    description: 'Review all 18 tolerance rows on the inspection pad, verify checklist items, and sign off LAB-05.',
    objective: 'Finalize formal Quality Assurance certification for the practical.',
    expectedResult: 'LAB-05 certified PASS with student sign-off.',
    requiredToolIds: ['wb05_inspection_report'],
    requiredToolLabels: ['LAB-05 Inspection Report'],
    primaryToolId: 'wb05_inspection_report',
    targetObjectId: 'wb05_inspection_report',
    motionKind: 'report_signoff',
    dependsOnTaskIds: ['wb05_t3_loupe_inspect'],
    workpieceChangesSummary: 'Completes checklist verification and signs off LAB-05.',
    phaseCopy: {
      explain: 'All physical inspections are done. Now we review the LAB-05 checklist and sign off the report.',
      reach: 'Hands move smoothly toward the LAB-05 inspection clipboard.',
      pickup: 'Steadying the clipboard gently on the laminate inspection desk.',
      move: 'Centering the report for final tolerance verification.',
      operate: 'Cross-checking each tolerance row, verifying checklist items, and completing sign-off.',
      validate: 'Verifying minimum passing score and zero critical tolerance failures.',
      placeBack: 'Resting the signed LAB-05 report neatly back on Workbench 05.',
      complete: 'All 5 operations certified PASS in LAB-05!',
      operateDurationSec: 3.4,
    },
  }),
];

export function getTasksForStation(stationId: StationId): AutoTaskSpec[] {
  return AUTO_TASKS.filter((t) => t.stationId === stationId).sort((a, b) => a.order - b.order);
}

export function getAutoTaskById(taskId: string): AutoTaskSpec | undefined {
  return AUTO_TASKS.find((t) => t.id === taskId);
}
