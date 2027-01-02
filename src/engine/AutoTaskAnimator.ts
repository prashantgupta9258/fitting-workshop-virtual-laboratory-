import * as THREE from 'three';
import { AutoTaskSpec } from '../config/autoTaskConfig';
import { InspectionRegionId, OP01_STORAGE_KEY } from '../config/operation01Config';
import { getTrueDimensionMm, OP02_STORAGE_KEY } from '../config/operation02Config';
import {
  datumOffsetMmToLineCoords,
  OP03_STORAGE_KEY,
  REQUIRED_MARKING_LINES,
} from '../config/operation03Config';
import {
  mmToNorm,
  OP04_STORAGE_KEY,
  REQUIRED_ANGULAR_LINE,
  REQUIRED_CENTRE_POINTS,
  REQUIRED_CIRCULAR_FEATURES,
  REQUIRED_PERP_LINES,
} from '../config/operation04Config';
import {
  FINAL_INSPECTION_CHECKS,
  OP05_STORAGE_KEY,
  WB05_SPEC_NOMINALS,
} from '../config/operation05Config';
import {
  AutoTaskExecutionState,
  AutoTaskStepEvent,
} from '../simulation/AutoTaskExecutionState';
import { AudioManager } from './AudioManager';
import { FirstPersonHands, HandPoseOverride } from './FirstPersonHands';
import { MechanicalInteractions } from './MechanicalInteractions';
import { ObjectManager, RegisteredInteractable } from './ObjectManager';
import { WorkshopParticles } from './WorkshopParticles';
import { WorkpieceManager } from './WorkpieceManager';

const ALL_STORAGE_KEYS = [
  OP01_STORAGE_KEY,
  OP02_STORAGE_KEY,
  OP03_STORAGE_KEY,
  OP04_STORAGE_KEY,
  OP05_STORAGE_KEY,
] as const;

const ALL_REGIONS: InspectionRegionId[] = [
  'top',
  'bottom',
  'edge_front',
  'edge_back',
  'edge_left',
  'edge_right',
  'corners',
];

function easeInOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

interface RollbackSnapshot {
  storage: Record<string, string | null>;
  toolStates: Array<{
    id: string;
    parent: THREE.Object3D;
    pos: THREE.Vector3;
    quat: THREE.Quaternion;
  }>;
}

/**
 * Synchronized world-space 3D Automatic Task Animator.
 * Locks the articulated first-person hands directly onto the actual 3D tool handle
 * in camera space while driving the tool tip into real contact with the steel workpiece,
 * animates mechanical joints smoothly, emits tactile particles (chips, dust, dye, sparks),
 * triggers authentic Web Audio effects + hammer camera recoil, mutates real op01–op05 state,
 * and supports 100% atomic rollback on CANCEL.
 */
export class AutoTaskAnimator {
  private rollback: RollbackSnapshot | null = null;
  private activeToolId: string | null = null;
  private activeToolStartWorldPos = new THREE.Vector3();
  private activeToolStartWorldQuat = new THREE.Quaternion();
  private activeToolFlatWorldQuat = new THREE.Quaternion();
  private currentToolWorldPos = new THREE.Vector3();
  private currentContactWorldPos = new THREE.Vector3();
  private lastBrushCell = -1;
  private lastClothCell = -1;
  private lastFileStep = -1;
  private lastDyeStep = -1;
  private lastAudioTimeSec = 0;
  private lastParticleTimeSec = 0;
  private lastTelemetryTimeSec = -1;
  private lastPunchCycleIdx = -1;
  private appliedCheckpoints = new Set<string>();
  private simTimeSec = 0;

  private mechanical = new MechanicalInteractions();

  private _tmpPos = new THREE.Vector3();
  private _tmpTargetPos = new THREE.Vector3();
  private _tmpRightHandCam = new THREE.Vector3();
  private _tmpLeftHandCam = new THREE.Vector3();
  private _tmpBox = new THREE.Box3();
  private _tmpToolBox = new THREE.Box3();
  private _tmpSize = new THREE.Vector3();
  private _tmpParentQuat = new THREE.Quaternion();
  private _tmpInvQuat = new THREE.Quaternion();
  private _tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private _tmpQuat = new THREE.Quaternion();
  private _tmpWorkpieceWorldPos = new THREE.Vector3();
  private _tmpWorkpieceBaseQuat = new THREE.Quaternion();
  private lastManualJawMm: number | null = null;
  private capturedWorkpieceId: string | null = null;

  constructor(
    private tasks: AutoTaskExecutionState,
    private objectManager: ObjectManager,
    private workpieceManager: WorkpieceManager,
    private hands: FirstPersonHands,
    private audioManager: AudioManager,
    private camera: THREE.PerspectiveCamera,
    private onSyncSurface: () => void,
    private onFocusBench: (stationId: AutoTaskSpec['stationId']) => void,
    private particles?: WorkshopParticles,
    private onCameraShake?: (amount: number) => void,
  ) {}

  private captureRollback(spec: AutoTaskSpec): void {
    const storage: Record<string, string | null> = {};
    if (typeof localStorage !== 'undefined') {
      for (const key of ALL_STORAGE_KEYS) {
        storage[key] = localStorage.getItem(key);
      }
    }
    const toolStates: RollbackSnapshot['toolStates'] = [];
    const seen = new Set<string>();
    for (const id of [...spec.requiredToolIds, spec.primaryToolId, spec.targetObjectId]) {
      if (seen.has(id)) continue;
      seen.add(id);
      const item = this.objectManager.getItem(id);
      if (item) {
        toolStates.push({
          id,
          parent: item.rootObject.parent ?? item.homeParent,
          pos: item.rootObject.position.clone(),
          quat: item.rootObject.quaternion.clone(),
        });
      }
    }
    this.rollback = { storage, toolStates };
  }

  private restoreRollback(): void {
    if (!this.rollback) return;
    const snap = this.rollback;
    this.rollback = null;

    for (const ts of snap.toolStates) {
      const item = this.objectManager.getItem(ts.id);
      if (item) {
        ts.parent.add(item.rootObject);
        item.rootObject.position.copy(ts.pos);
        item.rootObject.quaternion.copy(ts.quat);
      }
    }

    if (typeof localStorage !== 'undefined') {
      for (const key of ALL_STORAGE_KEYS) {
        const val = snap.storage[key];
        if (val === null || val === undefined) localStorage.removeItem(key);
        else localStorage.setItem(key, val);
      }
    }

    const opMap = [
      { key: OP01_STORAGE_KEY, state: this.workpieceManager.op01 },
      { key: OP02_STORAGE_KEY, state: this.workpieceManager.op02 },
      { key: OP03_STORAGE_KEY, state: this.workpieceManager.op03 },
      { key: OP04_STORAGE_KEY, state: this.workpieceManager.op04 },
      { key: OP05_STORAGE_KEY, state: this.workpieceManager.op05 },
    ];
    for (const entry of opMap) {
      const val = snap.storage[entry.key];
      if (val === null || val === undefined) {
        entry.state.reset();
      } else {
        entry.state.loadFromStorage();
      }
    }

    this.onSyncSurface();
    this.hands.clearExternalPoseOverride();
    this.activeToolId = null;
  }

  public beginTask(taskId: string): { ok: boolean; reason?: string } {
    const startRes = this.tasks.startTask(taskId);
    if (!startRes.ok) return startRes;

    const snap = this.tasks.getSnapshot();
    const spec = snap.activeSpec;
    if (!spec) return { ok: false, reason: 'Task definition missing.' };

    this.onFocusBench(spec.stationId);
    this.captureRollback(spec);

    this.activeToolId = spec.primaryToolId;
    this.lastBrushCell = -1;
    this.lastClothCell = -1;
    this.lastFileStep = -1;
    this.lastDyeStep = -1;
    this.lastPunchCycleIdx = -1;
    this.appliedCheckpoints.clear();

    const toolItem = this.objectManager.getItem(spec.primaryToolId);
    if (toolItem) {
      toolItem.rootObject.updateWorldMatrix(true, false);
      toolItem.rootObject.getWorldPosition(this.activeToolStartWorldPos);
      toolItem.rootObject.getWorldQuaternion(this.activeToolStartWorldQuat);
      // Extract purely horizontal (yaw-only, zero X/Z tilt) quaternion so tools captured
      // from a tilted hand socket ALWAYS sit 100% dead-flat & horizontal during tasks!
      const flatEuler = new THREE.Euler().setFromQuaternion(this.activeToolStartWorldQuat, 'YXZ');
      this.activeToolFlatWorldQuat.setFromEuler(new THREE.Euler(0, flatEuler.y, 0, 'YXZ'));
      this.currentToolWorldPos.copy(this.activeToolStartWorldPos);
      this.currentContactWorldPos.copy(this.activeToolStartWorldPos);
    }

    const wpItem = this.objectManager.getItem(spec.targetObjectId);
    if (wpItem) {
      wpItem.rootObject.updateWorldMatrix(true, false);
      wpItem.rootObject.getWorldPosition(this._tmpWorkpieceWorldPos);
      wpItem.rootObject.getWorldQuaternion(this._tmpWorkpieceBaseQuat);
      this.capturedWorkpieceId = spec.targetObjectId;
    } else {
      this.capturedWorkpieceId = null;
    }
    this.lastManualJawMm = null;

    this.audioManager.playInspectClick();
    return { ok: true };
  }

