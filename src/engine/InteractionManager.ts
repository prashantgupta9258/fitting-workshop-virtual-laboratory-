import * as THREE from 'three';
import {
  detectInspectionRegion,
  DISTRACTOR_WORKPIECES,
  EDGE_LABELS,
  EXERCISE_WORKPIECE_SPEC,
  REGION_LABELS,
  WorkpieceEdgeId,
} from '../config/operation01Config';
import {
  INSTRUMENT_SPECS,
  mapObjectIdToInstrument,
  MeasurementFeatureId,
  MeasurementInstrumentId,
} from '../config/operation02Config';
import {
  mapObjectIdToMarkingTool,
  MarkingLineId,
  MarkingPoint,
} from '../config/operation03Config';
import {
  CentrePointId,
  mapObjectIdToLayoutTool,
} from '../config/operation04Config';
import {
  InspectionCheckId,
  InspectionStageId,
  mapObjectIdToInspectionTool,
} from '../config/operation05Config';
import { MarkingInspectId, OutsideCaliperFeature } from '../simulation/FinalInspectionState';
import { getToolHandlingProfile } from '../config/toolHandlingConfig';
import { WORKBENCH_STATIONS } from '../config/workshopConfig';
import { resolveWorkbenchPlacement, WORKPIECE_WIDTH_MM } from '../physics/placementConstraints';
import { SimulationState } from '../simulation/SimulationState';
import { VirtualInstructorState } from '../simulation/VirtualInstructorState';
import { ActivePrompt, HandAnimationState, StationId } from '../types/workshop';
import { AudioManager } from './AudioManager';
import { FirstPersonHands } from './FirstPersonHands';
import { MechanicalInteractions } from './MechanicalInteractions';
import { ObjectManager } from './ObjectManager';
import { WorkshopParticles } from './WorkshopParticles';
import { WorkpieceManager } from './WorkpieceManager';

const _centerNdc = new THREE.Vector2(0, 0);
const _localHit = new THREE.Vector3();
const _wpLocal = new THREE.Vector3();

const OP01_WORKPIECE_ID = EXERCISE_WORKPIECE_SPEC.canonicalId;

function isBrushTool(id: string | null): boolean {
  return id === 'wb01_steel_brush';
}

function isClothTool(id: string | null): boolean {
  return id === 'wb01_cleaning_cloth' || id === 'wb03_cleaning_cloth';
}

function isFileTool(id: string | null): boolean {
  return id === 'wb01_flat_file_bastard' || id === 'wb01_flat_file_smooth';
}

function isSteelRuleTool(id: string | null): boolean {
  return Boolean(id && id.includes('steel_rule'));
}

function isTrySquareTool(id: string | null): boolean {
  return Boolean(id && id.includes('try_square'));
}

function isDistractorBlank(id: string | null): string | null {
  if (id === DISTRACTOR_WORKPIECES.shortBlock.id) return DISTRACTOR_WORKPIECES.shortBlock.reason;
  if (id === DISTRACTOR_WORKPIECES.roundBar.id) return DISTRACTOR_WORKPIECES.roundBar.reason;
  return null;
}

export class InteractionManager {
  private raycaster = new THREE.Raycaster();
  private lastMouseActionMs = 0;
  private currentTargetId: string | null = null;
  private currentHitPoint: THREE.Vector3 | null = null;
  private lastRaycastTime = 0;
  private mechanical = new MechanicalInteractions();

