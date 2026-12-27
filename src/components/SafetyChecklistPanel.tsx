import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import {
  GLOVES_SAFETY_NOTE,
  MANDATORY_SAFETY_PRECAUTIONS,
} from '../config/safetyPrecautionsConfig';
import { SafetyChecklistSnapshot } from '../simulation/SafetyChecklistState';

interface SafetyChecklistPanelProps {
  safety: SafetyChecklistSnapshot;
  mode: 'pre_game' | 'in_workshop';
  collapsed: boolean;
  isMobile: boolean;
  onToggleCollapse: () => void;
  onToggleItem: (id: string) => void;
  onMarkCompleted: (id: string) => void;
  onFocusItem: (id: string) => void;
  onStartWorkshop: () => void;
  onBlockedStart: () => void;
  onResetChecklist: () => void;
  onClose?: () => void;
}

export const SafetyChecklistPanel: React.FC<SafetyChecklistPanelProps> = ({
  safety,
  mode,
  collapsed,
  isMobile,
  onToggleCollapse,
  onToggleItem,
  onMarkCompleted,
  onFocusItem,
  onStartWorkshop,
  onBlockedStart,
  onResetChecklist,
  onClose,
}) => {
  const isPreGame = mode === 'pre_game';

  if (collapsed) {
    return (
      <div
        className={`fixed z-30 pointer-events-auto ${
          isMobile ? 'top-2 left-2' : 'top-3 left-3'
        }`}
      >
        <button
          type="button"
          tabIndex={-1}
          data-testid="safety-checklist-expand-btn"
          aria-expanded={false}
          onClick={onToggleCollapse}
          className={`flex items-center gap-2 px-3 py-2 rounded border text-xs font-mono shadow-xl cursor-pointer ${
            safety.allCompleted
              ? 'border-emerald-500/80 text-emerald-100'
              : 'border-amber-500/80 text-amber-100'
          }`}
          style={{ backgroundColor: 'rgba(18, 15, 12, 0.94)' }}
        >
          {safety.allCompleted ? (
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-[#e5a918] shrink-0" />
          )}
          <span className="font-bold tracking-wide">WORKSHOP SAFETY CHECKLIST</span>
          <span className="tabular-nums text-[10px] px-1.5 py-0.5 rounded bg-stone-800 border border-stone-700">
            {safety.completedCount}/{safety.totalCount}
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-stone-300" />
        </button>
      </div>
    );
  }

  return (
    <aside
      data-testid="safety-checklist-panel"
      aria-label="Workshop Safety Checklist"
      className={`fixed z-30 pointer-events-auto flex flex-col rounded border shadow-2xl text-amber-50 ${
        safety.allCompleted ? 'border-emerald-500/80' : 'border-amber-600/80'
      } ${
        isMobile
          ? 'top-2 left-2 w-[312px] max-h-[calc(100vh-16px)]'
          : 'top-3 left-3 w-[368px] max-h-[calc(100vh-24px)]'
      }`}
      style={{ backgroundColor: 'rgba(18, 15, 12, 0.95)' }}
    >
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-amber-900/60 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            {safety.allCompleted ? (
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-[#e5a918] shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold tracking-wide text-white leading-tight">
                WORKSHOP SAFETY CHECKLIST
              </h2>
              <p className="text-[10.5px] text-amber-200/90 mt-0.5 leading-snug">
                Complete all safety precautions before entering the workshop.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              data-testid="safety-checklist-collapse-btn"
              aria-label="Collapse safety checklist"
              aria-expanded={true}
              onClick={onToggleCollapse}
              className="p-1 rounded text-stone-400 hover:text-white hover:bg-stone-800/80 cursor-pointer"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            {!isPreGame && onClose && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Close safety checklist"
                onClick={onClose}
                className="p-1 rounded text-stone-400 hover:text-white hover:bg-stone-800/80 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Live Progress */}
        <div className="mt-2.5">
          <div className="flex items-center justify-between text-[10.5px] font-mono">
            <span
              data-testid="safety-progress-text"
              className={safety.allCompleted ? 'text-emerald-300 font-semibold' : 'text-amber-200 font-semibold'}
            >
              Safety Progress: {safety.completedCount} / {safety.totalCount} Completed
            </span>
            <span className="tabular-nums text-stone-300">{safety.progressPct}%</span>
          </div>
          <div
            className="mt-1 h-2 rounded-xs bg-stone-800 overflow-hidden"
            role="progressbar"
            aria-valuenow={safety.completedCount}
            aria-valuemin={0}
            aria-valuemax={safety.totalCount}
            aria-label="Safety checklist progress"
          >
            <div
              className={`h-full transition-all duration-200 ${
                safety.allCompleted ? 'bg-emerald-500' : 'bg-[#e5a918]'
              }`}
              style={{ width: `${safety.progressPct}%` }}
            />
          </div>
        </div>

        {/* Gate / Verified Banner */}
        <div
          data-testid="safety-gate-status"
          className={`mt-2 px-2.5 py-1.5 rounded border text-[10px] font-mono flex items-center gap-1.5 ${
            safety.allCompleted
              ? 'border-emerald-500/70 bg-emerald-950/50 text-emerald-200 font-semibold'
              : 'border-amber-600/60 bg-amber-950/35 text-amber-200'
          }`}
        >
          {safety.allCompleted ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <Lock className="w-3.5 h-3.5 text-[#e5a918] shrink-0" />
          )}
          <span>{safety.statusHeadline}</span>
        </div>
      </div>

      {/* Virtual Instructor Guidance + Gloves Task-Dependent Note */}
      <div className="px-3 py-2 border-b border-stone-800/90 space-y-1.5 shrink-0 bg-[#15120f]">
        <div
          data-testid="safety-instructor-note"
          className={`flex items-start gap-2 rounded border px-2 py-1.5 text-[10px] leading-snug ${
            safety.lastWarning
              ? 'border-red-500/70 bg-red-950/40 text-red-200'
              : safety.allCompleted
                ? 'border-emerald-600/60 bg-emerald-950/30 text-emerald-100'
                : 'border-amber-800/60 bg-stone-900/80 text-stone-200'
          }`}
        >
          <GraduationCap
            className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
              safety.lastWarning ? 'text-red-300' : safety.allCompleted ? 'text-emerald-400' : 'text-[#e5a918]'
            }`}
          />
          <span>{safety.instructorMessage}</span>
        </div>

        <div
          data-testid="safety-gloves-note"
          className="flex items-start gap-1.5 rounded border border-sky-700/60 bg-sky-950/35 px-2 py-1.5 text-[9.5px] leading-snug text-sky-100"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
          <span>{GLOVES_SAFETY_NOTE}</span>
        </div>
      </div>

      {/* Scrollable Checklist Items */}
      <div className="p-2.5 space-y-2 overflow-y-auto flex-1 min-h-0">
        {MANDATORY_SAFETY_PRECAUTIONS.map((item) => {
          const checked = safety.completedIds.includes(item.id);
          return (
            <div
              key={item.id}
              data-testid={`pregame-safety-item-${item.id}`}
              data-status={checked ? 'completed' : 'pending'}
              onMouseEnter={() => onFocusItem(item.id)}
              className={`rounded border p-2 transition-colors ${
                checked
                  ? 'border-emerald-600/70 bg-emerald-950/25'
                  : 'border-stone-700/90 bg-[#1e1a16] hover:border-amber-600/70'
              }`}
            >
              <div className="flex items-start gap-2">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  aria-label={`${item.order}. ${item.title}`}
                  data-testid={`safety-checkbox-${item.id}`}
                  onClick={() => onToggleItem(item.id)}
                  className="mt-0.5 shrink-0 cursor-pointer text-left focus:outline-none"
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Square className="w-4 h-4 text-amber-400" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-semibold text-white leading-snug">
                      {item.order}. {item.title}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[8.5px] font-mono uppercase whitespace-nowrap shrink-0 ${
                        checked
                          ? 'border-emerald-500/70 bg-emerald-950/80 text-emerald-200'
                          : 'border-amber-500/60 bg-amber-950/70 text-amber-200'
                      }`}
                    >
                      {checked ? 'COMPLETED' : 'PENDING'}
                    </span>
                  </div>

                  <p className="text-[10px] text-stone-300 mt-0.5 leading-snug">
                    {item.shortExplanation}
                  </p>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="text-[9px] text-stone-400 italic truncate">
                      {checked ? 'Acknowledged' : 'Active confirmation required'}
                    </span>

                    {!checked ? (
                      <button
                        type="button"
                        data-testid={`mark-safety-completed-${item.id}`}
                        onClick={() => onMarkCompleted(item.id)}
                        className="px-2 py-0.5 rounded border border-amber-500/70 bg-amber-950/70 hover:bg-[#e5a918] hover:text-stone-950 text-amber-100 text-[9.5px] font-mono font-semibold cursor-pointer transition-colors whitespace-nowrap"
                      >
                        Mark as Completed
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleItem(item.id)}
                        className="px-2 py-0.5 rounded border border-emerald-600/60 bg-emerald-950/70 text-emerald-200 hover:text-white text-[9.5px] font-mono cursor-pointer whitespace-nowrap"
                      >
                        Verified ✓
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Actions */}
      <div className="px-3 py-2.5 border-t border-amber-900/60 bg-[#15120f] shrink-0 space-y-2">
        {isPreGame && (
          <button
            type="button"
            data-testid="safety-start-workshop-btn"
            aria-disabled={!safety.allCompleted}
            onClick={() => {
              if (safety.allCompleted) onStartWorkshop();
              else onBlockedStart();
            }}
            className={`w-full py-2 px-3 rounded text-xs font-mono font-bold tracking-wide flex items-center justify-center gap-2 transition-colors ${
              safety.allCompleted
                ? 'bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 cursor-pointer'
                : 'bg-stone-800 text-stone-400 border border-stone-700 cursor-not-allowed'
            }`}
          >
            {safety.allCompleted ? (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                START WORKSHOP
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                START WORKSHOP (LOCKED)
              </>
            )}
          </button>
        )}

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-testid="safety-reset-checklist-btn"
            onClick={onResetChecklist}
            className="px-2.5 py-1 rounded border border-stone-700 bg-stone-900 hover:border-amber-500/70 text-stone-300 hover:text-amber-100 text-[10px] font-mono flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset Checklist
          </button>

          {!isPreGame && onClose && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onClose}
              className="px-2.5 py-1 rounded border border-emerald-600/70 bg-emerald-950/70 text-emerald-200 hover:bg-emerald-900/70 text-[10px] font-mono font-semibold cursor-pointer"
            >
              Done Reviewing
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