  public cancelActiveTask(): void {
    this.tasks.cancelTask();
    this.restoreRollback();
    this.audioManager.playMetalContact();
  }

  public replayTask(taskId: string): { ok: boolean; reason?: string } {
    if (this.tasks.getSnapshot().active) {
      this.restoreRollback();
    }
    return this.beginTask(taskId);
  }

  public isControllingHands(): boolean {
    const snap = this.tasks.getSnapshot();
    return Boolean(snap.active && !snap.active.paused && snap.mode === 'auto');
  }

  public getHighlightedToolId(): string | null {
    return this.tasks.getSnapshot().activeSpec?.primaryToolId ?? null;
  }

  public getTargetObjectId(): string | null {
    return this.tasks.getSnapshot().activeSpec?.targetObjectId ?? null;
  }

  public getActiveStationId(): AutoTaskSpec['stationId'] | null {
    const snap = this.tasks.getSnapshot();
    return snap.active ? snap.activeSpec?.stationId ?? null : null;
  }

  /**
   * Writes the live world-space focus point following the active hand/tool
   * and contact target on the running task's workbench (zero-GC).
   */
  public getActiveFocusPoint(out: THREE.Vector3): boolean {
    const snap = this.tasks.getSnapshot();
    if (!snap.active || !snap.activeSpec) return false;

    const phase = snap.activePhaseId;
    if (phase === 'operate' || phase === 'validate') {
      // Lock tightly onto contact point while still tracking moving hand/tool
      out.copy(this.currentContactWorldPos).lerp(this.currentToolWorldPos, 0.35);
    } else {
      // Follow hand carrying tool between rack and workpiece
      out.copy(this.currentToolWorldPos).lerp(this.currentContactWorldPos, 0.25);
    }
    return true;
  }

  /**
   * Aligns a 3D tool mesh so its ACTUAL rotated world-space bounding-box bottom
   * (`toolBox.min.y`) rests flush on `desiredSurfaceY + contactOffsetMeters`.
   * Eliminates floating gaps and sinking caused by hardcoded pivot offsets.
   */
  private seatToolBottomAtWorldSurface(
    toolObj: THREE.Object3D,
    parent: THREE.Object3D,
    desiredX: number,
    desiredSurfaceY: number,
    desiredZ: number,
    worldQuat: THREE.Quaternion,
    contactOffsetMeters = 0,
  ): void {
    parent.updateWorldMatrix(true, false);
    parent.getWorldQuaternion(this._tmpParentQuat);
    this._tmpInvQuat.copy(this._tmpParentQuat).invert();

    toolObj.quaternion.copy(this._tmpInvQuat).multiply(worldQuat);
    this._tmpPos.set(desiredX, desiredSurfaceY + contactOffsetMeters, desiredZ);
    parent.worldToLocal(toolObj.position.copy(this._tmpPos));
    toolObj.updateWorldMatrix(true, true);

    this._tmpToolBox.setFromObject(toolObj);
    if (!this._tmpToolBox.isEmpty()) {
      const targetMinY = desiredSurfaceY + contactOffsetMeters;
      const shiftY = targetMinY - this._tmpToolBox.min.y;
      this._tmpPos.y += shiftY;
      parent.worldToLocal(toolObj.position.copy(this._tmpPos));
      toolObj.updateWorldMatrix(true, true);
    }
    this.currentToolWorldPos.copy(this._tmpPos);
  }

  /**
   * Measures real world-space gap between tool's actual bottom face and target's top face
   * and publishes live contact telemetry to UI.
   */
  private updateContactTelemetry(
    toolObj: THREE.Object3D,
    targetObj: THREE.Object3D,
    strokePhase: 'push' | 'pull' | 'contact' | 'approach' | 'idle',
  ): void {
    // Throttle telemetry Box3 reads to ~15 Hz so per-frame CPU overhead stays negligible at 150+ FPS
    if (this.simTimeSec - this.lastTelemetryTimeSec < 0.065) return;
    this.lastTelemetryTimeSec = this.simTimeSec;
    toolObj.updateWorldMatrix(true, true);
    targetObj.updateWorldMatrix(true, true);
    this._tmpToolBox.setFromObject(toolObj);
    this._tmpBox.setFromObject(targetObj);
    if (this._tmpToolBox.isEmpty() || this._tmpBox.isEmpty()) return;

    const gapMm = (this._tmpToolBox.min.y - this._tmpBox.max.y) * 1000;
    const isTouching = Math.abs(gapMm) <= 2.5;
    const isClipping = gapMm < -2.5;
    const label = isTouching
      ? `TOUCHING (${gapMm >= 0 ? '+' : ''}${gapMm.toFixed(1)} mm)`
      : isClipping
        ? `PRESS/CLIP (${gapMm.toFixed(1)} mm)`
        : `LIFTED (+${gapMm.toFixed(1)} mm)`;

    this.tasks.setContactTelemetry({
      gapMm: Number(gapMm.toFixed(1)),
      isTouching,
      isClipping,
      label,
      strokePhase,
    });
  }

  /** Applies user-driven workpiece rotation & optional jaw override during manipulation. */
  private applyWorkpieceAndJawManipulation(spec: AutoTaskSpec): void {
    const manual = this.tasks.getManualParams();
    if (this.capturedWorkpieceId === spec.targetObjectId && spec.targetObjectId) {
      const wpItem = this.objectManager.getItem(spec.targetObjectId);
      if (wpItem && wpItem.rootObject.parent) {
        const yawRad = THREE.MathUtils.degToRad(manual.workpieceYawDeg);
        this._tmpEuler.set(0, yawRad, 0, 'YXZ');
        this._tmpQuat.setFromEuler(this._tmpEuler).premultiply(this._tmpWorkpieceBaseQuat);
        wpItem.rootObject.parent.updateWorldMatrix(true, false);
        wpItem.rootObject.parent.getWorldQuaternion(this._tmpParentQuat);
        this._tmpInvQuat.copy(this._tmpParentQuat).invert();
        wpItem.rootObject.quaternion.copy(this._tmpInvQuat).multiply(this._tmpQuat);
      }
    }

    if (manual.jawOpeningMm !== null && manual.jawOpeningMm !== this.lastManualJawMm) {
      this.lastManualJawMm = manual.jawOpeningMm;
      const toolId = spec.primaryToolId;
      const item = this.objectManager.getItem(toolId);
      if (item) {
        this.mechanical.setLocked(toolId, false, item.rootObject);
        this.mechanical.setValue(toolId, manual.jawOpeningMm, item.rootObject);
      }
    }
  }

  /** Jumps animation immediately to a normalized timeline ratio (0..1) and renders that pose. */
  public seekToProgress(ratio: number): void {
    const ev = this.tasks.seekProgress(ratio);
    if (!ev) return;
    this.driveToolObjectForEvent(ev);
    this.driveHandsForEvent(ev);
  }

  /** Steps forward or backward by one animation phase and renders that pose immediately. */
  public stepPhase(delta: -1 | 1): void {
    const ev = this.tasks.stepPhase(delta);
    if (!ev) return;
    this.driveToolObjectForEvent(ev);
    this.driveHandsForEvent(ev);
  }

  private once(key: string, fn: () => void): void {
    if (this.appliedCheckpoints.has(key)) return;
    this.appliedCheckpoints.add(key);
    fn();
  }

  private maybePlayAudio(minGapSec: number, fn: () => void): void {
    if (this.simTimeSec - this.lastAudioTimeSec < minGapSec) return;
    this.lastAudioTimeSec = this.simTimeSec;
    fn();
  }

  private maybeEmitParticle(
    minGapSec: number,
    kind: Parameters<WorkshopParticles['emit']>[0],
    worldPos: THREE.Vector3,
    count: number,
  ): void {
    if (!this.particles) return;
    if (this.simTimeSec - this.lastParticleTimeSec < minGapSec) return;
    this.lastParticleTimeSec = this.simTimeSec;
    this.particles.emit(kind, worldPos, count);
  }

