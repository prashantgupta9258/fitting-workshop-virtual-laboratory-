import React from 'react';
import { CheckCircle2, ClipboardList, X } from 'lucide-react';
import {
  OP04_EXERCISE_DRAWING,
  REQUIRED_CENTRE_POINTS,
  REQUIRED_CIRCULAR_FEATURES,
  REQUIRED_PERP_LINES,
} from '../config/operation04Config';
import { Op04Snapshot } from '../simulation/GeometricalLayoutState';

interface Op04ReportModalProps {
  op04: Op04Snapshot;
  onClose: () => void;
}

export const Op04ReportModal: React.FC<Op04ReportModalProps> = ({ op04, onClose }) => {
  const angleRec = op04.angularLines[0];

  return (
    <div
      data-testid="op04-report-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.84)' }}
    >
      <div className="w-full max-w-3xl max-h-[92vh] rounded-lg border border-amber-700/70 bg-[#181512] text-amber-50 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-stone-800">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className="w-4 h-4 text-[#e5a918] shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-mono uppercase tracking-widest text-[#e5a918]">
                {OP04_EXERCISE_DRAWING.drawingCode} · Layout &amp; Punching Report
              </div>
              <h2 className="text-xs sm:text-sm font-bold text-white truncate">
                Operation 04 Geometrical Layout Summary
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close DWG-04 report"
            className="p-1 rounded border border-stone-700 text-stone-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 overflow-y-auto space-y-2.5 text-[10px] sm:text-xs font-mono">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2 rounded border border-stone-800 bg-stone-900/70">
              <div className="text-stone-400">Perpendicular</div>
              <div className="text-sm text-sky-300 font-bold tabular-nums">
                {op04.layoutAccuracy.perpDone}/{op04.layoutAccuracy.perpTotal}
              </div>
            </div>
            <div className="p-2 rounded border border-stone-800 bg-stone-900/70">
              <div className="text-stone-400">Angular 45°</div>
              <div className="text-sm text-amber-300 font-bold tabular-nums">
                {op04.layoutAccuracy.angleDone}/1
              </div>
            </div>
            <div className="p-2 rounded border border-stone-800 bg-stone-900/70">
              <div className="text-stone-400">Circle / Arc</div>
              <div className="text-sm text-sky-300 font-bold tabular-nums">
                {op04.layoutAccuracy.circularDone}/{op04.layoutAccuracy.circularTotal}
              </div>
            </div>
            <div className="p-2 rounded border border-stone-800 bg-stone-900/70">
              <div className="text-stone-400">Punch Marks</div>
              <div className="text-sm text-emerald-300 font-bold tabular-nums">
                {op04.layoutAccuracy.punchDone}/{op04.layoutAccuracy.punchTotal}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-stone-800 rounded">
            <table className="w-full text-left border-collapse">
              <thead className="bg-stone-900 text-stone-400">
                <tr>
                  <th className="px-2 py-1.5 whitespace-nowrap">Feature</th>
                  <th className="px-2 py-1.5 whitespace-nowrap">Required</th>
                  <th className="px-2 py-1.5 whitespace-nowrap">Actual</th>
                  <th className="px-2 py-1.5 whitespace-nowrap">Deviation</th>
                  <th className="px-2 py-1.5 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody>
                {REQUIRED_PERP_LINES.map((spec) => {
                  const rec = op04.perpendicularLines.find((r) => r.id === spec.id);
                  return (
                    <tr key={spec.id} className="border-t border-stone-800/80">
                      <td className="px-2 py-1 whitespace-nowrap">{spec.id === 'perp_line_1' ? 'Perp Line A' : 'Perp Line B'}</td>
                      <td className="px-2 py-1 whitespace-nowrap">X={spec.xMm} / 90°</td>
                      <td className="px-2 py-1 whitespace-nowrap">{rec ? `X=${rec.actualXMm.toFixed(1)}` : '—'}</td>
                      <td className="px-2 py-1 whitespace-nowrap">{rec ? `${rec.angleDeviationDeg.toFixed(2)}°` : '—'}</td>
                      <td className={`px-2 py-1 font-semibold whitespace-nowrap ${rec?.status === 'pass' ? 'text-emerald-300' : rec ? 'text-amber-300' : 'text-stone-500'}`}>
                        {rec?.status === 'pass' ? 'PASS' : rec ? 'RETRY' : 'PENDING'}
                      </td>
                    </tr>
                  );
                })}
                <tr className="border-t border-stone-800/80">
                  <td className="px-2 py-1 whitespace-nowrap">Angular Line</td>
                  <td className="px-2 py-1 whitespace-nowrap">45.0°</td>
                  <td className="px-2 py-1 whitespace-nowrap">{angleRec ? `${angleRec.actualAngleDeg.toFixed(1)}°` : '—'}</td>
                  <td className="px-2 py-1 whitespace-nowrap">{angleRec ? `${angleRec.angleDeviationDeg.toFixed(2)}°` : '—'}</td>
                  <td className={`px-2 py-1 font-semibold whitespace-nowrap ${angleRec?.status === 'pass' ? 'text-emerald-300' : angleRec ? 'text-amber-300' : 'text-stone-500'}`}>
                    {angleRec?.status === 'pass' ? 'PASS' : angleRec ? 'RETRY' : 'PENDING'}
                  </td>
                </tr>
                {REQUIRED_CIRCULAR_FEATURES.map((spec) => {
                  const rec =
                    spec.kind === 'circle'
                      ? op04.circleGeometry.find((c) => c.id === spec.id)
                      : op04.arcGeometry.find((c) => c.id === spec.id);
                  return (
                    <tr key={spec.id} className="border-t border-stone-800/80">
                      <td className="px-2 py-1 whitespace-nowrap">{spec.kind === 'circle' ? 'Pitch Circle' : 'Radius Arc'}</td>
                      <td className="px-2 py-1 whitespace-nowrap">R{spec.radiusMm}</td>
                      <td className="px-2 py-1 whitespace-nowrap">{rec ? `R${rec.radiusMm.toFixed(1)} / ${Math.round(rec.sweepDeg)}°` : '—'}</td>
                      <td className="px-2 py-1 whitespace-nowrap">{rec ? `±${Math.abs(rec.radiusDeviationMm).toFixed(1)} mm` : '—'}</td>
                      <td className={`px-2 py-1 font-semibold whitespace-nowrap ${rec?.status === 'pass' ? 'text-emerald-300' : rec ? 'text-amber-300' : 'text-stone-500'}`}>
                        {rec?.status === 'pass' ? 'PASS' : rec ? 'RETRY' : 'PENDING'}
                      </td>
                    </tr>
                  );
                })}
                {REQUIRED_CENTRE_POINTS.map((c) => {
                  const p = op04.punchIndentations.find((x) => x.centreId === c.id);
                  return (
                    <tr key={c.id} className="border-t border-stone-800/80">
                      <td className="px-2 py-1 whitespace-nowrap">Punch {c.shortLabel}</td>
                      <td className="px-2 py-1 whitespace-nowrap">({c.coord.xMm},{c.coord.yMm})</td>
                      <td className="px-2 py-1 whitespace-nowrap">{p ? `(${p.actualCoordMm.xMm},${p.actualCoordMm.yMm})` : '—'}</td>
                      <td className="px-2 py-1 whitespace-nowrap">{p ? `${p.deviationMm.toFixed(2)} mm` : '—'}</td>
                      <td className={`px-2 py-1 font-semibold whitespace-nowrap ${p?.valid ? 'text-emerald-300' : p ? 'text-amber-300' : 'text-stone-500'}`}>
                        {p?.valid ? 'VALID' : p ? 'RETRY' : 'PENDING'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {op04.operation04Complete && (
            <div className="flex items-center gap-2 p-2 rounded border border-emerald-500/60 bg-emerald-950/50 text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Operation 04 Complete — Workbench 05 unlocked for Final Inspection &amp; QA.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
