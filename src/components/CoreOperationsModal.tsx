import React from 'react';
import {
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
  surface_marking: <PenTool className="w-5 h-5 text-[#e5a918]" />,
  center_finding: <Crosshair className="w-5 h-5 text-sky-400" />,
  try_square_checking: <Square className="w-5 h-5 text-emerald-400" />,
  divider_usage: <Compass className="w-5 h-5 text-amber-300" />,
  center_punching: <Hammer className="w-5 h-5 text-rose-400" />,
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
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.86)' }}
    >
      <div className="w-full max-w-3xl max-h-[90vh] rounded-xl border border-amber-600/70 bg-[#171411] text-amber-50 flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-stone-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Wrench className="w-4 h-4 text-[#e5a918] shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#e5a918]">
                Fitting Operations · {completedCount}/5 Done
              </div>
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                Choose an Operation
              </h2>
            </div>
          </div>
          <button
            type="button"
            data-testid="close-core-ops"
            onClick={onClose}
            aria-label="Close Core Operations"
            className="p-1.5 rounded border border-stone-700 text-stone-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 sm:p-4 overflow-y-auto flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {CORE_FITTING_OPERATIONS.map((op) => {
            const done = completionMap[op.id];
            return (
              <button
                key={op.id}
                type="button"
                data-testid={`core-op-card-${op.id}`}
                onClick={() => onLaunchOperation(op.id)}
                className={`text-left p-3.5 rounded-lg border flex flex-col justify-between gap-3 transition-colors cursor-pointer ${
                  done
                    ? 'border-emerald-500/70 bg-emerald-950/25 hover:border-emerald-400'
                    : 'border-stone-800 bg-stone-900/80 hover:border-[#e5a918]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {OP_ICONS[op.id]}
                      <span className="font-bold text-white text-sm">
                        {op.order}. {op.title}
                      </span>
                    </div>
                    {done && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-900/80 border border-emerald-500 text-emerald-200 text-[9px] font-mono inline-flex items-center gap-0.5 shrink-0">
                        <CheckCircle2 className="w-2.5 h-2.5" /> DONE
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-mono text-amber-300/90 uppercase tracking-wider">
                    {op.stationLabel}
                  </div>
                  <p className="text-xs text-stone-300 leading-snug line-clamp-2">
                    {op.purpose}
                  </p>
                </div>

                <div
                  data-testid={`launch-core-op-${op.id}`}
                  className="w-full py-2 px-3 rounded bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 font-mono font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <span>Start</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
