import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Smartphone } from 'lucide-react';
import { CenterFindingPanel } from './components/CenterFindingPanel';
import { CoreOperationsModal } from './components/CoreOperationsModal';
import { FinalReportModal } from './components/FinalReportModal';
import { InspectionPanel } from './components/InspectionPanel';
import { LayoutPanel } from './components/LayoutPanel';
import { MarkingPanel } from './components/MarkingPanel';
import { MeasurementPanel } from './components/MeasurementPanel';
import { Modals, ActiveModalType } from './components/Modals';
import { MobileControls } from './components/MobileControls';
import { MultiCameraOverlay } from './components/MultiCameraOverlay';
import { Op03ReportModal } from './components/Op03ReportModal';
import { Op04ReportModal } from './components/Op04ReportModal';
import { PracticalAssessmentModal } from './components/PracticalAssessmentModal';
import { RecordSheetModal } from './components/RecordSheetModal';
import { SafetyBriefingModal } from './components/SafetyBriefingModal';
import { SafetyWalkthroughOverlay } from './components/SafetyWalkthroughOverlay';
import { TitleScreen } from './components/TitleScreen';
import { VirtualInstructorCard } from './components/VirtualInstructorCard';
import { WorkAreaTaskPanel } from './components/WorkAreaTaskPanel';
import { OperationScreen } from './components/OperationScreen';
import { RevivePerformPrompt } from './components/RevivePerformPrompt';
import { WorkshopHUD } from './components/WorkshopHUD';
import { CoreOperationId } from './config/coreOperationsConfig';
import { AUTO_TASKS } from './config/autoTaskConfig';
import { MeasurementInstrumentId } from './config/operation02Config';
import { MANDATORY_SAFETY_PRECAUTIONS } from './config/safetyPrecautionsConfig';
import { InputManager } from './engine/InputManager';
import { TenOperationId } from './config/tenOperationsConfig';
import { ManPromptState, WorkshopScene } from './engine/WorkshopScene';
import { AutoTaskSnapshot } from './simulation/AutoTaskExecutionState';
import { CenterFindingSnapshot, CenterFindingState } from './simulation/CenterFindingState';
import { Op05Snapshot } from './simulation/FinalInspectionState';
import { Op04Snapshot } from './simulation/GeometricalLayoutState';
import { Op02Snapshot } from './simulation/MeasurementPracticalState';
import { SafetyChecklistSnapshot, SafetyChecklistState } from './simulation/SafetyChecklistState';
import { SimulationState } from './simulation/SimulationState';
import { Op03Snapshot } from './simulation/SurfaceMarkingState';
import { VirtualInstructorSnapshot } from './simulation/VirtualInstructorState';
import { Op01Snapshot } from './simulation/WorkpiecePreparationState';
import { StationId, SimulationSnapshot, WorkshopSettings } from './types/workshop';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const simStateRef = useRef<SimulationState | null>(null);
  const sceneRef = useRef<WorkshopScene | null>(null);

  if (!simStateRef.current) {
    simStateRef.current = new SimulationState(InputManager.detectInitialPlatform());
  }

  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() =>
    simStateRef.current!.getSnapshot(),
  );
  const [op01, setOp01] = useState<Op01Snapshot | null>(null);
  const [op02, setOp02] = useState<Op02Snapshot | null>(null);
  const [op03, setOp03] = useState<Op03Snapshot | null>(null);
  const [op04, setOp04] = useState<Op04Snapshot | null>(null);
  const [op05, setOp05] = useState<Op05Snapshot | null>(null);
  const [activeMeasurement, setActiveMeasurement] = useState<MeasurementInstrumentId | null>(null);
  const [showRecordSheet, setShowRecordSheet] = useState(false);
  const [showMarkingPanel, setShowMarkingPanel] = useState(false);
  const [showOp03Report, setShowOp03Report] = useState(false);
  const [showLayoutPanel, setShowLayoutPanel] = useState(false);
  const [showOp04Report, setShowOp04Report] = useState(false);
  const [showInspectionPanel, setShowInspectionPanel] = useState(false);
  const [showFinalReport, setShowFinalReport] = useState(false);
  const [showCoreOps, setShowCoreOps] = useState(false);
  const [showCenterFinding, setShowCenterFinding] = useState(false);
  const [instructorSnap, setInstructorSnap] = useState<VirtualInstructorSnapshot | null>(null);
  const [showInstructorCard, setShowInstructorCard] = useState(false);
  const [showSafetyBriefing, setShowSafetyBriefing] = useState(false);
  const [showAssessmentReport, setShowAssessmentReport] = useState(false);
  const [showTaskPanel, setShowTaskPanel] = useState(false);
  const [taskPanelStationId, setTaskPanelStationId] = useState<StationId>('workbench_01');
  const [showOperationScreen, setShowOperationScreen] = useState(false);
  const [initialOpId, setInitialOpId] = useState<TenOperationId | undefined>(undefined);
  const [manPrompt, setManPrompt] = useState<ManPromptState>({
    visible: false,
    screenX: 0,
    screenY: 0,
    distance: 99,
  });
  const [autoTaskSnap, setAutoTaskSnap] = useState<AutoTaskSnapshot | null>(null);
  const safetyRef = useRef<SafetyChecklistState | null>(null);
  if (!safetyRef.current) {
    safetyRef.current = new SafetyChecklistState(true);
  }
  const [safetySnap, setSafetySnap] = useState<SafetyChecklistSnapshot>(() =>
    safetyRef.current!.getSnapshot(),
  );
  const [showSafetyWalkthrough, setShowSafetyWalkthrough] = useState(false);
  const [multiCamOpen, setMultiCamOpen] = useState(false);
  const [markingInitialTab, setMarkingInitialTab] = useState<'dye' | 'gauges' | 'scribe' | undefined>(undefined);
  const [layoutInitialTab, setLayoutInitialTab] = useState<'setup' | 'lines' | 'divider' | 'punch' | undefined>(undefined);
  const centerFindingRef = useRef<CenterFindingState | null>(null);
  if (!centerFindingRef.current) {
    centerFindingRef.current = new CenterFindingState();
  }
  const [centerFinding, setCenterFinding] = useState<CenterFindingSnapshot>(() =>
    centerFindingRef.current!.getSnapshot(),
  );
  const [measureDisplacement, setMeasureDisplacement] = useState(0);
  const [measureLocked, setMeasureLocked] = useState(false);
  const [subModal, setSubModal] = useState<ActiveModalType>('none');
  const [isPortraitBlocked, setIsPortraitBlocked] = useState<boolean>(() =>
    InputManager.isPortraitMobileOrTablet(),
  );

  // Mount Three.js WebGLRenderer once in isolated container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    const simState = simStateRef.current!;
    if (!mountEl) return;

    const unsubscribe = simState.subscribe((nextSnap) => {
      setSnapshot(nextSnap);
      document.body.dataset.state = nextSnap.mode;
    });

    const scene = new WorkshopScene(mountEl, simState);
    sceneRef.current = scene;
    const unsubscribeOp01 = scene.subscribeOp01((nextOp01) => {
      setOp01(nextOp01);
    });
    const unsubscribeOp02 = scene.subscribeOp02((nextOp02) => {
      setOp02(nextOp02);
    });
    const unsubscribeOp03 = scene.subscribeOp03((nextOp03) => {
      setOp03(nextOp03);
    });
    const unsubscribeOp04 = scene.subscribeOp04((nextOp04) => {
      setOp04(nextOp04);
    });
    const unsubscribeOp05 = scene.subscribeOp05((nextOp05) => {
      setOp05(nextOp05);
    });
    const unsubscribeInstructor = scene.subscribeInstructor((nextInst) => {
      setInstructorSnap(nextInst);
    });
    const unsubscribeAutoTasks = scene.subscribeAutoTasks((nextTasks) => {
      setAutoTaskSnap(nextTasks);
    });
    const unsubscribeManPrompt = scene.subscribeManPrompt((nextPrompt) => {
      setManPrompt(nextPrompt);
    });
    const unsubscribeCf = centerFindingRef.current!.subscribe(() => {
      setCenterFinding(centerFindingRef.current!.getSnapshot());
    });
    const unsubscribeSafety = safetyRef.current!.subscribe(() => {
      setSafetySnap(safetyRef.current!.getSnapshot());
    });
    scene.setUiCallbacks({
      onOpenRecordSheet: () => {
        if (document.pointerLockElement) document.exitPointerLock?.();
        setShowRecordSheet(true);
      },
      onOpenMeasurement: (inst) => {
        if (document.pointerLockElement) document.exitPointerLock?.();
        setMeasureDisplacement(scene.getInstrumentDisplacement(inst));
        setMeasureLocked(scene.isInstrumentLocked(inst));
        setActiveMeasurement(inst);
      },
      onOpenMarking: () => {
        if (document.pointerLockElement) document.exitPointerLock?.();
        setShowMarkingPanel(true);
      },
      onOpenOp03Report: () => {
        if (document.pointerLockElement) document.exitPointerLock?.();
        setShowOp03Report(true);
      },
      onOpenLayout: () => {
        if (document.pointerLockElement) document.exitPointerLock?.();
        setShowLayoutPanel(true);
      },
      onOpenOp04Report: () => {
        if (document.pointerLockElement) document.exitPointerLock?.();
        setShowOp04Report(true);
      },
      onOpenInspection: () => {
        if (document.pointerLockElement) document.exitPointerLock?.();
        setShowInspectionPanel(true);
      },
      onOpenFinalReport: () => {
        if (document.pointerLockElement) document.exitPointerLock?.();
        setShowFinalReport(true);
      },
      onOpenBenchTasks: (stationId) => {
        if (document.pointerLockElement) document.exitPointerLock?.();
        setTaskPanelStationId(stationId);
        setShowTaskPanel(true);
      },
    });

    // Attempt default landscape orientation lock on mobile/tablet load
    if (InputManager.detectInitialPlatform() === 'mobile') {
      InputManager.lockLandscapeOrientation();
    }

    // Allow ?autostart=1 to enter the live 3D workshop directly;
    // plays the animated Safety Walkthrough if not yet completed.
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      scene.startPractical();
      if (!safetyRef.current!.isAllCompleted()) {
        setShowSafetyWalkthrough(true);
      }
    } else {
      document.body.dataset.state = simState.getMode();
    }

    const syncViewportAndOrientation = () => {
      const platform = InputManager.detectInitialPlatform();
      simState.setPlatform(platform);
      const portrait = InputManager.isPortraitMobileOrTablet();
      setIsPortraitBlocked(portrait);
      if (portrait && simState.getMode() === 'playing') {
        scene.setMobileMove(0, 0);
      }
    };

    window.addEventListener('resize', syncViewportAndOrientation);
    window.addEventListener('orientationchange', syncViewportAndOrientation);

    return () => {
      window.removeEventListener('resize', syncViewportAndOrientation);
      window.removeEventListener('orientationchange', syncViewportAndOrientation);
      unsubscribe();
      unsubscribeOp01();
      unsubscribeOp02();
      unsubscribeOp03();
      unsubscribeOp04();
      unsubscribeOp05();
      unsubscribeInstructor();
      unsubscribeAutoTasks();
      unsubscribeManPrompt();
      unsubscribeCf();
      unsubscribeSafety();
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Sync optical measurement readout whenever active instrument or held mechanical readout changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !activeMeasurement) return;
    setMeasureDisplacement(scene.getInstrumentDisplacement(activeMeasurement));
    setMeasureLocked(scene.isInstrumentLocked(activeMeasurement));
  }, [activeMeasurement, snapshot.heldMechanicalReadout, snapshot.heldIsLocked]);

  // Allow Escape to close any active practical panel/report before pausing
  const anyOverlayOpen =
    Boolean(activeMeasurement) ||
    showRecordSheet ||
    showMarkingPanel ||
    showOp03Report ||
    showLayoutPanel ||
    showOp04Report ||
    showInspectionPanel ||
    showFinalReport ||
    showCoreOps ||
    showCenterFinding ||
    showSafetyBriefing ||
    showAssessmentReport ||
    showTaskPanel ||
    showSafetyWalkthrough;

  // Auto-open 3-Cam (TOP/FRONT/SIDE) on the left whenever any Work Area task is running!
  // Safe to display alongside the right-docked Task Panel (zero overlap).
  const isAutoTaskActive = Boolean(autoTaskSnap?.active);
  const nonTaskOverlayOpen =
    showRecordSheet ||
    showMarkingPanel ||
    showOp03Report ||
    showLayoutPanel ||
    showOp04Report ||
    showInspectionPanel ||
    showFinalReport ||
    showCoreOps ||
    showCenterFinding ||
    showSafetyBriefing ||
    showAssessmentReport ||
    showSafetyWalkthrough;
  const effectiveMultiCam =
    (multiCamOpen || isAutoTaskActive) && !nonTaskOverlayOpen && !snapshot.isCloseInspecting;

  // Keep Three.js synchronized 3-Cam scissor views in sync with UI toggle, active task & C key
  useEffect(() => {
    sceneRef.current?.setMultiCamEnabled(effectiveMultiCam);
  }, [effectiveMultiCam]);

  const relockCanvasPointer = useCallback(() => {
    if (simStateRef.current?.getSnapshot().platform !== 'desktop') return;
    if (simStateRef.current?.getMode() !== 'playing') return;
    const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="workshop-canvas"]');
    if (canvas && !document.pointerLockElement && typeof canvas.requestPointerLock === 'function') {
      try {
        const res = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        res?.catch?.(() => {});
      } catch {
        // Ignore if browser rejects pointer lock outside gesture
      }
    }
  }, []);

  useEffect(() => {
    const onShortcutKey = (e: KeyboardEvent) => {
      if (simStateRef.current?.getMode() !== 'playing' || e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'KeyC') {
        setMultiCamOpen((prev) => !prev);
      } else if (e.code === 'KeyW') {
        const activeTask = sceneRef.current?.getAutoTaskSnapshot().active;
        if (activeTask) {
          // Pressing W again during an ongoing task closes/cancels it cleanly
          e.preventDefault();
          sceneRef.current?.cancelAutoTask();
          setShowTaskPanel(false);
          setTimeout(() => relockCanvasPointer(), 30);
        } else if (simStateRef.current?.getSnapshot().heldObjectId) {
          // When holding a tool, pressing W launches its interactive Manual task controls
          e.preventDefault();
          const heldId = simStateRef.current?.getSnapshot().heldObjectId;
          if (heldId) {
            const res = sceneRef.current?.startTaskForHeldTool(heldId, 'manual');
            if (res?.ok) {
              if (document.pointerLockElement) document.exitPointerLock?.();
              if (res.stationId) setTaskPanelStationId(res.stationId);
              setShowTaskPanel(true);
            } else {
              sceneRef.current?.triggerPrimary();
            }
          }
        }
      } else if (e.code === 'KeyQ') {
        e.preventDefault();
        setShowTaskPanel((prev) => {
          if (!prev) {
            if (document.pointerLockElement) document.exitPointerLock?.();
            const activeSt = simStateRef.current?.getSnapshot().activeStationId ?? 'workbench_01';
            setTaskPanelStationId(activeSt);
            return true;
          } else {
            setTimeout(() => relockCanvasPointer(), 30);
            return false;
          }
        });
      }
    };
    window.addEventListener('keydown', onShortcutKey);
    return () => window.removeEventListener('keydown', onShortcutKey);
  }, [relockCanvasPointer]);

  useEffect(() => {
    if (!anyOverlayOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (showSafetyWalkthrough) {
          for (const item of MANDATORY_SAFETY_PRECAUTIONS) {
            safetyRef.current?.markCompleted(item.id);
          }
          setShowSafetyWalkthrough(false);
        }
        else if (showSafetyBriefing) setShowSafetyBriefing(false);
        else if (showAssessmentReport) setShowAssessmentReport(false);
        else if (showCenterFinding) setShowCenterFinding(false);
        else if (showCoreOps) setShowCoreOps(false);
        else if (showFinalReport) setShowFinalReport(false);
        else if (showOp04Report) setShowOp04Report(false);
        else if (showOp03Report) setShowOp03Report(false);
        else if (showRecordSheet) setShowRecordSheet(false);
        else if (showInspectionPanel) setShowInspectionPanel(false);
        else if (showLayoutPanel) setShowLayoutPanel(false);
        else if (showMarkingPanel) setShowMarkingPanel(false);
        else if (showTaskPanel) {
          setShowTaskPanel(false);
          setTimeout(() => relockCanvasPointer(), 30);
        }
        else {
          setActiveMeasurement(null);
          // Release any stuck task/tool state when exiting Measurement Panel
          if (sceneRef.current?.getAutoTaskSnapshot().active) {
            sceneRef.current.cancelAutoTask();
          }
          sceneRef.current?.returnHeldObject();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [anyOverlayOpen, showSafetyWalkthrough, showSafetyBriefing, showAssessmentReport, showCenterFinding, showCoreOps, showFinalReport, showOp04Report, showOp03Report, showRecordSheet, showInspectionPanel, showLayoutPanel, showMarkingPanel, showTaskPanel]);

  const handleRequestLandscape = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen optional if blocked
    }
    InputManager.lockLandscapeOrientation();
  }, []);

  const handleBlockedStart = useCallback(() => {
    setShowSafetyWalkthrough(true);
  }, []);

  const handleStartPractical = useCallback(() => {
    if (InputManager.detectInitialPlatform() === 'mobile') {
      void handleRequestLandscape();
    }
    setSubModal('none');
    sceneRef.current?.startPractical();
    // Launch cinematic 3D animated Safety Walkthrough instead of manual checkbox list
    if (!safetyRef.current?.isAllCompleted()) {
      setShowSafetyWalkthrough(true);
    }
  }, [handleRequestLandscape]);

  const handleStartWorkbench = useCallback((stationId: StationId) => {
    if (InputManager.detectInitialPlatform() === 'mobile') {
      void handleRequestLandscape();
    }
    setSubModal('none');
    setShowSafetyWalkthrough(false);
    sceneRef.current?.startPractical();
    setTaskPanelStationId(stationId);
    setShowTaskPanel(true);
    // Focus chosen workbench smoothly right after entering the workshop
    setTimeout(() => {
      sceneRef.current?.focusWorkbench(stationId);
    }, 60);
  }, [handleRequestLandscape]);

  const handleWalkthroughStepChange = useCallback((stepId: string) => {
    sceneRef.current?.focusSafetyStep(stepId);
  }, []);

  const handleWalkthroughVerifyStep = useCallback((stepId: string) => {
    safetyRef.current?.markCompleted(stepId);
  }, []);

  const handleFinishWalkthrough = useCallback(() => {
    for (const item of MANDATORY_SAFETY_PRECAUTIONS) {
      safetyRef.current?.markCompleted(item.id);
    }
    setShowSafetyWalkthrough(false);
    sceneRef.current?.playSafetyCompleteChime();
    sceneRef.current?.focusSafetyStep('safety_acknowledge_rules');
  }, []);

  const handleResetSafetyChecklist = useCallback(() => {
    safetyRef.current?.resetChecklist();
    setShowTaskPanel(false);
    setShowSafetyWalkthrough(false);
    if (simStateRef.current?.getMode() === 'playing' || simStateRef.current?.getMode() === 'paused') {
      setSubModal('none');
      sceneRef.current?.returnToTitle();
    }
  }, []);

  const handlePause = useCallback(() => {
    setSubModal('none');
    sceneRef.current?.pausePractical();
  }, []);

  const handleResume = useCallback(() => {
    setSubModal('none');
    sceneRef.current?.resumePractical();
  }, []);

  const handleReturnToTitle = useCallback(() => {
    setSubModal('none');
    sceneRef.current?.returnToTitle();
  }, []);

  const handleExit = useCallback(() => {
    setSubModal('none');
    sceneRef.current?.exitWorkshop();
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<WorkshopSettings>) => {
    sceneRef.current?.applySettings(partial);
  }, []);

  const effectiveModal: ActiveModalType =
    subModal !== 'none'
      ? subModal
      : snapshot.mode === 'paused'
        ? 'pause'
        : 'none';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#12100e]">
      {/* Isolated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="Fitting Workshop 3D Viewport"
      />

      {/* Clean Main Menu / Title Screen — Safety runs as animated 3D gameplay tour after START */}
      {!isPortraitBlocked && snapshot.mode === 'title' && effectiveModal === 'none' && (
        <TitleScreen
          safetyCompleted={safetySnap.allCompleted}
          safetyProgressLabel={`${safetySnap.completedCount}/${safetySnap.totalCount}`}
          onStartPractical={handleStartPractical}
          onStartWorkbench={handleStartWorkbench}
          onBlockedStart={handleBlockedStart}
          onOpenInstructions={() => setSubModal('instructions')}
          onOpenControls={() => setSubModal('controls')}
          onOpenSettings={() => setSubModal('settings')}
        />
      )}

      {/* In-Game HUD */}
      {!isPortraitBlocked && snapshot.mode === 'playing' && (
        <>
          <RevivePerformPrompt
            visible={
              !showOperationScreen &&
              !anyOverlayOpen &&
              manPrompt.visible
            }
            screenX={manPrompt.screenX}
            screenY={manPrompt.screenY}
            holdDurationMs={1000}
            onComplete={() => setShowOperationScreen(true)}
          />

          {showOperationScreen && (
            <OperationScreen
              initialOperationId={initialOpId}
              onBackToLab={() => {
                setShowOperationScreen(false);
                setInitialOpId(undefined);
              }}
            />
          )}

          <WorkshopHUD
            snapshot={snapshot}
            op01={op01}
            op02={op02}
            op03={op03}
            op04={op04}
            op05={op05}
            onPause={() => {
              setActiveMeasurement(null);
              setShowRecordSheet(false);
              setShowMarkingPanel(false);
              setShowOp03Report(false);
              setShowLayoutPanel(false);
              setShowOp04Report(false);
              setShowInspectionPanel(false);
              setShowFinalReport(false);
              handlePause();
            }}
            onToggleMute={() =>
              handleUpdateSettings({ audioMuted: !snapshot.settings.audioMuted })
            }
            onOpenControls={() => {
              setActiveMeasurement(null);
              setShowRecordSheet(false);
              setShowMarkingPanel(false);
              setShowOp03Report(false);
              setShowLayoutPanel(false);
              setShowOp04Report(false);
              setShowInspectionPanel(false);
              setShowFinalReport(false);
              sceneRef.current?.pausePractical();
              setSubModal('controls');
            }}
            onDismissInspection={() => simStateRef.current?.clearInspectedDetail()}
            onSelectReferenceEdge={(edge) => sceneRef.current?.confirmReferenceEdge(edge)}
            onResetOp01={() => sceneRef.current?.resetOp01Progress()}
            onResetOp02={() => sceneRef.current?.resetOp02Progress()}
            onResetOp03={() => sceneRef.current?.resetOp03Progress()}
            onResetOp04={() => sceneRef.current?.resetOp04Progress()}
            onResetOp05={() => sceneRef.current?.resetOp05Progress()}
            onOpenRecordSheet={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              setShowRecordSheet(true);
            }}
            onOpenMeasure={() => sceneRef.current?.triggerMeasure()}
            onOpenMarking={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              setShowMarkingPanel(true);
            }}
            onOpenOp03Report={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              setShowOp03Report(true);
            }}
            onOpenLayout={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              setShowLayoutPanel(true);
            }}
            onOpenOp04Report={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              setShowOp04Report(true);
            }}
            onOpenInspection={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              setShowInspectionPanel(true);
            }}
            onToggleInspectionCamera={() => sceneRef.current?.toggleInspectionCamera()}
            onOpenFinalReport={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              setShowFinalReport(true);
            }}
            onOpenCoreOps={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              setShowCoreOps(true);
            }}
            onToggleInstructor={() => setShowInstructorCard((prev) => !prev)}
            instructorOpen={showInstructorCard}
            onToggleTaskPanel={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              if (!showTaskPanel) {
                const nextStation = snapshot.activeStationId ?? 'workbench_01';
                setTaskPanelStationId(nextStation);
              }
              setShowTaskPanel((prev) => !prev);
            }}
            taskPanelOpen={showTaskPanel}
            onOpenSafetyReview={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              setShowSafetyWalkthrough((prev) => !prev);
            }}
            safetyReviewOpen={showSafetyWalkthrough}
            onToggleMultiCam={() => setMultiCamOpen((prev) => !prev)}
            multiCamOpen={multiCamOpen}
            onSelectOp={(opId) => sceneRef.current?.setInstructorOp(opId)}
          />

          <MultiCameraOverlay
            visible={effectiveMultiCam}
            onClose={() => setMultiCamOpen(false)}
            stationLabel={
              (() => {
                const sid = autoTaskSnap?.activeSpec?.stationId ?? snapshot.activeStationId;
                return sid ? `WB-${sid.slice(-2)}` : undefined;
              })()
            }
          />

          {showSafetyWalkthrough && (
            <SafetyWalkthroughOverlay
              isMobile={snapshot.platform === 'mobile'}
              onStepChange={handleWalkthroughStepChange}
              onVerifyStep={handleWalkthroughVerifyStep}
              onComplete={handleFinishWalkthrough}
              onSkip={handleFinishWalkthrough}
            />
          )}

          {activeMeasurement && op02 && !showRecordSheet && !showMarkingPanel && !showLayoutPanel && !showFinalReport && (
            <MeasurementPanel
              instrument={activeMeasurement}
              displacementMm={measureDisplacement}
              locked={measureLocked}
              op02={op02}
              isMobile={snapshot.platform === 'mobile'}
              onSetDisplacement={(nextMm) => {
                const scene = sceneRef.current;
                if (!scene) return;
                scene.setInstrumentDisplacement(activeMeasurement, nextMm);
                setMeasureDisplacement(scene.getInstrumentDisplacement(activeMeasurement));
                setMeasureLocked(scene.isInstrumentLocked(activeMeasurement));
              }}
              onToggleLock={() => {
                const scene = sceneRef.current;
                if (!scene) return;
                scene.toggleInstrumentLock(activeMeasurement);
                setMeasureLocked(scene.isInstrumentLocked(activeMeasurement));
              }}
              onSetRuleZeroOffset={(offsetMm) => sceneRef.current?.setRuleZeroOffset(offsetMm)}
              onEngageRatchet={(feature) => sceneRef.current?.engageMicrometerRatchet(feature)}
              onToggleDepthAligned={() => sceneRef.current?.toggleDepthBaseAligned()}
              onSubmitReading={(feature, enteredMm) =>
                sceneRef.current?.submitMeasurement(activeMeasurement, feature, enteredMm) ?? {
                  accepted: false,
                  message: 'Simulator not ready.',
                }
              }
              onOpenRecordSheet={() => {
                if (document.pointerLockElement) document.exitPointerLock?.();
                setShowRecordSheet(true);
              }}
              onClose={() => {
                setActiveMeasurement(null);
                if (sceneRef.current?.getAutoTaskSnapshot().active) {
                  sceneRef.current.cancelAutoTask();
                }
                sceneRef.current?.returnHeldObject();
              }}
            />
          )}

          {showRecordSheet && op02 && (
            <RecordSheetModal
              op01={op01}
              op02={op02}
              onClose={() => setShowRecordSheet(false)}
            />
          )}

          {showMarkingPanel && op03 && !showOp03Report && (
            <MarkingPanel
              op03={op03}
              expectedDatumEdge={op01?.referenceEdge ?? null}
              isMobile={snapshot.platform === 'mobile'}
              initialTab={markingInitialTab}
              onPlaceWorkpiece={() => sceneRef.current?.placeWorkpieceOnWb03Plate()}
              onWipeSurfacePlate={(m) => sceneRef.current?.applySurfacePlateCloth(m)}
              onConfirmStability={() => sceneRef.current?.confirmOp03Stability()}
              onWipeWorkpiece={(m) => sceneRef.current?.applyOp03WorkpieceWipe(m)}
              onApplyDye={(u, v, m) => sceneRef.current?.applyOp03Dye(u, v, m)}
              onSelectDatum={(edge) => sceneRef.current?.selectOp03Datum(edge)}
              onSetHeightGauge={(p) => sceneRef.current?.setOp03HeightGauge(p)}
              onSetSurfaceGauge={(p) => sceneRef.current?.setOp03SurfaceGauge(p)}
              onSetActiveLine={(id) => sceneRef.current?.setOp03ActiveLine(id)}
              onBeginScribe={(t, pt, id) => sceneRef.current?.beginOp03Scribe(t, pt, id) ?? { started: false, reason: 'Not ready' }}
              onStepScribe={(pt) => sceneRef.current?.stepOp03Scribe(pt)}
              onFinishScribe={(t, id) => sceneRef.current?.finishOp03Scribe(t, id) ?? { accepted: false, message: 'Not ready' }}
              onEraseLine={(id) => sceneRef.current?.eraseOp03Line(id)}
              onOpenReport={() => setShowOp03Report(true)}
              onClose={() => {
                setShowMarkingPanel(false);
                setMarkingInitialTab(undefined);
              }}
            />
          )}

          {showOp03Report && op03 && (
            <Op03ReportModal op03={op03} onClose={() => setShowOp03Report(false)} />
          )}

          {showLayoutPanel && op04 && !showOp04Report && (
            <LayoutPanel
              op04={op04}
              expectedDatumEdge={op01?.referenceEdge ?? null}
              isMobile={snapshot.platform === 'mobile'}
              initialTab={layoutInitialTab}
              onPlaceWorkpiece={() => sceneRef.current?.placeWorkpieceOnWb04Support()}
              onConfirmDatumAndStability={(edge) => sceneRef.current?.confirmOp04DatumAndStability(edge)}
              onSetTrySquare={(p) => sceneRef.current?.setOp04TrySquare(p)}
              onBeginPerpStroke={(pt) => sceneRef.current?.beginOp04PerpStroke(pt) ?? { started: false, reason: 'Not ready' }}
              onStepLiveStroke={(pt) => sceneRef.current?.stepOp04LiveStroke(pt)}
              onFinishPerpStroke={(id) => sceneRef.current?.finishOp04PerpStroke(id) ?? { accepted: false, message: 'Not ready' }}
              onSetProtractor={(p) => sceneRef.current?.setOp04Protractor(p)}
              onBeginAngularStroke={(pt) => sceneRef.current?.beginOp04AngularStroke(pt) ?? { started: false, reason: 'Not ready' }}
              onFinishAngularStroke={() => sceneRef.current?.finishOp04AngularStroke() ?? { accepted: false, message: 'Not ready' }}
              onSetDivider={(p) => sceneRef.current?.setOp04Divider(p)}
              onBeginDividerSweep={(a) => sceneRef.current?.beginOp04DividerSweep(a) ?? { started: false, reason: 'Not ready' }}
              onStepDividerSweep={(a) => sceneRef.current?.stepOp04DividerSweep(a)}
              onFinishDividerSweep={() => sceneRef.current?.finishOp04DividerSweep() ?? { accepted: false, message: 'Not ready' }}
              onSetPunchPosition={(p) => sceneRef.current?.setOp04PunchPosition(p)}
              onPerformHammerStrike={(p) => sceneRef.current?.performOp04HammerStrike(p) ?? { valid: false, message: 'Not ready' }}
              onEraseFeature={(id) => sceneRef.current?.eraseOp04Feature(id)}
              onOpenReport={() => setShowOp04Report(true)}
              onClose={() => {
                setShowLayoutPanel(false);
                setLayoutInitialTab(undefined);
              }}
            />
          )}

          {showOp04Report && op04 && (
            <Op04ReportModal op04={op04} onClose={() => setShowOp04Report(false)} />
          )}

          {showInspectionPanel && op05 && !showFinalReport && (
            <InspectionPanel
              op05={op05}
              op04={op04}
              expectedDatumEdge={op01?.referenceEdge ?? null}
              onConfirmSetup={() => sceneRef.current?.confirmOp05Setup()}
              onSetActiveStage={(id) => sceneRef.current?.setOp05ActiveStage(id)}
              onToggleCamera={() => sceneRef.current?.toggleInspectionCamera()}
              onSetCameraZoom={(z) => sceneRef.current?.setOp05InspectionCamera(true, z)}
              onRotateWorkpiece={(deg) => sceneRef.current?.rotateOp05Workpiece(deg)}
              onFlipWorkpieceFace={() => sceneRef.current?.flipOp05WorkpieceFace()}
              onSetSteelRuleAlign={(p) => sceneRef.current?.setOp05SteelRuleAlign(p)}
              onSetVernierJawAlign={(p) => sceneRef.current?.setOp05VernierJawAlign(p)}
              onRecordDimensional={(p) => sceneRef.current?.recordOp05DimensionalCheck(p) ?? { accepted: false, message: 'Not ready' }}
              onSetOutsideCaliper={(p) => sceneRef.current?.setOp05OutsideCaliper(p)}
              onRecordOutsideCaliper={(f) => sceneRef.current?.recordOp05OutsideCaliperCheck(f) ?? { accepted: false, message: 'Not ready' }}
              onSetTrySquare={(p) => sceneRef.current?.setOp05TrySquareCheck(p)}
              onRecordTrySquare={(id) => sceneRef.current?.recordOp05TrySquareCheck(id) ?? { accepted: false, message: 'Not ready' }}
              onSetProtractor={(p) => sceneRef.current?.setOp05ProtractorCheck(p)}
              onRecordProtractor={() => sceneRef.current?.recordOp05ProtractorCheck() ?? { accepted: false, message: 'Not ready' }}
              onMoveLoupe={(x, y) => sceneRef.current?.moveOp05MagnifierLoupe(x, y)}
              onRecordLoupeLineVerdict={(id, v) => sceneRef.current?.recordOp05MagnifierLineVerdict(id, v) ?? { accepted: false, message: 'Not ready' }}
              onRecordLoupeVerdict={(cid, v) => sceneRef.current?.recordOp05MagnifierVerdict(cid, v) ?? { accepted: false, message: 'Not ready' }}
              onOpenReport={() => setShowFinalReport(true)}
              onClose={() => setShowInspectionPanel(false)}
            />
          )}

          {showFinalReport && op05 && (
            <FinalReportModal
              op05={op05}
              onToggleCheck={(id) =>
                sceneRef.current?.toggleOp05Check(id) ?? {
                  accepted: false,
                  message: 'Simulator not ready.',
                }
              }
              onSignOff={() =>
                sceneRef.current?.signOffOp05() ?? {
                  accepted: false,
                  message: 'Simulator not ready.',
                  blockers: ['Simulator not ready.'],
                }
              }
              onClose={() => setShowFinalReport(false)}
            />
          )}

          {showCoreOps && (
            <CoreOperationsModal
              completionMap={{
                surface_marking: Boolean(op03?.surfaceMarkingComplete),
                center_finding: centerFinding.completed,
                try_square_checking: Boolean(op05?.trySquareCheck.verified),
                divider_usage: Boolean((op04?.layoutAccuracy.circularDone ?? 0) >= (op04?.layoutAccuracy.circularTotal ?? 2)),
                center_punching: Boolean((op04?.layoutAccuracy.punchDone ?? 0) >= (op04?.layoutAccuracy.punchTotal ?? 3)),
              }}
              onLaunchOperation={(id: CoreOperationId) => {
                setShowCoreOps(false);
                const opMap: Record<CoreOperationId, TenOperationId> = {
                  surface_marking: 'surface_marking',
                  center_finding: 'centre_finding',
                  try_square_checking: 'try_square',
                  divider_usage: 'divider',
                  center_punching: 'layout',
                };
                setInitialOpId(opMap[id]);
                setShowOperationScreen(true);
              }}
              onClose={() => setShowCoreOps(false)}
            />
          )}

          {showCenterFinding && (
            <CenterFindingPanel
              snapshot={centerFinding}
              onWipePlate={() => centerFindingRef.current?.wipeSurfacePlate(25)}
              onSetVBlockFlush={(flush) => centerFindingRef.current?.setVBlockFlush(flush)}
              onSetRoundBarSeated={(seated) =>
                centerFindingRef.current?.setRoundBarSeated(seated) ?? { accepted: false, message: 'Not ready' }
              }
              onSelectTool={(t) => centerFindingRef.current?.selectTool(t)}
              onSetBarRotation={(deg) => centerFindingRef.current?.setBarRotation(deg)}
              onSetJennyOpening={(mm) => centerFindingRef.current?.setJennyOpening(mm)}
              onScribeLine={() =>
                centerFindingRef.current?.scribeLine() ?? { accepted: false, message: 'Not ready' }
              }
              onClearLines={() => centerFindingRef.current?.clearLines()}
              onMarkCenter={(x, y) =>
                centerFindingRef.current?.markCenterPoint(x, y) ?? { accepted: false, message: 'Not ready' }
              }
              onReset={() => centerFindingRef.current?.reset()}
              onClose={() => setShowCenterFinding(false)}
            />
          )}

          {showTaskPanel && autoTaskSnap && (
            <WorkAreaTaskPanel
              stationId={taskPanelStationId}
              tasks={sceneRef.current?.getStationAutoTasks(taskPanelStationId) ?? []}
              autoTaskSnap={autoTaskSnap}
              isMobile={snapshot.platform === 'mobile'}
              onSelectStation={(stId) => {
                setTaskPanelStationId(stId);
                sceneRef.current?.focusWorkbench(stId);
              }}
              onStartTask={(taskId) =>
                sceneRef.current?.startAutoTask(taskId) ?? {
                  ok: false,
                  reason: 'Simulator not ready.',
                }
              }
              onPauseTask={() => sceneRef.current?.pauseAutoTask()}
              onResumeTask={() => sceneRef.current?.resumeAutoTask()}
              onReplayTask={(taskId) =>
                sceneRef.current?.replayAutoTask(taskId) ?? {
                  ok: false,
                  reason: 'Simulator not ready.',
                }
              }
              onCancelTask={() => sceneRef.current?.cancelAutoTask()}
              onResetStation={(stId) => sceneRef.current?.resetAutoTasks(stId)}
              onSetMode={(m) => sceneRef.current?.setAutoTaskMode(m)}
              onSetSpeed={(s) => sceneRef.current?.setAutoTaskSpeed(s)}
              onSetCameraMode={(cm) => sceneRef.current?.setAutoTaskCameraMode(cm)}
              onSeekProgress={(r) => sceneRef.current?.seekAutoTask(r)}
              onStepPhase={(d) => sceneRef.current?.stepAutoTaskPhase(d)}
              onUpdateManualParams={(p) => sceneRef.current?.updateAutoTaskManualParams(p)}
              onResetManualParams={() => sceneRef.current?.resetAutoTaskManualParams()}
              onClose={() => {
                setShowTaskPanel(false);
                setTimeout(() => relockCanvasPointer(), 30);
              }}
            />
          )}

          {/* VirtualInstructorCard removed per user request for a cleaner 3D viewport */}

          {showSafetyBriefing && instructorSnap && (
            <SafetyBriefingModal
              opId={instructorSnap.activeOpId}
              checkedIds={instructorSnap.checkedSafetyItems}
              alreadyCleared={instructorSnap.safetyCleared}
              onToggleItem={(itemId) =>
                sceneRef.current?.toggleInstructorSafetyItem(instructorSnap.activeOpId, itemId)
              }
              onConfirm={() =>
                sceneRef.current?.confirmInstructorSafety(instructorSnap.activeOpId) ?? {
                  accepted: false,
                  message: 'Simulator not ready.',
                }
              }
              onClose={() => setShowSafetyBriefing(false)}
            />
          )}

          {showAssessmentReport && instructorSnap && (
            <PracticalAssessmentModal
              report={instructorSnap.report}
              onResetOperation={() => sceneRef.current?.resetInstructorOp(instructorSnap.activeOpId)}
              onClose={() => setShowAssessmentReport(false)}
            />
          )}

          {snapshot.platform === 'mobile' && !anyOverlayOpen && (
            <MobileControls
              activePrompt={snapshot.activePrompt}
              heldObjectId={snapshot.heldObjectId}
              heldObjectName={snapshot.heldObjectName}
              heldHasMechanism={snapshot.heldHasMechanism}
              heldHasLock={snapshot.heldHasLock}
              heldIsLocked={snapshot.heldIsLocked}
              isCloseInspecting={snapshot.isCloseInspecting}
              onMoveVector={(x, y) => sceneRef.current?.setMobileMove(x, y)}
              onLookDelta={(dx, dy) => sceneRef.current?.addMobileLookDelta(dx, dy)}
              onInteract={() => sceneRef.current?.triggerInteract()}
              onPrimary={() => sceneRef.current?.triggerPrimary()}
              onPrimaryHoldChange={(active) => sceneRef.current?.setMobilePrimaryHold(active)}
              onSecondary={() => sceneRef.current?.triggerSecondary()}
              onCloseInspect={() => sceneRef.current?.triggerCloseInspect()}
              onLockToggle={() => sceneRef.current?.triggerLockToggle()}
              onRotate={() => sceneRef.current?.triggerRotate()}
              onAdjust={(dir) => sceneRef.current?.triggerAdjust(dir)}
              onMeasure={() => sceneRef.current?.triggerMeasure()}
              onMark={() => sceneRef.current?.triggerMark()}
              onLayout={() => sceneRef.current?.triggerLayout()}
              onInspectWb={() => sceneRef.current?.triggerInspectWorkbench()}
              onToggleCam={() => sceneRef.current?.triggerInspectionCamera()}
            />
          )}
        </>
      )}

      {/* Exited Session View */}
      {!isPortraitBlocked && snapshot.mode === 'exited' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(12, 10, 8, 0.88)' }}
        >
          <div className="max-w-sm w-full rounded-lg border border-amber-800/50 bg-[#171411] p-6 text-center text-amber-50">
            <div className="text-xs font-mono uppercase tracking-widest text-[#e5a918]">
              Session Closed
            </div>
            <h2 className="text-xl font-bold text-white mt-1">
              Workshop Simulator Exited
            </h2>
            <p className="text-xs text-stone-300 mt-2">
              You have left the Fitting Workshop Virtual Laboratory. Re-enter anytime to continue inspection.
            </p>
            <button
              type="button"
              onClick={handleReturnToTitle}
              className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded bg-[#e5a918] text-stone-950 font-semibold text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Return to Main Menu
            </button>
          </div>
        </div>
      )}

      {/* Pause / Instructions / Controls / Settings Modals */}
      {!isPortraitBlocked && (
        <Modals
          activeModal={effectiveModal}
          isPlayingOrPaused={snapshot.mode === 'paused' || snapshot.mode === 'playing'}
          settings={snapshot.settings}
          onCloseModal={() => setSubModal('none')}
          onResume={handleResume}
          onRestart={handleStartPractical}
          onReturnToTitle={handleReturnToTitle}
          onOpenModal={(m) => setSubModal(m)}
          onUpdateSettings={handleUpdateSettings}
        />
      )}

      {/* Strict Landscape-Only Lock Overlay for Portrait Mobile & Tablet Viewports */}
      {isPortraitBlocked && (
        <div
          data-testid="rotate-landscape-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center p-6 text-center"
          style={{ backgroundColor: 'rgba(14, 12, 10, 0.96)' }}
        >
          <div className="max-w-xs w-full rounded-lg border border-amber-600/50 bg-[#1a1714] p-6 text-amber-50 shadow-2xl">
            <div className="mx-auto w-14 h-14 rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center mb-4">
              <Smartphone className="w-7 h-7 text-[#e5a918] -rotate-90" />
            </div>
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#e5a918]">
              Landscape Mode Only
            </div>
            <h2 className="text-xl font-bold text-white mt-1">
              Rotate Your Device
            </h2>
            <p className="text-xs text-stone-300 mt-2.5 leading-relaxed">
              The Fitting Workshop Virtual Laboratory operates exclusively in landscape
              orientation for full workbench visibility and controls.
            </p>
            <button
              type="button"
              onClick={handleRequestLandscape}
              className="mt-5 w-full py-2.5 px-4 rounded bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 font-semibold text-xs tracking-wide cursor-pointer"
            >
              LOCK LANDSCAPE VIEW
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
