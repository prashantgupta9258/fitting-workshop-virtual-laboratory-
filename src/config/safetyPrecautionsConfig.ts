import { PracticalOpId } from './instructorStagesConfig';

export type SafetyCategory = 'ppe' | 'workplace' | 'tools' | 'emergency';

export interface SafetyPrecautionItem {
  id: string;
  order: number;
  title: string;
  shortExplanation: string;
  instructorWhy: string;
  category: SafetyCategory;
  relevantOps: PracticalOpId[];
}

export const GLOVES_SAFETY_NOTE =
  'Task-Dependent Gloves Rule: Use protective gloves only where appropriate (such as handling rough sheet edges or deburring), and NEVER wear gloves around rotating machinery or moving equipment where they could become entangled.';

export const MANDATORY_SAFETY_PRECAUTIONS: SafetyPrecautionItem[] = [
  {
    id: 'safety_goggles',
    order: 1,
    title: 'Wear safety goggles.',
    shortExplanation: 'Put on clear impact-rated safety goggles with side shields.',
    instructorWhy: 'Goggles shield your eyes from flying metal chips, rust dust, burrs, and rebounding centre-punch splinters.',
    category: 'ppe',
    relevantOps: ['op01', 'op03', 'op04'],
  },
  {
    id: 'safety_shoes',
    order: 2,
    title: 'Wear appropriate safety shoes.',
    shortExplanation: 'Wear closed-toe, non-slip steel-toe safety footwear.',
    instructorWhy: 'Heavy mild-steel blocks, bench hammers, and dropped tools can seriously injure unprotected feet.',
    category: 'ppe',
    relevantOps: ['op01', 'op02', 'op03', 'op04', 'op05'],
  },
  {
    id: 'safety_apron',
    order: 3,
    title: 'Wear a workshop apron or suitable protective clothing.',
    shortExplanation: 'Fasten a fitted cotton workshop apron or sturdy protective coat.',
    instructorWhy: 'Protective clothing guards against sharp steel burrs, abrasive metal filings, and Prussian blue marking dye stains.',
    category: 'ppe',
    relevantOps: ['op01', 'op03', 'op04'],
  },
  {
    id: 'safety_hair_clothing',
    order: 4,
    title: 'Tie back long hair and secure loose clothing.',
    shortExplanation: 'Tie back hair firmly, roll up sleeves, and tuck in loose straps.',
    instructorWhy: 'Loose sleeves, lanyards, or hair can snag on bench vices, tool racks, sharp scribers, or nearby machines.',
    category: 'ppe',
    relevantOps: ['op01', 'op04'],
  },
  {
    id: 'safety_jewellery',
    order: 5,
    title: 'Remove jewellery and other loose accessories.',
    shortExplanation: 'Take off rings, watches, bracelets, and dangling necklaces.',
    instructorWhy: 'Metal jewellery can catch on workpiece edges, scratch precision surfaces, or cause severe hand injuries.',
    category: 'ppe',
    relevantOps: ['op01', 'op02', 'op05'],
  },
  {
    id: 'safety_floor_dry',
    order: 6,
    title: 'Check that the workshop floor and walking area are clean and dry.',
    shortExplanation: 'Confirm aisles around WB-01 to WB-05 are free of oil, water, and scraps.',
    instructorWhy: 'Clean, dry walkways prevent slips, trips, and falls while carrying steel workpieces or fragile precision instruments.',
    category: 'workplace',
    relevantOps: ['op01', 'op02', 'op03', 'op04', 'op05'],
  },
  {
    id: 'safety_bench_vice_stable',
    order: 7,
    title: 'Check that the workbench and vice are stable.',
    shortExplanation: 'Verify bench legs stand firm and the vice bolts hold tight without wobble.',
    instructorWhy: 'An unstable vice or workbench lets the workpiece shift during heavy filing or hammer punching.',
    category: 'workplace',
    relevantOps: ['op01', 'op04'],
  },
  {
    id: 'safety_inspect_tools',
    order: 8,
    title: 'Inspect tools for visible damage.',
    shortExplanation: 'Check hammers, punches, calipers, and scribers for cracks, bends, or mushroomed heads.',
    instructorWhy: 'Damaged tools slip unpredictably or shed steel fragments under force — always report and replace defective tools.',
    category: 'tools',
    relevantOps: ['op01', 'op02', 'op03', 'op04', 'op05'],
  },
  {
    id: 'safety_file_handles',
    order: 9,
    title: 'Ensure files have properly fitted handles.',
    shortExplanation: 'Confirm both bastard and smooth files have tight, crack-free wooden handles.',
    instructorWhy: 'Never use a tang-exposed file — a sudden snag can drive the sharp metal tang straight into your palm.',
    category: 'tools',
    relevantOps: ['op01'],
  },
  {
    id: 'safety_clean_measuring_tools',
    order: 10,
    title: 'Keep measuring and marking tools clean.',
    shortExplanation: 'Wipe dust and oil from rules, calipers, micrometers, height gauges, and surface plates.',
    instructorWhy: 'Even tiny dirt particles distort 0.01 mm micrometer readings, scratch datum faces, and ruin layout accuracy.',
    category: 'tools',
    relevantOps: ['op02', 'op03', 'op05'],
  },
  {
    id: 'safety_area_organized',
    order: 11,
    title: 'Keep the work area organized.',
    shortExplanation: 'Return unused tools to racks, separate sharp scribers, and keep walkways clear.',
    instructorWhy: 'An organized bench reduces mis-picks, prevents tools from dropping off the edge, and keeps precision instruments safe.',
    category: 'workplace',
    relevantOps: ['op01', 'op02', 'op03', 'op04', 'op05'],
  },
  {
    id: 'safety_emergency_locations',
    order: 12,
    title: 'Identify the emergency stop, first-aid kit and fire extinguisher locations.',
    shortExplanation: 'Locate emergency exits, main stop controls, first-aid station, and fire extinguisher.',
    instructorWhy: 'Knowing emergency equipment locations ahead of time ensures fast response if a cut, spill, or hazard occurs.',
    category: 'emergency',
    relevantOps: ['op01', 'op02', 'op03', 'op04', 'op05'],
  },
  {
    id: 'safety_acknowledge_rules',
    order: 13,
    title: 'Read and acknowledge the workshop safety instructions.',
    shortExplanation: 'Confirm you understand the virtual lab rules and safe operating procedures.',
    instructorWhy: 'Active awareness keeps every practical operation safe, controlled, and accurate from preparation through final inspection.',
    category: 'emergency',
    relevantOps: ['op01', 'op02', 'op03', 'op04', 'op05'],
  },
];

export const OP_SAFETY_REMINDERS: Record<PracticalOpId, string> = {
  op01: 'OP 01 Reminder: Keep safety goggles on, verify tight file handles, and make sure the bench vice is stable before deburring.',
  op02: 'OP 02 Reminder: Wipe dust and oil from steel rules, vernier jaws, and micrometer anvils, and remove rings/watches before measuring.',
  op03: 'OP 03 Reminder: Clean the cast-iron surface plate completely, handle sharp scribers carefully, and wear an apron around Prussian blue dye.',
  op04: 'OP 04 Reminder: Wear safety goggles before striking the centre punch, keep fingers clear of the hammer path, and check the anvil is stable.',
  op05: 'OP 05 Reminder: Keep all inspection tools clean and organized, handle workpiece edges carefully, and log every reading honestly.',
};

export function getSafetyReminderForOperation(opId: PracticalOpId): string {
  return OP_SAFETY_REMINDERS[opId];
}

export function getPrecautionById(id: string): SafetyPrecautionItem | undefined {
  return MANDATORY_SAFETY_PRECAUTIONS.find((item) => item.id === id);
}
