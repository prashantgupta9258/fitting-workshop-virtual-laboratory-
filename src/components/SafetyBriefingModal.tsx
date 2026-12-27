import React, { useState } from 'react';
import { AlertTriangle, CheckSquare, ShieldCheck, Square, X } from 'lucide-react';
import {
  COMMON_SAFETY_DISCLAIMER,
  getOperationConfig,
  PracticalOpId,
} from '../config/instructorStagesConfig';

interface SafetyBriefingModalProps {
  opId: PracticalOpId;
  checkedIds: string[];
  alreadyCleared: boolean;
  onToggleItem: (itemId: string) => void;
  onConfirm: () => { accepted: boolean; message: string };
  onClose: () => void;
}

export const SafetyBriefingModal: React.FC<SafetyBriefingModalProps> = ({
  opId,
  checkedIds,
  alreadyCleared,
  onToggleItem,
  onConfirm,
  onClose,
}) => {
  const cfg = getOperationConfig(opId);
  const [warning, setWarning] = useState<string | null>(null);
  const allChecked = cfg.safetyItems.every((item) => checkedIds.includes(item.id));

  const handleConfirm = () => {
    const res = onConfirm();
    if (res.accepted) {
      setWarning(null);
      onClose();
    } else {
      setWarning(res.message);
    }
  };

  return (
    <div
      data-testid="safety-briefing-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(10, 8, 7, 0.88)' }}
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-lg border border-amber-600/70 bg-[#171411] text-amber-50 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-amber-900/60 bg-[#1e1915]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#e5a918] shrink-0" />
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#e5a918]">
                {cfg.code} · {cfg.stationLabel} · Pre-Operation Safety Check
              </div>
              <h2 className="text-sm sm:text-base font-bold text-white leading-tight">
                Safety Briefing &amp; PPE Verification
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close safety briefing"
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          <div className="p-2.5 rounded border border-amber-500/40 bg-amber-950/35 text-[11px] text-amber-100 leading-snug flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#e5a918] shrink-0 mt-0.5" />
            <span>{COMMON_SAFETY_DISCLAIMER}</span>
          </div>

          <div className="text-xs text-stone-300 leading-snug">
            <strong className="text-white">Objective:</strong> {cfg.objectiveSummary}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-stone-400">
              <span>Required PPE &amp; Bench Checks</span>
              <span className="tabular-nums text-amber-300">
                {checkedIds.length}/{cfg.safetyItems.length} Checked
              </span>
            </div>
            {cfg.safetyItems.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`safety-item-${item.id}`}
                  onClick={() => {
                    setWarning(null);
                    onToggleItem(item.id);
                  }}
                  className={`w-full text-left px-3 py-2 rounded border transition-colors flex items-start gap-2.5 cursor-pointer ${
                    checked
                      ? 'border-emerald-500/70 bg-emerald-950/40 text-emerald-50'
                      : 'border-stone-700 bg-stone-900/75 text-stone-200 hover:border-amber-600/60'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold leading-tight">{item.label}</div>
                    <div className="text-[10.5px] text-stone-400 mt-0.5 leading-snug">
                      {item.detail}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {warning && (
            <div className="text-[11px] font-mono text-red-300 bg-red-950/40 border border-red-500/50 rounded px-2.5 py-1.5">
              {warning}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-amber-900/60 bg-[#1e1915]">
          <span className="text-[10px] font-mono text-stone-400">
            {alreadyCleared ? 'Safety already cleared for this op.' : 'Check every item to unlock.'}
          </span>
          <button
            type="button"
            data-testid="confirm-safety-btn"
            disabled={!allChecked}
            onClick={handleConfirm}
            className={`px-3.5 py-2 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
              allChecked
                ? 'bg-[#e5a918] text-stone-950 hover:bg-amber-400 cursor-pointer'
                : 'bg-stone-800 text-stone-500 border border-stone-700 cursor-not-allowed'
            }`}
          >
            Confirm Safety &amp; Begin
          </button>
        </div>
      </div>
    </div>
  );
};
