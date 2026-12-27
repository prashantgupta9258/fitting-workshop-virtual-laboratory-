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
      {/* Top Perimeter Clusters — warm charcoal + amber simulator framing */}
      <div className="flex items-start justify-between p-2.5 sm:p-4 gap-3">
        {/* Top-Left: Active Station & 5-Bench Practical Progress */}
        <div
          className="px-3 py-2 rounded border-l-4 border-l-[#e5a918] border border-amber-900/50 text-amber-50 max-w-[230px] sm:max-w-xs"
          style={{ backgroundColor: 'rgba(19, 17, 15, 0.88)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#e5a918] whitespace-nowrap">
              Location
            </span>
            <span className="text-[10px] font-mono tabular-nums text-stone-300 whitespace-nowrap">
              Stations {visitedCount}/5
            </span>
          </div>
          <div
            data-testid="hud-station-name"
            className="text-xs sm:text-sm font-semibold text-amber-50 truncate mt-0.5"
          >
            {snapshot.activeStationLabel}
          </div>

          <div className="mt-1.5 grid grid-cols-5 gap-1" aria-label="Station visit progress">
            {WORKBENCH_STATIONS.map((st) => {
              const visited = snapshot.visitedStations.includes(st.id);
              const current = snapshot.activeStationId === st.id;
              return (
                <div
                  key={st.id}
                  title={st.title}
                  className="flex flex-col items-center gap-0.5"
                >
                  <div
                    className={`h-1 w-full rounded-xs transition-colors ${
                      current
                        ? 'bg-[#e5a918]'
                        : visited
                          ? 'bg-emerald-500'
                          : 'bg-stone-700'
                    }`}
                  />
                  <span className="text-[9px] font-mono tabular-nums text-stone-400">
                    {st.code}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top-Center: Unified Operation 01–05 Live Instructor Card */}
        {(op01 || op02 || op03 || op04 || op05) && !snapshot.isCloseInspecting && (
          <div
            data-testid={`${activeOp}-instructor-card`}
            className={`pointer-events-auto flex-1 min-w-0 ${
              isMobile ? 'max-w-[440px] px-2.5 py-1.5' : 'max-w-xl px-3.5 py-2'
            } rounded border ${
              isCurrentDone
                ? 'border-emerald-500/80'
                : currentError
                  ? 'border-amber-500/80'
                  : 'border-amber-800/60'
            } text-amber-50`}
            style={{ backgroundColor: 'rgba(19, 17, 15, 0.90)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <div className="flex items-center gap-1.5 min-w-0 shrink-0">
                {isCurrentDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#e5a918] shrink-0" />
                )}
                <span
                  data-testid={`${activeOp}-step-badge`}
                  className={`text-[9px] sm:text-[10px] font-mono uppercase tracking-wider font-semibold whitespace-nowrap ${
                    isCurrentDone ? 'text-emerald-300' : 'text-[#e5a918]'
                  }`}
                >
                  {currentBadge}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <div className="flex items-center rounded border border-stone-700 overflow-hidden text-[8.5px] font-mono">
                  {(['op01', 'op02', 'op03', 'op04', 'op05'] as OpKey[]).map((key, idx) => (
                    <button
                      key={key}
                      type="button"
                      tabIndex={-1}
                      data-testid={`switch-${key}-btn`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setSelectedOp(key);
                        onSelectOp(key);
                      }}
                      className={`px-1.5 py-0.5 cursor-pointer whitespace-nowrap ${
                        activeOp === key
                          ? 'bg-[#e5a918] text-stone-950 font-semibold'
                          : opDoneMap[key]
                            ? 'bg-emerald-950/90 text-emerald-300 hover:text-white'
                            : 'bg-stone-900 text-stone-300 hover:text-white'
                      }`}
                    >
                      {opDoneMap[key] && activeOp !== key ? `✓${idx + 1}` : `0${idx + 1}`}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="review-safety-hud-btn"
                  title="Review Safety Checklist"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenSafetyReview();
                  }}
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-mono flex items-center gap-0.5 cursor-pointer whitespace-nowrap ${
                    safetyReviewOpen
                      ? 'border-emerald-400 bg-emerald-900/80 text-emerald-100'
                      : 'border-emerald-700/80 bg-stone-900 text-emerald-300 hover:border-emerald-400'
                  }`}
                >
                  <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" />
                  <span>SAFETY</span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="toggle-multi-cam-btn"
                  title="Toggle 3 Synchronized Views: TOP / FRONT / SIDE (C)"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleMultiCam();
                  }}
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-mono flex items-center gap-0.5 cursor-pointer whitespace-nowrap ${
                    multiCamOpen
                      ? 'border-sky-400 bg-sky-900/80 text-sky-100'
                      : 'border-sky-700/80 bg-stone-900 text-sky-300 hover:border-sky-400'
                  }`}
                >
                  <Camera className="w-2.5 h-2.5 text-sky-400" />
                  <span>3-CAM</span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="toggle-instructor-btn"
                  title="Open Virtual Workshop Instructor (3D Demo, Safety Check, Report)"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleInstructor();
                  }}
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-mono flex items-center gap-0.5 cursor-pointer whitespace-nowrap ${
                    instructorOpen
                      ? 'border-amber-400 bg-amber-900/80 text-amber-100'
                      : 'border-amber-600/80 bg-amber-950/60 text-amber-200 hover:border-amber-300'
                  }`}
                >
                  <GraduationCap className="w-2.5 h-2.5 text-[#e5a918]" />
                  <span>COACH</span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="toggle-task-panel-btn"
                  title="Open Work Area Automatic Task Selection Panel"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleTaskPanel();
                  }}
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-mono flex items-center gap-0.5 cursor-pointer whitespace-nowrap ${
                    taskPanelOpen
                      ? 'border-emerald-400 bg-emerald-900/80 text-emerald-100'
                      : 'border-emerald-600/80 bg-emerald-950/70 text-emerald-200 hover:border-emerald-300'
                  }`}
                >
                  <Play className="w-2.5 h-2.5 text-emerald-400" />
                  <span>TASKS</span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="open-core-ops-btn"
                  title="Open 5 Main Fitting Operations (Surface Marking, Center Finding, Try Square, Divider, Center Punch)"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenCoreOps();
                  }}
                  className="px-1.5 py-0.5 rounded border border-sky-500/80 bg-sky-950/80 text-[9px] font-mono text-sky-200 hover:border-sky-300 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                >
                  <Wrench className="w-2.5 h-2.5 text-sky-400" />
                  <span>OPS</span>
                </button>

                {activeOp === 'op02' && op02 && (
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="open-lab02-btn"
                    onClick={(e) => { e.currentTarget.blur(); onOpenRecordSheet(); }}
                    className="px-1.5 py-0.5 rounded border border-amber-700/70 bg-stone-900 text-[9px] font-mono text-amber-200 hover:border-amber-400 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                  >
                    <ClipboardList className="w-2.5 h-2.5 text-[#e5a918]" />
                    <span>LAB-02</span>
                  </button>
                )}

                {activeOp === 'op03' && op03 && (
                  <>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="open-marking-btn"
                      onClick={(e) => { e.currentTarget.blur(); onOpenMarking(); }}
                      className="px-1.5 py-0.5 rounded border border-amber-500/80 bg-amber-950/70 text-[9px] font-mono text-amber-200 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                    >
                      <PenTool className="w-2.5 h-2.5 text-[#e5a918]" />
                      <span>MARK</span>
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="open-dwg03-btn"
                      onClick={(e) => { e.currentTarget.blur(); onOpenOp03Report(); }}
                      className="px-1.5 py-0.5 rounded border border-stone-700 bg-stone-900 text-[9px] font-mono text-stone-200 cursor-pointer whitespace-nowrap"
                    >
                      DWG-03
                    </button>
                  </>
                )}

                {activeOp === 'op04' && op04 && (
                  <>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="open-layout-btn"
                      onClick={(e) => { e.currentTarget.blur(); onOpenLayout(); }}
                      className="px-1.5 py-0.5 rounded border border-amber-500/80 bg-amber-950/70 text-[9px] font-mono text-amber-200 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                    >
                      <Compass className="w-2.5 h-2.5 text-[#e5a918]" />
                      <span>LAYOUT</span>
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="open-dwg04-btn"
                      onClick={(e) => { e.currentTarget.blur(); onOpenOp04Report(); }}
                      className="px-1.5 py-0.5 rounded border border-stone-700 bg-stone-900 text-[9px] font-mono text-stone-200 cursor-pointer whitespace-nowrap"
                    >
                      DWG-04
                    </button>
                  </>
                )}

                {activeOp === 'op05' && op05 && (
                  <>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="open-inspection-btn"
                      onClick={(e) => { e.currentTarget.blur(); onOpenInspection(); }}
                      className="px-1.5 py-0.5 rounded border border-amber-500/80 bg-amber-950/70 text-[9px] font-mono text-amber-200 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                    >
                      <Search className="w-2.5 h-2.5 text-[#e5a918]" />
                      <span>INSPECT</span>
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="hud-zoom-cam-btn"
                      onClick={(e) => { e.currentTarget.blur(); onToggleInspectionCamera(); }}
                      className={`px-1.5 py-0.5 rounded border text-[9px] font-mono flex items-center gap-0.5 cursor-pointer whitespace-nowrap ${
                        op05.inspectionCameraActive
                          ? 'border-sky-400 bg-sky-950 text-sky-200'
                          : 'border-stone-700 bg-stone-900 text-stone-300'
                      }`}
                    >
                      <Camera className="w-2.5 h-2.5" />
                      <span>{op05.inspectionCameraActive ? `${op05.inspectionCameraZoom.toFixed(1)}×` : 'CAM'}</span>
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="open-lab05-btn"
                      onClick={(e) => { e.currentTarget.blur(); onOpenFinalReport(); }}
                      className="px-1.5 py-0.5 rounded border border-emerald-500/80 bg-emerald-950/70 text-[9px] font-mono text-emerald-200 flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                    >
                      <ClipboardCheck className="w-2.5 h-2.5 text-emerald-400" />
                      <span>LAB-05</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  tabIndex={-1}
                  title={`Reset ${activeOp.toUpperCase()} progress`}
                  aria-label={`Reset ${activeOp.toUpperCase()} progress`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleResetActive();
                  }}
                  className="p-0.5 text-stone-400 hover:text-amber-300 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div
              data-testid={`${activeOp}-instructor-msg`}
              className={`${
                isMobile ? 'text-[10px] leading-tight line-clamp-2' : 'text-[11px] leading-snug'
              } text-stone-100 mt-0.5`}
            >
              {currentMsg}
            </div>

            {/* Op 02 compact step progress */}
            {showingOp02 && op02 && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[9px] font-mono tabular-nums">
                <span className={op02.transferredToWb02 ? 'text-emerald-300' : 'text-stone-400'}>
                  {op02.transferredToWb02 ? '✓' : '○'} WB-02
                </span>
                <span className={op02.steelRuleComplete ? 'text-emerald-300' : 'text-stone-400'}>
                  {op02.steelRuleComplete ? '✓' : '○'} Rule
                </span>
                <span className={op02.vernierComplete ? 'text-emerald-300' : 'text-stone-400'}>
                  {op02.vernierComplete ? '✓' : '○'} Vernier
                </span>
                <span className={op02.micrometerComplete ? 'text-emerald-300' : 'text-stone-400'}>
                  {op02.micrometerComplete ? '✓' : '○'} Micro
                </span>
                <span className={op02.internalComplete ? 'text-emerald-300' : 'text-stone-400'}>
                  {op02.internalComplete ? '✓' : '○'} Inside
                </span>
                <span className={op02.depthComplete ? 'text-emerald-300' : 'text-stone-400'}>
                  {op02.depthComplete ? '✓' : '○'} Depth
                </span>
              </div>
            )}

            {/* Op 03 compact step progress */}
            {activeOp === 'op03' && op03 && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[9px] font-mono tabular-nums">
                <span className={op03.workpieceStability === 'verified' ? 'text-emerald-300' : 'text-stone-400'}>
                  {op03.workpieceStability === 'verified' ? '✓' : '○'} Plate
                </span>
                <span className={op03.markingMediumReady ? 'text-emerald-300' : 'text-stone-400'}>
                  Dye {op03.markingMediumCoverage}%
                </span>
                <span className={op03.datumConfirmed ? 'text-emerald-300' : 'text-stone-400'}>
                  {op03.datumConfirmed ? '✓' : '○'} Datum
                </span>
                <span className={op03.markingAccuracy.completedCount >= 3 ? 'text-emerald-300' : 'text-sky-300'}>
                  Lines {op03.markingAccuracy.completedCount}/{op03.markingAccuracy.totalCount}
                </span>
              </div>
            )}

            {/* Op 04 compact step progress */}
            {activeOp === 'op04' && op04 && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[9px] font-mono tabular-nums">
                <span className={op04.datumAlignment.aligned ? 'text-emerald-300' : 'text-stone-400'}>
                  {op04.datumAlignment.aligned ? '✓' : '○'} Anvil
                </span>
                <span className={op04.layoutAccuracy.perpDone >= 2 ? 'text-emerald-300' : 'text-stone-300'}>
                  Perp {op04.layoutAccuracy.perpDone}/2
                </span>
                <span className={op04.layoutAccuracy.angleDone >= 1 ? 'text-emerald-300' : 'text-stone-300'}>
                  45° {op04.layoutAccuracy.angleDone}/1
                </span>
                <span className={op04.layoutAccuracy.circularDone >= 2 ? 'text-emerald-300' : 'text-stone-300'}>
                  Arc {op04.layoutAccuracy.circularDone}/2
                </span>
                <span className={op04.layoutAccuracy.punchDone >= 3 ? 'text-emerald-300' : 'text-amber-300'}>
                  Punch {op04.layoutAccuracy.punchDone}/3
                </span>
              </div>
            )}

            {/* Op 05 compact summary */}
            {activeOp === 'op05' && op05 && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 text-[9px] font-mono tabular-nums">
                <span className="text-sky-300">Stages {op05.completedStagesCount}/7</span>
                <span className="text-amber-200">Score {op05.totalScorePct.toFixed(1)}%</span>
                <span className="text-emerald-300">P:{op05.tolerancePassCount}</span>
                {op05.toleranceFailCount > 0 && (
                  <span className="text-red-300">F:{op05.toleranceFailCount}</span>
                )}
                <span className={op05.grade === 'INC' ? 'text-stone-400' : 'text-emerald-300'}>
                  {op05.grade}
                </span>
              </div>
            )}

            {activeOp !== 'op01' && currentError && (
              <div
                data-testid={`${activeOp}-error-msg`}
                className="mt-1 flex items-start gap-1 text-[9px] sm:text-[10px] font-mono text-amber-300 leading-tight"
              >
                <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5 text-amber-400" />
                <span className="line-clamp-2">{currentError}</span>
              </div>
            )}

            {/* Step-specific compact live telemetry (Op 01) */}
            {showingOp01 && op01 && op01.step === 'inspect' && (
              <div className="mt-1 flex items-center gap-2 text-[9px] font-mono text-sky-300 tabular-nums">
                <span>Regions {op01.inspectedRegions.length}/7</span>
                <div className="flex-1 h-1 rounded-xs bg-stone-800 overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-all"
                    style={{ width: `${Math.round((op01.inspectedRegions.length / 7) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {showingOp01 && op01 && op01.step === 'clean' && (
              <div className="mt-1 grid grid-cols-2 gap-2 text-[9px] font-mono tabular-nums">
                <div className="flex items-center gap-1.5 text-amber-300">
                  <span className="whitespace-nowrap">Brush {op01.brushProgress}%</span>
                  <div className="flex-1 h-1 rounded-xs bg-stone-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${op01.brushProgress}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-sky-300">
                  <span className="whitespace-nowrap">Cloth {op01.clothProgress}%</span>
                  <div className="flex-1 h-1 rounded-xs bg-stone-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-400"
                      style={{ width: `${op01.clothProgress}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {showingOp01 && op01 && op01.step === 'edges' && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[9px] font-mono tabular-nums">
                <span className={op01.edges.front.burrStatus === 'smooth' ? 'text-emerald-300' : 'text-amber-300'}>
                  Front: {op01.edges.front.burrStatus === 'smooth' ? (op01.edges.front.reinspectedAfterFiling ? 'OK' : 'Re-check') : `${op01.edges.front.filingProgress}%`}
                </span>
                <span className={op01.edges.right.burrStatus === 'smooth' ? 'text-emerald-300' : 'text-amber-300'}>
                  Right: {op01.edges.right.burrStatus === 'smooth' ? (op01.edges.right.reinspectedAfterFiling ? 'OK' : 'Re-check') : `${op01.edges.right.filingProgress}%`}
                </span>
              </div>
            )}

            {showingOp01 && op01 && op01.step === 'vice' && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[9px] font-mono">
                <span className={op01.viceOpenedSufficiently ? 'text-emerald-300' : 'text-stone-400'}>
                  {op01.viceOpenedSufficiently ? '✓' : '○'} Open
                </span>
                <span className={op01.workpieceSeatedInVice ? 'text-emerald-300' : 'text-stone-400'}>
                  {op01.workpieceSeatedInVice ? '✓' : '○'} Seated
                </span>
                <span className={op01.clamped ? 'text-emerald-300' : 'text-stone-400'}>
                  {op01.clamped ? '✓' : '○'} Clamped
                </span>
                <span className={op01.stabilityChecked ? 'text-emerald-300' : 'text-stone-400'}>
                  {op01.stabilityChecked ? '✓' : '○'} Verified
                </span>
              </div>
            )}

            {showingOp01 && op01 && op01.step === 'reference' && (op01.ruleCheckedOnEdge || op01.squareCheckedOnEdge) && (
              <div className="mt-1.5 flex items-center gap-1 flex-wrap">
                <span className="text-[9px] font-mono text-stone-400 mr-1">Set Datum:</span>
                {EDGE_SHORT_LABELS.map((edge) => (
                  <button
                    key={edge.id}
                    type="button"
                    tabIndex={-1}
                    data-testid={`select-datum-${edge.id}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectReferenceEdge(edge.id);
                    }}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono border cursor-pointer ${
                      op01.referenceEdge === edge.id
                        ? 'border-emerald-400 bg-emerald-950/90 text-emerald-200'
                        : 'border-amber-500/60 bg-stone-900/90 text-amber-200 hover:bg-amber-900/60'
                    }`}
                  >
                    {edge.label}
                  </button>
                ))}
              </div>
            )}

            {showingOp01 && op01?.errorMessage && (
              <div
                data-testid="op01-error-msg"
                className="mt-1 flex items-start gap-1 text-[9px] sm:text-[10px] font-mono text-amber-300 leading-tight"
              >
                <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5 text-amber-400" />
                <span className="line-clamp-2">{op01.errorMessage}</span>
              </div>
            )}
          </div>
        )}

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

          <div className="flex items-center gap-1.5 pointer-events-auto">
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

      {/* Contextual Interaction Indicator */}
      {prompt && !snapshot.isCloseInspecting && (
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
          className={`fixed ${
            isMobile ? 'top-[102px] left-1/2 -translate-x-1/2' : 'bottom-3 left-1/2 -translate-x-1/2'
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
          <div className="fixed bottom-14 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded border border-sky-400/70 text-[10px] font-mono text-sky-200 tracking-wider" style={{ backgroundColor: 'rgba(10, 20, 32, 0.85)' }}>
            INSPECTION CAMERA · {op05.inspectionCameraZoom.toFixed(1)}× OPTICAL ZOOM · PRESS Z TO EXIT
          </div>
          <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 rounded-full border border-sky-400/45" />
        </div>
      )}

      {/* Inspected Object Card (positioned cleanly clear of Location & Joystick on mobile landscape) */}
      {snapshot.inspectedDetail && (
        <div
          data-testid="inspection-detail-card"
          className={`fixed ${
            isMobile
              ? 'top-[96px] left-2 w-[252px] max-h-[172px] overflow-y-auto p-2.5'
              : 'bottom-4 left-4 max-w-sm p-4'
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

      {/* Desktop Pointer Hint */}
      {snapshot.platform === 'desktop' && !snapshot.pointerLocked && !prompt && !snapshot.heldObjectName && !taskPanelOpen && (
        <div
          className="fixed bottom-4 right-5 px-3 py-1.5 rounded border border-amber-900/50 text-[11px] font-mono text-stone-300"
          style={{ backgroundColor: 'rgba(19, 17, 15, 0.82)' }}
        >
          Click viewport or drag mouse to look · WASD to walk · E to pick up/inspect
        </div>
      )}
    </div>
  );
};
