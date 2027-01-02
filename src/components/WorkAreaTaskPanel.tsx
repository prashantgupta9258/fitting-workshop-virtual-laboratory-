import React from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sliders,
  Square,
  Wrench,
  X,
} from 'lucide-react';
import { PracticalOpId } from '../config/instructorStagesConfig';
import { getSafetyReminderForOperation } from '../config/safetyPrecautionsConfig';
import { WORKBENCH_STATIONS } from '../config/workshopConfig';
import {
  AutoTaskSnapshot,
  AutoTaskStatus,
  AutoTaskViewItem,
  ManualManipulationParams,
  TaskCameraMode,
  TaskManipulationMode,
} from '../simulation/AutoTaskExecutionState';
import { StationId } from '../types/workshop';

interface WorkAreaTaskPanelProps {
  stationId: StationId;
  tasks: AutoTaskViewItem[];
  autoTaskSnap: AutoTaskSnapshot;
  isMobile: boolean;
  onSelectStation: (stationId: StationId) => void;
  onStartTask: (taskId: string) => { ok: boolean; reason?: string };
  onPauseTask: () => void;
  onResumeTask: () => void;
  onReplayTask: (taskId: string) => { ok: boolean; reason?: string };
  onCancelTask: () => void;
  onResetStation: (stationId: StationId) => void;
  onSetMode?: (mode: TaskManipulationMode) => void;
  onSetSpeed?: (speed: number) => void;
  onSetCameraMode?: (mode: TaskCameraMode) => void;
  onSeekProgress?: (ratio: number) => void;
  onStepPhase?: (delta: -1 | 1) => void;
  onUpdateManualParams?: (partial: Partial<ManualManipulationParams>) => void;
  onResetManualParams?: () => void;
  onClose: () => void;
}

const STATUS_META: Record<
  AutoTaskStatus,
  { label: string; badgeClass: string; borderClass: string }
> = {
  locked: {
    label: 'Locked',
    badgeClass: 'bg-stone-800/90 text-stone-400 border-stone-700',
    borderClass: 'border-stone-800/90',
  },
  available: {
    label: 'Available',
    badgeClass: 'bg-amber-950/90 text-amber-200 border-amber-500/70',
    borderClass: 'border-amber-700/60',
  },
  running: {
    label: 'Running',
    badgeClass: 'bg-sky-950/90 text-sky-200 border-sky-400/80',
    borderClass: 'border-sky-400/80',
  },
  paused: {
    label: 'Paused',
    badgeClass: 'bg-orange-950/90 text-orange-200 border-orange-400/80',
    borderClass: 'border-orange-400/80',
  },
  completed: {
    label: 'Completed',
    badgeClass: 'bg-emerald-950/90 text-emerald-200 border-emerald-500/70',
    borderClass: 'border-emerald-700/60',
  },
  failed: {
    label: 'Failed',
    badgeClass: 'bg-red-950/90 text-red-200 border-red-500/80',
    borderClass: 'border-red-500/70',
  },
};

