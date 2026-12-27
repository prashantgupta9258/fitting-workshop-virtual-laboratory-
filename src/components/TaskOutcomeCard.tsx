import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { AUTO_TASKS, AutoTaskSpec } from '../config/autoTaskConfig';
import { WORKBENCH_STATIONS } from '../config/workshopConfig';
import { AutoTaskRecord } from '../simulation/AutoTaskExecutionState';

interface TaskOutcomeCardProps {
  taskId: string;
  record: AutoTaskRecord;
  completedOnBench: number;
  totalOnBench: number;
  nextTask: AutoTaskSpec | null;
  isMobile: boolean;
  onNextTask: (taskId: string) => void;
  onReplay: (taskId: string) => void;
  onOpenTasks: () => void;
  onClose: () => void;
}

/**
 * Prominent, real-time Task Outcome summary card shown whenever any workbench
 * task completes or fails — displaying exact validation results, workpiece changes,
 * progress, and one-click progression to the next unlocked task.
 */
export const TaskOutcomeCard: React.FC<TaskOutcomeCardProps> = ({
  taskId,
  record,
  completedOnBench,
  totalOnBench,
  nextTask,
  isMobile,
  onNextTask,
  onReplay,
  onOpenTasks,
  onClose,
}) => {
  const spec = AUTO_TASKS.find((t) => t.id === taskId);
  if (!spec) return null;

  const station = WORKBENCH_STATIONS.find((s) => s.id === spec.stationId);
  const passed = record.passed;
  const pct = totalOnBench > 0 ? Math.round((completedOnBench / totalOnBench) * 100) : 0;

  return (
    <div
      data-testid="task-outcome-card"
      role="status"
      aria-live="polite"
      className={`fixed z-30 pointer-events-auto rounded-lg border shadow-2xl overflow-hidden text-amber-50 ${
        passed ? 'border-emerald-500/85' : 'border-red-500/85'
      } ${
        isMobile
          ? 'left-2 bottom-2 w-[310px]'
          : 'left-1/2 -translate-x-1/2 bottom-16 w-[430px]'
      }`}
      style={{ backgroundColor: 'rgba(16, 14, 12, 0.96)' }}
    >
      {/* Top Color Accent Bar */}
      <div className={`h-1 w-full ${passed ? 'bg-emerald-400' : 'bg-red-400'}`} />

      <div className={isMobile ? 'p-3' : 'p-4'}>
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            {passed ? (
              <div className="w-9 h-9 rounded-full bg-emerald-500/15 border border-emerald-500/50 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-full bg-red-500/15 border border-red-500/50 flex items-center justify-center shrink-0">
                <XCircle className="w-5 h-5 text-red-400" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`text-[10px] font-mono font-bold uppercase tracking-widest ${
                    passed ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {passed ? 'Task Completed · PASS' : 'Task Incomplete · FAIL'}
                </span>
                <span className="text-[9.5px] font-mono text-stone-400">
                  {station?.code ?? spec.stationId}
                </span>
              </div>
              <h3 className="text-sm font-bold text-white leading-snug mt-0.5">
                {spec.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Dismiss outcome"
            className="p-1 rounded text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Measured / Validated Outcome Box */}
        <div
          className={`mt-3 rounded border px-3 py-2 text-xs ${
            passed
              ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-100'
              : 'bg-red-950/40 border-red-700/50 text-red-100'
          }`}
        >
          <div className="text-[9.5px] font-mono uppercase tracking-wider opacity-80 flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            Outcome / Result
          </div>
          <div className="font-medium mt-0.5 leading-snug">
            {record.validationMessage}
          </div>
        </div>

        {/* Workpiece Change Summary */}
        <div className="mt-2 rounded border border-stone-800 bg-stone-900/70 px-3 py-2 text-[11px] text-stone-200">
          <div className="text-[9.5px] font-mono uppercase tracking-wider text-[#e5a918]">
            Workpiece Updated
          </div>
          <div className="mt-0.5 leading-snug">{record.workpieceChanges}</div>
        </div>

        {/* Bench Completion Progress */}
        <div className="mt-3">
          <div className="flex items-center justify-between text-[10px] font-mono text-stone-300 mb-1">
            <span>{station?.code ?? 'Bench'} Progress</span>
            <span className="tabular-nums text-amber-200">
              {completedOnBench}/{totalOnBench} ({pct}%)
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#e5a918] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-3 flex items-center gap-2">
          {nextTask && passed ? (
            <button
              type="button"
              data-testid="outcome-next-task-btn"
              onClick={() => onNextTask(nextTask.id)}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-mono font-bold bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 cursor-pointer"
            >
              <span>NEXT: {nextTask.title}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenTasks}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-mono font-bold bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 cursor-pointer"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>View Tasks</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onReplay(taskId)}
            className="flex items-center gap-1 px-2.5 py-2 rounded text-xs font-mono border border-stone-700 bg-stone-900 hover:bg-stone-800 text-stone-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Replay
          </button>
        </div>
      </div>
    </div>
  );
};