  /**
   * Moves the real 3D tool mesh first so its actual working tip contacts the workpiece surface,
   * recording exact world-space coordinates for the hands to grip seamlessly.
   */
  private driveToolObjectForEvent(ev: AutoTaskStepEvent): void {
    const toolId = this.activeToolId;
    if (!toolId) return;
    const toolItem = this.objectManager.getItem(toolId);
    const targetItem = this.objectManager.getItem(ev.spec.targetObjectId);
    if (!toolItem || !targetItem) return;

    // Guard against self-referential tasks (e.g. wb01_t1_identify_inspect, wb05_t4_final_signoff)
    // where toolId === targetObjectId — previously reading its own Box3.max.y every frame caused
    // a runaway upward feedback loop ("throwing the item up into the ceiling")!
    const isSelfObject = toolId === ev.spec.targetObjectId;

    if (isSelfObject) {
      this._tmpTargetPos.copy(this.activeToolStartWorldPos);
      this._tmpSize.set(0.1, 0.01, 0.06);
    } else {
      targetItem.rootObject.updateWorldMatrix(true, false);
      this._tmpBox.setFromObject(targetItem.rootObject);
      if (this._tmpBox.isEmpty()) {
        targetItem.rootObject.getWorldPosition(this._tmpTargetPos);
      } else {
        this._tmpBox.getCenter(this._tmpTargetPos);
        this._tmpBox.getSize(this._tmpSize);
        this._tmpTargetPos.y = this._tmpBox.max.y;
      }
    }

    // Track workpiece contact point continuously for particles & hand alignment
    this.currentContactWorldPos.copy(this._tmpTargetPos);

    // Static immovable fixtures: keep fixture grounded while hands still animate directly onto it!
    const isFixedFixture =
      toolId === 'wb01_bench_vice' ||
      toolId === 'wb03_surface_plate' ||
      toolId === 'wb04_workpiece_support' ||
      toolId === 'wb05_inspection_table';

    if (isFixedFixture) {
      toolItem.rootObject.getWorldPosition(this.currentToolWorldPos);
      this.currentToolWorldPos.y += 0.16;
      return;
    }

    if (isSelfObject) {
      const parentSelf = toolItem.rootObject.parent ?? toolItem.homeParent;
      parentSelf.updateWorldMatrix(true, false);
      parentSelf.getWorldQuaternion(this._tmpParentQuat);
      this._tmpInvQuat.copy(this._tmpParentQuat).invert();

      const t = this.simTimeSec;
      const p = easeInOut(ev.phaseProgress);
      this._tmpPos.copy(this.activeToolStartWorldPos);
      let rotX = 0;
      let rotY = 0;
      let rotZ = 0;

      if (ev.spec.motionKind === 'report_signoff') {
        // Real task: keep LAB-05 clipboard steady flat on the desk while hands review & sign off
        rotX = ev.phaseId === 'operate' ? Math.sin(t * 1.4) * 0.03 : 0;
        this.currentContactWorldPos.copy(this.activeToolStartWorldPos);
        this.currentContactWorldPos.y += 0.02;
      } else {
        // Real task (wb01_t1_identify_inspect): lift cleanly at fixed height above bench,
        // rotate gently to inspect all 7 faces/edges/corners, then set right back down!
        if (ev.phaseId === 'pickup_tool') {
          this._tmpPos.y += easeOutCubic(ev.phaseProgress) * 0.14;
        } else if (ev.phaseId === 'move_to_workpiece') {
          this._tmpPos.y += 0.14;
        } else if (ev.phaseId === 'operate') {
          this._tmpPos.y += 0.14 + Math.sin(p * Math.PI) * 0.03;
          rotY = t * 1.35;
          rotX = Math.sin(t * 1.0) * 0.45;
          rotZ = Math.cos(t * 0.85) * 0.2;
        } else if (ev.phaseId === 'validate') {
          this._tmpPos.y += 0.14;
        } else if (ev.phaseId === 'place_back') {
          this._tmpPos.y += (1 - p) * 0.14;
        }
        this.currentContactWorldPos.copy(this._tmpPos);
      }

      this._tmpEuler.set(rotX, rotY, rotZ, 'YXZ');
      this._tmpQuat.setFromEuler(this._tmpEuler).premultiply(this.activeToolStartWorldQuat);
      this.currentToolWorldPos.copy(this._tmpPos);
      parentSelf.worldToLocal(toolItem.rootObject.position.copy(this._tmpPos));
      toolItem.rootObject.quaternion.copy(this._tmpInvQuat).multiply(this._tmpQuat);
      this.tasks.setContactTelemetry({
        gapMm: 0,
        isTouching: true,
        isClipping: false,
        label:
          ev.spec.motionKind === 'report_signoff'
            ? 'STEADY ON DESK'
            : 'INSPECTING (0.0 mm)',
        strokePhase: 'contact',
      });
      return;
    }

    const parent = toolItem.rootObject.parent ?? toolItem.homeParent;
    parent.updateWorldMatrix(true, false);
    parent.getWorldQuaternion(this._tmpParentQuat);
    this._tmpInvQuat.copy(this._tmpParentQuat).invert();

    const p = easeInOut(ev.phaseProgress);
    const t = this.simTimeSec;
    const isManual = this.tasks.getMode() === 'manual';
    const manual = this.tasks.getManualParams();
    const liftY = 0.048;
    const userAngleRad = THREE.MathUtils.degToRad(manual.toolAngleDeg);
    const userYawRad = THREE.MathUtils.degToRad(manual.toolYawDeg);
    const userOffsetM = manual.contactOffsetMm / 1000;
    let rotX = 0;
    let rotY = 0;
    let rotZ = 0;
    let contactOffsetM = 0;
    let useExactBoxContact = false;
    let strokePhase: 'push' | 'pull' | 'contact' | 'approach' | 'idle' = 'approach';

    if (isManual) {
      // Direct user-driven X, Y, Z tool manipulation — strictly HORIZONTAL by default (rotX=0, rotZ=0)!
      useExactBoxContact = true;
      contactOffsetM = userOffsetM;
      this._tmpPos.copy(this._tmpTargetPos);
      this._tmpPos.x += manual.traverse * Math.max(0.045, this._tmpSize.x * 0.55) + manual.offsetXMm / 1000;
      this._tmpPos.z += manual.stroke * Math.max(0.06, this._tmpSize.z * 0.85) + manual.offsetZMm / 1000;
      rotX = userAngleRad;
      rotY = userYawRad;
      rotZ = 0; // strictly horizontal across workpiece!
      this._tmpEuler.set(rotX, rotY, rotZ, 'YXZ');
      this._tmpQuat.setFromEuler(this._tmpEuler).premultiply(this.activeToolFlatWorldQuat);
      strokePhase =
        Math.abs(manual.contactOffsetMm) <= 2.5
          ? manual.stroke > 0.05
            ? 'push'
            : manual.stroke < -0.05
              ? 'pull'
              : 'contact'
          : 'approach';
      this.currentContactWorldPos.set(this._tmpPos.x, this._tmpTargetPos.y, this._tmpPos.z);
    } else if (ev.phaseId === 'explain' || ev.phaseId === 'reach_tool') {
      this._tmpPos.copy(this.activeToolStartWorldPos);
      this._tmpQuat.copy(this.activeToolStartWorldQuat);
      strokePhase = 'idle';
    } else if (ev.phaseId === 'pickup_tool') {
      this._tmpPos.copy(this.activeToolStartWorldPos);
      this._tmpPos.y += easeOutCubic(ev.phaseProgress) * 0.11;
      this._tmpQuat.copy(this.activeToolStartWorldQuat);
      strokePhase = 'approach';
    } else if (ev.phaseId === 'move_to_workpiece') {
      this._tmpPos.copy(this.activeToolStartWorldPos);
      this._tmpPos.y += 0.11;
      const dest = this._tmpTargetPos.clone();
      dest.y += liftY;
      this._tmpPos.lerp(dest, p);
      this._tmpPos.y += Math.sin(p * Math.PI) * 0.075;
      this._tmpQuat.copy(this.activeToolStartWorldQuat);
      strokePhase = 'approach';
    } else if (ev.phaseId === 'operate') {
      useExactBoxContact = ev.spec.motionKind !== 'inspect_rotate' && ev.spec.motionKind !== 'loupe_scan';
      strokePhase = 'contact';
      this._tmpPos.copy(this._tmpTargetPos);

      switch (ev.spec.motionKind) {
        case 'inspect_rotate':
          // Lift steel plate closer to eye level and tumble smoothly to inspect all 7 regions
          this._tmpPos.y += 0.16 + Math.sin(p * Math.PI) * 0.05;
          rotY = t * 1.65;
          rotX = Math.sin(t * 1.3) * 0.55;
          rotZ = Math.cos(t * 1.05) * 0.28;
          break;
        case 'brush_scrub': {
          // Energetic diagonal wire-brush flush contact strokes across the steel surface
          const scrub = Math.sin(t * 9.5);
          const sweep = Math.cos(t * 2.8);
          this._tmpPos.x += scrub * 0.036;
          this._tmpPos.z += sweep * 0.022;
          contactOffsetM = 0; // exact bristle-to-steel contact!
          rotZ = scrub * 0.08;
          rotX = 0.05;
          strokePhase = scrub >= 0 ? 'push' : 'pull';
          this.currentContactWorldPos.set(this._tmpPos.x, this._tmpTargetPos.y, this._tmpPos.z);
          this.maybeEmitParticle(0.08, 'rust_dust', this.currentContactWorldPos, 3);
          break;
        }
        case 'cloth_wipe':
        case 'plate_wipe': {
          // Smooth overlapping circular polishing strokes flush on surface
          const ang = t * 5.2;
          this._tmpPos.x += Math.cos(ang) * 0.042;
          this._tmpPos.z += Math.sin(ang) * 0.028;
          contactOffsetM = 0;
          rotY = ang * 0.25;
          strokePhase = 'contact';
          this.currentContactWorldPos.set(this._tmpPos.x, this._tmpTargetPos.y, this._tmpPos.z);
          this.maybeEmitParticle(0.11, 'cloth_wisp', this.currentContactWorldPos, 2);
          break;
        }
        case 'dye_brush': {
          // Smooth steady Prussian blue paintbrush passes flush across workpiece
          const pass = Math.sin(t * 4.2);
          const row = (ev.phaseProgress - 0.5) * 0.048;
          this._tmpPos.x += pass * 0.042;
          this._tmpPos.z += row;
          contactOffsetM = 0;
          rotZ = -0.08 + pass * 0.06;
          strokePhase = pass >= 0 ? 'push' : 'pull';
          this.currentContactWorldPos.set(this._tmpPos.x, this._tmpTargetPos.y, this._tmpPos.z);
          this.maybeEmitParticle(0.1, 'dye_drop', this.currentContactWorldPos, 2);
          break;
        }
        case 'file_stroke': {
          // Authentic fitting-shop push stroke: FLUSH contact (0 mm) forward, slight lift on return!
          const phase = t * 5.2;
          const stroke = Math.sin(phase);
          const isReturn = Math.cos(phase) < 0;
          const edgeShift = ev.phaseProgress < 0.5 ? 0.022 : -0.022;
          this._tmpPos.z += stroke * 0.082;
          this._tmpPos.x += edgeShift;
          contactOffsetM = isReturn ? 0.014 : 0; // exact blade-to-edge touch on Push!
          rotX = isReturn ? -0.04 : 0;
          strokePhase = isReturn ? 'pull' : 'push';
          this.currentContactWorldPos.set(
            this._tmpTargetPos.x + edgeShift,
            this._tmpTargetPos.y,
            this._tmpPos.z * 0.35 + this._tmpTargetPos.z * 0.65,
          );
          if (!isReturn) {
            this.maybeEmitParticle(0.075, 'filing_chip', this.currentContactWorldPos, 4);
          }
          break;
        }
        case 'divider_sweep': {
          // True compass rotation with tip touching workpiece surface
          const ang = t * 3.1;
          const rad = ev.phaseProgress < 0.55 ? 0.026 : 0.02;
          this._tmpPos.x += Math.cos(ang) * rad;
          this._tmpPos.z += Math.sin(ang) * rad;
          contactOffsetM = 0;
          rotY = -ang;
          rotX = 0.05;
          strokePhase = 'contact';
          this.currentContactWorldPos.set(this._tmpPos.x, this._tmpTargetPos.y, this._tmpPos.z);
          this.maybeEmitParticle(0.1, 'scribe_glint', this.currentContactWorldPos, 2);
          break;
        }
        case 'punch_hammer': {
          // Dramatic overhead lift → crisp fast strike down flush onto punch head → recoil!
          const cyclePos = ev.phaseProgress * 3;
          const cycleIdx = Math.floor(cyclePos);
          const u = cyclePos - cycleIdx;
          let lift = 0;
          if (u < 0.55) {
            lift = easeInOut(u / 0.55) * 0.13;
          } else if (u < 0.72) {
            const d = (u - 0.55) / 0.17;
            lift = (1 - d * d) * 0.13;
          } else {
            lift = Math.sin(((u - 0.72) / 0.28) * Math.PI) * 0.028;
          }
          const offsetX = cycleIdx === 0 ? 0 : cycleIdx === 1 ? -0.028 : 0.028;
          this._tmpPos.x += offsetX;
          contactOffsetM = 0.02 + lift;
          rotX = 0.08 - lift * 3.2;
          strokePhase = u >= 0.55 && u < 0.75 ? 'push' : 'approach';

          if (u >= 0.7 && cycleIdx > this.lastPunchCycleIdx && cycleIdx < 3) {
            this.lastPunchCycleIdx = cycleIdx;
            this.currentContactWorldPos.set(
              this._tmpTargetPos.x + offsetX,
              this._tmpTargetPos.y + 0.01,
              this._tmpTargetPos.z,
            );
            this.particles?.emit('punch_spark', this.currentContactWorldPos, 16);
            this.onCameraShake?.(0.016);
          }
          break;
        }
        case 'height_scribe':
        case 'square_protractor_scribe': {
          const lineIdx = Math.min(2, Math.floor(ev.phaseProgress * 3));
          const subP = ev.phaseProgress * 3 - lineIdx;
          this._tmpPos.x += (subP - 0.5) * 0.078;
          this._tmpPos.z += (lineIdx - 1) * 0.016;
          contactOffsetM = 0;
          rotZ = -0.08;
          strokePhase = 'push';
          this.currentContactWorldPos.set(this._tmpPos.x, this._tmpTargetPos.y, this._tmpPos.z);
          this.maybeEmitParticle(0.09, 'scribe_glint', this.currentContactWorldPos, 2);
          break;
        }
        case 'loupe_scan': {
          this._tmpPos.x += Math.sin(t * 2.4) * 0.045;
          this._tmpPos.z += Math.cos(t * 1.45) * 0.03;
          this._tmpPos.y += 0.075;
          rotX = 0.18;
          strokePhase = 'approach';
          break;
        }
        case 'rule_check': {
          const align = easeInOut(Math.min(1, ev.phaseProgress / 0.45));
          this._tmpPos.x += THREE.MathUtils.lerp(-0.036, 0, align);
          this._tmpPos.z += Math.sin(t * 1.4) * 0.005;
          contactOffsetM = 0;
          rotX = 0;
          rotZ = 0;
          rotY = 0;
          strokePhase = 'contact';
          break;
        }
        case 'caliper_measure': {
          const seat = easeInOut(Math.min(1, ev.phaseProgress / 0.35));
          this._tmpPos.x += THREE.MathUtils.lerp(-0.028, 0, seat);
          contactOffsetM = 0;
          rotY = Math.sin(t * 0.9) * 0.03;
          strokePhase = 'contact';
          break;
        }
        case 'micrometer_measure': {
          const isRatchet = ev.phaseProgress >= 0.7 && ev.phaseProgress <= 0.88;
          contactOffsetM = 0;
          rotZ = isRatchet ? Math.sin(t * 32) * 0.02 : Math.sin(t * 1.6) * 0.008;
          rotX = isRatchet ? Math.cos(t * 32) * 0.01 : 0;
          strokePhase = 'contact';
          break;
        }
        case 'inside_measure':
        case 'depth_measure': {
          contactOffsetM = 0;
          rotY = Math.sin(t * 1.0) * 0.06;
          strokePhase = 'contact';
          break;
        }
        default: {
          contactOffsetM = 0.008 + Math.sin(t * 2.2) * 0.005;
          rotY = Math.sin(t * 1.5) * 0.1;
          break;
        }
      }

      // Keep working tools strictly horizontal & flat during tasks (unless user tilts explicitly)
      if (
        ev.spec.motionKind !== 'inspect_rotate' &&
        ev.spec.motionKind !== 'punch_hammer' &&
        ev.spec.motionKind !== 'loupe_scan'
      ) {
        rotX = userAngleRad;
        rotZ = 0;
      } else {
        rotX += userAngleRad;
      }
      contactOffsetM += userOffsetM;
      this._tmpEuler.set(rotX, rotY, rotZ, 'YXZ');
      const useFlatBase =
        ev.spec.motionKind !== 'inspect_rotate' &&
        ev.spec.motionKind !== 'punch_hammer' &&
        ev.spec.motionKind !== 'loupe_scan';
      this._tmpQuat
        .setFromEuler(this._tmpEuler)
        .premultiply(useFlatBase ? this.activeToolFlatWorldQuat : this.activeToolStartWorldQuat);
    } else if (ev.phaseId === 'validate') {
      this._tmpPos.copy(this._tmpTargetPos);
      this._tmpPos.y += liftY + 0.022;
      this._tmpQuat.copy(this.activeToolStartWorldQuat);
      strokePhase = 'approach';
    } else if (ev.phaseId === 'place_back') {
      const start = this._tmpTargetPos.clone();
      start.y += liftY;
      this._tmpPos.copy(start).lerp(this.activeToolStartWorldPos, p);
      this._tmpPos.y += Math.sin(p * Math.PI) * 0.068;
      this._tmpQuat.copy(this.activeToolStartWorldQuat);
      strokePhase = 'approach';
    } else {
      this._tmpPos.copy(this.activeToolStartWorldPos);
      this._tmpQuat.copy(this.activeToolStartWorldQuat);
      strokePhase = 'idle';
    }

    if (useExactBoxContact) {
      this.seatToolBottomAtWorldSurface(
        toolItem.rootObject,
        parent,
        this._tmpPos.x,
        this._tmpTargetPos.y,
        this._tmpPos.z,
        this._tmpQuat,
        contactOffsetM,
      );
    } else {
      this.currentToolWorldPos.copy(this._tmpPos);
      parent.worldToLocal(toolItem.rootObject.position.copy(this._tmpPos));
      toolItem.rootObject.quaternion.copy(this._tmpInvQuat).multiply(this._tmpQuat);
    }

    this.updateContactTelemetry(toolItem.rootObject, targetItem.rootObject, strokePhase);
  }

