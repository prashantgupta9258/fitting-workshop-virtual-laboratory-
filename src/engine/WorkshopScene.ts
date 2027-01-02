import * as THREE from 'three';
import { WorkpieceEdgeId } from '../config/operation01Config';
import {
  MeasurementFeatureId,
  MeasurementInstrumentId,
} from '../config/operation02Config';
import { MarkingLineId, MarkingPoint } from '../config/operation03Config';
import { CentrePointId } from '../config/operation04Config';
import { InspectionCheckId, InspectionStageId } from '../config/operation05Config';
import { MarkingInspectId, Op05Snapshot, OutsideCaliperFeature } from '../simulation/FinalInspectionState';
import { Op04Snapshot } from '../simulation/GeometricalLayoutState';
import { Op02Snapshot } from '../simulation/MeasurementPracticalState';
import { SimulationState } from '../simulation/SimulationState';
import { Op03Snapshot } from '../simulation/SurfaceMarkingState';
import {
  VirtualInstructorSnapshot,
  VirtualInstructorState,
} from '../simulation/VirtualInstructorState';
import {
  AutoTaskExecutionState,
  AutoTaskSnapshot,
  AutoTaskViewItem,
  ManualManipulationParams,
  TaskCameraMode,
  TaskManipulationMode,
} from '../simulation/AutoTaskExecutionState';
import { Op01Snapshot } from '../simulation/WorkpiecePreparationState';
import { PracticalOpId } from '../config/instructorStagesConfig';
import { WORKBENCH_STATIONS } from '../config/workshopConfig';
import { StationId, WorkshopSettings } from '../types/workshop';
import { AudioManager } from './AudioManager';
import { AutoTaskAnimator } from './AutoTaskAnimator';
import { CameraController } from './CameraController';
import { loadAndApplyGLBTools } from './GLBToolEnhancer';
import { InputManager } from './InputManager';
import { InteractionManager } from './InteractionManager';
import { createMaterialLibrary, WorkshopMaterials } from './MaterialLibrary';
import { ObjectManager } from './ObjectManager';
import { createProceduralTextures, TextureBundle } from './ProceduralTextures';
import { PlayerController } from './PlayerController';
import { VisualGuidance3D } from './VisualGuidance3D';
import { WorkbenchManager } from './WorkbenchManager';
import { buildWorkshopEnvironment, WorkshopEnvironmentHandle } from './WorkshopEnvironment';
import { setupWorkshopLighting, WorkshopLightingRig } from './WorkshopLighting';
import { WorkshopParticles } from './WorkshopParticles';
import { WorkshopMan } from './WorkshopMan';

