import React from 'react';
import { CheckCircle2, ClipboardList, X } from 'lucide-react';
import { OP03_EXERCISE_DRAWING, REQUIRED_MARKING_LINES } from '../config/operation03Config';
import { Op03Snapshot } from '../simulation/SurfaceMarkingState';

interface Op03ReportModalProps {
  op03: Op03Snapshot;
  onClose: () => void;
}

export const Op03ReportModal: React.FC<Op03ReportModalProps> = ({ op03, onClose }) => {
  return (
    <div
      data-testid="op03-report-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.84)' }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] rounded-lg border border-amber-700/70 bg-[#181512] text-amber-50 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-stone-800">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className="w-4 h-4 text-[#e5a918] shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-mono uppercase tracking-widest text-[#e5a918]">
                {OP03_EXERCISE_DRAWING.drawingCode} · Surface Marking Report
              </div>
              <h2 className="text-xs sm:text-sm font-bold text-white truncate">
                Operation 03 Observation Sheet
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close DWG-03 report"
            className="p-1 rounded border border-stone-700 text-stone-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 overflow-y-auto space-y-2.5 text-[10px] sm:text-xs font-mono">
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2 rounded border border-stone-800 bg-stone-900/70">
              <div className="text-stone-400">Dye Coverage</div>
              <div className="text-sm text-sky-300 font-bold tabular-nums">{op03.markingMediumCoverage}%</div>
            </div>
            <div className="p-2 rounded border border-stone-800 bg-stone-900/70">
              <div className="text-stone-400">Datum Edge</div>
              <div className="text-sm text-amber-300 font-bold">{op03.datumEdge?.toUpperCase() ?? '—'}</div>
            </div>
            <div className="p-2 rounded border border-stone-800 bg-stone-900/70">
              <div className="text-stone-400">Lines Passed</div>
              <div className="text-sm text-emerald-300 font-bold tabular-nums">
                {op03.markingAccuracy.completedCount}/{op03.markingAccuracy.totalCount}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-stone-800 rounded">
            <table className="w-full text-left border-collapse">
              <thead className="bg-stone-900 text-stone-400">
                <tr>
                  <th className="px-2 py-1.5 whitespace-nowrap">Line</th>
                  <th className="px-2 py-1.5 whitespace-nowrap">Nominal</th>
                  <th className="px-2 py-1.5 whitespace-nowrap">Actual</th>
                  <th className="px-2 py-1.5 whitespace-nowrap">Δ mm</th>
                  <th className="px-2 py-1.5 whitespace-nowrap">Tilt°</th>
                  <th className="px-2 py-1.5 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody>
                {REQUIRED_MARKING_LINES.map((spec) => {
                  const rec = op03.markingGeometry.find((r) => r.id === spec.id);
                  return (
                    <tr key={spec.id} className="border-t border-stone-800/80">
                      <td className="px-2 py-1.5 text-stone-100 whitespace-nowrap">{spec.shortLabel}</td>
                      <td className="px-2 py-1.5 tabular-nums whitespace-nowrap">{spec.nominalOffsetMm.toFixed(1)}</td>
                      <td className="px-2 py-1.5 tabular-nums whitespace-nowrap">{rec ? rec.actualOffsetMm.toFixed(2) : '—'}</td>
                      <td className="px-2 py-1.5 tabular-nums whitespace-nowrap">{rec ? `${rec.deviationMm >= 0 ? '+' : ''}${rec.deviationMm.toFixed(2)}` : '—'}</td>
                      <td className="px-2 py-1.5 tabular-nums whitespace-nowrap">{rec ? `${rec.parallelDeviationDeg.toFixed(2)}°` : '—'}</td>
                      <td className={`px-2 py-1.5 font-semibold whitespace-nowrap ${rec?.status === 'pass' ? 'text-emerald-300' : rec ? 'text-amber-300' : 'text-stone-500'}`}>
                        {rec?.status === 'pass' ? 'PASS' : rec ? 'RETRY' : 'PENDING'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {op03.surfaceMarkingComplete && (
            <div className="flex items-center gap-2 p-2 rounded border border-emerald-500/60 bg-emerald-950/50 text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Operation 03 Complete — Workbench 04 unlocked for Geometrical Layout &amp; Punching.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