  /**
   * Projects the exact 3D tool position directly into camera-local space so the
   * articulated hands visibly grab, lift, operate, and place back the REAL tool mesh!
   */
  private driveHandsForEvent(ev: AutoTaskStepEvent): void {
    this.camera.updateMatrixWorld(true);

    // Project real tool world position into camera-local coordinates
    this._tmpRightHandCam.copy(this.currentToolWorldPos);
    this.camera.worldToLocal(this._tmpRightHandCam);

    // Clamp safely inside natural arm-reach envelope so wrists never clip camera near-plane
    this._tmpRightHandCam.x = THREE.MathUtils.clamp(this._tmpRightHandCam.x, -0.34, 0.38);
    this._tmpRightHandCam.y = THREE.MathUtils.clamp(this._tmpRightHandCam.y, -0.34, 0.08);
    this._tmpRightHandCam.z = THREE.MathUtils.clamp(this._tmpRightHandCam.z, -0.78, -0.26);

    const twoHanded = Boolean(
      ev.spec.motionKind === 'inspect_rotate' ||
        ev.spec.motionKind === 'file_stroke' ||
        ev.spec.motionKind === 'vice_clamp' ||
        ev.spec.motionKind === 'caliper_measure' ||
        ev.spec.motionKind === 'micrometer_measure' ||
        ev.spec.motionKind === 'divider_sweep' ||
        ev.spec.motionKind === 'punch_hammer' ||
        ev.spec.motionKind === 'anvil_seat',
    );

    // Stabilizing left hand tracks the workpiece / front of the tool in camera space
    this._tmpLeftHandCam.copy(this.currentContactWorldPos);
    this.camera.worldToLocal(this._tmpLeftHandCam);
    this._tmpLeftHandCam.x = THREE.MathUtils.clamp(this._tmpLeftHandCam.x - 0.075, -0.36, 0.14);
    this._tmpLeftHandCam.y = THREE.MathUtils.clamp(this._tmpLeftHandCam.y - 0.01, -0.32, 0.06);
    this._tmpLeftHandCam.z = THREE.MathUtils.clamp(this._tmpLeftHandCam.z + 0.02, -0.76, -0.28);

    const openHand: [number, number, number, number] = [0.22, 0.25, 0.28, 0.32];
    const closedGrip: [number, number, number, number] = [1.14, 1.2, 1.25, 1.28];
    const pinchGrip: [number, number, number, number] = [0.85, 0.72, 0.56, 0.48];
    const idleLeft: HandPoseOverride = {
      pos: { x: -0.27, y: -0.24, z: -0.37 },
      rot: { x: 0.32, y: 0.44, z: -0.34 },
      fingerCurl: [0.34, 0.4, 0.46, 0.52],
      thumbCurl: 0.28,
      lambda: 10,
    };

    let right: HandPoseOverride;
    let left: HandPoseOverride = idleLeft;

    const p = easeInOut(ev.phaseProgress);

    switch (ev.phaseId) {
      case 'explain':
        right = {
          pos: { x: 0.24, y: -0.22, z: -0.38 },
          rot: { x: 0.24, y: -0.36, z: 0.24 },
          fingerCurl: [0.16, 0.88, 0.96, 1.04],
          thumbCurl: 0.48,
          lambda: 10,
        };
        break;

      case 'reach_tool':
        right = {
          pos: {
            x: THREE.MathUtils.lerp(0.24, this._tmpRightHandCam.x, p),
            y: THREE.MathUtils.lerp(-0.22, this._tmpRightHandCam.y + 0.03, p),
            z: THREE.MathUtils.lerp(-0.38, this._tmpRightHandCam.z + 0.04, p),
          },
          rot: { x: 0.14, y: -0.2, z: 0.12 },
          fingerCurl: openHand,
          thumbCurl: 0.22,
          lambda: 14,
        };
        if (twoHanded) {
          left = {
            pos: {
              x: THREE.MathUtils.lerp(-0.27, this._tmpLeftHandCam.x, p),
              y: THREE.MathUtils.lerp(-0.24, this._tmpLeftHandCam.y + 0.02, p),
              z: THREE.MathUtils.lerp(-0.37, this._tmpLeftHandCam.z + 0.04, p),
            },
            rot: { x: 0.16, y: 0.26, z: -0.14 },
            fingerCurl: openHand,
            thumbCurl: 0.22,
            lambda: 14,
          };
        }
        break;

      case 'pickup_tool':
      case 'move_to_workpiece':
        right = {
          pos: {
            x: this._tmpRightHandCam.x + 0.032,
            y: this._tmpRightHandCam.y + 0.012,
            z: this._tmpRightHandCam.z + 0.055,
          },
          rot: { x: 0.16, y: -0.24, z: 0.2 },
          fingerCurl: ev.spec.motionKind === 'loupe_scan' ? pinchGrip : closedGrip,
          thumbCurl: 0.82,
          lambda: 22,
        };
        if (twoHanded) {
          left = {
            pos: {
              x: this._tmpLeftHandCam.x,
              y: this._tmpLeftHandCam.y + 0.015,
              z: this._tmpLeftHandCam.z + 0.055,
            },
            rot: { x: 0.14, y: 0.34, z: -0.2 },
            fingerCurl: closedGrip,
            thumbCurl: 0.68,
            lambda: 20,
          };
        }
        break;

      case 'operate': {
        const fastLambda = ev.spec.motionKind === 'punch_hammer' ? 30 : 24;
        right = {
          pos: {
            x: this._tmpRightHandCam.x + 0.034,
            y: this._tmpRightHandCam.y + 0.01,
            z: this._tmpRightHandCam.z + 0.052,
          },
          rot: {
            x: ev.spec.motionKind === 'punch_hammer' ? 0.24 : 0.2,
            y: -0.22,
            z: 0.18,
          },
          fingerCurl:
            ev.spec.motionKind === 'loupe_scan' || ev.spec.motionKind === 'divider_sweep'
              ? pinchGrip
              : closedGrip,
          thumbCurl: 0.85,
          lambda: fastLambda,
        };

        if (twoHanded) {
          left = {
            pos: {
              x:
                ev.spec.motionKind === 'file_stroke'
                  ? this._tmpRightHandCam.x - 0.095
                  : this._tmpLeftHandCam.x,
              y:
                ev.spec.motionKind === 'file_stroke'
                  ? this._tmpRightHandCam.y + 0.008
                  : this._tmpLeftHandCam.y + 0.012,
              z:
                ev.spec.motionKind === 'file_stroke'
                  ? this._tmpRightHandCam.z - 0.015
                  : this._tmpLeftHandCam.z + 0.048,
            },
            rot: { x: 0.18, y: 0.36, z: -0.22 },
            fingerCurl:
              ev.spec.motionKind === 'file_stroke'
                ? [0.68, 0.72, 0.76, 0.8]
                : [0.85, 0.92, 0.98, 1.04],
            thumbCurl: 0.62,
            lambda: 22,
          };
        }
        break;
      }

      case 'validate':
        right = {
          pos: {
            x: this._tmpRightHandCam.x + 0.035,
            y: this._tmpRightHandCam.y + 0.016,
            z: this._tmpRightHandCam.z + 0.055,
          },
          rot: { x: 0.16, y: -0.28, z: 0.2 },
          fingerCurl: closedGrip,
          thumbCurl: 0.76,
          lambda: 18,
        };
        break;

      case 'place_back':
        right = {
          pos: {
            x: this._tmpRightHandCam.x + 0.032,
            y: this._tmpRightHandCam.y + 0.015,
            z: this._tmpRightHandCam.z + 0.055,
          },
          rot: { x: 0.22, y: -0.26, z: 0.18 },
          fingerCurl: p > 0.75 ? openHand : closedGrip,
          thumbCurl: p > 0.75 ? 0.24 : 0.72,
          lambda: 20,
        };
        break;

      case 'complete':
      default:
        right = {
          pos: { x: 0.27, y: -0.24, z: -0.37 },
          rot: { x: 0.32, y: -0.44, z: 0.34 },
          fingerCurl: [0.34, 0.4, 0.46, 0.52],
          thumbCurl: 0.28,
          lambda: 10,
        };
        left = idleLeft;
        break;
    }

    this.hands.setExternalPoseOverride(left, right);
  }

