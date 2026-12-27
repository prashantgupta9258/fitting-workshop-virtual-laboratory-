import { EXERCISE_WORKPIECE_SPEC } from './operation01Config';

export type MeasurementInstrumentId =
  | 'steel_rule'
  | 'vernier_caliper'
  | 'outside_micrometer'
  | 'inside_caliper'
  | 'depth_micrometer';

export type MeasurementFeatureId =
  | 'length'
  | 'width'
  | 'thickness'
  | 'internal_slot'
  | 'pocket_depth';

export type ContactStatus = 'open' | 'contact' | 'overforce';

export interface SpecimenFeatureSpec {
  id: 'internal_slot' | 'pocket_depth';
  specimenId: string;
  label: string;
  nominalMm: number;
  description: string;
}

export const TRAINING_SPECIMEN_SPEC = {
  id: 'wb02_training_specimen',
  label: 'Slotted Calibration Specimen',
  material: 'Hardened Mild Steel',
  outerMm: { length: 80, width: 52, height: 24 },
  internalSlotWidthMm: 28.4,
  pocketDepthMm: 14.6,
} as const;

export const SPECIMEN_FEATURES: Record<'internal_slot' | 'pocket_depth', SpecimenFeatureSpec> = {
  internal_slot: {
    id: 'internal_slot',
    specimenId: TRAINING_SPECIMEN_SPEC.id,
    label: 'Milled Internal Slot Width',
    nominalMm: TRAINING_SPECIMEN_SPEC.internalSlotWidthMm,
    description: 'Dedicated through-slot for internal caliper/gauge training (solid plate has no bore).',
  },
  pocket_depth: {
    id: 'pocket_depth',
    specimenId: TRAINING_SPECIMEN_SPEC.id,
    label: 'Stepped Blind Pocket Depth',
    nominalMm: TRAINING_SPECIMEN_SPEC.pocketDepthMm,
    description: 'Dedicated milled step pocket for depth micrometer training.',
  },
};

export interface InstrumentMetrologySpec {
  id: MeasurementInstrumentId;
  objectId: string;
  label: string;
  leastCountMm: number;
  minMm: number;
  maxMm: number;
  coarseStepMm: number;
  mediumStepMm: number;
  fineStepMm: number;
  toleranceMm: number;
  zeroErrorMm: number; // Observed = True + zeroErrorMm
  contactWindowMm: number;
  overforceThresholdMm: number;
}

export const INSTRUMENT_SPECS: Record<MeasurementInstrumentId, InstrumentMetrologySpec> = {
  steel_rule: {
    id: 'steel_rule',
    objectId: 'wb02_steel_rule',
    label: 'Steel Rule (300 mm)',
    leastCountMm: 1.0,
    minMm: 0,
    maxMm: 300,
    coarseStepMm: 10,
    mediumStepMm: 1,
    fineStepMm: 0.5,
    toleranceMm: 1.0,
    zeroErrorMm: 0.0,
    contactWindowMm: 0.6,
    overforceThresholdMm: 1.0,
  },
  vernier_caliper: {
    id: 'vernier_caliper',
    objectId: 'wb02_vernier_caliper',
    label: 'Vernier Caliper (0–150 mm)',
    leastCountMm: 0.02,
    minMm: 0,
    maxMm: 150,
    coarseStepMm: 5.0,
    mediumStepMm: 0.5,
    fineStepMm: 0.02,
    toleranceMm: 0.08,
    zeroErrorMm: 0.04, // Realistic +0.04 mm positive zero error for calibration training
    contactWindowMm: 0.14,
    overforceThresholdMm: 0.12,
  },
  outside_micrometer: {
    id: 'outside_micrometer',
    objectId: 'wb02_outside_micrometer',
    label: 'Outside Micrometer (0–25 mm)',
    leastCountMm: 0.01,
    minMm: 0,
    maxMm: 25,
    coarseStepMm: 1.0,
    mediumStepMm: 0.1,
    fineStepMm: 0.01,
    toleranceMm: 0.04,
    zeroErrorMm: 0.0,
    contactWindowMm: 0.08,
    overforceThresholdMm: 0.06,
  },
  inside_caliper: {
    id: 'inside_caliper',
    objectId: 'wb02_inside_gauge',
    label: 'Inside Caliper / Telescoping Gauge',
    leastCountMm: 0.2,
    minMm: 12,
    maxMm: 50,
    coarseStepMm: 2.0,
    mediumStepMm: 0.5,
    fineStepMm: 0.1,
    toleranceMm: 0.5,
    zeroErrorMm: 0.0,
    contactWindowMm: 0.35,
    overforceThresholdMm: 0.35,
  },
  depth_micrometer: {
    id: 'depth_micrometer',
    objectId: 'wb02_depth_micrometer',
    label: 'Depth Measuring Instrument (0–25 mm)',
    leastCountMm: 0.02,
    minMm: 0,
    maxMm: 25,
    coarseStepMm: 2.0,
    mediumStepMm: 0.2,
    fineStepMm: 0.02,
    toleranceMm: 0.08,
    zeroErrorMm: 0.0,
    contactWindowMm: 0.14,
    overforceThresholdMm: 0.12,
  },
};

export const WORKPIECE_TRUE_DIMENSIONS_MM: Record<'length' | 'width' | 'thickness', number> = {
  length: EXERCISE_WORKPIECE_SPEC.lengthMm,
  width: EXERCISE_WORKPIECE_SPEC.widthMm,
  thickness: EXERCISE_WORKPIECE_SPEC.thicknessMm,
};

export const FEATURE_LABELS: Record<MeasurementFeatureId, string> = {
  length: 'Length (100 mm)',
  width: 'Width (60 mm)',
  thickness: 'Thickness (8 mm)',
  internal_slot: 'Internal Slot Width (28.40 mm)',
  pocket_depth: 'Blind Pocket Depth (14.60 mm)',
};

