import React from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Compass,
  Eye,
  GraduationCap,
  HelpCircle,
  Lock,
  Package,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Ruler,
  Search,
  ShieldCheck,
  Unlock,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { WorkpieceEdgeId } from '../config/operation01Config';
import { mapObjectIdToInstrument } from '../config/operation02Config';
import { mapObjectIdToMarkingTool } from '../config/operation03Config';
import { mapObjectIdToLayoutTool } from '../config/operation04Config';
import { mapObjectIdToInspectionTool } from '../config/operation05Config';
import { WORKBENCH_STATIONS } from '../config/workshopConfig';
import { Op05Snapshot } from '../simulation/FinalInspectionState';
import { Op04Snapshot } from '../simulation/GeometricalLayoutState';
import { Op02Snapshot } from '../simulation/MeasurementPracticalState';
import { Op03Snapshot } from '../simulation/SurfaceMarkingState';
import { Op01Snapshot } from '../simulation/WorkpiecePreparationState';
import { SimulationSnapshot } from '../types/workshop';

interface WorkshopHUDProps {
  snapshot: SimulationSnapshot;
  op01: Op01Snapshot | null;
  op02: Op02Snapshot | null;
  op03: Op03Snapshot | null;
  op04: Op04Snapshot | null;
  op05: Op05Snapshot | null;
  onPause: () => void;
  onToggleMute: () => void;
  onOpenControls: () => void;
  onDismissInspection: () => void;
  onSelectReferenceEdge: (edge: WorkpieceEdgeId) => void;
  onResetOp01: () => void;
  onResetOp02: () => void;
  onResetOp03: () => void;
  onResetOp04: () => void;
  onResetOp05: () => void;
  onOpenRecordSheet: () => void;
  onOpenMeasure: () => void;
  onOpenMarking: () => void;
  onOpenOp03Report: () => void;
  onOpenLayout: () => void;
  onOpenOp04Report: () => void;
  onOpenInspection: () => void;
  onToggleInspectionCamera: () => void;
  onOpenFinalReport: () => void;
  onOpenCoreOps: () => void;
  onToggleInstructor: () => void;
  instructorOpen: boolean;
  onToggleTaskPanel: () => void;
  taskPanelOpen: boolean;
  onOpenSafetyReview: () => void;
  safetyReviewOpen: boolean;
  onToggleMultiCam: () => void;
  multiCamOpen: boolean;
  onSelectOp: (opId: 'op01' | 'op02' | 'op03' | 'op04' | 'op05') => void;
}

const EDGE_SHORT_LABELS: Array<{ id: WorkpieceEdgeId; label: string }> = [
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
];