  /**
   * Executes REAL progressive state updates across op01–op05 during `operate` & `validate`
   * so the 3D steel workpiece canvas & simulation reports transform live, synced with real audio!
   */
  private applyRealWorkpieceMutations(ev: AutoTaskStepEvent): void {
    const p = ev.phaseProgress;
    const id = ev.spec.id;

    const driveMech = (objId: string, value: number, locked = false) => {
      const item = this.objectManager.getItem(objId);
      if (!item) return;
      this.mechanical.setLocked(objId, false, item.rootObject);
      this.mechanical.setValue(objId, value, item.rootObject);
      if (locked) this.mechanical.setLocked(objId, true, item.rootObject);
    };

    if (ev.phaseId === 'operate') {
      // --- OP 01 ---
      if (id === 'wb01_t1_identify_inspect') {
        this.once('op01_id', () => this.workpieceManager.op01.confirmCorrectWorkpiece());
        const targetCount = Math.max(1, Math.min(ALL_REGIONS.length, Math.ceil(p * ALL_REGIONS.length)));
        for (let i = 0; i < targetCount; i++) {
          this.once(`op01_reg_${i}`, () => {
            this.workpieceManager.op01.recordInspectionRegion(ALL_REGIONS[i]);
            this.audioManager.playInspectClick();
          });
        }
      } else if (id === 'wb01_t2_clean_surface') {
        if (p < 0.55) {
          const cellTarget = Math.min(15, Math.floor((p / 0.55) * 16));
          for (let i = Math.max(0, this.lastBrushCell + 1); i <= cellTarget; i++) {
            const u = (i % 4) / 3;
            const v = Math.floor(i / 4) / 3;
            this.workpieceManager.op01.applyBrushContact(u, v, 1.0);
            this.workpieceManager.op01.applyBrushContact(u, v, 1.0);
            this.lastBrushCell = i;
          }
          this.maybePlayAudio(0.22, () => this.audioManager.playWireBrushScrub());
        } else {
          const cellTarget = Math.min(15, Math.floor(((p - 0.55) / 0.45) * 16));
          for (let i = Math.max(0, this.lastClothCell + 1); i <= cellTarget; i++) {
            const u = (i % 4) / 3;
            const v = Math.floor(i / 4) / 3;
            this.workpieceManager.op01.applyClothContact(u, v, 1.0);
            this.workpieceManager.op01.applyClothContact(u, v, 1.0);
            this.lastClothCell = i;
          }
          this.maybePlayAudio(0.26, () => this.audioManager.playClothWipe());
        }
      } else if (id === 'wb01_t3_clamp_vice') {
        if (p < 0.35) {
          const jawMm = 10 + (p / 0.35) * 72;
          this.workpieceManager.op01.setViceJawOpened(jawMm);
          driveMech('wb01_bench_vice', jawMm);
          this.maybePlayAudio(0.32, () => this.audioManager.playViceTurn());
        } else if (p < 0.72) {
          this.once('op01_seat', () => {
            this.workpieceManager.op01.setWorkpieceSeatedInVice(true, true);
            this.mechanical.setViceWorkpiece('wb01_bench_vice', 'wb01_steel_workpiece');
            this.audioManager.playToolPlace('steel');
          });
          const jawMm = 82 - ((p - 0.35) / 0.37) * 22;
          driveMech('wb01_bench_vice', jawMm);
          this.maybePlayAudio(0.32, () => this.audioManager.playViceTurn());
        } else {
          this.once('op01_clamp', () => {
            this.workpieceManager.op01.setClampedState(true);
            this.workpieceManager.op01.confirmStabilityChecked();
            this.audioManager.playLockClick(true);
          });
        }
      } else if (id === 'wb01_t4_deburr_edges') {
        const strokeIdx = Math.floor(p * 12);
        if (strokeIdx > this.lastFileStep) {
          this.lastFileStep = strokeIdx;
          if (strokeIdx < 6) {
            this.workpieceManager.op01.applyFileStroke('front', 0.25);
          } else {
            this.workpieceManager.op01.applyFileStroke('right', 0.25);
          }
          this.maybePlayAudio(0.24, () => this.audioManager.playFileStroke());
        }
        if (p > 0.9) {
          this.once('op01_recheck', () => {
            this.workpieceManager.op01.inspectEdge('front');
            this.workpieceManager.op01.inspectEdge('right');
          });
        }
      } else if (id === 'wb01_t5_verify_datum') {
        if (p > 0.3) this.once('op01_rule', () => this.workpieceManager.op01.recordRuleCheckOnEdge());
        if (p > 0.65) {
          this.once('op01_sq', () => {
            this.workpieceManager.op01.recordSquareCheckOnEdge();
            this.audioManager.playInspectClick();
          });
        }
      }

      // --- OP 02 ---
      else if (id === 'wb02_t1_steel_rule') {
        this.once('op02_xfer', () => {
          this.workpieceManager.op01.markTransferredToWb02();
          this.workpieceManager.op02.markTransferredToWb02();
          this.workpieceManager.op02.confirmEdgesInspectedOnWb02();
          this.workpieceManager.op02.setRuleZeroOffset(0);
        });
      } else if (id === 'wb02_t2_vernier_caliper') {
        const opening = p < 0.5 ? 120 - (p / 0.5) * 20 : 100;
        driveMech('wb02_vernier_caliper', opening, p >= 0.72);
        this.maybePlayAudio(0.32, () => this.audioManager.playMechanicalAdjust(false));
      } else if (id === 'wb02_t3_outside_micrometer') {
        const opening = Math.max(8, 22 - p * 14);
        driveMech('wb02_outside_micrometer', opening, p >= 0.75);
        if (p > 0.72) this.once('op02_ratchet', () => this.audioManager.playRatchetClick());
        else this.maybePlayAudio(0.3, () => this.audioManager.playMechanicalAdjust(true));
      } else if (id === 'wb02_t4_inside_gauge') {
        const opening = 4 + p * 16;
        driveMech('wb02_inside_gauge', opening, p >= 0.8);
        this.maybePlayAudio(0.32, () => this.audioManager.playMechanicalAdjust(false));
      } else if (id === 'wb02_t5_depth_micrometer') {
        const depth = p * 12;
        driveMech('wb02_depth_micrometer', depth, p >= 0.8);
        this.maybePlayAudio(0.32, () => this.audioManager.playMechanicalAdjust(true));
      }

      // --- OP 03 ---
      else if (id === 'wb03_t1_clean_plate') {
        this.once('op03_place', () => {
          this.workpieceManager.op02.markTransferredToWb03();
          this.workpieceManager.op03.recordWorkpiecePlacedOnPlate({
            localPos: { x: 0, y: 0.04, z: 0 },
            rotYDeg: 0,
            onSurfacePlate: true,
          });
        });
        if (Math.floor(p * 10) > this.lastClothCell) {
          this.lastClothCell = Math.floor(p * 10);
          this.workpieceManager.op03.applySurfacePlateCloth(2.2);
          this.workpieceManager.op03.applyWorkpieceWipe(2.2);
          this.maybePlayAudio(0.28, () => this.audioManager.playClothWipe());
        }
      } else if (id === 'wb03_t2_apply_dye') {
        const step = Math.floor(p * 16);
        if (step > this.lastDyeStep) {
          this.lastDyeStep = step;
          for (let i = 0; i <= step && i < 16; i++) {
            const u = (i % 4) / 3;
            const v = Math.floor(i / 4) / 3;
            this.workpieceManager.op03.applyMarkingMedium(u, v, 2.0);
          }
          this.maybePlayAudio(0.25, () => this.audioManager.playDyeBrush());
        }
        this.workpieceManager.op03.advanceDyeDrying(0.22);
      } else if (id === 'wb03_t3_confirm_datum') {
        this.once('op03_datum', () => {
          const expected = this.workpieceManager.op01.getSnapshot().referenceEdge ?? 'front';
          this.workpieceManager.op03.selectDatumEdge(expected, expected);
          this.audioManager.playLockClick(true);
        });
      } else if (id === 'wb03_t4_scribe_lines') {
        const edge = this.workpieceManager.op03.getSnapshot().datumEdge ?? 'front';
        const lineIdx = Math.min(2, Math.floor(p * 3));
        const lineSpec = REQUIRED_MARKING_LINES[lineIdx];
        driveMech('wb03_vernier_height_gauge', lineSpec.nominalOffsetMm, true);
        this.once(`op03_line_${lineSpec.id}`, () => {
          this.workpieceManager.op03.setHeightGaugeSetting({
            heightMm: lineSpec.nominalOffsetMm,
            locked: true,
            onSurfacePlate: true,
            fineOffsetMm: 0,
          });
          this.workpieceManager.op03.setSurfaceGaugeSetting({
            heightMm: lineSpec.nominalOffsetMm,
            locked: true,
            onSurfacePlate: true,
            fineOffsetMm: 0,
          });
          this.workpieceManager.op03.setActiveTargetLine(lineSpec.id);
          const coords = datumOffsetMmToLineCoords(lineSpec.nominalOffsetMm, edge);
          this.workpieceManager.op03.beginScriberStroke(lineSpec.recommendedTool, coords.p1, lineSpec.id);
          this.workpieceManager.op03.appendScriberPoint(coords.p2);
          this.workpieceManager.op03.finishScriberStroke(lineSpec.recommendedTool, lineSpec.id);
          this.audioManager.playScriberScratch();
        });
      }

      // --- OP 04 ---
      else if (id === 'wb04_t1_seat_anvil') {
        this.once('op04_seat', () => {
          this.workpieceManager.op03.markTransferredToWb04();
          this.workpieceManager.op04.recordWorkpiecePlacedOnSupport({
            localPos: { x: 0, y: 0.04, z: 0 },
            rotYDeg: 0,
            onSupport: true,
          });
          const expected = this.workpieceManager.op01.getSnapshot().referenceEdge ?? 'front';
          this.workpieceManager.op04.confirmDatumAndStability(expected, expected);
          this.audioManager.playToolPlace('steel');
        });
      } else if (id === 'wb04_t2_perp_angular') {
        if (p > 0.2) {
          this.once('op04_p1', () => {
            const spec = REQUIRED_PERP_LINES[0];
            this.workpieceManager.op04.setTrySquareState({
              seatedAgainstDatum: true,
              bladeAligned: true,
              offsetXMm: spec.xMm,
            });
            this.workpieceManager.op04.beginPerpStroke(mmToNorm({ xMm: spec.xMm, yMm: spec.yStartMm }));
            this.workpieceManager.op04.appendLiveStroke(mmToNorm({ xMm: spec.xMm, yMm: spec.yEndMm }));
            this.workpieceManager.op04.finishPerpStroke('perp_line_1');
            this.audioManager.playScriberScratch();
          });
        }
        if (p > 0.5) {
          this.once('op04_p2', () => {
            const spec = REQUIRED_PERP_LINES[1];
            this.workpieceManager.op04.setTrySquareState({
              seatedAgainstDatum: true,
              bladeAligned: true,
              offsetXMm: spec.xMm,
            });
            this.workpieceManager.op04.beginPerpStroke(mmToNorm({ xMm: spec.xMm, yMm: spec.yStartMm }));
            this.workpieceManager.op04.appendLiveStroke(mmToNorm({ xMm: spec.xMm, yMm: spec.yEndMm }));
            this.workpieceManager.op04.finishPerpStroke('perp_line_2');
            this.audioManager.playScriberScratch();
          });
        }
        if (p > 0.78) {
          this.once('op04_ang', () => {
            const ang = REQUIRED_ANGULAR_LINE;
            driveMech('wb04_bevel_protractor', ang.angleDeg, true);
            this.workpieceManager.op04.setProtractor({
              angleDeg: ang.angleDeg,
              locked: true,
              seatedAgainstDatum: true,
            });
            const rad = (ang.angleDeg * Math.PI) / 180;
            const endPt = {
              xMm: ang.origin.xMm + Math.cos(rad) * ang.lengthMm,
              yMm: ang.origin.yMm - Math.sin(rad) * ang.lengthMm,
            };
            this.workpieceManager.op04.beginAngularStroke(mmToNorm(ang.origin));
            this.workpieceManager.op04.appendLiveStroke(mmToNorm(endPt));
            this.workpieceManager.op04.finishAngularStroke();
            this.audioManager.playScriberScratch();
          });
        }
      } else if (id === 'wb04_t3_divider_arcs') {
        if (p > 0.35) {
          this.once('op04_c1', () => {
            const feat = REQUIRED_CIRCULAR_FEATURES[0];
            driveMech('wb04_divider', feat.radiusMm, true);
            this.workpieceManager.op04.setDivider({
              activeFeatureId: 'circle_1',
              radiusMm: feat.radiusMm,
              pivotMm: feat.centre,
              pivotPlaced: true,
            });
            this.workpieceManager.op04.beginDividerSweep(0);
            for (let deg = 30; deg <= 360; deg += 30) {
              this.workpieceManager.op04.stepDividerSweep(deg);
            }
            this.workpieceManager.op04.finishDividerSweep();
            this.audioManager.playScriberScratch();
          });
        }
        if (p > 0.75) {
          this.once('op04_a1', () => {
            const feat = REQUIRED_CIRCULAR_FEATURES[1];
            driveMech('wb04_divider', feat.radiusMm, true);
            this.workpieceManager.op04.setDivider({
              activeFeatureId: 'arc_1',
              radiusMm: feat.radiusMm,
              pivotMm: feat.centre,
              pivotPlaced: true,
            });
            this.workpieceManager.op04.beginDividerSweep(-90);
            for (let deg = -60; deg <= 90; deg += 30) {
              this.workpieceManager.op04.stepDividerSweep(deg);
            }
            this.workpieceManager.op04.finishDividerSweep();
            this.audioManager.playScriberScratch();
          });
        }
      } else if (id === 'wb04_t4_centre_punch') {
        const idx = Math.min(2, Math.floor(p * 3));
        const cp = REQUIRED_CENTRE_POINTS[idx];
        const subU = p * 3 - idx;
        if (subU >= 0.7) {
          this.once(`op04_punch_${cp.id}`, () => {
            this.workpieceManager.op04.setCentrePunchPosition({
              selectedCentreId: cp.id,
              xMm: cp.coord.xMm,
              yMm: cp.coord.yMm,
              inContact: true,
              tiltDeg: 0,
            });
            this.workpieceManager.op04.performHammerStrike({
              hammerVelocity: 0.88,
              hitPunchHead: true,
            });
            this.audioManager.playHammerStrike(true);
          });
        }
      }

      // --- OP 05 ---
      else if (id === 'wb05_t1_dimensional') {
        this.once('op05_setup', () => {
          this.workpieceManager.op04.markTransferredToWb05();
          this.workpieceManager.op05.markTransferredToWb05();
          this.workpieceManager.op05.confirmSetup();
          this.workpieceManager.op05.setSteelRuleAlign({
            edgeContact: true,
            zeroOffsetMm: 0,
            tiltDeg: 0,
          });
          this.workpieceManager.op05.setVernierJawAlign({
            activeFeature: 'length',
            fixedJawOffsetMm: 0,
            movableJawPosMm: WB05_SPEC_NOMINALS.lengthMm,
            locked: true,
          });
        });
        if (p > 0.5) {
          this.once('op05_dim_log', () => {
            this.workpieceManager.op05.recordDimensionalCheck({
              ruleLengthMm: WB05_SPEC_NOMINALS.lengthMm,
              ruleWidthMm: WB05_SPEC_NOMINALS.widthMm,
              vernierLengthMm: WB05_SPEC_NOMINALS.lengthMm,
              vernierWidthMm: WB05_SPEC_NOMINALS.widthMm,
              vernierThicknessMm: WB05_SPEC_NOMINALS.thicknessMm,
            });
            this.workpieceManager.op05.setOutsideCaliper({ openingMm: WB05_SPEC_NOMINALS.lengthMm, activeFeature: 'length' });
            this.workpieceManager.op05.recordOutsideCaliperCheck('length');
            this.workpieceManager.op05.setOutsideCaliper({ openingMm: WB05_SPEC_NOMINALS.widthMm, activeFeature: 'width' });
            this.workpieceManager.op05.recordOutsideCaliperCheck('width');
            this.workpieceManager.op05.setOutsideCaliper({ openingMm: WB05_SPEC_NOMINALS.thicknessMm, activeFeature: 'thickness' });
            this.workpieceManager.op05.recordOutsideCaliperCheck('thickness');
            this.audioManager.playLockClick(true);
          });
        }
      } else if (id === 'wb05_t2_geom_verify') {
        this.once('op05_geom_log', () => {
          const op04Snap = this.workpieceManager.getOp04Snapshot();
          this.workpieceManager.op05.setTrySquareCheck({
            seatedAgainstDatum: true,
            offsetXMm: 22,
            bladeAngleDeg: 90.0,
          });
          this.workpieceManager.op05.recordTrySquareVerification('perp_line_1', op04Snap);
          this.workpieceManager.op05.setTrySquareCheck({
            seatedAgainstDatum: true,
            offsetXMm: 78,
            bladeAngleDeg: 90.0,
          });
          this.workpieceManager.op05.recordTrySquareVerification('perp_line_2', op04Snap);
          this.workpieceManager.op05.setProtractorCheck({
            seatedAgainstDatum: true,
            pivotOffsetMm: 0,
            bladeAngleDeg: 45.0,
          });
          this.workpieceManager.op05.recordProtractorVerification(op04Snap);
          this.audioManager.playInspectClick();
        });
      } else if (id === 'wb05_t3_loupe_inspect') {
        const op04Snap = this.workpieceManager.getOp04Snapshot();
        this.workpieceManager.op05.moveMagnifierLoupe(20 + p * 60, 20 + Math.sin(p * Math.PI) * 20, op04Snap);
        if (p > 0.4) {
          this.once('op05_loupe_lines', () => {
            this.workpieceManager.op05.recordMagnifierLineVerdict('op03_base_8', 'pass');
            this.workpieceManager.op05.recordMagnifierLineVerdict('op03_line_25', 'pass');
            this.workpieceManager.op05.recordMagnifierLineVerdict('op03_line_45', 'pass');
            this.workpieceManager.op05.recordMagnifierLineVerdict('op04_perp_22', 'pass');
            this.workpieceManager.op05.recordMagnifierLineVerdict('op04_perp_78', 'pass');
            this.workpieceManager.op05.recordMagnifierLineVerdict('op04_angle_45', 'pass');
          });
        }
        if (p > 0.75) {
          this.once('op05_loupe_punch', () => {
            this.workpieceManager.op05.recordMagnifierPunchVerdict('centre_c1', 'pass', op04Snap);
            this.workpieceManager.op05.recordMagnifierPunchVerdict('centre_c2', 'pass', op04Snap);
            this.workpieceManager.op05.recordMagnifierPunchVerdict('centre_c3', 'pass', op04Snap);
            this.audioManager.playInspectClick();
          });
        }
      } else if (id === 'wb05_t4_final_signoff') {
        this.once('op05_signoff', () => {
          const o1 = this.workpieceManager.getOp01Snapshot();
          const o2 = this.workpieceManager.getOp02Snapshot();
          const o3 = this.workpieceManager.getOp03Snapshot();
          const o4 = this.workpieceManager.getOp04Snapshot();
          for (const check of FINAL_INSPECTION_CHECKS) {
            this.workpieceManager.op05.toggleCheckVerified(check.id, o1, o2, o3, o4);
          }
          this.workpieceManager.op05.signOffReport(o1, o2, o3, o4);
          this.audioManager.playLockClick(true);
        });
      }
    }

    if (ev.phaseId === 'validate') {
      this.once(`val_${id}`, () => {
        if (id === 'wb01_t5_verify_datum') {
          this.workpieceManager.op01.selectReferenceEdge('front');
        } else if (id === 'wb02_t1_steel_rule') {
          this.workpieceManager.op02.submitMeasurement({
            instrument: 'steel_rule',
            feature: 'length',
            actualDisplacementMm: getTrueDimensionMm('length'),
            enteredReadingMm: getTrueDimensionMm('length'),
            requireTransfer: true,
          });
          this.workpieceManager.op02.submitMeasurement({
            instrument: 'steel_rule',
            feature: 'width',
            actualDisplacementMm: getTrueDimensionMm('width'),
            enteredReadingMm: getTrueDimensionMm('width'),
            requireTransfer: true,
          });
        } else if (id === 'wb02_t2_vernier_caliper') {
          this.workpieceManager.op02.setVernierLocked(true);
          this.workpieceManager.op02.submitMeasurement({
            instrument: 'vernier_caliper',
            feature: 'length',
            actualDisplacementMm: getTrueDimensionMm('length'),
            enteredReadingMm: getTrueDimensionMm('length'),
            requireTransfer: true,
          });
          this.workpieceManager.op02.submitMeasurement({
            instrument: 'vernier_caliper',
            feature: 'width',
            actualDisplacementMm: getTrueDimensionMm('width'),
            enteredReadingMm: getTrueDimensionMm('width'),
            requireTransfer: true,
          });
        } else if (id === 'wb02_t3_outside_micrometer') {
          const t = getTrueDimensionMm('thickness');
          this.workpieceManager.op02.engageMicrometerRatchet(t, 'thickness');
          this.workpieceManager.op02.submitMeasurement({
            instrument: 'outside_micrometer',
            feature: 'thickness',
            actualDisplacementMm: t,
            enteredReadingMm: t,
            requireTransfer: true,
          });
        } else if (id === 'wb02_t4_inside_gauge') {
          const slot = getTrueDimensionMm('internal_slot');
          this.workpieceManager.op02.submitMeasurement({
            instrument: 'inside_caliper',
            feature: 'internal_slot',
            actualDisplacementMm: slot,
            enteredReadingMm: slot,
            requireTransfer: true,
          });
        } else if (id === 'wb02_t5_depth_micrometer') {
          const depth = getTrueDimensionMm('pocket_depth');
          this.workpieceManager.op02.setDepthBaseAligned(true);
          this.workpieceManager.op02.submitMeasurement({
            instrument: 'depth_micrometer',
            feature: 'pocket_depth',
            actualDisplacementMm: depth,
            enteredReadingMm: depth,
            requireTransfer: true,
          });
        } else if (id === 'wb03_t1_clean_plate') {
          this.workpieceManager.op03.confirmWorkpieceStability();
        } else if (id === 'wb03_t2_apply_dye') {
          for (let i = 0; i < 40; i++) {
            this.workpieceManager.op03.advanceDyeDrying(0.2);
          }
        }
        this.onSyncSurface();
      });
    }
  }

