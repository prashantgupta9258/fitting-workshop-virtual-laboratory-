import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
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
  onClose,
}) => {
  const [actionError, setActionError] = React.useState<string | null>(null);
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
          <div className="mt-1.5 h-1.5 rounded-xs bg-stone-900 overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                activeRuntime.paused ? 'bg-orange-400' : 'bg-sky-400'
              }`}
              style={{ width: `${autoTaskSnap.activeProgressPct}%` }}
            />
          </div>
          <div className="mt-1.5 text-[9.5px] text-amber-200/90 leading-tight">
            Workpiece: {activeSpec.workpieceChangesSummary}
          </div>

          <div className="mt-2 flex items-center gap-1.5">
            {activeRuntime.paused ? (
              <button
                type="button"
                tabIndex={-1}
                data-testid="active-task-resume-btn"
                onClick={onResumeTask}
                className="flex-1 py-1.5 px-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-mono font-semibold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Play className="w-3 h-3" />
                RESUME
              </button>
            ) : (
              <button
                type="button"
                tabIndex={-1}
                data-testid="active-task-pause-btn"
                onClick={onPauseTask}
                className="flex-1 py-1.5 px-2 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 text-[10px] font-mono font-semibold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Pause className="w-3 h-3" />
                PAUSE
              </button>
            )}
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