export const WorkshopHUD: React.FC<WorkshopHUDProps> = ({
  snapshot,
  op01,
  op02,
  op03,
  op04,
  op05,
  onPause,
  onToggleMute,
  onOpenControls,
  onDismissInspection,
  onSelectReferenceEdge,
  onResetOp01,
  onResetOp02,
  onResetOp03,
  onResetOp04,
  onResetOp05,
  onOpenRecordSheet,
  onOpenMeasure,
  onOpenMarking,
  onOpenOp03Report,
  onOpenLayout,
  onOpenOp04Report,
  onOpenInspection,
  onToggleInspectionCamera,
  onOpenFinalReport,
  onOpenCoreOps,
  onToggleInstructor,
  instructorOpen,
  onToggleTaskPanel,
  taskPanelOpen,
  onOpenSafetyReview,
  safetyReviewOpen,
  onToggleMultiCam,
  multiCamOpen,
  onSelectOp,
}) => {
  type OpKey = 'op01' | 'op02' | 'op03' | 'op04' | 'op05';
  const [selectedOp, setSelectedOp] = React.useState<OpKey | 'auto'>('auto');
  const visitedCount = snapshot.visitedStations.length;
  const inspectedCount = snapshot.inspectedIds.length;
  const prompt = snapshot.activePrompt;
  const isMobile = snapshot.platform === 'mobile';
  const heldInstrument = mapObjectIdToInstrument(snapshot.heldObjectId);
  const heldMarkingTool = mapObjectIdToMarkingTool(snapshot.heldObjectId);
  const heldLayoutTool = mapObjectIdToLayoutTool(snapshot.heldObjectId);

  const autoOp: OpKey =
    snapshot.activeStationId === 'workbench_05' || op04?.operation04Complete
      ? 'op05'
      : snapshot.activeStationId === 'workbench_04' || op03?.surfaceMarkingComplete
        ? 'op04'
        : snapshot.activeStationId === 'workbench_03' || op02?.operationComplete
          ? 'op03'
          : snapshot.activeStationId === 'workbench_02' || op01?.preparationComplete || op02?.transferredToWb02
            ? 'op02'
            : 'op01';

  const activeOp: OpKey = selectedOp === 'auto' ? autoOp : selectedOp;
  const opDoneMap: Record<OpKey, boolean> = {
    op01: Boolean(op01?.preparationComplete),
    op02: Boolean(op02?.operationComplete),
    op03: Boolean(op03?.surfaceMarkingComplete),
    op04: Boolean(op04?.operation04Complete),
    op05: Boolean(op05?.overallPassed),
  };
  const isCurrentDone = opDoneMap[activeOp];
  const currentError =
    activeOp === 'op01'
      ? op01?.errorMessage
      : activeOp === 'op02'
        ? op02?.errorMessage
        : activeOp === 'op03'
          ? op03?.errorMessage
          : activeOp === 'op04'
            ? op04?.errorMessage
            : null;
  const currentMsg =
    activeOp === 'op01'
      ? op01?.instructorMessage
      : activeOp === 'op02'
        ? op02?.instructorMessage
        : activeOp === 'op03'
          ? op03?.instructorMessage
          : activeOp === 'op04'
            ? op04?.instructorMessage
            : op05?.instructorMessage;
  const currentBadge =
    activeOp === 'op01'
      ? op01?.preparationComplete ? 'OP 01 · DONE' : `OP 01 · STEP ${op01?.stepNumber ?? 1}/6`
      : activeOp === 'op02'
        ? op02?.operationComplete ? 'OP 02 · DONE' : `OP 02 · STEP ${op02?.stepNumber ?? 1}/6`
        : activeOp === 'op03'
          ? op03?.surfaceMarkingComplete ? 'OP 03 · DONE' : `OP 03 · STEP ${op03?.stepNumber ?? 1}/5`
          : activeOp === 'op04'
            ? op04?.operation04Complete ? 'OP 04 · DONE' : `OP 04 · STEP ${op04?.stepNumber ?? 1}/5`
            : op05?.overallPassed ? 'OP 05 · PASSED' : 'OP 05 · FINAL QA';
  const showingOp02 = activeOp === 'op02' && Boolean(op02);
  const showingOp01 = activeOp === 'op01' && Boolean(op01);

  const handleResetActive = () => {
    if (activeOp === 'op01') onResetOp01();
    else if (activeOp === 'op02') onResetOp02();
    else if (activeOp === 'op03') onResetOp03();
    else if (activeOp === 'op04') onResetOp04();
    else onResetOp05();
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Top Perimeter Clusters — clean minimal HUD leaving 3D workshop wide open */}
      <div className="flex items-start justify-between p-2.5 sm:p-4 gap-3">
        {/* Top-Right: Tasks-to-do Card (desktop/tablet only) + Utility Buttons */}
        <div className="flex items-start gap-2 shrink-0">
          {!isMobile && (
            <div
              className="hidden lg:block px-3 py-2 rounded border border-amber-900/50 border-r-4 border-r-[#e5a918] text-amber-50 max-w-[230px]"
              style={{ backgroundColor: 'rgba(19, 17, 15, 0.88)' }}
            >
            <div className="flex items-center justify-between gap-3">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#e5a918]">
                Tasks To Do
              </span>
              <span className="text-[10px] font-mono tabular-nums text-stone-300">
                {inspectedCount} Inspected
              </span>
            </div>
            <p className="text-xs text-stone-200 mt-0.5 leading-snug">
              <strong className="text-amber-300">E</strong> pick up ·{' '}
              <strong className="text-amber-300">LMB</strong> operate/scrub ·{' '}
              <strong className="text-amber-300">I</strong> inspect.
            </p>
            </div>
          )}

          <div className="flex flex-col items-start gap-1.5 pointer-events-auto">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                aria-label={snapshot.settings.audioMuted ? 'Unmute audio' : 'Mute audio'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded border border-amber-900/60 text-stone-200 hover:text-white hover:border-[#e5a918] cursor-pointer"
                style={{ backgroundColor: 'rgba(19, 17, 15, 0.88)' }}
              >
                {snapshot.settings.audioMuted ? (
                  <VolumeX className="w-4 h-4 text-stone-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#e5a918]" />
                )}
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Controls help"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenControls();
                }}
                className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded border border-amber-900/60 text-stone-200 hover:text-white hover:border-[#e5a918] cursor-pointer"
                style={{ backgroundColor: 'rgba(19, 17, 15, 0.88)' }}
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause simulation"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded border border-amber-900/60 text-stone-200 hover:text-white hover:border-[#e5a918] cursor-pointer"
                style={{ backgroundColor: 'rgba(19, 17, 15, 0.88)' }}
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Action Buttons directly below Volume: TASKS, SAFETY, OPS */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                tabIndex={-1}
                data-testid="toggle-task-panel-btn"
                title="Open Work Area Automatic Task Selection Panel"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleTaskPanel();
                }}
                className={`px-2.5 py-1.5 rounded border text-[11px] sm:text-xs font-mono flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-md ${
                  taskPanelOpen
                    ? 'border-emerald-400 bg-emerald-900/90 text-emerald-100'
                    : 'border-emerald-600/80 bg-emerald-950/90 text-emerald-200 hover:border-emerald-300'
                }`}
              >
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                <span>TASKS</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="review-safety-hud-btn"
                title="Review Safety Checklist"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenSafetyReview();
                }}
                className={`px-2.5 py-1.5 rounded border text-[11px] sm:text-xs font-mono flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-md ${
                  safetyReviewOpen
                    ? 'border-emerald-400 bg-emerald-900/90 text-emerald-100'
                    : 'border-emerald-700/80 bg-stone-900/90 text-emerald-300 hover:border-emerald-400'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>SAFETY</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="open-core-ops-btn"
                title="Open 5 Main Fitting Operations"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenCoreOps();
                }}
                className="px-2.5 py-1.5 rounded border border-sky-500/80 bg-sky-950/90 text-[11px] sm:text-xs font-mono text-sky-200 hover:border-sky-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-md"
              >
                <Wrench className="w-3.5 h-3.5 text-sky-400" />
                <span>OPS</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Transient Status Toast (placement conflict / clamp notice) */}
      {snapshot.statusMessage && !snapshot.isCloseInspecting && (
        <div
          data-testid="status-toast"
          className={`fixed left-1/2 ${
            isMobile ? 'top-[76px]' : 'top-[96px]'
          } -translate-x-1/2 px-3 py-1 rounded border border-amber-700/70 text-[10px] sm:text-[11px] font-mono text-amber-100 max-w-[78vw] truncate`}
          style={{ backgroundColor: 'rgba(22, 18, 14, 0.92)' }}
        >
          {snapshot.statusMessage}
        </div>
      )}

      {/* Exact Center Precision Crosshair (hidden during close 3D inspection) */}
      {!snapshot.isCloseInspecting && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5">
            <circle
              cx="12"
              cy="12"
              r="2"
              fill={prompt ? '#e5a918' : '#fef3c7'}
              stroke="#1c1917"
              strokeWidth="1"
            />
            <line
              x1="12"
              y1="2"
              x2="12"
              y2="7"
              stroke={prompt ? '#e5a918' : 'rgba(254,243,199,0.75)'}
              strokeWidth="1.5"
            />
            <line
              x1="12"
              y1="17"
              x2="12"
              y2="22"
              stroke={prompt ? '#e5a918' : 'rgba(254,243,199,0.75)'}
              strokeWidth="1.5"
            />
            <line
              x1="2"
              y1="12"
              x2="7"
              y2="12"
              stroke={prompt ? '#e5a918' : 'rgba(254,243,199,0.75)'}
              strokeWidth="1.5"
            />
            <line
              x1="17"
              y1="12"
              x2="22"
              y2="12"
              stroke={prompt ? '#e5a918' : 'rgba(254,243,199,0.75)'}
              strokeWidth="1.5"
            />
          </svg>
        </div>
      )}

      {/* Contextual Interaction Indicator (hidden for workbench zones per user request) */}
      {prompt && prompt.category !== 'workbench' && !snapshot.isCloseInspecting && (
        <div
          data-testid="interaction-prompt"
          className="fixed left-1/2 top-[56%] -translate-x-1/2 px-3 py-1.5 rounded border border-[#e5a918]/80 text-center max-w-[78vw] sm:max-w-md"
          style={{ backgroundColor: 'rgba(19, 17, 15, 0.90)' }}
        >
          <div className="flex items-center justify-center gap-2">
            <span className="text-xs sm:text-sm font-semibold text-amber-50 truncate">
              {prompt.primaryPrompt}
            </span>
            {prompt.mechanicalReadout && (
              <span
                data-testid="prompt-mechanical-readout"
                className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 whitespace-nowrap"
              >
                {prompt.mechanicalReadout}
              </span>
            )}
          </div>
          {prompt.secondaryPrompt && (
            <div className="text-[10px] sm:text-[11px] font-mono text-[#e5a918] mt-0.5 truncate">
              {prompt.secondaryPrompt}
            </div>
          )}
        </div>
      )}

      {/* Close 3D Inspection Bar */}
      {snapshot.isCloseInspecting && (
        <div
          data-testid="close-inspection-bar"
          className="fixed top-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded border border-sky-400/70 flex items-center gap-2 text-[11px] font-mono text-sky-100 whitespace-nowrap"
          style={{ backgroundColor: 'rgba(14, 20, 28, 0.92)' }}
        >
          <Eye className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>
            Close Inspection · {isMobile ? 'Drag to rotate' : 'Mouse drag to rotate · Wheel to zoom · ESC / I to exit'}
          </span>
        </div>
      )}

      {/* Held Tool Bar */}
      {snapshot.heldObjectName && (
        <div
          data-testid="held-tool-bar"
          className={`fixed z-20 ${
            isMobile ? 'top-[102px] left-1/2 -translate-x-1/2' : 'bottom-[104px] left-1/2 -translate-x-1/2'
          } px-3 py-1.5 rounded border border-emerald-500/70 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] font-mono text-emerald-100 max-w-[92vw] sm:max-w-2xl`}
          style={{ backgroundColor: 'rgba(19, 17, 15, 0.92)' }}
        >
          <Package className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="font-semibold text-white">{snapshot.heldObjectName}</span>
          {snapshot.heldHoldingMode && (
            <span className="text-emerald-300/90">
              [{snapshot.heldHoldingMode === 'two_handed' ? '2-Hand' : '1-Hand'}]
            </span>
          )}
          {snapshot.heldMechanicalReadout && (
            <span
              data-testid="held-mechanical-readout"
              className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 tabular-nums"
            >
              {snapshot.heldMechanicalReadout}
            </span>
          )}
          {snapshot.heldHasLock && (
            <span className="inline-flex items-center gap-0.5 text-stone-300">
              {snapshot.heldIsLocked ? (
                <Lock className="w-3 h-3 text-amber-400" />
              ) : (
                <Unlock className="w-3 h-3 text-stone-400" />
              )}
            </span>
          )}
          {!isMobile && heldInstrument && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="desktop-measure-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenMeasure();
              }}
              className="pointer-events-auto px-2 py-0.5 rounded border border-sky-400/70 bg-sky-950/80 text-sky-200 hover:border-sky-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Ruler className="w-3 h-3" />
              M Measure
            </button>
          )}
          {!isMobile && heldMarkingTool && heldMarkingTool !== 'cleaning_cloth' && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="desktop-mark-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenMarking();
              }}
              className="pointer-events-auto px-2 py-0.5 rounded border border-amber-400/70 bg-amber-950/80 text-amber-200 hover:border-amber-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <PenTool className="w-3 h-3" />
              K Mark
            </button>
          )}
          {!isMobile && heldLayoutTool && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="desktop-layout-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLayout();
              }}
              className="pointer-events-auto px-2 py-0.5 rounded border border-amber-400/70 bg-amber-950/80 text-amber-200 hover:border-amber-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Compass className="w-3 h-3" />
              G Layout
            </button>
          )}
          {!isMobile && mapObjectIdToInspectionTool(snapshot.heldObjectId) && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="desktop-inspect-wb-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenInspection();
              }}
              className="pointer-events-auto px-2 py-0.5 rounded border border-emerald-400/70 bg-emerald-950/80 text-emerald-200 hover:border-emerald-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <Search className="w-3 h-3" />
              V Inspect
            </button>
          )}
          {!isMobile && (
            <span className="text-stone-400">
              · {snapshot.heldHasMechanism ? 'LMB/Wheel Adjust · ' : ''}
              {snapshot.heldHasLock ? 'L Lock · ' : ''}
              I Inspect · R Rotate · Z Cam · RMB Place
            </span>
          )}
        </div>
      )}

      {/* Subtle Inspection Camera Optical Zoom Reticle Overlay */}
      {op05?.inspectionCameraActive && !snapshot.isCloseInspecting && (
        <div
          data-testid="inspection-camera-overlay"
          className="fixed inset-0 pointer-events-none"
        >
          <div className="fixed bottom-[112px] left-1/2 -translate-x-1/2 px-2.5 py-1 rounded border border-sky-400/70 text-[10px] font-mono text-sky-200 tracking-wider" style={{ backgroundColor: 'rgba(10, 20, 32, 0.85)' }}>
            INSPECTION CAMERA · {op05.inspectionCameraZoom.toFixed(1)}× OPTICAL ZOOM · PRESS Z TO EXIT
          </div>
          <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 rounded-full border border-sky-400/45" />
        </div>
      )}

      {/* Inspected Object Card (hidden for workbench zones per user request) */}
      {snapshot.inspectedDetail && snapshot.inspectedDetail.metadata.category !== 'workbench' && (
        <div
          data-testid="inspection-detail-card"
          className={`fixed z-20 ${
            isMobile
              ? 'top-[96px] left-2 w-[252px] max-h-[172px] overflow-y-auto p-2.5'
              : 'bottom-[104px] left-4 max-w-sm p-4'
          } rounded border border-amber-700/60 text-amber-50 pointer-events-auto`}
          style={{ backgroundColor: 'rgba(19, 17, 15, 0.94)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#e5a918]">
                {snapshot.inspectedDetail.metadata.category} · Inspection
              </div>
              <h2 className="text-xs sm:text-base font-bold text-white mt-0.5 leading-tight">
                {snapshot.inspectedDetail.metadata.name}
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close inspection details"
              onClick={onDismissInspection}
              className="p-1 text-stone-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[11px] sm:text-xs text-stone-300 mt-1 leading-snug">
            {snapshot.inspectedDetail.metadata.description}
          </p>

          <div className="mt-2 pt-1.5 border-t border-stone-700/80 text-[10px] sm:text-[11px] font-mono text-stone-300 space-y-0.5">
            <div className="truncate">Spec: {snapshot.inspectedDetail.metadata.specification}</div>
            {snapshot.inspectedDetail.state.mechanicalReadout && (
              <div className="text-amber-300 tabular-nums">
                Reading: {snapshot.inspectedDetail.state.mechanicalReadout}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Held-Tool Action Pill when player is holding a tool */}
      {snapshot.heldObjectId && !taskPanelOpen && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-20 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            data-testid="held-tool-perform-btn"
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock?.();
              window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }));
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-full border border-[#f0b929] bg-[#1a150e]/95 hover:bg-[#e5a918] text-amber-50 hover:text-stone-950 font-mono text-xs font-bold shadow-2xl cursor-pointer transition-colors"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>[W] Perform Tool Task · Set Manually</span>
          </button>
        </div>
      )}

      {/* Floating Perform Task Button when approaching any workbench */}
      {snapshot.activeStationId && !taskPanelOpen && !snapshot.heldObjectId && (() => {
        const nearbyStation = WORKBENCH_STATIONS.find((s) => s.id === snapshot.activeStationId);
        if (!nearbyStation) return null;
        return (
          <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-20 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              data-testid="workbench-perform-task-btn"
              onClick={() => {
                if (document.pointerLockElement) document.exitPointerLock?.();
                onToggleTaskPanel();
              }}
              className="group flex items-center gap-2.5 px-4 py-2.5 rounded-full border border-[#f0b929] bg-[#1a150e]/95 hover:bg-[#e5a918] text-amber-50 hover:text-stone-950 shadow-2xl shadow-amber-950/60 transition-all cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full bg-[#e5a918] group-hover:bg-stone-950 text-stone-950 group-hover:text-[#f0b929] flex items-center justify-center shrink-0 transition-colors">
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              </span>
              <div className="text-left leading-tight">
                <div className="text-[9.5px] font-mono uppercase tracking-widest text-[#e5a918] group-hover:text-stone-900">
                  {nearbyStation.code} · {nearbyStation.title.replace(/^Workbench \d+\s*—\s*/, '')}
                </div>
                <div className="text-xs sm:text-sm font-bold tracking-wide">
                  Perform Task <span className="ml-1 text-[10px] font-mono opacity-80">[Q]</span>
                </div>
              </div>
            </button>
          </div>
        );
      })()}

      {/* Desktop Pointer Hint */}
      {snapshot.platform === 'desktop' && !snapshot.pointerLocked && !prompt && !snapshot.heldObjectName && !taskPanelOpen && !snapshot.activeStationId && (
        <div
          className="fixed bottom-[104px] right-4 z-10 px-3 py-1.5 rounded border border-amber-900/50 text-[11px] font-mono text-stone-300"
          style={{ backgroundColor: 'rgba(19, 17, 15, 0.82)' }}
        >
          Click viewport or drag mouse to look · WASD to walk · E to pick up/inspect
        </div>
      )}
    </div>
  );
};