  private validateFinishedTask(spec: AutoTaskSpec): { passed: boolean; message: string } {
    const id = spec.id;
    const o1 = this.workpieceManager.getOp01Snapshot();
    const o2 = this.workpieceManager.getOp02Snapshot();
    const o3 = this.workpieceManager.getOp03Snapshot();
    const o4 = this.workpieceManager.getOp04Snapshot();
    const o5 = this.workpieceManager.getOp05Snapshot();

    if (id === 'wb01_t1_identify_inspect') {
      const ok = o1.identifiedCorrectly && o1.inspectedRegions.length >= 7;
      return { passed: ok, message: ok ? 'Canonical blank confirmed & 7/7 regions inspected.' : 'Initial inspection incomplete.' };
    }
    if (id === 'wb01_t2_clean_surface') {
      const ok = o1.brushProgress >= 100 && o1.clothProgress >= 100;
      return { passed: ok, message: ok ? `Cleanliness 100% (Brush ${o1.brushProgress}%, Cloth ${o1.clothProgress}%).` : `Incomplete cleaning (${o1.brushProgress}%/${o1.clothProgress}%).` };
    }
    if (id === 'wb01_t3_clamp_vice') {
      const ok = o1.workpieceSeatedInVice && o1.clamped && o1.stabilityChecked;
      return { passed: ok, message: ok ? 'Workpiece seated, clamped & stability verified.' : 'Vice clamping verification incomplete.' };
    }
    if (id === 'wb01_t4_deburr_edges') {
      const ok = o1.edges.front.burrStatus === 'smooth' && o1.edges.right.burrStatus === 'smooth';
      return { passed: ok, message: ok ? 'Front & right edges smoothly deburred.' : 'Burrs remain on edges.' };
    }
    if (id === 'wb01_t5_verify_datum') {
      const ok = o1.preparationComplete;
      return { passed: ok, message: ok ? `Datum edge (${o1.referenceEdge ?? 'front'}) confirmed. OP 01 complete!` : 'OP 01 datum validation pending.' };
    }
    if (id === 'wb02_t1_steel_rule') return { passed: o2.steelRuleComplete, message: o2.steelRuleComplete ? 'Steel Rule readings logged in LAB-02.' : 'Steel Rule log pending.' };
    if (id === 'wb02_t2_vernier_caliper') return { passed: o2.vernierComplete, message: o2.vernierComplete ? 'Vernier Caliper 0.02 mm readings verified.' : 'Vernier readings incomplete.' };
    if (id === 'wb02_t3_outside_micrometer') return { passed: o2.micrometerComplete, message: o2.micrometerComplete ? 'Outside Micrometer 8.00 mm thickness verified.' : 'Micrometer reading pending.' };
    if (id === 'wb02_t4_inside_gauge') return { passed: o2.internalComplete, message: o2.internalComplete ? 'Internal slot width verified.' : 'Slot measurement incomplete.' };
    if (id === 'wb02_t5_depth_micrometer') return { passed: o2.depthComplete, message: o2.depthComplete ? 'Pocket depth verified. OP 02 complete!' : 'Depth reading pending.' };
    if (id === 'wb03_t1_clean_plate') return { passed: o3.workpieceStability === 'verified' && o3.surfacePlateCleanliness >= 80, message: 'Surface plate clean & workpiece seated.' };
    if (id === 'wb03_t2_apply_dye') return { passed: o3.markingMediumReady, message: o3.markingMediumReady ? `Prussian blue matte dry (${o3.markingMediumCoverage}%).` : 'Dye coat drying incomplete.' };
    if (id === 'wb03_t3_confirm_datum') return { passed: o3.datumConfirmed, message: o3.datumConfirmed ? 'Datum edge confirmed matching OP 01.' : 'Datum not confirmed.' };
    if (id === 'wb03_t4_scribe_lines') return { passed: o3.surfaceMarkingComplete, message: o3.surfaceMarkingComplete ? 'All 3 layout lines scribed within tolerance!' : `Lines ${o3.markingAccuracy.completedCount}/3 completed.` };
    if (id === 'wb04_t1_seat_anvil') return { passed: o4.transferredToWb04 && o4.datumAlignment.aligned, message: 'Workpiece firmly seated on WB-04 anvil support.' };
    if (id === 'wb04_t2_perp_angular') return { passed: o4.layoutAccuracy.perpDone >= 2 && o4.layoutAccuracy.angleDone >= 1, message: 'Perpendicular (X=22, X=78) and 45° lines verified.' };
    if (id === 'wb04_t3_divider_arcs') return { passed: o4.layoutAccuracy.circularDone >= 2, message: 'Circle R14 & Arc R10 scribed cleanly.' };
    if (id === 'wb04_t4_centre_punch') return { passed: o4.layoutAccuracy.punchDone >= 3, message: 'All 3 centre punch marks (C1–C3) indented!' };
    if (id === 'wb05_t1_dimensional') return { passed: o5.dimensionalChecks.verified && o5.outsideCaliper.verified, message: 'Dimensional & outside caliper tolerances passed.' };
    if (id === 'wb05_t2_geom_verify') return { passed: o5.trySquareCheck.verified && o5.protractorCheck.verified, message: '90° squareness & 45° angle checks passed.' };
    if (id === 'wb05_t3_loupe_inspect') return { passed: o5.magnifierInspection.verified, message: '3.5× loupe visual review logged for all marks.' };
    if (id === 'wb05_t4_final_signoff') return { passed: o5.studentSignOff && o5.overallPassed, message: o5.overallPassed ? 'LAB-05 Final Report certified PASS!' : `LAB-05 score: ${o5.totalScorePct.toFixed(1)}%` };
    return { passed: true, message: spec.expectedResult };
  }

