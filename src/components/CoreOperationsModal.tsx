import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Crosshair,
  Hammer,
  PenTool,
  Square,
  Wrench,
  X,
} from 'lucide-react';
import {
  CORE_FITTING_OPERATIONS,
  CoreOperationId,
} from '../config/coreOperationsConfig';

interface CoreOperationsModalProps {
  completionMap: Record<CoreOperationId, boolean>;
  onLaunchOperation: (id: CoreOperationId) => void;
  onClose: () => void;
}

const OP_ICONS: Record<CoreOperationId, React.ReactNode> = {
  surface_marking: <PenTool className="w-4 h-4 text-[#e5a918]" />,
  center_finding: <Crosshair className="w-4 h-4 text-sky-400" />,
  try_square_checking: <Square className="w-4 h-4 text-emerald-400" />,
  divider_usage: <Compass className="w-4 h-4 text-amber-300" />,
  center_punching: <Hammer className="w-4 h-4 text-rose-400" />,
};

export const CoreOperationsModal: React.FC<CoreOperationsModalProps> = ({
  completionMap,
  onLaunchOperation,
  onClose,
}) => {
  const completedCount = Object.values(completionMap).filter(Boolean).length;

  return (
    <div
      data-testid="core-operations-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.86)' }}
    >
      <div className="w-full max-w-5xl max-h-[95vh] rounded-lg border border-amber-600/70 bg-[#171411] text-amber-50 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-stone-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Wrench className="w-4 h-4 text-[#e5a918] shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-mono uppercase tracking-widest text-[#e5a918]">
                Main Fitting Operations · {completedCount}/5 Completed
              </div>
              <h2 className="text-xs sm:text-sm font-bold text-white truncate">
                Select a Core Workshop Operation to Perform
              </h2>
            </div>
          </div>
          <button
            type="button"
            data-testid="close-core-ops"
            onClick={onClose}
            aria-label="Close Core Operations"
            className="p-1 rounded border border-stone-700 text-stone-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-2.5 sm:p-3 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 font-mono text-[10px]">
          {CORE_FITTING_OPERATIONS.map((op) => {
            const done = completionMap[op.id];
            return (
              <div
                key={op.id}
                data-testid={`core-op-card-${op.id}`}
                className={`p-2.5 rounded border flex flex-col justify-between gap-2 ${
                  done
                    ? 'border-emerald-500/70 bg-emerald-950/25'
                    : 'border-stone-800 bg-stone-900/75'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-white text-[11px]">
                      {OP_ICONS[op.id]}
                      <span>{op.order}. {op.title}</span>
                    </div>
                    {done && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-900/80 border border-emerald-500 text-emerald-200 text-[8.5px] inline-flex items-center gap-0.5 shrink-0">
                        <CheckCircle2 className="w-2.5 h-2.5" /> DONE
                      </span>
                    )}
                  </div>
                  <div className="text-[9px] text-amber-300/90 uppercase tracking-wider">
                    {op.stationLabel}
                  </div>
                  <p className="text-stone-200 leading-snug">
                    <strong className="text-sky-300">Purpose:</strong> {op.purpose}
                  </p>
                  <p className="text-stone-300 leading-snug">
                    <strong className="text-amber-300">Tools:</strong> {op.requiredTools}
                  </p>
                  <div className="p-1.5 rounded border border-stone-800 bg-stone-950/75 space-y-1">
                    <div className="text-[8.5px] uppercase tracking-wider text-emerald-300 font-semibold">
                      How to Perform (Steps)
                    </div>
                    <div className="flex flex-wrap gap-1 text-[8.5px] text-stone-200">
                      {op.steps.map((s, idx) => (
                        <span
                          key={s}
                          className="px-1 py-0.5 rounded bg-stone-900 border border-stone-700/80"
                        >
                          {idx + 1}. {s}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="p-1.5 rounded border border-amber-700/40 bg-amber-950/30 text-amber-100/95 leading-snug flex gap-1.5 text-[9px]">
                    <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5 text-amber-400" />
                    <span>{op.precaution}</span>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid={`launch-core-op-${op.id}`}
                  onClick={() => onLaunchOperation(op.id)}
                  className="w-full py-1.5 px-2.5 rounded border border-[#e5a918] bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>{op.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