export const OP02_STORAGE_KEY = 'fwvl_measurement_op02_v1';

export function mapObjectIdToInstrument(objectId: string | null): MeasurementInstrumentId | null {
  if (!objectId) return null;
  if (objectId === 'wb02_steel_rule' || objectId === 'wb01_steel_rule' || objectId === 'wb03_steel_rule' || objectId === 'wb05_steel_rule') {
    return 'steel_rule';
  }
  if (objectId === 'wb02_vernier_caliper' || objectId === 'wb05_vernier_caliper') {
    return 'vernier_caliper';
  }
  if (objectId === 'wb02_outside_micrometer') {
    return 'outside_micrometer';
  }
  if (objectId === 'wb02_inside_gauge') {
    return 'inside_caliper';
  }
  if (objectId === 'wb02_depth_micrometer') {
    return 'depth_micrometer';
  }
  return null;
}

export function getTrueDimensionMm(feature: MeasurementFeatureId): number {
  if (feature === 'internal_slot') return TRAINING_SPECIMEN_SPEC.internalSlotWidthMm;
  if (feature === 'pocket_depth') return TRAINING_SPECIMEN_SPEC.pocketDepthMm;
  return WORKPIECE_TRUE_DIMENSIONS_MM[feature];
}

export function decomposeVernierReading(
  rawMm: number,
  leastCountMm = 0.02,
): { mainScaleMm: number; coincidingDiv: number; totalMm: number } {
  const clamped = Math.max(0, Math.min(150, rawMm));
  const rounded = Math.round(clamped / leastCountMm) * leastCountMm;
  const mainScaleMm = Math.floor(rounded + 1e-6);
  const remainder = Math.max(0, rounded - mainScaleMm);
  const coincidingDiv = Math.min(
    Math.round(1 / leastCountMm) - 1,
    Math.round(remainder / leastCountMm),
  );
  const totalMm = Number((mainScaleMm + coincidingDiv * leastCountMm).toFixed(2));
  return { mainScaleMm, coincidingDiv, totalMm };
}

export function decomposeMicrometerReading(
  rawMm: number,
  pitchMm = 0.5,
  leastCountMm = 0.01,
): { sleeveMainMm: number; hasHalfMm: boolean; sleeveReadingMm: number; thimbleDiv: number; totalMm: number } {
  const clamped = Math.max(0, Math.min(25, rawMm));
  const rounded = Math.round(clamped / leastCountMm) * leastCountMm;
  const sleeveMainMm = Math.floor(rounded + 1e-6);
  const frac = rounded - sleeveMainMm;
  const hasHalfMm = frac >= pitchMm - 1e-6;
  const sleeveReadingMm = Number((sleeveMainMm + (hasHalfMm ? pitchMm : 0)).toFixed(2));
  const thimbleRemainder = Math.max(0, rounded - sleeveReadingMm);
  const thimbleDiv = Math.min(49, Math.round(thimbleRemainder / leastCountMm));
  const totalMm = Number((sleeveReadingMm + thimbleDiv * leastCountMm).toFixed(2));
  return { sleeveMainMm, hasHalfMm, sleeveReadingMm, thimbleDiv, totalMm };
}

export function computeExternalContact(
  jawMm: number,
  trueMm: number,
  zeroErrorMm: number,
  contactWindowMm: number,
  overforceThresholdMm: number,
): ContactStatus {
  const expectedJawMm = trueMm + zeroErrorMm;
  const diff = jawMm - expectedJawMm;
  if (diff > contactWindowMm) return 'open';
  if (diff < -overforceThresholdMm) return 'overforce';
  return 'contact';
}

export function computeInternalContact(
  spanMm: number,
  slotWidthMm: number,
  contactWindowMm: number,
  overforceThresholdMm: number,
): ContactStatus {
  const diff = slotWidthMm - spanMm;
  if (diff > contactWindowMm) return 'open';
  if (diff < -overforceThresholdMm) return 'overforce';
  return 'contact';
}

export function computeDepthContact(
  rodMm: number,
  depthMm: number,
  contactWindowMm: number,
  overforceThresholdMm: number,
): ContactStatus {
  const diff = depthMm - rodMm;
  if (diff > contactWindowMm) return 'open';
  if (diff < -overforceThresholdMm) return 'overforce';
  return 'contact';
}

export function assessReadingAccuracy(params: {
  enteredMm: number;
  trueMm: number;
  zeroErrorMm: number;
  toleranceMm: number;
}): { passed: boolean; correctedMm: number; differenceMm: number; reason?: string } {
  const { enteredMm, trueMm, zeroErrorMm, toleranceMm } = params;
  const correctedMm = Number((enteredMm - zeroErrorMm).toFixed(3));
  const differenceMm = Number((correctedMm - trueMm).toFixed(3));
  const passed = Math.abs(differenceMm) <= toleranceMm + 1e-6;
  if (passed) {
    return { passed: true, correctedMm, differenceMm };
  }
  const rawDiff = Math.abs(enteredMm - (trueMm + zeroErrorMm));
  const forgotZeroError = zeroErrorMm !== 0 && rawDiff <= toleranceMm + 1e-6;
  const reason = forgotZeroError
    ? `Apply the zero error correction (${zeroErrorMm >= 0 ? '+' : ''}${zeroErrorMm.toFixed(2)} mm) to obtain the true reading, or enter the corrected dimension.`
    : `Reading differs by ${Math.abs(differenceMm).toFixed(2)} mm (allowed ±${toleranceMm.toFixed(2)} mm). Recheck the scale alignment and divisions.`;
  return { passed: false, correctedMm, differenceMm, reason };
}