  public update(dtSec: number): void {
    this.simTimeSec += dtSec;
    const isManual = this.tasks.getMode() === 'manual';
    const ev = this.tasks.tick(dtSec) ?? (this.tasks.getSnapshot().active ? this.tasks.getCurrentStepEvent() : null);
    if (!ev) return;

    // 0. Apply live user workpiece rotation / jaw override
    this.applyWorkpieceAndJawManipulation(ev.spec);
    // 1. Move real 3D tool mesh using exact Box3 contact alignment!
    this.driveToolObjectForEvent(ev);
    // 2. Project exact 3D tool handle world pos into camera-local coords so hands physically hold it!
    this.driveHandsForEvent(ev);
    // 3. Apply live progressive workpiece/mechanical state mutations only during Auto playback
    if (!isManual && !this.tasks.getSnapshot().active?.paused) {
      this.applyRealWorkpieceMutations(ev);
    }

    if (ev.finished) {
      const item: RegisteredInteractable | undefined = this.activeToolId
        ? this.objectManager.getItem(this.activeToolId)
        : undefined;
      if (item && this.rollback) {
        const saved = this.rollback.toolStates.find((t) => t.id === item.metadata.id);
        if (saved) {
          saved.parent.add(item.rootObject);
          item.rootObject.position.copy(saved.pos);
          item.rootObject.quaternion.copy(saved.quat);
        }
      }
      const res = this.validateFinishedTask(ev.spec);
      this.tasks.finalizeActiveTask(res.passed, res.message);
      this.hands.clearExternalPoseOverride();
      this.rollback = null;
      this.activeToolId = null;
      this.onSyncSurface();
      if (res.passed) this.audioManager.playLockClick(true);
      else this.audioManager.playMetalContact();
    }
  }
}