export const WorkAreaTaskPanel: React.FC<WorkAreaTaskPanelProps> = ({
  stationId,
  tasks,
  autoTaskSnap,
  isMobile,
  onSelectStation,
  onStartTask,
  onPauseTask,
  onResumeTask,
  onReplayTask,
  onCancelTask,
  onResetStation,
  onSetMode,
  onSetSpeed,
  onSetCameraMode,
  onSeekProgress,
  onStepPhase,
  onUpdateManualParams,
  onResetManualParams,
  onClose,
}) => {
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [showSlidersInAuto, setShowSlidersInAuto] = React.useState(false);
  const station = WORKBENCH_STATIONS.find((s) => s.id === stationId) ?? WORKBENCH_STATIONS[0];
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const pct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;
  const activeRuntime = autoTaskSnap.active;
  const activeSpec = autoTaskSnap.activeSpec;
  const isRunningHere = Boolean(activeRuntime && activeRuntime.stationId === stationId);
  const isOtherBenchRunning = Boolean(activeRuntime && activeRuntime.stationId !== stationId);

  const handleStart = (taskId: string) => {
    setActionError(null);
    const res = onStartTask(taskId);
    if (!res.ok) setActionError(res.reason ?? 'Could not start task.');
  };

  const handleReplay = (taskId: string) => {
    setActionError(null);
    const res = onReplayTask(taskId);
    if (!res.ok) setActionError(res.reason ?? 'Could not replay task.');
  };

  return (
    <aside
      data-testid="work-area-task-panel"
      aria-label="Work Area Task Selection Panel"
      className={`fixed z-20 pointer-events-auto flex flex-col rounded border border-amber-700/70 text-amber-50 shadow-2xl ${
        isMobile
          ? 'right-2 top-[72px] w-[290px] max-h-[calc(100vh-88px)]'
          : 'right-3 top-[106px] w-[336px] max-h-[calc(100vh-128px)]'
      }`}
      style={{ backgroundColor: 'rgba(18, 15, 12, 0.94)' }}
    >
      {/* Header */}
      <div className="px-3 py-2 border-b border-amber-900/60 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#e5a918]">
                {station.code} · Work Area Tasks
              </span>
              <span
                data-testid="task-panel-progress-count"
                className="text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded bg-stone-800/90 border border-stone-700 text-stone-200"
              >
                {completedCount}/{tasks.length}
              </span>
            </div>
            <h2 className="text-xs sm:text-sm font-bold text-white leading-snug mt-0.5">
              {station.title.replace(/^Workbench \d+\s*—\s*/, '')}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              title={`Reset ${station.code} tasks`}
              aria-label={`Reset ${station.code} tasks`}
              data-testid="task-panel-reset-btn"
              onClick={() => {
                setActionError(null);
                onResetStation(stationId);
              }}
              className="p-1 rounded text-stone-400 hover:text-amber-300 hover:bg-stone-800/80 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Close Work Area Task Panel"
              data-testid="task-panel-close-btn"
              onClick={onClose}
              className="p-1 rounded text-stone-400 hover:text-white hover:bg-stone-800/80 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bench Quick Switch Tabs */}
        <div className="mt-2 grid grid-cols-5 gap-1" role="tablist" aria-label="Select workbench">
          {WORKBENCH_STATIONS.map((st) => {
            const selected = st.id === stationId;
            return (
              <button
                key={st.id}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={-1}
                data-testid={`task-bench-tab-${st.code.toLowerCase()}`}
                onClick={() => {
                  setActionError(null);
                  onSelectStation(st.id);
                }}
                className={`py-1 rounded text-[9.5px] font-mono border cursor-pointer transition-colors ${
                  selected
                    ? 'bg-[#e5a918] text-stone-950 border-[#e5a918] font-bold'
                    : 'bg-stone-900/90 text-stone-300 border-stone-700/80 hover:border-amber-600/70'
                }`}
              >
                {st.code}
              </button>
            );
          })}
        </div>

        {/* Bench Completion Bar */}
        <div className="mt-2 flex items-center gap-2">
          <div className="flex-1 h-1.5 rounded-xs bg-stone-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                pct >= 100 ? 'bg-emerald-500' : 'bg-[#e5a918]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-[9.5px] font-mono tabular-nums text-stone-300">
            {pct}%
          </span>
        </div>

        {/* Virtual Instructor Operation-Specific Safety Reminder */}
        <div
          data-testid="task-panel-safety-reminder"
          className="mt-2 px-2 py-1.5 rounded border border-emerald-800/70 bg-emerald-950/35 flex items-start gap-1.5 text-[9.5px] text-emerald-100 leading-snug"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            {getSafetyReminderForOperation(
              stationId.replace('workbench_', 'op') as PracticalOpId,
            )}
          </span>
        </div>
      </div>

      {/* Live Running / Paused Execution Banner */}
      {activeRuntime && activeSpec && (
        <div
          data-testid="active-auto-task-banner"
          className={`mx-2.5 mt-2 p-2.5 rounded border shrink-0 ${
            activeRuntime.paused
              ? 'border-orange-400/80 bg-orange-950/35'
              : 'border-sky-400/80 bg-sky-950/35'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[9.5px] font-mono uppercase tracking-wider font-semibold ${
                activeRuntime.paused ? 'text-orange-300' : 'text-sky-300'
              }`}
            >
              {activeRuntime.paused ? 'Paused' : 'Executing'} ·{' '}
              {autoTaskSnap.activePhaseLabel ?? 'Running'}
            </span>
            <span
              data-testid="active-auto-task-pct"
              className="text-[10px] font-mono tabular-nums text-white font-semibold"
            >
              {autoTaskSnap.activeProgressPct}%
            </span>
          </div>
          <div className="text-[11px] font-semibold text-white mt-0.5 leading-tight">
            {activeSpec.title}
          </div>
          {autoTaskSnap.activePhaseExplanation && (
            <p className="text-[10px] text-stone-200 mt-1 leading-snug">
              {autoTaskSnap.activePhaseExplanation}
            </p>
          )}
          {/* Mode Toggle (Auto / Manual) + Live Contact Telemetry */}
          <div className="mt-1.5 flex items-center justify-between gap-1.5">
            <div className="flex rounded overflow-hidden border border-stone-700 bg-stone-900">
              {(['auto', 'manual'] as TaskManipulationMode[]).map((m) => {
                const active = autoTaskSnap.mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    tabIndex={-1}
                    data-testid={`task-mode-${m}`}
                    onClick={() => onSetMode?.(m)}
                    className={`px-2 py-0.5 text-[9.5px] font-mono uppercase font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#e5a918] text-stone-950'
                        : 'text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
            <span
              data-testid="contact-telemetry-badge"
              className={`px-1.5 py-0.5 rounded border text-[9px] font-mono uppercase truncate ${
                autoTaskSnap.contact.isTouching
                  ? 'border-emerald-500/70 bg-emerald-950/70 text-emerald-200'
                  : autoTaskSnap.contact.isClipping
                    ? 'border-red-500/70 bg-red-950/70 text-red-200'
                    : 'border-amber-500/60 bg-amber-950/60 text-amber-200'
              }`}
            >
              {autoTaskSnap.contact.label}
            </span>
          </div>

          {/* Scrubbable Animation Timeline */}
          <div className="mt-2">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              aria-label="Scrub animation timeline"
              data-testid="active-task-timeline-scrubber"
              value={autoTaskSnap.activeProgressPct}
              onChange={(e) => onSeekProgress?.(Number(e.target.value) / 100)}
              className="w-full h-1.5 accent-[#e5a918] cursor-pointer"
            />
          </div>

          {/* Speed & Phase Step Controls */}
          <div className="mt-1.5 flex items-center justify-between gap-1">
            <div className="flex items-center gap-0.5">
              {[0.5, 1, 1.5, 2].map((spd) => {
                const selected = Math.abs(autoTaskSnap.playbackSpeed - spd) < 0.05;
                return (
                  <button
                    key={spd}
                    type="button"
                    tabIndex={-1}
                    onClick={() => onSetSpeed?.(spd)}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono cursor-pointer border ${
                      selected
                        ? 'border-sky-400 bg-sky-950/80 text-sky-200 font-semibold'
                        : 'border-stone-700 bg-stone-900/80 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {spd}×
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                tabIndex={-1}
                title="Previous phase"
                onClick={() => onStepPhase?.(-1)}
                className="p-1 rounded border border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-500/70 cursor-pointer"
              >
                <SkipBack className="w-3 h-3" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                title="Next phase"
                onClick={() => onStepPhase?.(1)}
                className="p-1 rounded border border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-500/70 cursor-pointer"
              >
                <SkipForward className="w-3 h-3" />
              </button>
              {autoTaskSnap.mode === 'auto' && (
                <button
                  type="button"
                  tabIndex={-1}
                  title="Toggle manual tool tuning sliders"
                  onClick={() => setShowSlidersInAuto((v) => !v)}
                  className={`p-1 rounded border cursor-pointer ${
                    showSlidersInAuto
                      ? 'border-amber-400 bg-amber-950/80 text-amber-200'
                      : 'border-stone-700 bg-stone-900 text-stone-300'
                  }`}
                >
                  <Sliders className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Camera Angle Presets */}
          <div className="mt-1.5 flex items-center gap-1 flex-wrap">
            <Camera className="w-3 h-3 text-stone-400 shrink-0" />
            {(['follow', 'closeup', 'top', 'side', 'free'] as TaskCameraMode[]).map((cm) => {
              const active = autoTaskSnap.cameraMode === cm;
              return (
                <button
                  key={cm}
                  type="button"
                  tabIndex={-1}
                  onClick={() => onSetCameraMode?.(cm)}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase cursor-pointer border ${
                    active
                      ? 'border-[#e5a918] bg-amber-950/80 text-amber-200 font-semibold'
                      : 'border-stone-700 bg-stone-900/70 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {cm}
                </button>
              );
            })}
          </div>

          {/* Interactive Tool & Workpiece Manipulation Sliders */}
          {(autoTaskSnap.mode === 'manual' || showSlidersInAuto) && (
            <div
              data-testid="manual-manipulation-panel"
              className="mt-2 p-2 rounded border border-amber-700/60 bg-stone-950/85 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
                  Tool–Workpiece Control
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => onUpdateManualParams?.({ contactOffsetMm: 0 })}
                    className="px-1.5 py-0.5 rounded border border-emerald-600/70 bg-emerald-950/70 text-emerald-200 text-[8.5px] font-mono cursor-pointer"
                  >
                    0mm Flush
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => onResetManualParams?.()}
                    className="px-1.5 py-0.5 rounded border border-stone-700 bg-stone-900 text-stone-300 text-[8.5px] font-mono cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>

              {/* Manual Play / Pause & Pull / Push quick action buttons */}
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="manual-play-btn"
                  onClick={() => {
                    onSetMode?.('auto');
                    onResumeTask();
                  }}
                  className="py-1 px-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[9px] font-mono font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Play className="w-2.5 h-2.5 fill-current" />
                  PLAY
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="manual-pause-btn"
                  onClick={() => onPauseTask()}
                  className="py-1 px-1.5 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 text-[9px] font-mono font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Pause className="w-2.5 h-2.5" />
                  PAUSE
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="manual-pull-btn"
                  onClick={() =>
                    onUpdateManualParams?.({
                      stroke: Math.max(-1, Number((autoTaskSnap.manualParams.stroke - 0.25).toFixed(2))),
                    })
                  }
                  className="py-1 px-1.5 rounded border border-sky-500/70 bg-sky-950/70 hover:bg-sky-900 text-sky-100 text-[9px] font-mono font-bold cursor-pointer"
                >
                  ◀ PULL
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="manual-push-btn"
                  onClick={() =>
                    onUpdateManualParams?.({
                      stroke: Math.min(1, Number((autoTaskSnap.manualParams.stroke + 0.25).toFixed(2))),
                    })
                  }
                  className="py-1 px-1.5 rounded border border-sky-500/70 bg-sky-950/70 hover:bg-sky-900 text-sky-100 text-[9px] font-mono font-bold cursor-pointer"
                >
                  PUSH ▶
                </button>
              </div>

              {/* Explicit X, Y, Z Tool Translation Controls */}
              <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                <label className="block">
                  <div className="flex justify-between text-[8.5px] font-mono text-red-300">
                    <span>Move X</span>
                    <span className="tabular-nums">{autoTaskSnap.manualParams.offsetXMm.toFixed(0)}</span>
                  </div>
                  <input
                    type="range"
                    min={-120}
                    max={120}
                    step={2}
                    data-testid="manual-move-x"
                    value={autoTaskSnap.manualParams.offsetXMm}
                    onChange={(e) => onUpdateManualParams?.({ offsetXMm: Number(e.target.value) })}
                    className="w-full h-1 accent-red-400 cursor-pointer"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-[8.5px] font-mono text-emerald-300">
                    <span>Move Y</span>
                    <span className="tabular-nums">{autoTaskSnap.manualParams.contactOffsetMm.toFixed(0)}</span>
                  </div>
                  <input
                    type="range"
                    min={-10}
                    max={80}
                    step={1}
                    data-testid="manual-move-y"
                    value={autoTaskSnap.manualParams.contactOffsetMm}
                    onChange={(e) => onUpdateManualParams?.({ contactOffsetMm: Number(e.target.value) })}
                    className="w-full h-1 accent-emerald-400 cursor-pointer"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-[8.5px] font-mono text-sky-300">
                    <span>Move Z</span>
                    <span className="tabular-nums">{autoTaskSnap.manualParams.offsetZMm.toFixed(0)}</span>
                  </div>
                  <input
                    type="range"
                    min={-120}
                    max={120}
                    step={2}
                    data-testid="manual-move-z"
                    value={autoTaskSnap.manualParams.offsetZMm}
                    onChange={(e) => onUpdateManualParams?.({ offsetZMm: Number(e.target.value) })}
                    className="w-full h-1 accent-sky-400 cursor-pointer"
                  />
                </label>
              </div>

              <label className="block">
                <div className="flex justify-between text-[9px] font-mono text-stone-300">
                  <span>Rotate X→Z (°)</span>
                  <span className="tabular-nums">{autoTaskSnap.manualParams.toolYawDeg.toFixed(0)}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  data-testid="manual-rotate-xz"
                  value={autoTaskSnap.manualParams.toolYawDeg}
                  onChange={(e) => onUpdateManualParams?.({ toolYawDeg: Number(e.target.value) })}
                  className="w-full h-1 accent-orange-400 cursor-pointer"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-[9px] font-mono text-stone-300">
                  <span>Tool Angle (°)</span>
                  <span className="tabular-nums">{autoTaskSnap.manualParams.toolAngleDeg.toFixed(0)}°</span>
                </div>
                <input
                  type="range"
                  min={-45}
                  max={45}
                  step={1}
                  value={autoTaskSnap.manualParams.toolAngleDeg}
                  onChange={(e) => onUpdateManualParams?.({ toolAngleDeg: Number(e.target.value) })}
                  className="w-full h-1 accent-amber-400 cursor-pointer"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-[9px] font-mono text-stone-300">
                  <span>Workpiece Rotation (°)</span>
                  <span className="tabular-nums">{autoTaskSnap.manualParams.workpieceYawDeg.toFixed(0)}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={autoTaskSnap.manualParams.workpieceYawDeg}
                  onChange={(e) => onUpdateManualParams?.({ workpieceYawDeg: Number(e.target.value) })}
                  className="w-full h-1 accent-purple-400 cursor-pointer"
                />
              </label>
            </div>
          )}

          <div className="mt-1.5 text-[9.5px] text-amber-200/90 leading-tight">
            Workpiece: {activeSpec.workpieceChangesSummary}
          </div>

          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="active-task-pause-btn"
              onClick={onPauseTask}
              disabled={activeRuntime.paused}
              className={`flex-1 py-1.5 px-2 rounded text-[10px] font-mono font-semibold flex items-center justify-center gap-1 ${
                activeRuntime.paused
                  ? 'bg-amber-900/40 text-amber-200/50 border border-amber-800/50 cursor-not-allowed'
                  : 'bg-amber-600 hover:bg-amber-500 text-stone-950 cursor-pointer'
              }`}
            >
              <Pause className="w-3 h-3" />
              PAUSE
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="active-task-resume-btn"
              onClick={onResumeTask}
              disabled={!activeRuntime.paused}
              className={`flex-1 py-1.5 px-2 rounded text-[10px] font-mono font-semibold flex items-center justify-center gap-1 ${
                !activeRuntime.paused
                  ? 'bg-emerald-950/40 text-emerald-200/50 border border-emerald-900/50 cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
              }`}
            >
              <Play className="w-3 h-3" />
              RESUME
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="active-task-cancel-btn"
              onClick={() => {
                setActionError(null);
                onCancelTask();
              }}
              className="py-1.5 px-2.5 rounded border border-red-500/70 bg-red-950/70 hover:bg-red-900/70 text-red-200 text-[10px] font-mono font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Square className="w-2.5 h-2.5" />
              CANCEL
            </button>
          </div>

          {isOtherBenchRunning && (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => onSelectStation(activeRuntime.stationId)}
              className="mt-1.5 w-full text-[9.5px] font-mono text-sky-300 underline cursor-pointer text-left"
            >
              Jump to active bench ({activeRuntime.stationId.replace('workbench_', 'WB-')})
            </button>
          )}
        </div>
      )}

      {/* Action feedback / validation error */}
      {(actionError || (!activeRuntime && autoTaskSnap.lastMessage)) && (
        <div
          data-testid="task-panel-feedback"
          className={`mx-2.5 mt-2 px-2.5 py-1.5 rounded border text-[10px] leading-snug flex items-start gap-1.5 shrink-0 ${
            actionError || autoTaskSnap.lastMessage?.startsWith('FAIL')
              ? 'border-red-500/70 bg-red-950/40 text-red-200'
              : autoTaskSnap.lastMessage?.startsWith('PASS')
                ? 'border-emerald-500/70 bg-emerald-950/40 text-emerald-200'
                : 'border-amber-700/60 bg-stone-900/90 text-amber-100'
          }`}
        >
          {actionError || autoTaskSnap.lastMessage?.startsWith('FAIL') ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-300" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
          )}
          <span>{actionError ?? autoTaskSnap.lastMessage}</span>
        </div>
      )}

      {/* Scrollable Task List */}
      <div className="p-2.5 space-y-2 overflow-y-auto flex-1 min-h-0">
        {tasks.map((item) => {
          const meta = STATUS_META[item.status];
          const isThisActive = activeRuntime?.taskId === item.spec.id;
          const canStart = item.status === 'available' && !activeRuntime;
          const canReplay =
            (item.status === 'completed' || item.status === 'failed') && !activeRuntime;

          return (
            <div
              key={item.spec.id}
              data-testid={`auto-task-card-${item.spec.id}`}
              data-status={item.status}
              className={`rounded border p-2.5 transition-colors ${meta.borderClass}`}
              style={{ backgroundColor: 'rgba(28, 24, 20, 0.86)' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[9.5px] font-mono text-stone-400">
                    Task {item.spec.order} · ~{item.spec.estimatedDurationSec.toFixed(0)}s
                  </div>
                  <h3 className="text-xs font-semibold text-white leading-snug">
                    {item.spec.title}
                  </h3>
                </div>
                <span
                  data-testid={`auto-task-status-${item.spec.id}`}
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-mono uppercase whitespace-nowrap shrink-0 ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>
              </div>

              <p className="text-[10.5px] text-stone-300 mt-1 leading-snug">
                {item.spec.description}
              </p>

              {/* Required Tools */}
              <div className="mt-1.5 flex items-start gap-1 text-[9.5px] font-mono text-amber-200/90">
                <Wrench className="w-3 h-3 shrink-0 mt-0.5 text-[#e5a918]" />
                <span>{item.spec.requiredToolLabels.join(', ')}</span>
              </div>

              {/* Validation Outcome */}
              {item.record && (
                <div
                  className={`mt-1.5 px-2 py-1 rounded text-[9.5px] leading-tight border ${
                    item.record.passed
                      ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-200'
                      : 'bg-red-950/50 border-red-700/60 text-red-200'
                  }`}
                >
                  {item.record.validationMessage}
                </div>
              )}

              {/* Active Task Progress Bar */}
              {isThisActive && (
                <div className="mt-2">
                  <div className="flex items-center justify-between text-[9px] font-mono text-sky-300 mb-0.5">
                    <span>{item.activePhaseLabel}</span>
                    <span className="tabular-nums">{item.progressPct}%</span>
                  </div>
                  <div className="h-1 rounded-xs bg-stone-900 overflow-hidden">
                    <div
                      className={`h-full ${
                        item.status === 'paused' ? 'bg-orange-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${item.progressPct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Valid Contextual Controls Only */}
              <div className="mt-2 flex items-center gap-1.5">
                {item.status === 'locked' && (
                  <div className="flex items-center gap-1 text-[9.5px] font-mono text-stone-400">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>Complete previous task to unlock</span>
                  </div>
                )}

                {canStart && (
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid={`start-task-${item.spec.id}`}
                    onClick={() => handleStart(item.spec.id)}
                    className="w-full py-1.5 px-2.5 rounded bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 text-[10.5px] font-mono font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    START TASK
                  </button>
                )}

                {canReplay && (
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid={`replay-task-${item.spec.id}`}
                    onClick={() => handleReplay(item.spec.id)}
                    className="w-full py-1.5 px-2.5 rounded border border-amber-500/70 bg-amber-950/60 hover:bg-amber-900/70 text-amber-100 text-[10px] font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    REPLAY
                  </button>
                )}

                {!isThisActive && (item.status === 'available' || item.status === 'completed' || item.status === 'failed') && activeRuntime && (
                  <div className="flex items-center gap-1 text-[9.5px] font-mono text-stone-400">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>Wait for active task to finish</span>
                  </div>
                )}

                {isThisActive && !isRunningHere && (
                  <span className="text-[9.5px] font-mono text-sky-300">Active above</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Close */}
      <div className="px-3 py-2 border-t border-amber-900/50 flex items-center justify-between text-[9.5px] font-mono text-stone-400 shrink-0">
        <span>Total: {autoTaskSnap.completedCount}/{autoTaskSnap.totalCount} done</span>
        <button
          type="button"
          tabIndex={-1}
          onClick={onClose}
          className="px-2 py-0.5 rounded border border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-500/70 cursor-pointer"
        >
          CLOSE
        </button>
      </div>
    </aside>
  );
};