  private inspectOrbitYaw = 0;
  private inspectOrbitPitch = 0;
  private inspectZoomOffset = 0;
  private wallPullbackM = 0;
  private transientHandTimer = 0;
  private transientHandState: 'adjusting' | 'rotating' | 'releasing' | null = null;
  private statusClearTimer = 0;
  private lastWorkAudioMs = 0;
  private lastEdgeAnnounce: WorkpieceEdgeId | null = null;
  private onOpenRecordSheet?: () => void;
  private onOpenMeasurement?: (instrument: MeasurementInstrumentId) => void;
  private onOpenMarking?: () => void;
  private onOpenOp03Report?: () => void;
  private onOpenLayout?: () => void;
  private onOpenOp04Report?: () => void;
  private onOpenInspection?: () => void;
  private onOpenFinalReport?: () => void;
  private onOpenBenchTasks?: (stationId: StationId) => void;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private objectManager: ObjectManager,
    private simState: SimulationState,
    private audioManager: AudioManager,
    private hands: FirstPersonHands,
    private workpieceManager: WorkpieceManager,
    private virtualInstructor?: VirtualInstructorState,
    private particles?: WorkshopParticles,
    private onCameraShake?: (amount: number) => void,
  ) {
    this.raycaster.far = 5.5;
  }

  public setUiCallbacks(callbacks: {
    onOpenRecordSheet?: () => void;
    onOpenMeasurement?: (instrument: MeasurementInstrumentId) => void;
    onOpenMarking?: () => void;
    onOpenOp03Report?: () => void;
    onOpenLayout?: () => void;
    onOpenOp04Report?: () => void;
    onOpenInspection?: () => void;
    onOpenFinalReport?: () => void;
    onOpenBenchTasks?: (stationId: StationId) => void;
  }): void {
    this.onOpenRecordSheet = callbacks.onOpenRecordSheet;
    this.onOpenMeasurement = callbacks.onOpenMeasurement;
    this.onOpenMarking = callbacks.onOpenMarking;
    this.onOpenOp03Report = callbacks.onOpenOp03Report;
    this.onOpenLayout = callbacks.onOpenLayout;
    this.onOpenOp04Report = callbacks.onOpenOp04Report;
    this.onOpenInspection = callbacks.onOpenInspection;
    this.onOpenFinalReport = callbacks.onOpenFinalReport;
    this.onOpenBenchTasks = callbacks.onOpenBenchTasks;
  }

  private resolveInteractableId(obj: THREE.Object3D | null): string | null {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (typeof curr.userData?.interactableId === 'string') {
        return curr.userData.interactableId;
      }
      curr = curr.parent;
    }
    return null;
  }

  public getWallPullbackM(): number {
    return this.wallPullbackM;
  }

  private showStatus(message: string, durationSec = 2.6): void {
    this.simState.setStatusMessage(message);
    this.statusClearTimer = durationSec;
  }

  private syncHandPose(): void {
    const snap = this.simState.getSnapshot();
    const heldId = snap.heldObjectId;

    if (heldId) {
      const profile = getToolHandlingProfile(heldId);
      const isTrans = this.objectManager.isTransitioning(heldId);
      let nextState: HandAnimationState =
        profile.holdingMode === 'two_handed' ? 'two_handed_holding' : 'holding';

      if (isTrans && snap.handState === 'reaching') {
        nextState = 'reaching';
      } else if (this.transientHandTimer > 0 && this.transientHandState) {
        nextState = this.transientHandState;
      } else if (snap.handState === 'reaching' && isTrans) {
        nextState = 'reaching';
      }

      this.hands.setAnimationState(nextState, profile.holdingMode, profile.gripPose);
      this.simState.setHandState(nextState);
      return;
    }

    if (this.objectManager.isTransitioning()) {
      const modeState = snap.handState === 'placing' ? 'placing' : 'reaching';
      this.hands.setAnimationState(modeState, 'one_handed', 'relaxed');
      return;
    }

    if (this.transientHandTimer > 0 && this.transientHandState) {
      this.hands.setAnimationState(this.transientHandState, 'one_handed', 'power');
      this.simState.setHandState(this.transientHandState);
      return;
    }

    if (this.currentTargetId) {
      const meta = this.simState.getInteractableMetadata(this.currentTargetId);
      if (meta && !meta.isBenchZone) {
        this.hands.setAnimationState('pointing', 'one_handed', 'relaxed');
        this.simState.setHandState('pointing');
        return;
      }
    }

    this.hands.setAnimationState('idle', 'one_handed', 'relaxed');
    this.simState.setHandState('idle');
  }

  public update(nowMs: number, dt: number): void {
    this.objectManager.updateTransitions(dt);

    if (this.transientHandTimer > 0) {
      this.transientHandTimer = Math.max(0, this.transientHandTimer - dt);
      if (this.transientHandTimer === 0) {
        this.transientHandState = null;
      }
    }

    if (this.statusClearTimer > 0) {
      this.statusClearTimer = Math.max(0, this.statusClearTimer - dt);
      if (this.statusClearTimer === 0) {
        this.simState.setStatusMessage(null);
      }
    }

    // Throttle center raycast to ~20 Hz for smooth mobile & desktop CPU performance
    if (nowMs - this.lastRaycastTime >= 50) {
      this.lastRaycastTime = nowMs;
      this.performRaycast();
    }

    this.syncHandPose();
  }

  private performRaycast(): void {
    this.raycaster.setFromCamera(_centerNdc, this.camera);
    const targets = this.objectManager.getRaycastTargets();
    const hits = this.raycaster.intersectObjects(targets, true);

    let chosenId: string | null = null;
    let chosenDist = Infinity;
    let chosenPoint: THREE.Vector3 | null = null;
    let fallbackBenchId: string | null = null;
    let fallbackBenchDist = Infinity;
    let fallbackBenchPoint: THREE.Vector3 | null = null;

    const snap = this.simState.getSnapshot();
    const heldId = snap.heldObjectId;

    // Gentle wall/bench pullback when player leans very close with a held tool
    let nearestSolidDist = 1.0;
    for (let i = 0; i < hits.length; i++) {
      const id = this.resolveInteractableId(hits[i].object);
      if (id && id !== heldId && hits[i].distance < nearestSolidDist) {
        nearestSolidDist = hits[i].distance;
      }
    }
    this.wallPullbackM = nearestSolidDist < 0.7 ? Math.min(1, (0.7 - nearestSolidDist) / 0.4) : 0;

    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i];
      const id = this.resolveInteractableId(hit.object);
      if (!id || id === heldId) continue;

      const meta = this.simState.getInteractableMetadata(id);
      if (!meta || !meta.available) continue;
      if (hit.distance > meta.interactionDistance) continue;

      if (meta.isBenchZone) {
        if (!fallbackBenchId) {
          fallbackBenchId = id;
          fallbackBenchDist = hit.distance;
          fallbackBenchPoint = hit.point.clone();
        }
      } else {
        chosenId = id;
        chosenDist = hit.distance;
        chosenPoint = hit.point.clone();
        break;
      }
    }

    if (!chosenId && fallbackBenchId) {
      chosenId = fallbackBenchId;
      chosenDist = fallbackBenchDist;
      chosenPoint = fallbackBenchPoint;
    }

    this.currentTargetId = chosenId;
    this.currentHitPoint = chosenPoint;
    this.objectManager.setHighlighted(chosenId);

    if (!chosenId || snap.isCloseInspecting) {
      this.simState.setActivePrompt(null);
      return;
    }

    const meta = this.simState.getInteractableMetadata(chosenId);
    if (!meta) {
      this.simState.setActivePrompt(null);
      return;
    }

    const station = WORKBENCH_STATIONS.find((s) => s.id === meta.stationId);
    const isMobile = snap.platform === 'mobile';
    const eHint = isMobile ? 'Tap Action' : 'E';
    const lmbHint = isMobile ? 'PRIMARY' : 'LMB';
    const rmbHint = isMobile ? 'PLACE' : 'RMB';

    const mechReadout = this.mechanical.getReadout(meta.id);
    const isLocked = this.mechanical.isLocked(meta.id);
    const isClamped = snap.clampedInViceId === meta.id;

    let primaryPrompt = meta.name;
    let secondaryPrompt: string | null = null;

    const heldInstrument = mapObjectIdToInstrument(snap.heldObjectId);
    const heldMarkingTool = mapObjectIdToMarkingTool(snap.heldObjectId);
    const heldLayoutTool = mapObjectIdToLayoutTool(snap.heldObjectId);

    if (meta.isBenchZone) {
      if (snap.heldObjectId && meta.placementEligible) {
        secondaryPrompt = `${eHint} / ${rmbHint} to place ${snap.heldObjectName}`;
      } else {
        secondaryPrompt = `${eHint} / Tap to open Work Area Tasks`;
      }
    } else if (meta.id === 'wb02_recording_sheet') {
      primaryPrompt = 'Measurement Recording Sheet (LAB-02)';
      secondaryPrompt = `${eHint} / ${lmbHint} open observation log`;
    } else if (meta.id === 'wb05_inspection_report' || meta.id === 'wb05_technical_drawing') {
      primaryPrompt = meta.id === 'wb05_inspection_report' ? 'Final Inspection Report (LAB-05)' : 'Technical Drawing (DWG-01)';
      secondaryPrompt = `${eHint} / ${lmbHint} open final QA inspection report`;
    } else if (heldInstrument && (meta.id === OP01_WORKPIECE_ID || meta.id === 'wb02_training_specimen')) {
      primaryPrompt =
        meta.id === 'wb02_training_specimen'
          ? 'Slotted Calibration Specimen'
          : meta.name;
      secondaryPrompt = isMobile
        ? 'Tap MEASURE to read scale'
        : `M / ${lmbHint} open ${INSTRUMENT_SPECS[heldInstrument].label}`;
    } else if (meta.id === 'wb03_surface_plate' && heldMarkingTool === 'cleaning_cloth') {
      primaryPrompt = 'Cast-Iron Surface Plate';
      secondaryPrompt = isMobile ? 'Hold SCRUB to wipe plate clean' : 'Hold LMB + move mouse to wipe plate';
    } else if (heldMarkingTool === 'marking_medium' && meta.id === OP01_WORKPIECE_ID) {
      primaryPrompt = 'Mild Steel Workpiece (Apply Layout Dye)';
      secondaryPrompt = isMobile ? 'Hold DYE or tap MARK' : 'Hold LMB to brush dye · K open Marking Pad';
    } else if (heldMarkingTool && meta.id === OP01_WORKPIECE_ID && heldMarkingTool !== 'cleaning_cloth') {
      primaryPrompt = meta.name;
      secondaryPrompt = isMobile ? 'Tap MARK to scribe lines' : 'K / LMB open Surface Marking Pad';
    } else if (heldLayoutTool && meta.id === OP01_WORKPIECE_ID && meta.stationId === 'workbench_04') {
      primaryPrompt = meta.name;
      secondaryPrompt = isMobile ? 'Tap LAYOUT to lay out / punch' : 'G / LMB open Layout & Punch Pad';
    } else if (mapObjectIdToInspectionTool(snap.heldObjectId) && meta.stationId === 'workbench_05') {
      primaryPrompt = meta.name;
      secondaryPrompt = isMobile
        ? 'Tap INSPECT WB · Z zoom camera'
        : 'V open Inspection Workbench · Z toggle Zoom Cam';
    } else if (meta.id === 'wb05_magnifying_glass' || meta.id === 'wb05_outside_caliper') {
      primaryPrompt = meta.name;
      secondaryPrompt = `${eHint} pick up · V open WB-05 Inspection Workbench`;
    } else if (snap.heldObjectId && meta.id === OP01_WORKPIECE_ID) {
      if (isBrushTool(snap.heldObjectId)) {
        primaryPrompt = 'Mild Steel Workpiece (Brush Surface)';
        secondaryPrompt = isMobile ? 'Hold SCRUB to remove rust & scale' : 'Hold LMB + move mouse to scrub';
      } else if (isClothTool(snap.heldObjectId)) {
        primaryPrompt = 'Mild Steel Workpiece (Wipe Clean)';
        secondaryPrompt = isMobile ? 'Hold SCRUB to wipe oil & dust' : 'Hold LMB + move mouse to wipe';
      } else if (isFileTool(snap.heldObjectId)) {
        const edge = this.getWorkpieceHitLocal(chosenPoint)?.nearestEdge;
        primaryPrompt = edge ? `Workpiece · ${EDGE_LABELS[edge]}` : meta.name;
        secondaryPrompt = isMobile ? 'Hold FILE to deburr edge' : 'Hold LMB + move mouse to file edge';
      } else if (isSteelRuleTool(snap.heldObjectId)) {
        primaryPrompt = meta.name;
        secondaryPrompt = `${eHint} / ${lmbHint} check straightness with Steel Rule`;
      } else if (isTrySquareTool(snap.heldObjectId)) {
        primaryPrompt = meta.name;
        secondaryPrompt = `${eHint} / ${lmbHint} check squareness with Try Square`;
      } else if (meta.placementEligible) {
        primaryPrompt = `${meta.name}`;
        secondaryPrompt = `${eHint} / ${rmbHint} to place ${snap.heldObjectName}`;
      } else {
        secondaryPrompt = `${eHint} to inspect`;
      }
    } else if (snap.heldObjectId && meta.placementEligible) {
      primaryPrompt = `${meta.name}`;
      secondaryPrompt = `${eHint} / ${rmbHint} to place ${snap.heldObjectName}`;
    } else if (isClamped) {
      const op01Snap = this.workpieceManager.getOp01Snapshot();
      primaryPrompt = `${meta.name} (Clamped)`;
      secondaryPrompt = !op01Snap.stabilityChecked
        ? `${eHint} / ${lmbHint} verify clamping stability`
        : 'Open Bench Vice jaws (LMB) to remove';
    } else if (!snap.heldObjectId && meta.pickupEligible) {
      const pickupInst = mapObjectIdToInstrument(meta.id);
      primaryPrompt = `${meta.name}`;
      secondaryPrompt = pickupInst
        ? `${eHint} to pick up · ${lmbHint} adjust`
        : `${eHint} to pick up${meta.hasMechanism ? ` · ${lmbHint} adjust` : ''}`;
    } else if (meta.hasMechanism) {
      primaryPrompt = meta.name;
      secondaryPrompt = `${lmbHint} operate${meta.hasLockMechanism ? ' · L lock' : ''} · ${eHint} info`;
    } else {
      primaryPrompt = meta.name;
      secondaryPrompt = `${eHint} to inspect`;
    }

    const prompt: ActivePrompt = {
      targetId: meta.id,
      targetName: meta.name,
      stationTitle: station ? station.title : null,
      primaryPrompt,
      secondaryPrompt,
      category: meta.category,
      pickupEligible: meta.pickupEligible,
      placementEligible: meta.placementEligible,
      distance: chosenDist,
      hasMechanism: meta.hasMechanism,
      hasLock: meta.hasLockMechanism,
      isLocked,
      mechanicalReadout: mechReadout,
      holdingMode: meta.holdingMode,
    };

    this.simState.setActivePrompt(prompt);
  }

  private getWorkpieceHitLocal(
    worldPoint: THREE.Vector3 | null,
  ): { u: number; v: number; nearestEdge: WorkpieceEdgeId } | null {
    if (!worldPoint) return null;
    const item = this.objectManager.getItem(OP01_WORKPIECE_ID);
    if (!item) return null;
    item.rootObject.updateWorldMatrix(true, false);
    _wpLocal.copy(worldPoint);
    item.rootObject.worldToLocal(_wpLocal);

    // Workpiece footprint: 0.100m (X) × 0.060m (Z)
    const halfX = 0.05;
    const halfZ = 0.03;
    const u = THREE.MathUtils.clamp((_wpLocal.x + halfX) / (halfX * 2), 0, 1);
    const v = THREE.MathUtils.clamp((_wpLocal.z + halfZ) / (halfZ * 2), 0, 1);

    const dBack = v;
    const dFront = 1 - v;
    const dLeft = u;
    const dRight = 1 - u;
    const minD = Math.min(dBack, dFront, dLeft, dRight);
    let nearestEdge: WorkpieceEdgeId = 'front';
    if (minD === dFront) nearestEdge = 'front';
    else if (minD === dBack) nearestEdge = 'back';
    else if (minD === dRight) nearestEdge = 'right';
    else nearestEdge = 'left';

    return { u, v, nearestEdge };
  }

  /**
   * Drives physical Step 03 (wire brush & cloth 4x4 scrubbing) and Step 04 (flat-file deburring).
   * Returns true while actively contacting the workpiece so camera look can be damped smoothly.
   */
  public handleToolWorkMotion(
    dx: number,
    dy: number,
    primaryHeld: boolean,
    dt: number,
    nowMs: number,
  ): boolean {
    if (!primaryHeld) return false;
    const snap = this.simState.getSnapshot();
    if (snap.isCloseInspecting) return false;
    const heldId = snap.heldObjectId;

    // Allow wiping the WB-03 Cast-Iron Surface Plate clean physically
    if (this.currentTargetId === 'wb03_surface_plate' && isClothTool(heldId)) {
      const dragMag = Math.hypot(dx, dy);
      const motion = dragMag > 0.5 ? Math.min(0.28, dragMag * 0.0085) : dt * 0.42;
      const res = this.workpieceManager.op03.applySurfacePlateCloth(motion);
      if (res.changed) {
        this.hands.setActiveWorkAction('cloth', 0.25);
        this.hands.triggerAdjustPulse();
        this.transientHandState = 'adjusting';
        this.transientHandTimer = 0.2;
        if (this.currentHitPoint && this.particles && nowMs - this.lastWorkAudioMs > 150) {
          this.particles.emit('cloth_wisp', this.currentHitPoint, 2);
        }
        if (nowMs - this.lastWorkAudioMs > 260) {
          this.lastWorkAudioMs = nowMs;
          this.audioManager.playClothWipe();
        }
      }
      return true;
    }

    if (this.currentTargetId !== OP01_WORKPIECE_ID) return false;
    const isDyeBottle = heldId === 'wb03_marking_medium';
    if (!isBrushTool(heldId) && !isClothTool(heldId) && !isFileTool(heldId) && !isDyeBottle) {
      return false;
    }

    const hitLocal = this.getWorkpieceHitLocal(this.currentHitPoint);
    if (!hitLocal) return false;

    const dragMag = Math.hypot(dx, dy);
    const motion = dragMag > 0.5 ? Math.min(0.28, dragMag * 0.0085) : dt * 0.42;
    const op01 = this.workpieceManager.op01;

    if (isDyeBottle) {
      const res = this.workpieceManager.op03.applyMarkingMedium(hitLocal.u, hitLocal.v, motion);
      if (res.changed) {
        this.hands.setActiveWorkAction('dye', 0.26);
        this.hands.triggerAdjustPulse();
        this.transientHandState = 'adjusting';
        this.transientHandTimer = 0.2;
        if (this.currentHitPoint && this.particles && nowMs - this.lastWorkAudioMs > 140) {
          this.particles.emit('dye_drop', this.currentHitPoint, 2);
        }
        if (nowMs - this.lastWorkAudioMs > 240) {
          this.lastWorkAudioMs = nowMs;
          this.audioManager.playDyeBrush();
        }
      } else if (res.blockedReason && nowMs - this.lastWorkAudioMs > 1200) {
        this.lastWorkAudioMs = nowMs;
        this.showStatus(res.blockedReason, 2.8);
      }
      return true;
    }

    if (isBrushTool(heldId)) {
      const res = op01.applyBrushContact(hitLocal.u, hitLocal.v, motion);
      if (res.changed) {
        this.hands.setActiveWorkAction('brush', 0.26);
        this.hands.triggerAdjustPulse();
        this.transientHandState = 'adjusting';
        this.transientHandTimer = 0.2;
        if (this.currentHitPoint && this.particles && nowMs - this.lastWorkAudioMs > 120) {
          this.particles.emit('rust_dust', this.currentHitPoint, 3);
        }
        if (nowMs - this.lastWorkAudioMs > 220) {
          this.lastWorkAudioMs = nowMs;
          this.audioManager.playWireBrushScrub();
        }
      }
      return true;
    }

    if (isClothTool(heldId)) {
      if (this.workpieceManager.op03.getSnapshot().transferredToWb03) {
        const res03 = this.workpieceManager.op03.applyWorkpieceWipe(motion);
        if (res03.changed && nowMs - this.lastWorkAudioMs > 260) {
          this.lastWorkAudioMs = nowMs;
          this.audioManager.playClothWipe();
        }
      }
      const res = op01.applyClothContact(hitLocal.u, hitLocal.v, motion);
      if (res.changed) {
        this.hands.setActiveWorkAction('cloth', 0.26);
        this.hands.triggerAdjustPulse();
        this.transientHandState = 'adjusting';
        this.transientHandTimer = 0.2;
        if (this.currentHitPoint && this.particles && nowMs - this.lastWorkAudioMs > 150) {
          this.particles.emit('cloth_wisp', this.currentHitPoint, 2);
        }
        if (nowMs - this.lastWorkAudioMs > 260) {
          this.lastWorkAudioMs = nowMs;
          this.audioManager.playClothWipe();
        }
      } else if (op01.getBrushProgress() < 40 && nowMs - this.lastWorkAudioMs > 1200) {
        this.lastWorkAudioMs = nowMs;
        this.showStatus('Brush loose rust & scale with the Steel Wire Brush first.', 2.4);
      }
      return true;
    }

    if (isFileTool(heldId)) {
      const res = op01.applyFileStroke(hitLocal.nearestEdge, motion);
      if (res.changed) {
        this.hands.setActiveWorkAction('file', 0.28);
        this.hands.triggerAdjustPulse();
        this.transientHandState = 'adjusting';
        this.transientHandTimer = 0.22;
        if (this.currentHitPoint && this.particles && nowMs - this.lastWorkAudioMs > 120) {
          this.particles.emit('filing_chip', this.currentHitPoint, 4);
        }
        if (nowMs - this.lastWorkAudioMs > 260) {
          this.lastWorkAudioMs = nowMs;
          this.audioManager.playFileStroke();
        }
        if (res.edgeState.burrStatus === 'smooth') {
          this.showStatus(`${EDGE_LABELS[hitLocal.nearestEdge]} filed smooth. Re-inspect to confirm.`, 2.8);
        }
      } else if (this.lastEdgeAnnounce !== hitLocal.nearestEdge && nowMs - this.lastWorkAudioMs > 800) {
        this.lastEdgeAnnounce = hitLocal.nearestEdge;
        this.lastWorkAudioMs = nowMs;
        if (res.edgeState.burrStatus === 'smooth') {
          this.showStatus(`${EDGE_LABELS[hitLocal.nearestEdge]} is already smooth.`, 2.0);
        }
      }
      return true;
    }

    return false;
  }

  public confirmReferenceEdge(edge: WorkpieceEdgeId): boolean {
    const ok = this.workpieceManager.op01.selectReferenceEdge(edge);
    if (ok) {
      this.audioManager.playLockClick(true);
      this.showStatus(`Reference edge set: ${EDGE_LABELS[edge]}.`, 3.0);
    } else {
      this.audioManager.playMetalContact();
      const err = this.workpieceManager.op01.getSnapshot().errorMessage;
      if (err) this.showStatus(err, 3.0);
    }
    return ok;
  }

  public resetOp01Progress(): void {
    this.workpieceManager.resetPracticalProgress();
    this.lastEdgeAnnounce = null;
    this.showStatus('Operation 01 workpiece condition reset.', 2.2);
  }

  public resetOp02Progress(): void {
    this.workpieceManager.resetOp02Progress();
    this.showStatus('Operation 02 measurement records reset.', 2.2);
  }

  public resetOp03Progress(): void {
    this.workpieceManager.resetOp03Progress();
    this.showStatus('Operation 03 surface marking records reset.', 2.2);
  }

  public resetOp04Progress(): void {
    this.workpieceManager.resetOp04Progress();
    this.showStatus('Operation 04 layout & punch records reset.', 2.2);
  }

  public resetOp05Progress(): void {
    this.workpieceManager.resetOp05Progress();
    this.showStatus('Operation 05 final inspection checklist reset.', 2.2);
  }

  public openMarkingPanel(): void {
    this.onOpenMarking?.();
    this.audioManager.playInspectClick();
  }

  public openLayoutPanel(): void {
    this.onOpenLayout?.();
    this.audioManager.playInspectClick();
  }

  // --- Operation 03 Delegates ---
  public placeWorkpieceOnWb03Plate(): { accepted: boolean; message: string } {
    this.workpieceManager.op02.markTransferredToWb03();
    const res = this.workpieceManager.op03.recordWorkpiecePlacedOnPlate({
      localPos: { x: 0, y: 0.04, z: 0 },
      rotYDeg: 0,
      onSurfacePlate: true,
    });
    this.showStatus(res.message, 3.0);
    this.audioManager.playToolPlace('steel');
    return res;
  }

  public applySurfacePlateCloth(motion: number): void {
    this.workpieceManager.op03.applySurfacePlateCloth(motion);
    this.audioManager.playClothWipe();
  }

  public confirmOp03Stability(): void {
    const res = this.workpieceManager.op03.confirmWorkpieceStability();
    this.showStatus(res.message, 3.0);
    if (res.ok) this.audioManager.playLockClick(true);
    else this.audioManager.playMetalContact();
  }

  public applyOp03WorkpieceWipe(motion: number): void {
    this.workpieceManager.op03.applyWorkpieceWipe(motion);
    this.audioManager.playClothWipe();
  }

  public applyOp03Dye(u: number, v: number, motion: number): void {
    const res = this.workpieceManager.op03.applyMarkingMedium(u, v, motion);
    if (res.changed) this.audioManager.playDyeBrush();
    else if (res.blockedReason) this.showStatus(res.blockedReason, 2.8);
  }

  public selectOp03Datum(edge: WorkpieceEdgeId): void {
    const expected = this.workpieceManager.op01.getSnapshot().referenceEdge;
    const res = this.workpieceManager.op03.selectDatumEdge(edge, expected);
    this.showStatus(res.message, 3.0);
    if (res.ok) this.audioManager.playLockClick(true);
    else this.audioManager.playMetalContact();
  }

  public setOp03HeightGauge(partial: { heightMm?: number; locked?: boolean; onSurfacePlate?: boolean; fineOffsetMm?: number }): void {
    this.workpieceManager.op03.setHeightGaugeSetting(partial);
    const hg = this.workpieceManager.op03.getSnapshot().heightGaugeSetting;
    const obj = this.objectManager.getItem('wb03_vernier_height_gauge')?.rootObject;
    if (partial.locked !== undefined) this.mechanical.setLocked('wb03_vernier_height_gauge', hg.locked, obj);
    if (partial.heightMm !== undefined && !hg.locked) this.mechanical.setValue('wb03_vernier_height_gauge', hg.heightMm, obj);
  }

  public setOp03SurfaceGauge(partial: { heightMm?: number; locked?: boolean; onSurfacePlate?: boolean; fineOffsetMm?: number }): void {
    this.workpieceManager.op03.setSurfaceGaugeSetting(partial);
    const sg = this.workpieceManager.op03.getSnapshot().surfaceGaugeSetting;
    const obj = this.objectManager.getItem('wb03_surface_gauge')?.rootObject;
    if (partial.locked !== undefined) this.mechanical.setLocked('wb03_surface_gauge', sg.locked, obj);
    if (partial.heightMm !== undefined && !sg.locked) this.mechanical.setValue('wb03_surface_gauge', sg.heightMm, obj);
  }

  public setOp03ActiveLine(lineId: MarkingLineId): void {
    this.workpieceManager.op03.setActiveTargetLine(lineId);
  }

  public beginOp03Scribe(tool: 'scriber' | 'vernier_height_gauge' | 'surface_gauge', pt: MarkingPoint, lineId: MarkingLineId) {
    return this.workpieceManager.op03.beginScriberStroke(tool, pt, lineId);
  }

  public stepOp03Scribe(pt: MarkingPoint): void {
    this.workpieceManager.op03.appendScriberPoint(pt);
  }

  public finishOp03Scribe(tool: 'scriber' | 'vernier_height_gauge' | 'surface_gauge', lineId: MarkingLineId) {
    const res = this.workpieceManager.op03.finishScriberStroke(tool, lineId);
    if (res.accepted) this.audioManager.playScriberScratch();
    else this.audioManager.playMetalContact();
    this.showStatus(res.message, 3.0);
    return { accepted: res.accepted, message: res.message };
  }

  public eraseOp03Line(lineId: MarkingLineId): void {
    this.workpieceManager.op03.eraseLine(lineId);
  }

  // --- Operation 04 Delegates ---
  public placeWorkpieceOnWb04Support(): { accepted: boolean; message: string } {
    this.workpieceManager.op03.markTransferredToWb04();
    const res = this.workpieceManager.op04.recordWorkpiecePlacedOnSupport({
      localPos: { x: 0, y: 0.04, z: 0 },
      rotYDeg: 0,
      onSupport: true,
    });
    this.showStatus(res.message, 3.0);
    this.audioManager.playToolPlace('steel');
    return res;
  }

  public confirmOp04DatumAndStability(edge: WorkpieceEdgeId): void {
    const expected = this.workpieceManager.op01.getSnapshot().referenceEdge;
    const res = this.workpieceManager.op04.confirmDatumAndStability(edge, expected);
    this.showStatus(res.message, 3.0);
    if (res.ok) this.audioManager.playLockClick(true);
    else this.audioManager.playMetalContact();
  }

  public setOp04TrySquare(partial: { seatedAgainstDatum?: boolean; bladeAligned?: boolean; offsetXMm?: number }): void {
    this.workpieceManager.op04.setTrySquareState(partial);
  }

  public beginOp04PerpStroke(pt: MarkingPoint) {
    return this.workpieceManager.op04.beginPerpStroke(pt);
  }

  public stepOp04LiveStroke(pt: MarkingPoint): void {
    this.workpieceManager.op04.appendLiveStroke(pt);
  }

  public finishOp04PerpStroke(lineId: 'perp_line_1' | 'perp_line_2') {
    const res = this.workpieceManager.op04.finishPerpStroke(lineId);
    if (res.accepted) this.audioManager.playScriberScratch();
    else this.audioManager.playMetalContact();
    this.showStatus(res.message, 3.0);
    return res;
  }

  public setOp04Protractor(partial: { angleDeg?: number; locked?: boolean; seatedAgainstDatum?: boolean }): void {
    this.workpieceManager.op04.setProtractor(partial);
    const pr = this.workpieceManager.op04.getSnapshot().protractorSettings;
    const obj = this.objectManager.getItem('wb04_bevel_protractor')?.rootObject;
    if (partial.locked !== undefined) this.mechanical.setLocked('wb04_bevel_protractor', pr.locked, obj);
    if (partial.angleDeg !== undefined && !pr.locked) this.mechanical.setValue('wb04_bevel_protractor', pr.angleDeg, obj);
  }

  public beginOp04AngularStroke(pt: MarkingPoint) {
    return this.workpieceManager.op04.beginAngularStroke(pt);
  }

  public finishOp04AngularStroke() {
    const res = this.workpieceManager.op04.finishAngularStroke();
    if (res.accepted) this.audioManager.playScriberScratch();
    else this.audioManager.playMetalContact();
    this.showStatus(res.message, 3.0);
    return res;
  }

  public setOp04Divider(partial: { radiusMm?: number; pivotMm?: { xMm: number; yMm: number }; pivotPlaced?: boolean; activeFeatureId?: 'circle_1' | 'arc_1' }): void {
    this.workpieceManager.op04.setDivider(partial);
    if (partial.radiusMm !== undefined) {
      const obj = this.objectManager.getItem('wb04_divider')?.rootObject;
      this.mechanical.setValue('wb04_divider', partial.radiusMm * 2, obj);
    }
  }

  public beginOp04DividerSweep(angleDeg: number) {
    return this.workpieceManager.op04.beginDividerSweep(angleDeg);
  }

  public stepOp04DividerSweep(angleDeg: number): void {
    this.workpieceManager.op04.stepDividerSweep(angleDeg);
  }

  public finishOp04DividerSweep() {
    const res = this.workpieceManager.op04.finishDividerSweep();
    if (res.accepted) this.audioManager.playScriberScratch();
    else this.audioManager.playMetalContact();
    this.showStatus(res.message, 3.0);
    return res;
  }

  public setOp04PunchPosition(params: { xMm?: number; yMm?: number; inContact?: boolean; tiltDeg?: number; selectedCentreId?: CentrePointId }): void {
    this.workpieceManager.op04.setCentrePunchPosition(params);
    if (params.inContact) this.audioManager.playPunchContact();
  }

  public performOp04HammerStrike(params: { hammerVelocity: number; hitPunchHead: boolean }) {
    const res = this.workpieceManager.op04.performHammerStrike(params);
    this.hands.setActiveWorkAction('hammer', 0.34);
    this.audioManager.playHammerStrike(res.valid);
    this.onCameraShake?.(res.valid ? 0.015 : 0.008);
    if (this.particles) {
      const wp = this.objectManager.getItem(OP01_WORKPIECE_ID);
      if (wp) {
        const pt = new THREE.Vector3();
        wp.rootObject.getWorldPosition(pt);
        pt.y += 0.025;
        this.particles.emit('punch_spark', pt, res.valid ? 14 : 5);
      }
    }
    this.showStatus(res.message, 3.2);
    return { valid: res.valid, message: res.message };
  }

  public eraseOp04Feature(id: string): void {
    this.workpieceManager.op04.eraseFeature(id);
  }

  // --- Operation 05 Delegates ---
  public openInspectionPanel(): void {
    const heldId = this.simState.getSnapshot().heldObjectId;
    const tool = mapObjectIdToInspectionTool(heldId);
    if (tool === 'outside_caliper') {
      this.workpieceManager.op05.setActiveStage('stage_3_outside_caliper');
    } else if (tool === 'try_square') {
      this.workpieceManager.op05.setActiveStage('stage_4_squareness');
    } else if (tool === 'bevel_protractor') {
      this.workpieceManager.op05.setActiveStage('stage_5_angles');
    } else if (tool === 'magnifying_glass') {
      this.workpieceManager.op05.setActiveStage('stage_6_magnifier_punch');
    } else if (tool === 'steel_rule' || tool === 'vernier_caliper') {
      this.workpieceManager.op05.setActiveStage('stage_2_dimensional');
    }
    this.onOpenInspection?.();
    this.audioManager.playInspectClick();
  }

  public toggleInspectionCamera(): void {
    const op05 = this.workpieceManager.getOp05Snapshot();
    const next = !op05.inspectionCameraActive;
    this.workpieceManager.op05.setInspectionCamera(next, next ? 2.4 : 1.0);
    this.audioManager.playInspectClick();
    this.showStatus(
      next ? 'Inspection Camera ON (2.4× optical zoom). Press Z to exit.' : 'Inspection Camera OFF (1.0× normal view).',
      2.2,
    );
  }

  public setOp05InspectionCamera(active: boolean, zoom?: number): void {
    this.workpieceManager.op05.setInspectionCamera(active, zoom);
  }

  public confirmOp05Setup(): void {
    this.workpieceManager.op05.confirmSetup();
    this.audioManager.playLockClick(true);
    this.showStatus('Workpiece seated & datum confirmed on WB-05 Inspection Pad.', 2.6);
  }

  public setOp05ActiveStage(stageId: InspectionStageId): void {
    this.workpieceManager.op05.setActiveStage(stageId);
  }

  private syncOp05WorkpieceTransform(): void {
    const op05 = this.workpieceManager.getOp05Snapshot();
    const rotY = THREE.MathUtils.degToRad(op05.workpieceRotationDeg);
    const rotX = op05.workpieceFlippedFace === 'bottom' ? Math.PI : 0;
    const heldId = this.simState.getSnapshot().heldObjectId;

    const wb05Sample = this.objectManager.getItem('wb05_steel_workpiece');
    if (wb05Sample && heldId !== 'wb05_steel_workpiece') {
      wb05Sample.rootObject.rotation.set(rotX, rotY, 0);
    }
    const canonical = this.objectManager.getItem(OP01_WORKPIECE_ID);
    if (
      canonical &&
      canonical.metadata.stationId === 'workbench_05' &&
      heldId !== OP01_WORKPIECE_ID
    ) {
      canonical.rootObject.rotation.set(rotX, rotY, 0);
    }
  }

  public rotateOp05Workpiece(deltaDeg: number): void {
    this.workpieceManager.op05.rotateWorkpiece(deltaDeg);
    this.syncOp05WorkpieceTransform();
    this.audioManager.playMetalContact();
    const op05 = this.workpieceManager.getOp05Snapshot();
    this.showStatus(`Workpiece rotated to ${op05.workpieceRotationDeg}° (${op05.workpieceFlippedFace.toUpperCase()} face up).`, 2.0);
  }

  public flipOp05WorkpieceFace(): void {
    this.workpieceManager.op05.flipWorkpieceFace();
    this.syncOp05WorkpieceTransform();
    this.audioManager.playMetalContact();
    const op05 = this.workpieceManager.getOp05Snapshot();
    this.showStatus(`Workpiece flipped — inspecting ${op05.workpieceFlippedFace.toUpperCase()} face (${op05.workpieceRotationDeg}°).`, 2.2);
  }

  public setOp05SteelRuleAlign(partial: { edgeContact?: boolean; zeroOffsetMm?: number; tiltDeg?: number }): void {
    this.workpieceManager.op05.setSteelRuleAlign(partial);
    if (partial.edgeContact) this.audioManager.playMetalContact();
  }

  public setOp05VernierJawAlign(partial: {
    activeFeature?: OutsideCaliperFeature;
    fixedJawOffsetMm?: number;
    movableJawPosMm?: number;
    locked?: boolean;
  }): void {
    this.workpieceManager.op05.setVernierJawAlign(partial);
    if (partial.locked !== undefined) this.audioManager.playLockClick(partial.locked);
    if (partial.movableJawPosMm !== undefined) {
      const obj = this.objectManager.getItem('wb05_vernier_caliper')?.rootObject;
      this.mechanical.setValue('wb05_vernier_caliper', partial.movableJawPosMm, obj);
    }
  }

  public recordOp05DimensionalCheck(params: {
    ruleLengthMm?: number;
    ruleWidthMm?: number;
    vernierLengthMm?: number;
    vernierWidthMm?: number;
    vernierThicknessMm?: number;
  }): { accepted: boolean; message: string } {
    const res = this.workpieceManager.op05.recordDimensionalCheck(params);
    if (res.accepted) this.audioManager.playLockClick(true);
    else this.audioManager.playMetalContact();
    this.showStatus(res.message, 2.8);
    return res;
  }

  public setOp05OutsideCaliper(partial: { openingMm?: number; activeFeature?: OutsideCaliperFeature }): void {
    this.workpieceManager.op05.setOutsideCaliper(partial);
  }

  public recordOp05OutsideCaliperCheck(feature: OutsideCaliperFeature) {
    const res = this.workpieceManager.op05.recordOutsideCaliperCheck(feature);
    if (res.accepted) this.audioManager.playLockClick(true);
    else this.audioManager.playMetalContact();
    this.showStatus(res.message, 3.0);
    return res;
  }

  public setOp05TrySquareCheck(partial: { seatedAgainstDatum?: boolean; offsetXMm?: number; bladeAngleDeg?: number }): void {
    this.workpieceManager.op05.setTrySquareCheck(partial);
  }

  public recordOp05TrySquareCheck(lineId: 'perp_line_1' | 'perp_line_2') {
    const res = this.workpieceManager.op05.recordTrySquareVerification(
      lineId,
      this.workpieceManager.getOp04Snapshot(),
    );
    if (res.accepted) this.audioManager.playLockClick(true);
    else this.audioManager.playMetalContact();
    this.showStatus(res.message, 3.0);
    return res;
  }

  public setOp05ProtractorCheck(partial: { seatedAgainstDatum?: boolean; pivotOffsetMm?: number; bladeAngleDeg?: number }): void {
    this.workpieceManager.op05.setProtractorCheck(partial);
    const obj = this.objectManager.getItem('wb05_protractor')?.rootObject;
    if (partial.bladeAngleDeg !== undefined) {
      this.mechanical.setValue('wb05_protractor', partial.bladeAngleDeg, obj);
    }
  }

  public recordOp05ProtractorCheck() {
    const res = this.workpieceManager.op05.recordProtractorVerification(
      this.workpieceManager.getOp04Snapshot(),
    );
    if (res.accepted) this.audioManager.playLockClick(true);
    else this.audioManager.playMetalContact();
    this.showStatus(res.message, 3.0);
    return res;
  }

  public moveOp05MagnifierLoupe(xMm: number, yMm: number): void {
    this.workpieceManager.op05.moveMagnifierLoupe(xMm, yMm, this.workpieceManager.getOp04Snapshot());
  }

  public recordOp05MagnifierLineVerdict(id: MarkingInspectId, verdict: 'pass' | 'rework') {
    const res = this.workpieceManager.op05.recordMagnifierLineVerdict(id, verdict);
    if (res.accepted) this.audioManager.playInspectClick();
    else this.audioManager.playMetalContact();
    this.showStatus(res.message, 2.8);
    return res;
  }

  public recordOp05MagnifierVerdict(centreId: CentrePointId, verdict: 'pass' | 'rework') {
    const res = this.workpieceManager.op05.recordMagnifierPunchVerdict(
      centreId,
      verdict,
      this.workpieceManager.getOp04Snapshot(),
    );
    if (res.accepted) this.audioManager.playInspectClick();
    else this.audioManager.playMetalContact();
    this.showStatus(res.message, 2.8);
    return res;
  }

  public toggleOp05Check(id: InspectionCheckId): { accepted: boolean; message: string } {
    const res = this.workpieceManager.op05.toggleCheckVerified(
      id,
      this.workpieceManager.getOp01Snapshot(),
      this.workpieceManager.getOp02Snapshot(),
      this.workpieceManager.getOp03Snapshot(),
      this.workpieceManager.getOp04Snapshot(),
    );
    if (res.accepted) this.audioManager.playInspectClick();
    else this.audioManager.playMetalContact();
    this.showStatus(res.message, 2.8);
    return res;
  }

  public signOffOp05(): { accepted: boolean; message: string; blockers: string[] } {
    const res = this.workpieceManager.op05.signOffReport(
      this.workpieceManager.getOp01Snapshot(),
      this.workpieceManager.getOp02Snapshot(),
      this.workpieceManager.getOp03Snapshot(),
      this.workpieceManager.getOp04Snapshot(),
    );
    if (res.accepted) this.audioManager.playLockClick(true);
    else this.audioManager.playMetalContact();
    this.showStatus(res.message, 3.6);
    return res;
  }

  public openMeasureForHeld(): void {
    const heldId = this.simState.getSnapshot().heldObjectId;
    const inst = mapObjectIdToInstrument(heldId);
    if (!inst) {
      this.showStatus('Pick up a Workbench 02 measuring instrument first (Rule, Vernier, Micrometer, Inside Caliper, or Depth Gauge).', 3.0);
      this.audioManager.playMetalContact();
      return;
    }
    this.onOpenMeasurement?.(inst);
    this.audioManager.playInspectClick();
  }

  public getInstrumentDisplacement(inst: MeasurementInstrumentId): number {
    return this.mechanical.getValue(INSTRUMENT_SPECS[inst].objectId);
  }

  public isInstrumentLocked(inst: MeasurementInstrumentId): boolean {
    return this.mechanical.isLocked(INSTRUMENT_SPECS[inst].objectId);
  }

  public setInstrumentDisplacement(inst: MeasurementInstrumentId, nextMm: number): void {
    const objectId = INSTRUMENT_SPECS[inst].objectId;
    const item = this.objectManager.getItem(objectId);
    const res = this.mechanical.setValue(objectId, nextMm, item?.rootObject);
    if (res.blockedReason) {
      this.showStatus(res.blockedReason, 2.4);
      this.audioManager.playMetalContact();
      return;
    }
    if (!res.changed) return;

    if (inst === 'outside_micrometer') {
      this.workpieceManager.op02.setMicrometerRatchetEngaged(false);
    }

    const readout = this.mechanical.getReadout(objectId);
    this.simState.setMechanicalState(objectId, readout, res.state?.locked);
    this.audioManager.playMechanicalAdjust(inst === 'outside_micrometer' || inst === 'depth_micrometer');
  }

  public toggleInstrumentLock(inst: MeasurementInstrumentId): void {
    const objectId = INSTRUMENT_SPECS[inst].objectId;
    const item = this.objectManager.getItem(objectId);
    const res = this.mechanical.toggleLock(objectId, item?.rootObject);
    if (!res.changed) return;
    if (inst === 'vernier_caliper') {
      this.workpieceManager.op02.setVernierLocked(res.locked);
    }
    this.simState.setMechanicalState(objectId, this.mechanical.getReadout(objectId), res.locked);
    this.hands.triggerAdjustPulse();
    this.audioManager.playLockClick(res.locked);
  }

  public engageMicrometerRatchet(feature: MeasurementFeatureId): {
    engaged: boolean;
    message: string;
  } {
    const disp = this.getInstrumentDisplacement('outside_micrometer');
    const res = this.workpieceManager.op02.engageMicrometerRatchet(disp, feature);
    if (res.engaged) {
      this.audioManager.playRatchetClick();
      this.showStatus(res.message, 3.0);
    } else {
      this.audioManager.playMetalContact();
      this.showStatus(res.message, 3.0);
    }
    return { engaged: res.engaged, message: res.message };
  }

  public setRuleZeroOffset(offsetMm: number): void {
    this.workpieceManager.op02.setRuleZeroOffset(offsetMm);
  }

  public toggleDepthBaseAligned(): void {
    const next = !this.workpieceManager.op02.getSnapshot().depthBaseAligned;
    this.workpieceManager.op02.setDepthBaseAligned(next);
    this.audioManager.playInspectClick();
  }

  public submitMeasurement(
    inst: MeasurementInstrumentId,
    feature: MeasurementFeatureId,
    enteredMm: number,
  ): { accepted: boolean; message: string } {
    const actualDisplacementMm = this.getInstrumentDisplacement(inst);
    const res = this.workpieceManager.op02.submitMeasurement({
      instrument: inst,
      feature,
      actualDisplacementMm,
      enteredReadingMm: enteredMm,
      requireTransfer: true,
    });
    if (res.accepted) {
      this.audioManager.playLockClick(true);
    } else {
      this.audioManager.playMetalContact();
    }
    this.showStatus(res.message, 3.2);
    return { accepted: res.accepted, message: res.message };
  }

  private beginAnimatedPickup(targetId: string): boolean {
    if (this.objectManager.isTransitioning()) return false;
    const item = this.objectManager.getItem(targetId);
    if (!item) return false;

    const op01 = this.workpieceManager.op01;
    const distractorReason = isDistractorBlank(targetId);
    if (distractorReason) {
      op01.reportWrongWorkpiece(distractorReason);
      this.virtualInstructor?.recordMistake('wrong_target', distractorReason, 'op01');
      this.showStatus(distractorReason, 3.4);
      this.audioManager.playMetalContact();
      // Still allow picking up & inspecting the distractor block physically!
    }

    const began = this.simState.beginReachPickup(targetId);
    if (!began) {
      if (this.simState.getSnapshot().clampedInViceId === targetId) {
        this.audioManager.playMetalContact();
      }
      return false;
    }

    // Track real 3D tool selection against the active Virtual Instructor stage
    if (this.virtualInstructor) {
      const check = this.virtualInstructor.recordToolSelection(targetId);
      if (!check.correct) {
        this.showStatus(check.message, 3.4);
        this.audioManager.playMetalContact();
      }
    }

    if (targetId === OP01_WORKPIECE_ID) {
      const newlyIdentified = op01.confirmCorrectWorkpiece();
      if (newlyIdentified) {
        this.showStatus('Correct 100 × 60 × 8 mm mild-steel plate identified. Press I to inspect all regions.', 3.2);
      }
      // If lifting out of an opened bench vice, clear vice seating
      if (op01.getSnapshot().workpieceSeatedInVice) {
        op01.setWorkpieceSeatedInVice(false);
        this.mechanical.setViceWorkpiece('wb01_bench_vice', null);
      }
    }

    const profile = getToolHandlingProfile(targetId);
    this.hands.setAnimationState('reaching', profile.holdingMode, profile.gripPose);

    this.objectManager.animatePickupToHand(
      targetId,
      this.hands.rightToolSocket,
      profile.reachDurationSec,
      () => {
        this.simState.completePickup(targetId);
        // Sync mechanical readout onto held tool immediately
        const readout = this.mechanical.getReadout(targetId);
        if (readout) {
          this.simState.setMechanicalState(targetId, readout, this.mechanical.isLocked(targetId));
        }
        this.hands.setAnimationState(
          profile.holdingMode === 'two_handed' ? 'two_handed_holding' : 'holding',
          profile.holdingMode,
          profile.gripPose,
        );
        this.audioManager.playToolPickup(profile.weightCategory);
      },
    );
    return true;
  }

  private tryPlaceHeldOnTarget(targetId: string): boolean {
    if (this.objectManager.isTransitioning()) return false;
    const snap = this.simState.getSnapshot();
    const heldId = snap.heldObjectId;
    if (!heldId) return false;

    const targetMeta = this.simState.getInteractableMetadata(targetId);
    const heldItem = this.objectManager.getItem(heldId);
    if (!targetMeta || !heldItem || !targetMeta.placementEligible) return false;
    if (targetMeta.stationId === 'workshop_general') return false;

    const stationId: StationId = targetMeta.stationId;
    const stationGroup = this.objectManager.getStationGroup(stationId);
    if (!stationGroup) return false;

    let desiredLocalX = 0;
    let desiredLocalZ = 0;
    if (this.currentHitPoint) {
      stationGroup.updateWorldMatrix(true, false);
      _localHit.copy(this.currentHitPoint);
      stationGroup.worldToLocal(_localHit);
      desiredLocalX = _localHit.x;
      desiredLocalZ = _localHit.z;
    }

    const result = resolveWorkbenchPlacement({
      stationId,
      targetId,
      objectId: heldId,
      isWorkpiece: heldItem.metadata.category === 'workpiece',
      desiredLocalX,
      desiredLocalZ,
      objectHalfExtentsM: heldItem.halfExtentsM,
      existingFootprints: this.objectManager.getStationFootprints(stationId),
      viceJawOpeningMm: this.mechanical.getValue('wb01_bench_vice'),
    });

    if (!result.valid) {
      this.showStatus(result.reason ?? 'Cannot place here.', 3.0);
      this.audioManager.playMetalContact();
      return false;
    }

    this.exitCloseInspection();
    const profile = getToolHandlingProfile(heldId);
    const st = this.simState.getInteractableState(heldId);
    const rotY = THREE.MathUtils.degToRad(st?.rotationStepY ?? 0);
    const stationInfo = WORKBENCH_STATIONS.find((s) => s.id === stationId);

    this.simState.setHandState('placing');
    this.hands.setAnimationState('placing', profile.holdingMode, profile.gripPose);

    this.objectManager.animatePlaceOnStation(
      heldId,
      stationId,
      result.localPos,
      result.clampedInVice ? 0 : rotY,
      profile.placeDurationSec,
      () => {
        this.simState.togglePickupOrPlace(targetId, stationId);
        if (result.clampedInVice) {
          const viceItem = this.objectManager.getItem('wb01_bench_vice');
          const viceX = viceItem ? viceItem.rootObject.position.x : -0.72;
          const aligned = Math.abs(desiredLocalX - viceX) < 0.22;
          this.mechanical.setViceWorkpiece('wb01_bench_vice', heldId);
          this.simState.setMechanicalState(
            'wb01_bench_vice',
            this.mechanical.getReadout('wb01_bench_vice'),
          );
          if (heldId === OP01_WORKPIECE_ID) {
            this.workpieceManager.op01.setWorkpieceSeatedInVice(true, aligned);
            if (!aligned) {
              this.showStatus('Workpiece seated slightly off-center. Re-seat squarely before clamping.', 3.0);
            }
          }
          if (this.mechanical.getValue('wb01_bench_vice') <= WORKPIECE_WIDTH_MM + 1) {
            this.simState.setClampedInVice(heldId);
            if (heldId === OP01_WORKPIECE_ID && aligned) {
              this.workpieceManager.op01.setClampedState(true);
            }
          }
          if (aligned) {
            this.showStatus('Workpiece seated in Bench Vice. Turn handle (LMB) to clamp at 60 mm.');
          }
        } else if (
          heldId === OP01_WORKPIECE_ID &&
          (stationId === 'workbench_02' || targetId === 'wb02_workpiece_support')
        ) {
          this.workpieceManager.op01.markTransferredToWb02();
          this.workpieceManager.op02.markTransferredToWb02();
          this.showStatus(
            'Prepared workpiece placed on Workbench 02. Press E to inspect datum edge or use measuring tools.',
            3.4,
          );
        } else if (heldId === OP01_WORKPIECE_ID && (stationId === 'workbench_03' || targetId === 'wb03_surface_plate')) {
          this.workpieceManager.op02.markTransferredToWb03();
          const onPlate = targetId === 'wb03_surface_plate' || stationId === 'workbench_03';
          const res03 = this.workpieceManager.op03.recordWorkpiecePlacedOnPlate({
            localPos: result.localPos,
            rotYDeg: THREE.MathUtils.radToDeg(rotY),
            onSurfacePlate: onPlate,
          });
          this.showStatus(res03.message, 3.4);
        } else if (heldId === OP01_WORKPIECE_ID && (stationId === 'workbench_04' || targetId === 'wb04_workpiece_support')) {
          this.workpieceManager.op03.markTransferredToWb04();
          const onSupport = targetId === 'wb04_workpiece_support' || stationId === 'workbench_04';
          const res04 = this.workpieceManager.op04.recordWorkpiecePlacedOnSupport({
            localPos: result.localPos,
            rotYDeg: THREE.MathUtils.radToDeg(rotY),
            onSupport,
          });
          this.showStatus(res04.message, 3.4);
        } else if (heldId === OP01_WORKPIECE_ID && (stationId === 'workbench_05' || targetId === 'wb05_inspection_table')) {
          this.workpieceManager.op04.markTransferredToWb05();
          this.workpieceManager.op05.markTransferredToWb05();
          this.showStatus('Workpiece placed on WB-05 Inspection Pad! Open LAB-05 to complete Final Inspection.', 3.6);
        }
        this.transientHandState = 'releasing';
        this.transientHandTimer = 0.22;
        this.audioManager.playToolPlace(stationInfo?.topSurfaceType ?? 'steel');
      },
    );
    return true;
  }

  /**
   * Immediately detaches any held tool back to its home rack/bench position without
   * waiting for transition callbacks — guarantees tools can never get stuck in hand.
   */
  public forceReturnHeldObjectNow(): void {
    const heldId = this.simState.getSnapshot().heldObjectId;
    if (!heldId) return;
    this.exitCloseInspection();
    const item = this.objectManager.getItem(heldId);
    if (item) {
      item.homeParent.add(item.rootObject);
      item.rootObject.position.copy(item.homePosition);
      item.rootObject.rotation.copy(item.homeRotation);
    }
    this.simState.dropHeldObject();
    this.hands.clearExternalPoseOverride();
    this.hands.setAnimationState('idle', 'one_handed', 'relaxed');
    this.transientHandState = null;
    this.transientHandTimer = 0;
  }

  public returnHeldToHome(): void {
    if (this.objectManager.isTransitioning()) return;
    const heldId = this.simState.getSnapshot().heldObjectId;
    if (!heldId) return;
    this.exitCloseInspection();

    const profile = getToolHandlingProfile(heldId);
    this.simState.setHandState('placing');
    this.objectManager.animatePlaceOnStation(
      heldId,
      null,
      null,
      null,
      profile.placeDurationSec,
      () => {
        this.simState.dropHeldObject();
        this.transientHandState = 'releasing';
        this.transientHandTimer = 0.22;
        this.audioManager.playToolPlace('steel');
      },
    );
  }

  public handleInteract(): void {
    const snap = this.simState.getSnapshot();
    if (snap.isCloseInspecting) {
      this.exitCloseInspection();
      return;
    }

    if (snap.heldObjectId && this.currentTargetId) {
      // Step 06: Rule / Try Square verification on the prepared workpiece edge
      if (this.currentTargetId === OP01_WORKPIECE_ID) {
        if (isSteelRuleTool(snap.heldObjectId)) {
          this.workpieceManager.op01.recordRuleCheckOnEdge();
          this.audioManager.playInspectClick();
          this.showStatus('Steel Rule checked along edge straightness. Confirm your smooth datum edge!', 3.0);
          return;
        }
        if (isTrySquareTool(snap.heldObjectId)) {
          this.workpieceManager.op01.recordSquareCheckOnEdge();
          this.audioManager.playInspectClick();
          this.showStatus('Try Square checked for 90° edge squareness. Confirm your smooth datum edge!', 3.0);
          return;
        }
      }
      const targetMeta = this.simState.getInteractableMetadata(this.currentTargetId);
      if (targetMeta?.placementEligible) {
        this.tryPlaceHeldOnTarget(this.currentTargetId);
        return;
      }
      this.simState.inspectTarget(this.currentTargetId, false);
      this.audioManager.playInspectClick();
      return;
    }

    if (!this.currentTargetId) return;
    const meta = this.simState.getInteractableMetadata(this.currentTargetId);
    if (!meta) return;

    // Clamped workpiece: first E verifies stability; next E automatically releases vice jaws & picks it up!
    if (this.currentTargetId === OP01_WORKPIECE_ID && snap.clampedInViceId === OP01_WORKPIECE_ID) {
      const wasVerified = this.workpieceManager.op01.getSnapshot().stabilityChecked;
      const ok = this.workpieceManager.op01.confirmStabilityChecked();
      const hitLocal = this.getWorkpieceHitLocal(this.currentHitPoint);
      if (hitLocal) {
        this.workpieceManager.op01.inspectEdge(hitLocal.nearestEdge);
      }
      if (ok && !wasVerified) {
        this.showStatus('Clamping stability verified! Press E again to unclamp & remove plate.', 3.4);
        this.audioManager.playInspectClick();
      } else {
        const viceItem = this.objectManager.getItem('wb01_bench_vice');
        this.mechanical.setValue('wb01_bench_vice', 90, viceItem?.rootObject);
        this.simState.setMechanicalState('wb01_bench_vice', this.mechanical.getReadout('wb01_bench_vice'));
        this.simState.setClampedInVice(null);
        this.workpieceManager.op01.setClampedState(false);
        this.audioManager.playViceTurn();
        this.beginAnimatedPickup(OP01_WORKPIECE_ID);
        this.showStatus('Bench Vice released — workpiece removed!', 2.6);
      }
      return;
    }

    if (this.currentTargetId === 'wb02_recording_sheet') {
      this.onOpenRecordSheet?.();
      this.audioManager.playInspectClick();
      return;
    }

    if (this.currentTargetId === 'wb05_inspection_report' || this.currentTargetId === 'wb05_technical_drawing') {
      this.onOpenFinalReport?.();
      this.audioManager.playInspectClick();
      return;
    }

    if (
      this.currentTargetId === OP01_WORKPIECE_ID &&
      this.workpieceManager.op02.getSnapshot().transferredToWb02 &&
      !this.workpieceManager.op02.getSnapshot().edgesInspectedOnWb02
    ) {
      this.workpieceManager.op02.confirmEdgesInspectedOnWb02();
      this.showStatus('Reference datum edges inspected on Workbench 02.', 2.6);
      this.audioManager.playInspectClick();
    }

    if (!snap.heldObjectId && meta.pickupEligible) {
      this.beginAnimatedPickup(meta.id);
      return;
    }

    if (meta.isBenchZone && !snap.heldObjectId) {
      this.onOpenBenchTasks?.(meta.stationId as StationId);
      this.audioManager.playInspectClick();
      return;
    }

    const detail = this.simState.inspectTarget(meta.id, false);
    if (detail) {
      this.audioManager.playInspectClick();
    }
  }

  public operateMechanism(id: string, direction = 0): boolean {
    const item = this.objectManager.getItem(id);
    const meta = this.simState.getInteractableMetadata(id);
    if (!item || !meta?.hasMechanism) return false;

    const res = this.mechanical.stepMechanism(id, direction, item.rootObject);
    if (res.blockedReason) {
      this.showStatus(res.blockedReason, 2.4);
      this.audioManager.playMetalContact();
      return false;
    }
    if (!res.changed || !res.state) return false;

    const readout = this.mechanical.getReadout(id);
    this.simState.setMechanicalState(id, readout, res.state.locked);

    if (id === 'wb02_outside_micrometer') {
      this.workpieceManager.op02.setMicrometerRatchetEngaged(false);
    }

    // Update vice workpiece clamping state & Op 01 progress when jaws close/open
    if (id === 'wb01_bench_vice') {
      const op01 = this.workpieceManager.op01;
      op01.setViceJawOpened(res.state.value);
      if (res.state.clampedWorkpieceId) {
        if (res.state.value <= WORKPIECE_WIDTH_MM + 1) {
          this.simState.setClampedInVice(res.state.clampedWorkpieceId);
          if (res.state.clampedWorkpieceId === OP01_WORKPIECE_ID) {
            op01.setClampedState(true);
            this.showStatus('Workpiece clamped firmly at 60 mm. Press E on workpiece to verify stability.', 3.0);
          }
        } else {
          this.simState.setClampedInVice(null);
          if (res.state.clampedWorkpieceId === OP01_WORKPIECE_ID) {
            op01.setClampedState(false);
          }
          this.showStatus('Bench Vice jaws opened — press E or click workpiece to remove it!', 3.0);
        }
      }
    }

    this.hands.triggerAdjustPulse();
    this.transientHandState = 'adjusting';
    this.transientHandTimer = 0.28;

    switch (res.state.kind) {
      case 'bench_vice':
        this.audioManager.playViceTurn();
        break;
      case 'bench_drawer':
        this.audioManager.playDrawerSlide(res.state.value >= 0.5);
        break;
      case 'outside_micrometer':
      case 'depth_micrometer':
        this.audioManager.playMechanicalAdjust(true);
        break;
      default:
        this.audioManager.playMechanicalAdjust(false);
        break;
    }
    return true;
  }

  public handlePrimary(): void {
    const snap = this.simState.getSnapshot();
    if (snap.isCloseInspecting) return;

    // 1. Open LAB-02 Recording Sheet / LAB-05 Final Report directly on LMB click
    if (this.currentTargetId === 'wb02_recording_sheet') {
      this.onOpenRecordSheet?.();
      this.audioManager.playInspectClick();
      return;
    }
    if (this.currentTargetId === 'wb05_inspection_report' || this.currentTargetId === 'wb05_technical_drawing') {
      this.onOpenFinalReport?.();
      this.audioManager.playInspectClick();
      return;
    }

    // 1b. If targeting a fixed mechanical fixture (Bench Vice, Drawer, Height Gauge)
    if (this.currentTargetId) {
      const targetMeta = this.simState.getInteractableMetadata(this.currentTargetId);
      if (targetMeta?.hasMechanism && !targetMeta.pickupEligible) {
        this.operateMechanism(targetMeta.id, 0);
        return;
      }
    }

    // 1c. Allow mouse left-click (LMB) directly on any pickable tool/item to pick it up (same as E key)
    if (!snap.heldObjectId && this.currentTargetId) {
      const targetMeta = this.simState.getInteractableMetadata(this.currentTargetId);
      if (
        targetMeta &&
        targetMeta.pickupEligible &&
        !targetMeta.isBenchZone &&
        targetMeta.id !== snap.clampedInViceId
      ) {
        if (this.beginAnimatedPickup(targetMeta.id)) {
          this.lastMouseActionMs = performance.now();
        }
        return;
      }
    }

    // 1d. Allow mouse left-click (LMB) on a bench surface while holding a tool to put it down
    if (snap.heldObjectId && this.currentTargetId) {
      const now = performance.now();
      const targetMeta = this.simState.getInteractableMetadata(this.currentTargetId);
      if (
        targetMeta &&
        targetMeta.isBenchZone &&
        targetMeta.placementEligible &&
        now - this.lastMouseActionMs > 220
      ) {
        if (this.tryPlaceHeldOnTarget(targetMeta.id)) {
          this.lastMouseActionMs = now;
        }
        return;
      }
    }

    // 2. If holding a mechanical tool (Vernier, Micrometer, Divider, Protractor, Surface Gauge, Marking Dye)
    if (snap.heldObjectId) {
      const heldInst = mapObjectIdToInstrument(snap.heldObjectId);
      if (
        heldInst &&
        (this.currentTargetId === OP01_WORKPIECE_ID ||
          this.currentTargetId === 'wb02_training_specimen')
      ) {
        this.onOpenMeasurement?.(heldInst);
        this.audioManager.playInspectClick();
        return;
      }
      if (this.currentTargetId === OP01_WORKPIECE_ID) {
        if (isSteelRuleTool(snap.heldObjectId)) {
          this.workpieceManager.op01.recordRuleCheckOnEdge();
          this.audioManager.playInspectClick();
          this.showStatus('Steel Rule checked along edge straightness. Confirm your smooth datum edge!', 3.0);
          return;
        }
        if (isTrySquareTool(snap.heldObjectId)) {
          this.workpieceManager.op01.recordSquareCheckOnEdge();
          this.audioManager.playInspectClick();
          this.showStatus('Try Square checked for 90° edge squareness. Confirm your smooth datum edge!', 3.0);
          return;
        }
        if (isBrushTool(snap.heldObjectId) || isClothTool(snap.heldObjectId) || isFileTool(snap.heldObjectId)) {
          // Physical scrubbing/filing runs continuously via handleToolWorkMotion; no one-click completion
          return;
        }
      }
      const heldMeta = this.simState.getInteractableMetadata(snap.heldObjectId);
      if (heldMeta?.hasMechanism) {
        this.operateMechanism(heldMeta.id, 0);
        return;
      }
    }

    // 3. Otherwise inspect targeted object metadata (or check clamped stability / edge)
    if (this.currentTargetId) {
      if (
        this.currentTargetId === OP01_WORKPIECE_ID &&
        this.workpieceManager.op02.getSnapshot().transferredToWb02 &&
        !this.workpieceManager.op02.getSnapshot().edgesInspectedOnWb02
      ) {
        this.workpieceManager.op02.confirmEdgesInspectedOnWb02();
      }
      if (this.currentTargetId === OP01_WORKPIECE_ID && snap.clampedInViceId === OP01_WORKPIECE_ID) {
        const ok = this.workpieceManager.op01.confirmStabilityChecked();
        const hitLocal = this.getWorkpieceHitLocal(this.currentHitPoint);
        if (hitLocal) this.workpieceManager.op01.inspectEdge(hitLocal.nearestEdge);
        if (ok) {
          this.showStatus('Clamping stability verified! Check an edge with Steel Rule or Try Square.', 3.0);
        }
        this.audioManager.playInspectClick();
        return;
      }
      const meta = this.simState.getInteractableMetadata(this.currentTargetId);
      if (meta?.hasMechanism) {
        this.operateMechanism(meta.id, 0);
      } else {
        const detail = this.simState.inspectTarget(this.currentTargetId, false);
        if (detail) this.audioManager.playInspectClick();
      }
    }
  }

  /**
   * Free-cursor mouse click toggle (infinite pick up & put down):
   * - When empty-handed: raycasts through clicked coordinates to pick up any tool/item (or operate fixture).
   * - When holding a tool: places it onto the clicked bench/fixture, or returns it to its home spot.
   * Uses a short debounce guard so a single click never picks up and immediately puts back down.
   */
  public handleScreenClickPickup(clientX: number, clientY: number, rect: DOMRect): boolean {
    const snap = this.simState.getSnapshot();
    if (snap.isCloseInspecting) return false;
    if (rect.width <= 0 || rect.height <= 0) return false;
    const now = performance.now();
    if (now - this.lastMouseActionMs < 220) return false;

    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const targets = this.objectManager.getRaycastTargets();
    const hits = this.raycaster.intersectObjects(targets, true);

    // Case A: Holding a tool -> click to place it onto clicked bench/surface, or return home
    if (snap.heldObjectId) {
      for (let i = 0; i < hits.length; i++) {
        const hit = hits[i];
        const id = this.resolveInteractableId(hit.object);
        if (!id || id === snap.heldObjectId) continue;
        const meta = this.simState.getInteractableMetadata(id);
        if (!meta || !meta.available) continue;
        if (hit.distance > meta.interactionDistance + 0.8) continue;
        if (meta.placementEligible && meta.stationId !== 'workshop_general') {
          this.currentHitPoint = hit.point.clone();
          if (this.tryPlaceHeldOnTarget(id)) {
            this.lastMouseActionMs = now;
            return true;
          }
          break;
        }
      }
      this.returnHeldToHome();
      this.lastMouseActionMs = now;
      return true;
    }

    // Case B: Empty-handed -> click directly on any tool/item to pick it up
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i];
      const id = this.resolveInteractableId(hit.object);
      if (!id) continue;
      const meta = this.simState.getInteractableMetadata(id);
      if (!meta || !meta.available || meta.isBenchZone) continue;
      if (hit.distance > meta.interactionDistance + 1.0) continue;
      if (id === snap.clampedInViceId) {
        const viceItem = this.objectManager.getItem('wb01_bench_vice');
        this.mechanical.setValue('wb01_bench_vice', 90, viceItem?.rootObject);
        this.simState.setMechanicalState('wb01_bench_vice', this.mechanical.getReadout('wb01_bench_vice'));
        this.simState.setClampedInVice(null);
        this.workpieceManager.op01.setClampedState(false);
        this.audioManager.playViceTurn();
        if (this.beginAnimatedPickup(id)) {
          this.lastMouseActionMs = now;
          this.showStatus('Bench Vice released — workpiece picked up!', 2.6);
          return true;
        }
        return false;
      }
      if (meta.pickupEligible) {
        if (this.beginAnimatedPickup(id)) {
          this.lastMouseActionMs = now;
          return true;
        }
        return false;
      }
      if (meta.hasMechanism) {
        this.operateMechanism(id, 0);
        this.lastMouseActionMs = now;
        return true;
      }
    }
    return false;
  }

  public handleSecondary(): void {
    const snap = this.simState.getSnapshot();

    if (snap.heldObjectId) {
      if (this.currentTargetId) {
        const targetMeta = this.simState.getInteractableMetadata(this.currentTargetId);
        if (targetMeta?.placementEligible) {
          this.tryPlaceHeldOnTarget(this.currentTargetId);
          return;
        }
      }
      this.returnHeldToHome();
      return;
    }

    if (this.currentTargetId) {
      const targetMeta = this.simState.getInteractableMetadata(this.currentTargetId);
      if (targetMeta?.pickupEligible) {
        this.beginAnimatedPickup(targetMeta.id);
      }
    }
  }

  public handleWheel(deltaY: number): void {
    if (Math.abs(deltaY) < 1) return;
    const snap = this.simState.getSnapshot();
    const dir = deltaY > 0 ? -1 : 1;

    if (snap.isCloseInspecting) {
      this.inspectZoomOffset = THREE.MathUtils.clamp(
        this.inspectZoomOffset + dir * 0.025,
        -0.14,
        0.14,
      );
      this.hands.setInspectOrbit(
        this.inspectOrbitYaw,
        this.inspectOrbitPitch,
        this.inspectZoomOffset,
      );
      return;
    }

    // Wheel adjusts held mechanical tool or targeted fixture smoothly
    if (snap.heldObjectId) {
      const meta = this.simState.getInteractableMetadata(snap.heldObjectId);
      if (meta?.hasMechanism) {
        this.operateMechanism(meta.id, dir);
        return;
      }
    }
    if (this.currentTargetId) {
      const meta = this.simState.getInteractableMetadata(this.currentTargetId);
      if (meta?.hasMechanism) {
        this.operateMechanism(meta.id, dir);
      }
    }
  }

  public handleAdjustStep(dir: number): void {
    const snap = this.simState.getSnapshot();
    if (snap.heldObjectId) {
      const meta = this.simState.getInteractableMetadata(snap.heldObjectId);
      if (meta?.hasMechanism) {
        this.operateMechanism(meta.id, dir);
        return;
      }
    }
    if (this.currentTargetId) {
      const meta = this.simState.getInteractableMetadata(this.currentTargetId);
      if (meta?.hasMechanism) {
        this.operateMechanism(meta.id, dir);
      }
    }
  }

  public handleLockToggle(): void {
    const snap = this.simState.getSnapshot();
    const candidateId =
      snap.heldObjectId && this.simState.getInteractableMetadata(snap.heldObjectId)?.hasLockMechanism
        ? snap.heldObjectId
        : this.currentTargetId &&
            this.simState.getInteractableMetadata(this.currentTargetId)?.hasLockMechanism
          ? this.currentTargetId
          : null;

    if (!candidateId) return;
    const item = this.objectManager.getItem(candidateId);
    const res = this.mechanical.toggleLock(candidateId, item?.rootObject);
    if (res.changed) {
      if (candidateId === 'wb02_vernier_caliper') {
        this.workpieceManager.op02.setVernierLocked(res.locked);
      }
      this.simState.setMechanicalState(
        candidateId,
        this.mechanical.getReadout(candidateId),
        res.locked,
      );
      this.hands.triggerAdjustPulse();
      this.audioManager.playLockClick(res.locked);
    }
  }

  public handleRotateHeldObject(): void {
    const snap = this.simState.getSnapshot();
    if (!snap.heldObjectId) return;
    const deg = this.simState.rotateHeldObject(45);
    if (deg !== null) {
      this.objectManager.applyHeldTransform(snap.heldObjectId, deg);
      this.hands.triggerRotatePulse();
      this.transientHandState = 'rotating';
      this.transientHandTimer = 0.28;
      this.audioManager.playInspectClick();
    }
  }

  public handleToggleCloseInspect(): void {
    const snap = this.simState.getSnapshot();
    if (snap.isCloseInspecting) {
      this.exitCloseInspection();
      return;
    }
    if (snap.heldObjectId) {
      this.inspectOrbitYaw = 0;
      this.inspectOrbitPitch = 0;
      this.inspectZoomOffset = 0;
      this.hands.resetInspectOrbit();
      this.hands.setHandMeshesVisible(false);
      this.simState.inspectTarget(snap.heldObjectId, true);
      if (snap.heldObjectId === OP01_WORKPIECE_ID) {
        const region = detectInspectionRegion(0, 0);
        this.workpieceManager.op01.recordInspectionRegion(region);
        if (this.workpieceManager.op02.getSnapshot().transferredToWb02) {
          this.workpieceManager.op02.confirmEdgesInspectedOnWb02();
        }
      }
      this.audioManager.playInspectClick();
    }
  }

  public handleInspectOrbitDelta(dx: number, dy: number): void {
    const snap = this.simState.getSnapshot();
    if (!snap.isCloseInspecting) return;
    this.inspectOrbitYaw = THREE.MathUtils.clamp(this.inspectOrbitYaw + dx * 0.006, -2.2, 2.2);
    this.inspectOrbitPitch = THREE.MathUtils.clamp(
      this.inspectOrbitPitch + dy * 0.005,
      -0.95,
      0.95,
    );
    this.hands.setInspectOrbit(
      this.inspectOrbitYaw,
      this.inspectOrbitPitch,
      this.inspectZoomOffset,
    );

    if (snap.heldObjectId === OP01_WORKPIECE_ID) {
      const region = detectInspectionRegion(this.inspectOrbitYaw, this.inspectOrbitPitch);
      const op01 = this.workpieceManager.op01;
      const added = op01.recordInspectionRegion(region);
      if (region.startsWith('edge_')) {
        const edgeId = region.slice(5) as WorkpieceEdgeId;
        const edgeState = op01.getSnapshot().edges[edgeId];
        if (!edgeState.inspected || (edgeState.burrStatus === 'smooth' && !edgeState.reinspectedAfterFiling)) {
          op01.inspectEdge(edgeId);
          this.showStatus(`Inspected ${EDGE_LABELS[edgeId]} — ${edgeState.burrStatus === 'smooth' ? 'Smooth' : 'Burr detected!'}`);
        }
      }
      if (added) {
        const count = op01.getSnapshot().inspectedRegions.length;
        this.showStatus(`Inspected ${REGION_LABELS[region]} (${count}/7)`);
        this.audioManager.playInspectClick();
      }
    }
  }

  public exitCloseInspection(): boolean {
    const exited = this.simState.exitCloseInspection();
    if (exited) {
      this.inspectOrbitYaw = 0;
      this.inspectOrbitPitch = 0;
      this.inspectZoomOffset = 0;
      this.hands.resetInspectOrbit();
      this.hands.setHandMeshesVisible(true);
      this.audioManager.playInspectClick();
    }
    return exited;
  }

  public clearTarget(): void {
    this.currentTargetId = null;
    this.currentHitPoint = null;
    this.objectManager.setHighlighted(null);
    this.simState.setActivePrompt(null);
  }

  public resetAll(): void {
    this.clearTarget();
    this.inspectOrbitYaw = 0;
    this.inspectOrbitPitch = 0;
    this.inspectZoomOffset = 0;
    this.wallPullbackM = 0;
    this.transientHandTimer = 0;
    this.transientHandState = null;
    this.statusClearTimer = 0;
    this.hands.resetInspectOrbit();
    this.hands.setAnimationState('idle', 'one_handed', 'relaxed');
    this.mechanical.resetAll((id) => this.objectManager.getItem(id)?.rootObject);
  }
}