export interface ManPromptState {
  visible: boolean;
  screenX: number;
  screenY: number;
  distance: number;
}
import { WorkpieceManager } from './WorkpieceManager';

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class WorkshopScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private isSoftwareGl: boolean;

  private textures: TextureBundle;
  private materials: WorkshopMaterials;
  private lighting: WorkshopLightingRig;
  private environment: WorkshopEnvironmentHandle;
  private objectManager: ObjectManager;
  private workpieceManager: WorkpieceManager;
  private workbenchManager: WorkbenchManager;
  private cameraController: CameraController;
  private playerController: PlayerController;
  private inputManager: InputManager;
  private interactionManager: InteractionManager;
  private audioManager: AudioManager;
  public readonly virtualInstructor = new VirtualInstructorState(true);
  public readonly autoTasks = new AutoTaskExecutionState(true);
  private autoTaskAnimator: AutoTaskAnimator;
  private visualGuidance: VisualGuidance3D;
  private particles: WorkshopParticles;
  private workshopMan: WorkshopMan;
  private manPromptWorld = new THREE.Vector3();
  private manPromptBase = new THREE.Vector3();
  private manPromptLast: ManPromptState = { visible: false, screenX: 0, screenY: 0, distance: 99 };
  private manPromptListeners = new Set<(state: ManPromptState) => void>();
  private cancelGLBLoad: () => void = () => {};
  private multiCamEnabled = false;
  private topCam = new THREE.PerspectiveCamera(36, 321 / 183, 0.04, 20);
  private frontCam = new THREE.PerspectiveCamera(36, 321 / 183, 0.04, 20);
  private sideCam = new THREE.PerspectiveCamera(36, 321 / 183, 0.04, 20);
  private pipTarget = new THREE.Vector3();
  private pipDesired = new THREE.Vector3();
  private pipHandPos = new THREE.Vector3();
  private fpTaskFocus = new THREE.Vector3();
  private pipBox = new THREE.Box3();
  private pipLastStationId: StationId | null = null;
  private pipInitialized = false;
  private sizeScratch = new THREE.Vector2();
  private fpsEl: HTMLDivElement | null = null;
  private fpsAccumSec = 0;
  private fpsFrames = 0;
  private smoothFocusTarget: {
    pos: { x: number; z: number };
    yaw: number;
    pitch: number;
  } | null = null;

  private resizeObserver: ResizeObserver;
  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private unsubOp01Surface: () => void;
  private unsubOp02Instructor: () => void;
  private unsubOp03Surface: () => void;
  private unsubOp04Surface: () => void;
  private unsubOp05Instructor: () => void;

  constructor(
    container: HTMLElement,
    private simState: SimulationState,
  ) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth || window.innerWidth, 1);
    const height = Math.max(container.clientHeight || window.innerHeight, 1);

    const isTouch =
      typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    void isTouch;
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    // Cap pixel ratio to 1.0 across all screens to keep GPU frame time <6.6ms (150+ FPS target)
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Static workshop sun/walls: bake shadow map once instead of re-rendering every frame!
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.dataset.testid = 'workshop-canvas';
    container.appendChild(canvas);

    // Lightweight zero-React-render live FPS badge (bottom-left corner)
    const fpsBadge = document.createElement('div');
    fpsBadge.textContent = '-- FPS';
    fpsBadge.style.cssText =
      'position:absolute;left:10px;bottom:8px;z-index:25;pointer-events:none;font:600 10px/1 monospace;color:#fef3c7;background:rgba(16,14,12,0.72);border:1px solid rgba(229,169,24,0.45);border-radius:4px;padding:3px 6px;letter-spacing:0.06em;';
    container.appendChild(fpsBadge);
    this.fpsEl = fpsBadge;

    this.scene = new THREE.Scene();

    const maxAniso = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 4);
    this.textures = createProceduralTextures(maxAniso);
    this.materials = createMaterialLibrary(this.textures, this.isSoftwareGl);
    this.lighting = setupWorkshopLighting(this.scene, this.renderer, this.isSoftwareGl, this.textures);
    this.particles = new WorkshopParticles(this.textures.softMoteTexture);
    this.scene.add(this.particles.object);

    this.environment = buildWorkshopEnvironment(this.materials, maxAniso);
    // Freeze static room/wall/ceiling/fixture matrices once to eliminate per-frame CPU traversal
    this.environment.group.updateMatrixWorld(true);
    this.environment.group.traverse((obj) => {
      obj.matrixAutoUpdate = false;
    });
    this.scene.add(this.environment.group);

    // Lightweight standing workshop technician beside Workbench 01 for the revive-style Perform prompt
    this.workshopMan = new WorkshopMan({ x: -2.8, y: 0, z: 5.45 }, Math.PI * 0.35);
    this.scene.add(this.workshopMan.group);

    this.objectManager = new ObjectManager(this.simState);
    this.workpieceManager = new WorkpieceManager();
    this.workbenchManager = new WorkbenchManager(
      this.materials,
      this.objectManager,
      this.workpieceManager,
      maxAniso,
    );
    this.scene.add(this.workbenchManager.getGroup());

    // Asynchronously swap in user's uploaded GLB 3D tool models (wire brush & steel rule)
    this.cancelGLBLoad = loadAndApplyGLBTools((id) => this.objectManager.getItem(id)?.rootObject);

    const settings = this.simState.getSettings();
    this.cameraController = new CameraController(width / height, settings.fov, this.materials);
    this.cameraController.setEyeHeight(settings.eyeHeight);
    this.scene.add(this.cameraController.camera);

    this.playerController = new PlayerController();
    this.audioManager = new AudioManager();
    this.audioManager.setMuted(settings.audioMuted);

    this.inputManager = new InputManager(
      canvas,
      () => this.simState.getMode() === 'playing',
      (locked) => this.simState.setPointerLocked(locked),
      (platform) => this.simState.setPlatform(platform),
    );

    this.interactionManager = new InteractionManager(
      this.cameraController.camera,
      this.objectManager,
      this.simState,
      this.audioManager,
      this.cameraController.hands,
      this.workpieceManager,
      this.virtualInstructor,
      this.particles,
      (amount) => this.cameraController.triggerShake(amount),
    );

    this.visualGuidance = new VisualGuidance3D();
    this.scene.add(this.visualGuidance.group);

    const syncCanvas = () => {
      this.workbenchManager.syncWorkpieceSurface(
        this.workpieceManager.getOp01Snapshot(),
        this.workpieceManager.getOp03Snapshot(),
        this.workpieceManager.getOp04Snapshot(),
      );
      this.syncInstructor();
    };
    const syncInstructorOnly = () => this.syncInstructor();
    this.autoTaskAnimator = new AutoTaskAnimator(
      this.autoTasks,
      this.objectManager,
      this.workpieceManager,
      this.cameraController.hands,
      this.audioManager,
      this.cameraController.camera,
      syncCanvas,
      (stationId) => this.focusWorkbench(stationId),
      this.particles,
      (amount) => this.cameraController.triggerShake(amount),
    );
    this.unsubOp01Surface = this.workpieceManager.op01.subscribe(syncCanvas);
    this.unsubOp02Instructor = this.workpieceManager.op02.subscribe(syncInstructorOnly);
    this.unsubOp03Surface = this.workpieceManager.op03.subscribe(syncCanvas);
    this.unsubOp04Surface = this.workpieceManager.op04.subscribe(syncCanvas);
    this.unsubOp05Instructor = this.workpieceManager.op05.subscribe(syncInstructorOnly);
    this.syncInstructor();

    // Direct single-pass ACESFilmic WebGL rendering (no EffectComposer overhead) for peak 150+ FPS!
    this.renderer.shadowMap.needsUpdate = true;

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 1);
        const h = Math.max(entry.contentRect.height, 1);
        this.cameraController.setAspect(w / h);
        this.renderer.setSize(w, h);
      }
    });
    this.resizeObserver.observe(this.container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraController.camera);
    }

    this.lastTimestamp = performance.now();
    this.startLoop();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = (now?: number) => {
      if (this.disposed) return;
      const currentNow = typeof now === 'number' ? now : performance.now();
      const rawDt = (currentNow - this.lastTimestamp) / 1000;
      this.lastTimestamp = currentNow;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.stepSimulation(dt, currentNow);
      this.renderFrame();

      this.fpsAccumSec += rawDt > 0 ? Math.min(rawDt, 0.25) : 0.016;
      this.fpsFrames += 1;
      if (this.fpsAccumSec >= 0.45) {
        const fps = Math.round(this.fpsFrames / this.fpsAccumSec);
        if (this.fpsEl) this.fpsEl.textContent = `${fps} FPS`;
        this.fpsAccumSec = 0;
        this.fpsFrames = 0;
      }

      if (this.isSoftwareGl) {
        this.afterDraw(() => tick());
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(() => tick(), 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private stepSimulation(dt: number, nowMs: number): void {
    const mode = this.simState.getMode();
    this.environment.update(dt);
    this.lighting.updateAtmosphere(dt);
    this.particles.update(dt);
    this.workpieceManager.op03.advanceDyeDrying(dt);

    // Handle Escape / P cleanly: ESC exits close inspection first before pausing
    if (this.inputManager.consumeJustPressed('Escape')) {
      if (mode === 'playing') {
        if (this.interactionManager.exitCloseInspection()) {
          return;
        }
        this.pausePractical();
        return;
      } else if (mode === 'paused') {
        this.resumePractical();
        return;
      }
    }
    if (this.inputManager.consumeJustPressed('KeyP')) {
      if (mode === 'playing') {
        this.pausePractical();
        return;
      } else if (mode === 'paused') {
        this.resumePractical();
        return;
      }
    }

    if (mode === 'title' || mode === 'exited') {
      this.visualGuidance.group.visible = false;
      this.cameraController.updateTitleTour(dt);
      return;
    }

    if (mode === 'paused') {
      return;
    }

    // Advance any active automatic 3D practical task timeline & animations
    this.autoTaskAnimator.update(dt);
    this.workshopMan.update(dt);
    this.updateManPrompt();
    const autoControlling = this.autoTaskAnimator.isControllingHands();

    // Active First-Person Playing Mode
    const settings = this.simState.getSettings();
    const playSnap = this.simState.getSnapshot();
    const isInspecting = playSnap.isCloseInspecting;
    // Hide hands during 3D tool close-inspection OR in top/side/closeup contact views
    const camMode = autoControlling ? this.autoTasks.getCameraMode() : 'follow';
    const hideHandsForView = camMode === 'top' || camMode === 'side' || camMode === 'closeup';
    const hideHandsForInspect = isInspecting || Boolean(playSnap.inspectingObjectId) || hideHandsForView;
    this.cameraController.hands.setHandMeshesVisible(!hideHandsForInspect);
    const { dx, dy } = this.inputManager.consumeLookDelta();
    const isWorkingTool = autoControlling
      ? false
      : this.interactionManager.handleToolWorkMotion(
          dx,
          dy,
          this.inputManager.isPrimaryHeld(),
          dt,
          nowMs,
        );
    // Make hands semi-transparent (see-through) during tasks so work is visible through them.
    this.cameraController.hands.setTranslucent(
      autoControlling || (isWorkingTool && !isInspecting),
      0.36,
    );
    if (!autoControlling && (dx !== 0 || dy !== 0)) {
      if (isInspecting) {
        this.interactionManager.handleInspectOrbitDelta(dx, dy);
      } else if (isWorkingTool) {
        // Gentle damped look while physically scrubbing/filing across the workpiece
        this.cameraController.addLookInput(dx * 0.25, dy * 0.25, settings.mouseSensitivity);
      } else {
        this.cameraController.addLookInput(dx, dy, settings.mouseSensitivity);
      }
    }

    const intent = this.inputManager.getMovementIntent();
    if (
      this.smoothFocusTarget &&
      !autoControlling &&
      (Math.abs(intent.forward) > 0.05 || Math.abs(intent.right) > 0.05)
    ) {
      this.smoothFocusTarget = null;
    }

    if (this.smoothFocusTarget) {
      const curr = this.playerController.getPosition();
      const nx = THREE.MathUtils.damp(curr.x, this.smoothFocusTarget.pos.x, 7.5, dt);
      const nz = THREE.MathUtils.damp(curr.z, this.smoothFocusTarget.pos.z, 7.5, dt);
      this.playerController.setPosition({ x: nx, y: 0, z: nz });
      this.cameraController.setTargetOrientation(
        this.smoothFocusTarget.yaw,
        this.smoothFocusTarget.pitch,
      );
      if (Math.hypot(nx - this.smoothFocusTarget.pos.x, nz - this.smoothFocusTarget.pos.z) < 0.025) {
        this.smoothFocusTarget = null;
      }
    } else if (autoControlling && this.autoTaskAnimator.getActiveFocusPoint(this.fpTaskFocus)) {
      const taskCamMode = this.autoTasks.getCameraMode();
      if (taskCamMode !== 'free') {
        const playerPos = this.playerController.getPosition();
        const taskStationId = this.autoTaskAnimator.getActiveStationId();
        if (taskStationId) {
          const st = WORKBENCH_STATIONS.find((w) => w.id === taskStationId);
          if (st) {
            const isLeftBay = st.center.x < 0;
            const sideSign = isLeftBay ? 1 : -1;
            let idealStandX = st.center.x + sideSign * 1.58;
            let idealStandZ = THREE.MathUtils.clamp(
              this.fpTaskFocus.z,
              st.center.z - st.benchDimensions.width * 0.28,
              st.center.z + st.benchDimensions.width * 0.28,
            );
            if (taskCamMode === 'closeup') {
              idealStandX = this.fpTaskFocus.x + sideSign * 0.72;
              idealStandZ = this.fpTaskFocus.z + 0.14;
            } else if (taskCamMode === 'top') {
              idealStandX = this.fpTaskFocus.x + sideSign * 0.48;
              idealStandZ = this.fpTaskFocus.z;
            } else if (taskCamMode === 'side') {
              idealStandX = this.fpTaskFocus.x + sideSign * 0.62;
              idealStandZ = this.fpTaskFocus.z + 0.56;
            }
            const nx = THREE.MathUtils.damp(playerPos.x, idealStandX, 5.2, dt);
            const nz = THREE.MathUtils.damp(playerPos.z, idealStandZ, 5.2, dt);
            this.playerController.setPosition({ x: nx, y: 0, z: nz });
          }
        }

        const eyePos = this.cameraController.camera.position;
        const toX = this.fpTaskFocus.x - eyePos.x;
        const toY = this.fpTaskFocus.y - eyePos.y;
        const toZ = this.fpTaskFocus.z - eyePos.z;
        const horizDist = Math.max(0.15, Math.hypot(toX, toZ));
        const desiredYaw = Math.atan2(-toX, -toZ);
        const desiredPitch =
          taskCamMode === 'top'
            ? THREE.MathUtils.clamp(Math.atan2(toY, horizDist), -1.18, -0.78)
            : THREE.MathUtils.clamp(Math.atan2(toY, horizDist), -0.92, -0.05);

        const currYaw = this.cameraController.getYaw();
        let deltaYaw = desiredYaw - currYaw;
        while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
        while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
        const nextYaw = currYaw + deltaYaw * Math.min(1, dt * 6.5);
        const currPitch = this.cameraController.getPitch();
        const nextPitch = THREE.MathUtils.damp(currPitch, desiredPitch, 6.5, dt);
        this.cameraController.setTargetOrientation(nextYaw, nextPitch);
      }
    }

    const freeCamDuringTask = autoControlling && this.autoTasks.getCameraMode() === 'free';
    const moveResult = this.playerController.update(
      isInspecting || (autoControlling && !freeCamDuringTask)
        ? { forward: 0, right: 0, sprint: false }
        : intent,
      this.cameraController.getYaw(),
      dt,
    );

    if (moveResult.footstepTriggered) {
      this.audioManager.playFootstep();
    }

    const taskStationIdForHud = autoControlling ? this.autoTaskAnimator.getActiveStationId() : null;
    this.simState.setActiveStation(
      taskStationIdForHud ?? (moveResult.nearbyStation ? moveResult.nearbyStation.id : null),
    );

    this.cameraController.updateFirstPerson(
      this.playerController.getPosition(),
      moveResult.distanceMoved,
      dt,
      isInspecting,
      this.interactionManager.getWallPullbackM(),
      hideHandsForInspect,
    );

    if (!autoControlling) {
      this.interactionManager.update(nowMs, dt);
    }

    if (this.inputManager.consumeJustPressed('KeyE') && !autoControlling) {
      this.interactionManager.handleInteract();
    }
    if (this.inputManager.consumeJustPressed('KeyI') && !autoControlling) {
      this.interactionManager.handleToggleCloseInspect();
    }
    if (this.inputManager.consumeJustPressed('KeyL') && !autoControlling) {
      this.interactionManager.handleLockToggle();
    }
    if (this.inputManager.consumeJustPressed('KeyR') && !autoControlling) {
      this.interactionManager.handleRotateHeldObject();
    }
    if (this.inputManager.consumeJustPressed('KeyM') && !autoControlling) {
      this.interactionManager.openMeasureForHeld();
    }
    if (this.inputManager.consumeJustPressed('KeyK') && !autoControlling) {
      this.interactionManager.openMarkingPanel();
    }
    if (this.inputManager.consumeJustPressed('KeyG') && !autoControlling) {
      this.interactionManager.openLayoutPanel();
    }
    if (this.inputManager.consumeJustPressed('KeyV') && !autoControlling) {
      this.interactionManager.openInspectionPanel();
    }
    if (this.inputManager.consumeJustPressed('KeyZ') && !autoControlling) {
      this.interactionManager.toggleInspectionCamera();
    }
    const op05ZoomSnap = this.workpieceManager.getOp05Snapshot();
    const autoSnap = this.autoTasks.getSnapshot();
    const autoTaskZoom =
      autoControlling && autoSnap.active
        ? autoSnap.activeSpec?.motionKind === 'micrometer_measure' ||
          autoSnap.activeSpec?.motionKind === 'caliper_measure' ||
          autoSnap.activeSpec?.motionKind === 'rule_check' ||
          autoSnap.activeSpec?.motionKind === 'height_scribe' ||
          autoSnap.activeSpec?.motionKind === 'punch_hammer'
          ? 1.68
          : 1.48
        : 1.0;
    this.cameraController.setInspectionZoom(
      op05ZoomSnap.inspectionCameraActive
        ? op05ZoomSnap.inspectionCameraZoom
        : autoTaskZoom,
    );
    const wheelDelta = this.inputManager.consumeWheelDelta();
    if (wheelDelta !== 0 && !autoControlling) {
      this.interactionManager.handleWheel(wheelDelta);
    }
    const adjustDir = this.inputManager.consumeAdjustDir();
    if (adjustDir !== 0 && !autoControlling) {
      this.interactionManager.handleAdjustStep(adjustDir);
    }
    if (this.inputManager.consumePrimary() && !autoControlling) {
      this.interactionManager.handlePrimary();
    }
    const clickPt = this.inputManager.consumeClickPoint();
    if (clickPt && !autoControlling) {
      this.interactionManager.handleScreenClickPickup(
        clickPt.x,
        clickPt.y,
        this.renderer.domElement.getBoundingClientRect(),
      );
    }
    if (this.inputManager.consumeSecondary() && !autoControlling) {
      this.interactionManager.handleSecondary();
    }

    // Update live 3D visual guidance rings, alignment rails & ghost tool demo
    const instSnap = this.virtualInstructor.getSnapshot(Date.now());
    const heldId = this.simState.getSnapshot().heldObjectId;
    const autoToolId = this.autoTaskAnimator.getHighlightedToolId();
    const autoTargetId = this.autoTaskAnimator.getTargetObjectId();
    const reqToolId = autoControlling
      ? autoToolId
      : (instSnap.currentStage.requiredToolIds.find((id) => id !== heldId) ??
        instSnap.currentStage.requiredToolIds[0] ??
        null);
    const resolvedTargetId = autoControlling && autoTargetId
      ? autoTargetId
      : instSnap.currentStage.targetObjectId;
    const toolObj = reqToolId ? this.objectManager.getItem(reqToolId)?.rootObject ?? null : null;
    const targetObj = this.objectManager.getItem(resolvedTargetId)?.rootObject ?? null;
    const hasActiveTask = Boolean(this.autoTasks.getSnapshot().active);
    this.visualGuidance.update(nowMs * 0.001, {
      activeToolObj: toolObj,
      targetObj,
      demoMotion: instSnap.currentStage.demoMotion,
      demoActive: !hasActiveTask && !autoControlling && instSnap.demoActive,
      errorFlashActive: instSnap.errorFlashActive,
      // Hide concentric guidance circles while performing any task (AUTO / MANUAL / PAUSED)
      visible: !isInspecting && !hasActiveTask && !instSnap.allStagesDone,
      toolId: reqToolId,
    });
  }

  private syncInstructor(): void {
    this.virtualInstructor.syncStageProgress({
      op01: this.workpieceManager.getOp01Snapshot(),
      op02: this.workpieceManager.getOp02Snapshot(),
      op03: this.workpieceManager.getOp03Snapshot(),
      op04: this.workpieceManager.getOp04Snapshot(),
      op05: this.workpieceManager.getOp05Snapshot(),
    });
  }

  public startPractical(): void {
    this.smoothFocusTarget = null;
    this.inputManager.clearAll();
    this.playerController.reset();
    this.cameraController.resetToSpawn();
    this.interactionManager.resetAll();
    this.objectManager.resetAllTransforms();
    this.simState.resetSession();
    this.simState.setMode('playing');
  }

  public pausePractical(): void {
    this.inputManager.clearAll();
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.simState.setMode('paused');
  }

  public resumePractical(): void {
    this.inputManager.clearAll();
    this.simState.setMode('playing');
  }

  public returnToTitle(): void {
    this.smoothFocusTarget = null;
    this.inputManager.clearAll();
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.interactionManager.resetAll();
    this.objectManager.resetAllTransforms();
    this.simState.resetSession();
    this.simState.setMode('title');
  }

  public exitWorkshop(): void {
    this.inputManager.clearAll();
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.interactionManager.clearTarget();
    this.simState.setMode('exited');
  }

  public applySettings(partial: Partial<WorkshopSettings>): void {
    this.simState.updateSettings(partial);
    const updated = this.simState.getSettings();
    this.cameraController.setEyeHeight(updated.eyeHeight);
    this.cameraController.setFov(updated.fov);
    this.audioManager.setMuted(updated.audioMuted);
    this.lighting.setShadowsEnabled(updated.shadowsEnabled);
  }

  public setMobileMove(x: number, y: number): void {
    this.inputManager.setMobileMove(x, y);
  }

  public addMobileLookDelta(dx: number, dy: number): void {
    this.inputManager.addMobileLookDelta(dx, dy);
  }

  public triggerInteract(): void {
    this.inputManager.triggerInteract();
  }

  public triggerPrimary(): void {
    this.inputManager.triggerPrimary();
  }

  public triggerSecondary(): void {
    this.inputManager.triggerSecondary();
  }

  public triggerCloseInspect(): void {
    this.inputManager.triggerCloseInspect();
  }

  public triggerLockToggle(): void {
    this.inputManager.triggerLockToggle();
  }

  public triggerRotate(): void {
    this.inputManager.triggerRotate();
  }

  public triggerAdjust(dir: number): void {
    this.inputManager.triggerAdjust(dir);
  }

  public setMobilePrimaryHold(active: boolean): void {
    this.inputManager.setMobilePrimaryHold(active);
  }

  public subscribeOp01(cb: (snap: Op01Snapshot) => void): () => void {
    return this.workpieceManager.op01.subscribe(cb);
  }

  public getOp01Snapshot(): Op01Snapshot {
    return this.workpieceManager.getOp01Snapshot();
  }

  public confirmReferenceEdge(edge: WorkpieceEdgeId): boolean {
    return this.interactionManager.confirmReferenceEdge(edge);
  }

  public resetOp01Progress(): void {
    this.interactionManager.resetOp01Progress();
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
    this.interactionManager.setUiCallbacks(callbacks);
  }

  public subscribeOp02(cb: (snap: Op02Snapshot) => void): () => void {
    return this.workpieceManager.op02.subscribe(cb);
  }

  public getOp02Snapshot(): Op02Snapshot {
    return this.workpieceManager.getOp02Snapshot();
  }

  public subscribeOp03(cb: (snap: Op03Snapshot) => void): () => void {
    return this.workpieceManager.op03.subscribe(cb);
  }

  public subscribeOp04(cb: (snap: Op04Snapshot) => void): () => void {
    return this.workpieceManager.op04.subscribe(cb);
  }

  public subscribeOp05(cb: (snap: Op05Snapshot) => void): () => void {
    const emit = () => cb(this.workpieceManager.getOp05Snapshot());
    const u1 = this.workpieceManager.op01.subscribe(emit);
    const u2 = this.workpieceManager.op02.subscribe(emit);
    const u3 = this.workpieceManager.op03.subscribe(emit);
    const u4 = this.workpieceManager.op04.subscribe(emit);
    const u5 = this.workpieceManager.op05.subscribe(emit);
    emit();
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
    };
  }

  public triggerMeasure(): void {
    this.inputManager.triggerMeasure();
  }

  public triggerMark(): void {
    this.inputManager.triggerMark();
  }

  public triggerLayout(): void {
    this.inputManager.triggerLayout();
  }

  public triggerInspectWorkbench(): void {
    this.inputManager.triggerInspectWorkbench();
  }

  public triggerInspectionCamera(): void {
    this.inputManager.triggerInspectionCamera();
  }

  public getInstrumentDisplacement(inst: MeasurementInstrumentId): number {
    return this.interactionManager.getInstrumentDisplacement(inst);
  }

  public isInstrumentLocked(inst: MeasurementInstrumentId): boolean {
    return this.interactionManager.isInstrumentLocked(inst);
  }

  public setInstrumentDisplacement(inst: MeasurementInstrumentId, nextMm: number): void {
    this.interactionManager.setInstrumentDisplacement(inst, nextMm);
  }

  public toggleInstrumentLock(inst: MeasurementInstrumentId): void {
    this.interactionManager.toggleInstrumentLock(inst);
  }

  public setRuleZeroOffset(offsetMm: number): void {
    this.interactionManager.setRuleZeroOffset(offsetMm);
  }

  public engageMicrometerRatchet(feature: MeasurementFeatureId): {
    engaged: boolean;
    message: string;
  } {
    return this.interactionManager.engageMicrometerRatchet(feature);
  }

  public toggleDepthBaseAligned(): void {
    this.interactionManager.toggleDepthBaseAligned();
  }

  public submitMeasurement(
    inst: MeasurementInstrumentId,
    feature: MeasurementFeatureId,
    enteredMm: number,
  ): { accepted: boolean; message: string } {
    return this.interactionManager.submitMeasurement(inst, feature, enteredMm);
  }

  public resetOp02Progress(): void {
    this.interactionManager.resetOp02Progress();
  }

  public resetOp03Progress(): void {
    this.interactionManager.resetOp03Progress();
  }

  public resetOp04Progress(): void {
    this.interactionManager.resetOp04Progress();
  }

  public resetOp05Progress(): void {
    this.interactionManager.resetOp05Progress();
  }

  // Op 03 surface marking delegates
  public placeWorkpieceOnWb03Plate() { return this.interactionManager.placeWorkpieceOnWb03Plate(); }
  public applySurfacePlateCloth(motion: number): void { this.interactionManager.applySurfacePlateCloth(motion); }
  public confirmOp03Stability(): void { this.interactionManager.confirmOp03Stability(); }
  public applyOp03WorkpieceWipe(motion: number): void { this.interactionManager.applyOp03WorkpieceWipe(motion); }
  public applyOp03Dye(u: number, v: number, motion: number): void { this.interactionManager.applyOp03Dye(u, v, motion); }
  public selectOp03Datum(edge: WorkpieceEdgeId): void { this.interactionManager.selectOp03Datum(edge); }
  public setOp03HeightGauge(p: { heightMm?: number; locked?: boolean; onSurfacePlate?: boolean; fineOffsetMm?: number }): void { this.interactionManager.setOp03HeightGauge(p); }
  public setOp03SurfaceGauge(p: { heightMm?: number; locked?: boolean; onSurfacePlate?: boolean; fineOffsetMm?: number }): void { this.interactionManager.setOp03SurfaceGauge(p); }
  public setOp03ActiveLine(id: MarkingLineId): void { this.interactionManager.setOp03ActiveLine(id); }
  public beginOp03Scribe(tool: 'scriber' | 'vernier_height_gauge' | 'surface_gauge', pt: MarkingPoint, id: MarkingLineId) { return this.interactionManager.beginOp03Scribe(tool, pt, id); }
  public stepOp03Scribe(pt: MarkingPoint): void { this.interactionManager.stepOp03Scribe(pt); }
  public finishOp03Scribe(tool: 'scriber' | 'vernier_height_gauge' | 'surface_gauge', id: MarkingLineId) { return this.interactionManager.finishOp03Scribe(tool, id); }
  public eraseOp03Line(id: MarkingLineId): void { this.interactionManager.eraseOp03Line(id); }

  // Op 04 layout & centre punching delegates
  public placeWorkpieceOnWb04Support() { return this.interactionManager.placeWorkpieceOnWb04Support(); }
  public confirmOp04DatumAndStability(edge: WorkpieceEdgeId): void { this.interactionManager.confirmOp04DatumAndStability(edge); }
  public setOp04TrySquare(p: { seatedAgainstDatum?: boolean; bladeAligned?: boolean; offsetXMm?: number }): void { this.interactionManager.setOp04TrySquare(p); }
  public beginOp04PerpStroke(pt: MarkingPoint) { return this.interactionManager.beginOp04PerpStroke(pt); }
  public stepOp04LiveStroke(pt: MarkingPoint): void { this.interactionManager.stepOp04LiveStroke(pt); }
  public finishOp04PerpStroke(lineId: 'perp_line_1' | 'perp_line_2') { return this.interactionManager.finishOp04PerpStroke(lineId); }
  public setOp04Protractor(p: { angleDeg?: number; locked?: boolean; seatedAgainstDatum?: boolean }): void { this.interactionManager.setOp04Protractor(p); }
  public beginOp04AngularStroke(pt: MarkingPoint) { return this.interactionManager.beginOp04AngularStroke(pt); }
  public finishOp04AngularStroke() { return this.interactionManager.finishOp04AngularStroke(); }
  public setOp04Divider(p: { radiusMm?: number; pivotMm?: { xMm: number; yMm: number }; pivotPlaced?: boolean; activeFeatureId?: 'circle_1' | 'arc_1' }): void { this.interactionManager.setOp04Divider(p); }
  public beginOp04DividerSweep(angleDeg: number) { return this.interactionManager.beginOp04DividerSweep(angleDeg); }
  public stepOp04DividerSweep(angleDeg: number): void { this.interactionManager.stepOp04DividerSweep(angleDeg); }
  public finishOp04DividerSweep() { return this.interactionManager.finishOp04DividerSweep(); }
  public setOp04PunchPosition(p: { xMm?: number; yMm?: number; inContact?: boolean; tiltDeg?: number; selectedCentreId?: CentrePointId }): void { this.interactionManager.setOp04PunchPosition(p); }
  public performOp04HammerStrike(p: { hammerVelocity: number; hitPunchHead: boolean }) { return this.interactionManager.performOp04HammerStrike(p); }
  public eraseOp04Feature(id: string): void { this.interactionManager.eraseOp04Feature(id); }

  // Op 05 final inspection delegates
  public openInspectionPanel(): void { this.interactionManager.openInspectionPanel(); }
  public toggleInspectionCamera(): void { this.interactionManager.toggleInspectionCamera(); }
  public setOp05InspectionCamera(active: boolean, zoom?: number): void { this.interactionManager.setOp05InspectionCamera(active, zoom); }
  public confirmOp05Setup(): void { this.interactionManager.confirmOp05Setup(); }
  public setOp05ActiveStage(stageId: InspectionStageId): void { this.interactionManager.setOp05ActiveStage(stageId); }
  public rotateOp05Workpiece(deltaDeg: number): void { this.interactionManager.rotateOp05Workpiece(deltaDeg); }
  public flipOp05WorkpieceFace(): void { this.interactionManager.flipOp05WorkpieceFace(); }
  public setOp05SteelRuleAlign(p: { edgeContact?: boolean; zeroOffsetMm?: number; tiltDeg?: number }): void { this.interactionManager.setOp05SteelRuleAlign(p); }
  public setOp05VernierJawAlign(p: { activeFeature?: OutsideCaliperFeature; fixedJawOffsetMm?: number; movableJawPosMm?: number; locked?: boolean }): void { this.interactionManager.setOp05VernierJawAlign(p); }
  public recordOp05DimensionalCheck(params: { ruleLengthMm?: number; ruleWidthMm?: number; vernierLengthMm?: number; vernierWidthMm?: number; vernierThicknessMm?: number }) { return this.interactionManager.recordOp05DimensionalCheck(params); }
  public setOp05OutsideCaliper(partial: { openingMm?: number; activeFeature?: OutsideCaliperFeature }): void { this.interactionManager.setOp05OutsideCaliper(partial); }
  public recordOp05OutsideCaliperCheck(feature: OutsideCaliperFeature) { return this.interactionManager.recordOp05OutsideCaliperCheck(feature); }
  public setOp05TrySquareCheck(partial: { seatedAgainstDatum?: boolean; offsetXMm?: number; bladeAngleDeg?: number }): void { this.interactionManager.setOp05TrySquareCheck(partial); }
  public recordOp05TrySquareCheck(lineId: 'perp_line_1' | 'perp_line_2') { return this.interactionManager.recordOp05TrySquareCheck(lineId); }
  public setOp05ProtractorCheck(partial: { seatedAgainstDatum?: boolean; pivotOffsetMm?: number; bladeAngleDeg?: number }): void { this.interactionManager.setOp05ProtractorCheck(partial); }
  public recordOp05ProtractorCheck() { return this.interactionManager.recordOp05ProtractorCheck(); }
  public moveOp05MagnifierLoupe(xMm: number, yMm: number): void { this.interactionManager.moveOp05MagnifierLoupe(xMm, yMm); }
  public recordOp05MagnifierLineVerdict(id: MarkingInspectId, verdict: 'pass' | 'rework') { return this.interactionManager.recordOp05MagnifierLineVerdict(id, verdict); }
  public recordOp05MagnifierVerdict(centreId: CentrePointId, verdict: 'pass' | 'rework') { return this.interactionManager.recordOp05MagnifierVerdict(centreId, verdict); }
  public toggleOp05Check(id: InspectionCheckId) { return this.interactionManager.toggleOp05Check(id); }
  public signOffOp05() { return this.interactionManager.signOffOp05(); }

  // Virtual Workshop Instructor System delegates
  public subscribeInstructor(cb: (snap: VirtualInstructorSnapshot) => void): () => void {
    const emit = () => cb(this.virtualInstructor.getSnapshot());
    const unsub = this.virtualInstructor.subscribe(emit);
    emit();
    return unsub;
  }

  public getInstructorSnapshot(): VirtualInstructorSnapshot {
    return this.virtualInstructor.getSnapshot();
  }

  public setInstructorOp(opId: PracticalOpId): void {
    this.virtualInstructor.setActiveOperation(opId);
  }

  public toggleInstructorSafetyItem(opId: PracticalOpId, itemId: string): void {
    this.virtualInstructor.toggleSafetyItem(opId, itemId);
  }

  public confirmInstructorSafety(opId: PracticalOpId): { accepted: boolean; message: string } {
    const res = this.virtualInstructor.confirmSafetyBriefing(opId);
    if (res.accepted) this.audioManager.playLockClick(true);
    return res;
  }

  public triggerInstructorDemo(opId?: PracticalOpId): void {
    this.virtualInstructor.triggerDemo(opId);
    this.audioManager.playInspectClick();
  }

  public stopInstructorDemo(opId?: PracticalOpId): void {
    this.virtualInstructor.stopDemo(opId);
  }

  public resetInstructorOp(opId?: PracticalOpId): void {
    this.virtualInstructor.resetOperation(opId);
  }

  // Automatic 3D Practical Task Execution delegates
  public subscribeAutoTasks(cb: (snap: AutoTaskSnapshot) => void): () => void {
    const emit = () => cb(this.autoTasks.getSnapshot());
    const unsub = this.autoTasks.subscribe(emit);
    emit();
    return unsub;
  }

  public getAutoTaskSnapshot(): AutoTaskSnapshot {
    return this.autoTasks.getSnapshot();
  }

  public getStationAutoTasks(stationId: StationId): AutoTaskViewItem[] {
    return this.autoTasks.getStationTasks(stationId);
  }

  public startAutoTask(taskId: string): { ok: boolean; reason?: string } {
    return this.autoTaskAnimator.beginTask(taskId);
  }

  /**
   * Maps any currently held 3D tool to its corresponding practical task and launches it
   * so pressing `W` (or clicking the HUD button) lets the player position/operate it directly.
   */
  public startTaskForHeldTool(
    heldToolId: string,
    mode: TaskManipulationMode = 'manual',
  ): { ok: boolean; taskId?: string; stationId?: StationId; reason?: string } {
    const matches: Record<string, string> = {
      wb01_steel_workpiece: 'wb01_t1_identify_inspect',
      wb01_steel_brush: 'wb01_t2_clean_surface',
      wb01_cleaning_cloth: 'wb01_t2_clean_surface',
      wb01_flat_file_bastard: 'wb01_t4_deburr_edges',
      wb01_flat_file_smooth: 'wb01_t4_deburr_edges',
      wb01_steel_rule: 'wb01_t5_verify_datum',
      wb01_try_square: 'wb01_t5_verify_datum',
      wb02_steel_rule: 'wb02_t1_steel_rule',
      wb02_steel_workpiece: 'wb02_t1_steel_rule',
      wb02_workpiece_support: 'wb02_t1_steel_rule',
      wb02_training_specimen: 'wb02_t4_inside_gauge',
      wb02_vernier_caliper: 'wb02_t2_vernier_caliper',
      wb02_outside_micrometer: 'wb02_t3_outside_micrometer',
      wb02_inside_gauge: 'wb02_t4_inside_gauge',
      wb02_depth_micrometer: 'wb02_t5_depth_micrometer',
      wb03_cleaning_cloth: 'wb03_t1_clean_plate',
      wb03_marking_medium: 'wb03_t2_apply_dye',
      wb03_steel_workpiece: 'wb03_t2_apply_dye',
      wb03_steel_rule: 'wb03_t3_confirm_datum',
      wb03_vernier_height_gauge: 'wb03_t4_scribe_lines',
      wb03_surface_gauge: 'wb03_t4_scribe_lines',
      wb03_scriber: 'wb03_t4_scribe_lines',
      wb04_workpiece_support: 'wb04_t1_seat_anvil',
      wb04_steel_workpiece: 'wb04_t1_seat_anvil',
      wb04_try_square: 'wb04_t2_perp_angular',
      wb04_bevel_protractor: 'wb04_t2_perp_angular',
      wb04_scriber: 'wb04_t2_perp_angular',
      wb04_divider: 'wb04_t3_divider_arcs',
      wb04_centre_punch: 'wb04_t4_centre_punch',
      wb04_ball_peen_hammer: 'wb04_t4_centre_punch',
      wb05_steel_workpiece: 'wb05_t1_dimensional',
      wb05_steel_rule: 'wb05_t1_dimensional',
      wb05_vernier_caliper: 'wb05_t1_dimensional',
      wb05_outside_caliper: 'wb05_t1_dimensional',
      wb05_try_square: 'wb05_t2_geom_verify',
      wb05_protractor: 'wb05_t2_geom_verify',
      wb05_magnifying_glass: 'wb05_t3_loupe_inspect',
      wb05_inspection_report: 'wb05_t4_final_signoff',
    };
    const taskId = matches[heldToolId];
    if (!taskId) {
      return { ok: false, reason: 'No task mapped for this item.' };
    }
    const res = this.autoTaskAnimator.beginTask(taskId);
    if (!res.ok) return { ok: false, taskId, reason: res.reason };
    this.autoTasks.setMode(mode);
    const activeSt = this.autoTasks.getSnapshot().activeSpec?.stationId;
    return { ok: true, taskId, stationId: activeSt };
  }

  public pauseAutoTask(): boolean {
    return this.autoTasks.pauseTask();
  }

  public resumeAutoTask(): boolean {
    return this.autoTasks.resumeTask();
  }

  public replayAutoTask(taskId: string): { ok: boolean; reason?: string } {
    return this.autoTaskAnimator.replayTask(taskId);
  }

  public cancelAutoTask(): void {
    this.autoTaskAnimator.cancelActiveTask();
    this.interactionManager.forceReturnHeldObjectNow();
  }

  /** Immediately puts back any currently held tool to its home rack/bench position. */
  public returnHeldObject(): void {
    this.interactionManager.forceReturnHeldObjectNow();
  }

  public resetAutoTasks(stationId?: StationId): void {
    if (this.autoTaskAnimator.isControllingHands()) {
      this.autoTaskAnimator.cancelActiveTask();
    }
    if (stationId) this.autoTasks.resetStation(stationId);
    else this.autoTasks.resetAll();
  }

  public setAutoTaskMode(mode: TaskManipulationMode): void {
    this.autoTasks.setMode(mode);
  }

  public setAutoTaskSpeed(speed: number): void {
    this.autoTasks.setPlaybackSpeed(speed);
  }

  public setAutoTaskCameraMode(mode: TaskCameraMode): void {
    this.autoTasks.setCameraMode(mode);
  }

  public seekAutoTask(ratio: number): void {
    this.autoTaskAnimator.seekToProgress(ratio);
  }

  public stepAutoTaskPhase(delta: -1 | 1): void {
    this.autoTaskAnimator.stepPhase(delta);
  }

  public updateAutoTaskManualParams(partial: Partial<ManualManipulationParams>): void {
    this.autoTasks.updateManualParams(partial);
  }

  public resetAutoTaskManualParams(): void {
    this.autoTasks.resetManualParams();
  }

  public focusWorkbench(stationId: StationId): void {
    const station = WORKBENCH_STATIONS.find((s) => s.id === stationId);
    if (!station) return;
    // Left bay (x < 0) stands at x ≈ -2.05 facing -X (yaw = +PI/2).
    // Right bay (x > 0) stands at x ≈ +2.05 facing +X (yaw = -PI/2).
    const isLeftBay = station.center.x < 0;
    const standX = isLeftBay ? station.center.x + 1.58 : station.center.x - 1.58;
    const yaw = isLeftBay ? Math.PI / 2 : -Math.PI / 2;
    this.smoothFocusTarget = {
      pos: { x: standX, z: station.center.z },
      yaw,
      pitch: -0.4,
    };
    this.simState.setActiveStation(station.id);
    this.audioManager.playInspectClick();
  }

  /**
   * Smoothly guides the camera through real workshop landmarks during the
   * animated 3D Safety Walkthrough gameplay induction sequence.
   */
  public focusSafetyStep(stepId: string): void {
    const waypoints: Record<string, { pos: { x: number; z: number }; yaw: number; pitch: number }> = {
      safety_goggles: { pos: { x: -1.75, z: 7.4 }, yaw: Math.PI / 2.25, pitch: -0.22 },
      safety_shoes: { pos: { x: -0.8, z: 9.2 }, yaw: 0.35, pitch: -0.58 },
      safety_apron: { pos: { x: -1.55, z: 6.2 }, yaw: Math.PI / 2, pitch: -0.28 },
      safety_hair_clothing: { pos: { x: -1.45, z: 5.5 }, yaw: Math.PI / 2.4, pitch: -0.18 },
      safety_jewellery: { pos: { x: 1.55, z: 4.1 }, yaw: -Math.PI / 2.1, pitch: -0.26 },
      safety_floor_dry: { pos: { x: 0.0, z: 8.6 }, yaw: 0.0, pitch: -0.42 },
      safety_bench_vice_stable: { pos: { x: -2.05, z: 6.95 }, yaw: Math.PI / 2, pitch: -0.36 },
      safety_inspect_tools: { pos: { x: -1.95, z: 6.15 }, yaw: Math.PI / 2, pitch: -0.42 },
      safety_file_handles: { pos: { x: -1.92, z: 6.35 }, yaw: Math.PI / 1.9, pitch: -0.4 },
      safety_clean_measuring_tools: { pos: { x: 2.02, z: 3.5 }, yaw: -Math.PI / 2, pitch: -0.38 },
      safety_area_organized: { pos: { x: -1.7, z: 0.2 }, yaw: Math.PI / 2, pitch: -0.35 },
      safety_emergency_locations: { pos: { x: 4.6, z: 9.6 }, yaw: -Math.PI / 2.4, pitch: -0.12 },
      safety_acknowledge_rules: { pos: { x: 0.0, z: 10.0 }, yaw: 0.0, pitch: -0.05 },
    };
    const wp = waypoints[stepId] ?? waypoints.safety_acknowledge_rules;
    this.smoothFocusTarget = {
      pos: { x: wp.pos.x, z: wp.pos.z },
      yaw: wp.yaw,
      pitch: wp.pitch,
    };
    this.audioManager.playInspectClick();
  }

  public playSafetyCompleteChime(): void {
    this.audioManager.playLockClick(true);
  }

  public setMultiCamEnabled(enabled: boolean): void {
    this.multiCamEnabled = enabled;
  }

  public subscribeManPrompt(cb: (state: ManPromptState) => void): () => void {
    this.manPromptListeners.add(cb);
    cb({ ...this.manPromptLast });
    return () => {
      this.manPromptListeners.delete(cb);
    };
  }

  private updateManPrompt(): void {
    if (this.manPromptListeners.size === 0) return;
    const mode = this.simState.getMode();
    if (mode !== 'playing') {
      if (this.manPromptLast.visible) {
        this.manPromptLast = { visible: false, screenX: 0, screenY: 0, distance: 99 };
        this.manPromptListeners.forEach((cb) => cb({ ...this.manPromptLast }));
      }
      return;
    }

    const cam = this.cameraController.camera;
    this.workshopMan.getBaseWorldPosition(this.manPromptBase);
    const dist = cam.position.distanceTo(this.manPromptBase);

    if (dist > 3.8) {
      if (this.manPromptLast.visible) {
        this.manPromptLast = { visible: false, screenX: 0, screenY: 0, distance: dist };
        this.manPromptListeners.forEach((cb) => cb({ ...this.manPromptLast }));
      }
      return;
    }

    this.workshopMan.getPromptWorldPosition(this.manPromptWorld);
    this.manPromptWorld.project(cam);
    const inFront = this.manPromptWorld.z >= -1 && this.manPromptWorld.z <= 1;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const sx = (this.manPromptWorld.x * 0.5 + 0.5) * w;
    const sy = (-this.manPromptWorld.y * 0.5 + 0.5) * h;
    const onScreen = inFront && sx >= -40 && sx <= w + 40 && sy >= -40 && sy <= h + 40;

    const changed =
      onScreen !== this.manPromptLast.visible ||
      Math.abs(sx - this.manPromptLast.screenX) >= 1.5 ||
      Math.abs(sy - this.manPromptLast.screenY) >= 1.5;

    if (changed) {
      this.manPromptLast = { visible: onScreen, screenX: sx, screenY: sy, distance: dist };
      this.manPromptListeners.forEach((cb) => cb({ ...this.manPromptLast }));
    }
  }

  public isMultiCamEnabled(): boolean {
    return this.multiCamEnabled;
  }

  /**
   * Renders main first-person view plus 3 synchronized inspection cameras
   * (TOP, FRONT, SIDE) docked cleanly along the left edge when enabled.
   * Dynamically switches to the active task's / player's workbench (WB-01..WB-05)
   * and smoothly tracks the live hand/tool position over that workbench.
   */
  private resolveActiveCameraStation(): (typeof WORKBENCH_STATIONS)[number] {
    const taskStationId = this.autoTaskAnimator.getActiveStationId();
    if (taskStationId) {
      const s = WORKBENCH_STATIONS.find((w) => w.id === taskStationId);
      if (s) return s;
    }

    const activeId = this.simState.getSnapshot().activeStationId;
    if (activeId) {
      const s = WORKBENCH_STATIONS.find((w) => w.id === activeId);
      if (s) return s;
    }

    // Fallback: pick nearest workbench to player camera position
    const camPos = this.cameraController.camera.position;
    let best = WORKBENCH_STATIONS[0];
    let bestDistSq = Infinity;
    for (const s of WORKBENCH_STATIONS) {
      const dx = camPos.x - s.center.x;
      const dz = camPos.z - s.center.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = s;
      }
    }
    return best;
  }

  private renderFrame(): void {
    this.renderer.getSize(this.sizeScratch);
    const fullW = Math.max(1, this.sizeScratch.x);
    const fullH = Math.max(1, this.sizeScratch.y);

    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, fullW, fullH);
    this.renderer.render(this.scene, this.cameraController.camera);

    if (!this.multiCamEnabled || this.simState.getMode() !== 'playing') return;

    const activeStation = this.resolveActiveCameraStation();
    const benchTopY = activeStation.benchDimensions.height;
    const isLeft = activeStation.center.x < 0;
    const facingX = isLeft ? 1 : -1;

    // 1. Resolve baseline workpiece/fixture target for THIS specific workbench
    const targetIdsByStation: Record<StationId, string[]> = {
      workbench_01: ['wb01_steel_workpiece', 'wb01_bench_vice'],
      workbench_02: ['wb02_steel_workpiece', 'wb02_training_specimen', 'wb02_workpiece_support'],
      workbench_03: ['wb03_steel_workpiece', 'wb03_surface_plate'],
      workbench_04: ['wb04_steel_workpiece', 'wb04_workpiece_support'],
      workbench_05: ['wb05_steel_workpiece', 'wb05_inspection_table'],
    };

    const hasAutoFocus = this.autoTaskAnimator.getActiveFocusPoint(this.pipDesired);
    if (!hasAutoFocus) {
      let foundTarget = false;
      const candidates = targetIdsByStation[activeStation.id];
      for (const id of candidates) {
        const item = this.objectManager.getItem(id);
        if (!item) continue;
        item.rootObject.updateWorldMatrix(true, false);
        this.pipBox.setFromObject(item.rootObject);
        if (!this.pipBox.isEmpty()) {
          this.pipBox.getCenter(this.pipDesired);
        } else {
          item.rootObject.getWorldPosition(this.pipDesired);
        }
        foundTarget = true;
        break;
      }
      if (!foundTarget) {
        this.pipDesired.set(activeStation.center.x, benchTopY + 0.08, activeStation.center.z);
      }

      // Blend with live first-person hand position when working near this bench
      if (this.cameraController.hands.getHandFocusWorldPosition(this.pipHandPos)) {
        const dx = this.pipHandPos.x - activeStation.center.x;
        const dz = this.pipHandPos.z - activeStation.center.z;
        const distHoriz = Math.hypot(dx, dz);
        if (distHoriz < 1.35) {
          // Clamp hand target tightly over the active bench top so camera stays clean
          const halfW = activeStation.benchDimensions.width * 0.42;
          const halfD = activeStation.benchDimensions.depth * 0.42;
          this.pipHandPos.x = THREE.MathUtils.clamp(
            this.pipHandPos.x,
            activeStation.center.x - halfD,
            activeStation.center.x + halfD,
          );
          this.pipHandPos.z = THREE.MathUtils.clamp(
            this.pipHandPos.z,
            activeStation.center.z - halfW,
            activeStation.center.z + halfW,
          );
          this.pipHandPos.y = THREE.MathUtils.clamp(
            this.pipHandPos.y,
            benchTopY + 0.02,
            benchTopY + 0.28,
          );
          this.pipDesired.lerp(this.pipHandPos, 0.58);
        }
      }
    }

    // Smoothly track hand motion, snapping cleanly when switching between workbenches
    const switchedBench = this.pipLastStationId !== activeStation.id;
    const distJump = this.pipTarget.distanceTo(this.pipDesired);
    if (!this.pipInitialized || switchedBench || distJump > 1.2) {
      this.pipTarget.copy(this.pipDesired);
      this.pipLastStationId = activeStation.id;
      this.pipInitialized = true;
    } else {
      this.pipTarget.lerp(this.pipDesired, 0.18);
    }

    // 1. TOP VIEW — direct overhead following hand/workpiece
    this.topCam.position.set(this.pipTarget.x, this.pipTarget.y + 0.56, this.pipTarget.z + 0.001);
    this.topCam.lookAt(this.pipTarget);

    // 2. FRONT VIEW — looking toward the active workbench from the aisle side
    this.frontCam.position.set(
      this.pipTarget.x + facingX * 0.52,
      this.pipTarget.y + 0.18,
      this.pipTarget.z,
    );
    this.frontCam.lookAt(this.pipTarget);

    // 3. SIDE VIEW — clear elevated profile showing tool angle & stroke (away from vice casting)
    const sideOffsetZ = activeStation.id === 'workbench_01' ? -0.56 : 0.56;
    this.sideCam.position.set(
      this.pipTarget.x + facingX * 0.16,
      this.pipTarget.y + 0.22,
      this.pipTarget.z + sideOffsetZ,
    );
    this.sideCam.lookAt(this.pipTarget);

    const pipW = 321;
    const pipH = 183;
    const gap = 8;
    const leftMargin = 12;
    const topStart = 76;
    const x = leftMargin;

    // Hide ONLY the skin/sleeve hand meshes in TOP / FRONT / SIDE PiP views so tools inside sockets stay 100% visible!
    const mainCamMode = this.autoTaskAnimator.isControllingHands()
      ? this.autoTasks.getCameraMode()
      : 'follow';
    const playSnapPip = this.simState.getSnapshot();
    const shouldKeepHandsVisibleAfterPip =
      !playSnapPip.isCloseInspecting &&
      !playSnapPip.inspectingObjectId &&
      mainCamMode !== 'top' &&
      mainCamMode !== 'side' &&
      mainCamMode !== 'closeup';
    this.cameraController.hands.setHandMeshesVisible(false);
    this.renderer.setScissorTest(true);
    const cams = [this.topCam, this.frontCam, this.sideCam];
    for (let i = 0; i < cams.length; i++) {
      const yTop = topStart + i * (pipH + gap);
      const yBottom = fullH - yTop - pipH;
      if (yBottom < 0 || x < 0) continue;
      this.renderer.setViewport(x, yBottom, pipW, pipH);
      this.renderer.setScissor(x, yBottom, pipW, pipH);
      this.renderer.clearDepth();
      this.renderer.render(this.scene, cams[i]);
    }
    this.cameraController.hands.setHandMeshesVisible(shouldKeepHandsVisibleAfterPip);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, fullW, fullH);
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelGLBLoad();
    this.unsubOp01Surface();
    this.unsubOp02Instructor();
    this.unsubOp03Surface();
    this.unsubOp04Surface();
    this.unsubOp05Instructor();
    this.visualGuidance.dispose();
    this.particles.dispose();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.inputManager.dispose();
    this.audioManager.dispose();
    this.cameraController.dispose();
    this.workbenchManager.dispose();
    this.environment.dispose();
    this.lighting.dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    if (this.fpsEl?.parentNode === this.container) {
      this.container.removeChild(this.fpsEl);
    }
  }
}
