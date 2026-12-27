import { EXERCISE_WORKPIECE_SPEC } from '../config/operation01Config';
import {
  assessReadingAccuracy,
  computeDepthContact,
  computeExternalContact,
  computeInternalContact,
  ContactStatus,
  getTrueDimensionMm,
  INSTRUMENT_SPECS,
  MeasurementFeatureId,
  MeasurementInstrumentId,
  OP02_STORAGE_KEY,
} from '../config/operation02Config';

export type Op02StepId =
  | 'transfer'
  | 'steel_rule'
  | 'vernier'
  | 'micrometer'
  | 'internal'
  | 'depth'
  | 'complete';

export interface MeasurementRecord {
  id: string;
  workpieceId: string;
  feature: MeasurementFeatureId;
  instrument: MeasurementInstrumentId;
  nominalMm: number;
  observedMm: number;
  correctedMm: number;
  trueMm: number;
  zeroErrorMm: number;
  leastCountMm: number;
  differenceMm: number;
  unit: 'mm';
  sessionDate: string;
  status: 'pass' | 'retry';
  alignmentErrorMm?: number;
}

export interface Op02Snapshot {
  workpieceId: string;
  step: Op02StepId;
  stepNumber: number;
  transferredToWb02: boolean;
  edgesInspectedOnWb02: boolean;
  ruleZeroOffsetMm: number;
  vernierLocked: boolean;
  micrometerRatchetEngaged: boolean;
  depthBaseAligned: boolean;
  records: MeasurementRecord[];
  requiredCompletedCount: number;
  requiredTotalCount: number;
  steelRuleComplete: boolean;
  vernierComplete: boolean;
  micrometerComplete: boolean;
  internalComplete: boolean;
  depthComplete: boolean;
  operationComplete: boolean;
  transferredToWb03: boolean;
  instructorMessage: string;
  errorMessage: string | null;
  lastUpdatedAt: number;
}

interface RequiredMeasurement {
  instrument: MeasurementInstrumentId;
  feature: MeasurementFeatureId;
}

const REQUIRED_MEASUREMENTS: RequiredMeasurement[] = [
  { instrument: 'steel_rule', feature: 'length' },
  { instrument: 'steel_rule', feature: 'width' },
  { instrument: 'steel_rule', feature: 'thickness' },
  { instrument: 'vernier_caliper', feature: 'length' },
  { instrument: 'vernier_caliper', feature: 'width' },
  { instrument: 'vernier_caliper', feature: 'thickness' },
  { instrument: 'outside_micrometer', feature: 'thickness' },
  { instrument: 'inside_caliper', feature: 'internal_slot' },
  { instrument: 'depth_micrometer', feature: 'pocket_depth' },
];

/**
 * Pure, decoupled Operation 02 state machine managing real instrument readings,
 * alignment/contact/force error detection, zero-error calibration, and LAB-02 records.
 */
export class MeasurementPracticalState {
  public readonly workpieceId = EXERCISE_WORKPIECE_SPEC.canonicalId;

  private transferredToWb02 = false;
  private edgesInspectedOnWb02 = false;
  private ruleZeroOffsetMm = 1.5; // Starts misaligned so student aligns zero mark!
  private vernierLocked = false;
  private micrometerRatchetEngaged = false;
  private depthBaseAligned = false;
  private records: MeasurementRecord[] = [];
  private transferredToWb03 = false;
  private errorMessage: string | null = null;
  private lastUpdatedAt = 0;
  private listeners = new Set<(snap: Op02Snapshot) => void>();

  constructor(private enablePersistence = true) {
    if (this.enablePersistence) {
      this.loadFromStorage();
    }
  }

  public subscribe(listener: (snap: Op02Snapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.lastUpdatedAt = Date.now();
    if (this.enablePersistence) {
      this.saveToStorage();
    }
    const snap = this.getSnapshot();
    this.listeners.forEach((l) => l(snap));
  }

  public setError(msg: string | null): void {
    if (this.errorMessage === msg) return;
    this.errorMessage = msg;
    this.emit();
  }

  public clearError(): void {
    this.setError(null);
  }

  public markTransferredToWb02(): void {
    if (!this.transferredToWb02) {
      this.transferredToWb02 = true;
      this.errorMessage = null;
      this.emit();
    }
  }

  public confirmEdgesInspectedOnWb02(): void {
    if (!this.edgesInspectedOnWb02) {
      this.edgesInspectedOnWb02 = true;
      this.errorMessage = null;
      this.emit();
    }
  }

  public setRuleZeroOffset(offsetMm: number): void {
    const clamped = Number(Math.max(-4, Math.min(4, offsetMm)).toFixed(1));
    if (this.ruleZeroOffsetMm === clamped) return;
    this.ruleZeroOffsetMm = clamped;
    this.errorMessage = null;
    this.emit();
  }

  public setVernierLocked(locked: boolean): void {
    if (this.vernierLocked === locked) return;
    this.vernierLocked = locked;
    this.emit();
  }

  public engageMicrometerRatchet(displacementMm: number, feature: MeasurementFeatureId = 'thickness'): {
    contact: ContactStatus;
    engaged: boolean;
    message: string;
  } {
    const spec = INSTRUMENT_SPECS.outside_micrometer;
    const trueMm = getTrueDimensionMm(feature);
    const contact = computeExternalContact(
      displacementMm,
      trueMm,
      spec.zeroErrorMm,
      spec.contactWindowMm,
      spec.overforceThresholdMm,
    );

    if (contact === 'open') {
      this.micrometerRatchetEngaged = false;
      this.errorMessage = 'Spindle has not contacted the workpiece yet. Rotate the thimble inward before engaging the ratchet.';
      this.emit();
      return { contact, engaged: false, message: this.errorMessage };
    }
    if (contact === 'overforce') {
      this.micrometerRatchetEngaged = false;
      this.errorMessage = 'Excessive measuring force detected! Back off the thimble slightly, then click the ratchet gently.';
      this.emit();
      return { contact, engaged: false, message: this.errorMessage };
    }

    this.micrometerRatchetEngaged = true;
    this.errorMessage = null;
    this.emit();
    return {
      contact,
      engaged: true,
      message: 'Ratchet clicked smoothly! Read the sleeve + thimble scale and record the measurement.',
    };
  }

  public setMicrometerRatchetEngaged(engaged: boolean): void {
    if (this.micrometerRatchetEngaged === engaged) return;
    this.micrometerRatchetEngaged = engaged;
    this.emit();
  }

  public setDepthBaseAligned(aligned: boolean): void {
    if (this.depthBaseAligned === aligned) return;
    this.depthBaseAligned = aligned;
    this.errorMessage = null;
    this.emit();
  }

  public getContactStatus(
    instrument: MeasurementInstrumentId,
    feature: MeasurementFeatureId,
    displacementMm: number,
  ): ContactStatus {
    const spec = INSTRUMENT_SPECS[instrument];
    const trueMm = getTrueDimensionMm(feature);
    if (instrument === 'inside_caliper') {
      return computeInternalContact(displacementMm, trueMm, spec.contactWindowMm, spec.overforceThresholdMm);
    }
    if (instrument === 'depth_micrometer') {
      return computeDepthContact(displacementMm, trueMm, spec.contactWindowMm, spec.overforceThresholdMm);
    }
    return computeExternalContact(
      displacementMm,
      trueMm,
      spec.zeroErrorMm,
      spec.contactWindowMm,
      spec.overforceThresholdMm,
    );
  }

  private hasPassedRecord(instrument: MeasurementInstrumentId, feature: MeasurementFeatureId): boolean {
    return this.records.some(
      (r) => r.instrument === instrument && r.feature === feature && r.status === 'pass',
    );
  }

  private upsertRecord(record: MeasurementRecord): void {
    const idx = this.records.findIndex(
      (r) => r.instrument === record.instrument && r.feature === record.feature,
    );
    if (idx >= 0) {
      this.records[idx] = record;
    } else {
      this.records.push(record);
    }
  }

  /**
   * Validates and logs a student-entered measurement reading derived from the actual virtual instrument position.
   * Never auto-fills or completes without verifying contact, alignment, and entered value.
   */
  public submitMeasurement(params: {
    instrument: MeasurementInstrumentId;
    feature: MeasurementFeatureId;
    actualDisplacementMm: number;
    enteredReadingMm: number;
    requireTransfer?: boolean;
  }): { accepted: boolean; record?: MeasurementRecord; message: string } {
    const { instrument, feature, actualDisplacementMm, enteredReadingMm, requireTransfer = true } = params;
    const spec = INSTRUMENT_SPECS[instrument];
    const trueMm = getTrueDimensionMm(feature);

    if (requireTransfer && !this.transferredToWb02) {
      this.errorMessage = 'Carry the prepared workpiece from Workbench 01 to Workbench 02 first.';
      this.emit();
      return { accepted: false, message: this.errorMessage };
    }

    if (!Number.isFinite(enteredReadingMm) || enteredReadingMm <= 0) {
      this.errorMessage = 'Enter a valid numeric measurement reading in millimetres.';
      this.emit();
      return { accepted: false, message: this.errorMessage };
    }

    // Wrong-instrument / wrong-feature safety checks
    if (feature === 'internal_slot' && instrument !== 'inside_caliper' && instrument !== 'vernier_caliper') {
      this.errorMessage = 'Use the Inside Caliper / Telescoping Gauge on the dedicated slotted calibration specimen.';
      this.emit();
      return { accepted: false, message: this.errorMessage };
    }
    if (feature === 'pocket_depth' && instrument !== 'depth_micrometer' && instrument !== 'vernier_caliper') {
      this.errorMessage = 'Use the Depth Measuring Instrument on the stepped calibration specimen.';
      this.emit();
      return { accepted: false, message: this.errorMessage };
    }

    // Instrument-specific physical checks
    if (instrument === 'steel_rule') {
      if (Math.abs(this.ruleZeroOffsetMm) > 0.5) {
        this.errorMessage = `Zero-mark misalignment (${this.ruleZeroOffsetMm > 0 ? '+' : ''}${this.ruleZeroOffsetMm.toFixed(1)} mm). Align the 0 mm mark flush with the datum edge first.`;
        this.emit();
        return { accepted: false, message: this.errorMessage };
      }
    } else if (instrument === 'vernier_caliper') {
      const contact = this.getContactStatus(instrument, feature, actualDisplacementMm);
      if (contact === 'open') {
        this.errorMessage = 'Jaws are not in contact with the workpiece. Slide the movable jaw until contact is established.';
        this.emit();
        return { accepted: false, message: this.errorMessage };
      }
      if (contact === 'overforce') {
        this.errorMessage = 'Excessive jaw pressure! Ease the vernier slider back slightly to establish light measuring contact.';
        this.emit();
        return { accepted: false, message: this.errorMessage };
      }
    } else if (instrument === 'outside_micrometer') {
      const contact = this.getContactStatus(instrument, feature, actualDisplacementMm);
      if (contact !== 'contact') {
        this.errorMessage =
          contact === 'overforce'
            ? 'Excessive spindle force! Back off the thimble and engage the ratchet softly.'
            : 'Anvil and spindle have not contacted the workpiece yet. Rotate the thimble inward.';
        this.emit();
        return { accepted: false, message: this.errorMessage };
      }
      if (!this.micrometerRatchetEngaged) {
        this.errorMessage = 'Engage the ratchet stop for consistent final measuring contact before recording.';
        this.emit();
        return { accepted: false, message: this.errorMessage };
      }
    } else if (instrument === 'inside_caliper') {
      const contact = this.getContactStatus(instrument, feature, actualDisplacementMm);
      if (contact !== 'contact') {
        this.errorMessage =
          contact === 'overforce'
            ? 'Inside caliper span is forced past the slot walls. Reduce span slightly.'
            : 'Expand the inside caliper ends until they touch both walls of the 28.40 mm slot.';
        this.emit();
        return { accepted: false, message: this.errorMessage };
      }
    } else if (instrument === 'depth_micrometer') {
      if (!this.depthBaseAligned) {
        this.errorMessage = 'Seat and align the depth instrument reference base flat across the top datum surface first.';
        this.emit();
        return { accepted: false, message: this.errorMessage };
      }
      const contact = this.getContactStatus(instrument, feature, actualDisplacementMm);
      if (contact !== 'contact') {
        this.errorMessage =
          contact === 'overforce'
            ? 'Depth rod is over-extended past the bottom face. Retract slightly.'
            : 'Extend the depth rod until it touches the bottom of the stepped pocket.';
        this.emit();
        return { accepted: false, message: this.errorMessage };
      }
    }

    // Check entered reading against true value with instrument zero-error & tolerance
    const check = assessReadingAccuracy({
      enteredMm: enteredReadingMm,
      trueMm,
      zeroErrorMm: spec.zeroErrorMm,
      toleranceMm: spec.toleranceMm,
    });

    const record: MeasurementRecord = {
      id: `${instrument}_${feature}`,
      workpieceId: this.workpieceId,
      feature,
      instrument,
      nominalMm: trueMm,
      observedMm: Number(enteredReadingMm.toFixed(2)),
      correctedMm: check.correctedMm,
      trueMm,
      zeroErrorMm: spec.zeroErrorMm,
      leastCountMm: spec.leastCountMm,
      differenceMm: check.differenceMm,
      unit: 'mm',
      sessionDate: new Date().toISOString().slice(0, 10),
      status: check.passed ? 'pass' : 'retry',
      alignmentErrorMm: instrument === 'steel_rule' ? this.ruleZeroOffsetMm : undefined,
    };

    this.upsertRecord(record);

    if (!check.passed) {
      // Also check if student didn't apply zero error vs entered wrong number
      this.errorMessage = check.reason ?? 'Measurement outside allowed tolerance. Recheck the scale reading.';
      this.emit();
      return { accepted: false, record, message: this.errorMessage };
    }

    this.errorMessage = null;
    if (instrument === 'steel_rule') {
      this.ruleZeroOffsetMm = 0;
    }
    this.emit();
    return {
      accepted: true,
      record,
      message: `Recorded ${feature.replace('_', ' ')}: ${record.observedMm.toFixed(2)} mm (Δ ${record.differenceMm >= 0 ? '+' : ''}${record.differenceMm.toFixed(2)} mm) — PASS`,
    };
  }

  public markTransferredToWb03(): void {
    if (!this.isOperationComplete()) return;
    if (!this.transferredToWb03) {
      this.transferredToWb03 = true;
      this.emit();
    }
  }

  public isSteelRuleComplete(): boolean {
    return (
      this.hasPassedRecord('steel_rule', 'length') &&
      this.hasPassedRecord('steel_rule', 'width') &&
      this.hasPassedRecord('steel_rule', 'thickness')
    );
  }

  public isVernierComplete(): boolean {
    return (
      this.hasPassedRecord('vernier_caliper', 'length') &&
      this.hasPassedRecord('vernier_caliper', 'width') &&
      this.hasPassedRecord('vernier_caliper', 'thickness')
    );
  }

  public isMicrometerComplete(): boolean {
    return this.hasPassedRecord('outside_micrometer', 'thickness');
  }

  public isInternalComplete(): boolean {
    return this.hasPassedRecord('inside_caliper', 'internal_slot');
  }

  public isDepthComplete(): boolean {
    return this.hasPassedRecord('depth_micrometer', 'pocket_depth');
  }

  public isOperationComplete(): boolean {
    return (
      this.transferredToWb02 &&
      this.isSteelRuleComplete() &&
      this.isVernierComplete() &&
      this.isMicrometerComplete() &&
      this.isInternalComplete() &&
      this.isDepthComplete()
    );
  }

  public getCurrentStep(): { step: Op02StepId; stepNumber: number } {
    if (this.isOperationComplete()) return { step: 'complete', stepNumber: 6 };
    if (!this.transferredToWb02) return { step: 'transfer', stepNumber: 1 };
    if (!this.isSteelRuleComplete()) return { step: 'steel_rule', stepNumber: 2 };
    if (!this.isVernierComplete()) return { step: 'vernier', stepNumber: 3 };
    if (!this.isMicrometerComplete()) return { step: 'micrometer', stepNumber: 4 };
    if (!this.isInternalComplete()) return { step: 'internal', stepNumber: 5 };
    return { step: 'depth', stepNumber: 6 };
  }

  private buildInstructorMessage(step: Op02StepId): string {
    switch (step) {
      case 'transfer':
        return 'Release the bench vice if clamped, pick up the prepared 100 × 60 × 8 mm workpiece, and carry it to Workbench 02.';
      case 'steel_rule':
        if (Math.abs(this.ruleZeroOffsetMm) > 0.5) {
          return 'Select the steel rule (M to measure) and align the zero mark with the reference edge.';
        }
        return 'Read and record Length (100 mm), Width (60 mm), and Thickness (8 mm) with the steel rule.';
      case 'vernier':
        return 'Pick up the vernier caliper, slide the jaws to light contact, read Main Scale + Vernier Div × 0.02 mm, and record L/W/T.';
      case 'micrometer':
        return 'Pick up the outside micrometer, turn the thimble onto thickness (8 mm), engage the ratchet for final contact, and record.';
      case 'internal':
        return 'Use the inside caliper on the dedicated Slotted Calibration Specimen (28.40 mm slot) and record the internal span.';
      case 'depth':
        return 'Align the depth measuring instrument base on the Slotted Calibration Specimen, extend rod to bottom contact, and record.';
      case 'complete':
        return 'OPERATION 02 — MEASURING TECHNIQUES COMPLETED. Transfer this workpiece to Workbench 03 for Surface Marking.';
    }
  }

  public getSnapshot(): Op02Snapshot {
    const { step, stepNumber } = this.getCurrentStep();
    const passedCount = REQUIRED_MEASUREMENTS.filter((m) =>
      this.hasPassedRecord(m.instrument, m.feature),
    ).length;

    return {
      workpieceId: this.workpieceId,
      step,
      stepNumber,
      transferredToWb02: this.transferredToWb02,
      edgesInspectedOnWb02: this.edgesInspectedOnWb02,
      ruleZeroOffsetMm: this.ruleZeroOffsetMm,
      vernierLocked: this.vernierLocked,
      micrometerRatchetEngaged: this.micrometerRatchetEngaged,
      depthBaseAligned: this.depthBaseAligned,
      records: this.records.map((r) => ({ ...r })),
      requiredCompletedCount: passedCount,
      requiredTotalCount: REQUIRED_MEASUREMENTS.length,
      steelRuleComplete: this.isSteelRuleComplete(),
      vernierComplete: this.isVernierComplete(),
      micrometerComplete: this.isMicrometerComplete(),
      internalComplete: this.isInternalComplete(),
      depthComplete: this.isDepthComplete(),
      operationComplete: this.isOperationComplete(),
      transferredToWb03: this.transferredToWb03,
      instructorMessage: this.buildInstructorMessage(step),
      errorMessage: this.errorMessage,
      lastUpdatedAt: this.lastUpdatedAt,
    };
  }

  public saveToStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(
        OP02_STORAGE_KEY,
        JSON.stringify({
          transferredToWb02: this.transferredToWb02,
          edgesInspectedOnWb02: this.edgesInspectedOnWb02,
          ruleZeroOffsetMm: this.ruleZeroOffsetMm,
          vernierLocked: this.vernierLocked,
          micrometerRatchetEngaged: this.micrometerRatchetEngaged,
          depthBaseAligned: this.depthBaseAligned,
          records: this.records,
          transferredToWb03: this.transferredToWb03,
        }),
      );
    } catch {
      // Ignore storage failures
    }
  }

  public loadFromStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(OP02_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      this.transferredToWb02 = Boolean(data.transferredToWb02);
      this.edgesInspectedOnWb02 = Boolean(data.edgesInspectedOnWb02);
      if (typeof data.ruleZeroOffsetMm === 'number') {
        this.ruleZeroOffsetMm = data.ruleZeroOffsetMm;
      }
      this.vernierLocked = Boolean(data.vernierLocked);
      this.micrometerRatchetEngaged = Boolean(data.micrometerRatchetEngaged);
      this.depthBaseAligned = Boolean(data.depthBaseAligned);
      if (Array.isArray(data.records)) {
        this.records = data.records;
      }
      this.transferredToWb03 = Boolean(data.transferredToWb03);
    } catch {
      // Ignore malformed storage
    }
  }

  public reset(): void {
    this.transferredToWb02 = false;
    this.edgesInspectedOnWb02 = false;
    this.ruleZeroOffsetMm = 1.5;
    this.vernierLocked = false;
    this.micrometerRatchetEngaged = false;
    this.depthBaseAligned = false;
    this.records = [];
    this.transferredToWb03 = false;
    this.errorMessage = null;
    if (this.enablePersistence && typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(OP02_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    this.emit();
  }
}
