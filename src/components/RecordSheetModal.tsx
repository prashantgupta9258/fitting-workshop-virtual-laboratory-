import React from 'react';
import { CheckCircle2, ClipboardList, Clock, X } from 'lucide-react';
import {
  FEATURE_LABELS,
  getTrueDimensionMm,
  INSTRUMENT_SPECS,
  MeasurementFeatureId,
  MeasurementInstrumentId,
} from '../config/operation02Config';
import { Op01Snapshot } from '../simulation/WorkpiecePreparationState';
import { Op02Snapshot } from '../simulation/MeasurementPracticalState';

interface RecordSheetModalProps {
  op01: Op01Snapshot | null;
  op02: Op02Snapshot;
  onClose: () => void;
}

const SHEET_ROWS: Array<{ instrument: MeasurementInstrumentId; feature: MeasurementFeatureId }> = [
  { instrument: 'steel_rule', feature: 'length' },
  { instrument: 'steel_rule', feature: 'width' },
  { instrument: 'steel_rule', feature: 'thickness' },
  { instrument: 'vernier_caliper', feature: 'length' },
  { instrument: 'vernier_caliper', feature: 'width' },
  { instrument: 'vernier_caliper', feature: 'thickness' },
  { instrument: 'outside_micrometer', feature: 'thickness' },
  { instrument: 'inside_caliper', feature: 'internal_slot' },
  { instrument: 'depth_micrometer', feature: 'pocket_depth' },
];

export const RecordSheetModal: React.FC<RecordSheetModalProps> = ({
  op01,
  op02,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(9, 13, 19, 0.86)' }}
      role="dialog"
      aria-modal="true"
      data-testid="record-sheet-modal"
    >
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-lg border border-amber-500/45 bg-[#191613] p-4 sm:p-6 text-amber-50 shadow-2xl">
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-stone-700/80">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-[#e5a918]">
              <ClipboardList className="w-4 h-4" />
              Practical Form LAB-02 · Measurement Recording Sheet
            </div>
            <h2 className="text-lg sm:text-2xl font-bold text-white mt-0.5">
              Workpiece Dimensional Verification Log
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-stone-300">
              <span>Workpiece ID: <strong className="text-white">{op02.workpieceId}</strong></span>
              <span>Nominal: <strong className="text-amber-200">100 × 60 × 8 mm</strong></span>
              <span>
                Op 01 Datum:{' '}
                <strong className="text-emerald-300">
                  {op01?.referenceEdge ? op01.referenceEdge.toUpperCase() : 'Pending'}
                </strong>
              </span>
              <span>Progress: <strong className="text-sky-300">{op02.requiredCompletedCount}/{op02.requiredTotalCount}</strong></span>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close measurement record sheet"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-3 sm:mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-[10px] sm:text-[11px] font-mono">
            <thead>
              <tr className="border-b border-stone-700 text-stone-400 uppercase text-[9px] sm:text-[10px]">
                <th className="py-1.5 sm:py-2 pr-2 sm:pr-3 whitespace-nowrap">Instrument</th>
                <th className="py-1.5 sm:py-2 pr-2 sm:pr-3 whitespace-nowrap">Feature</th>
                <th className="py-1.5 sm:py-2 pr-2 sm:pr-3 text-right whitespace-nowrap">Nominal</th>
                <th className="py-1.5 sm:py-2 pr-2 sm:pr-3 text-right whitespace-nowrap">Observed</th>
                <th className="py-1.5 sm:py-2 pr-2 sm:pr-3 text-right whitespace-nowrap">Corrected</th>
                <th className="py-1.5 sm:py-2 pr-2 sm:pr-3 text-right whitespace-nowrap">Δ</th>
                <th className="py-1.5 sm:py-2 pr-2 sm:pr-3 text-right whitespace-nowrap">LC</th>
                <th className="py-1.5 sm:py-2 pr-2 sm:pr-3 whitespace-nowrap hidden sm:table-cell">Date</th>
                <th className="py-1.5 sm:py-2 text-right whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody>
              {SHEET_ROWS.map(({ instrument, feature }) => {
                const spec = INSTRUMENT_SPECS[instrument];
                const nominal = getTrueDimensionMm(feature);
                const rec = op02.records.find(
                  (r) => r.instrument === instrument && r.feature === feature,
                );
                const shortInstrument =
                  instrument === 'inside_caliper'
                    ? 'Inside Caliper'
                    : instrument === 'depth_micrometer'
                      ? 'Depth Gauge'
                      : spec.label.split(' (')[0];
                return (
                  <tr
                    key={`${instrument}_${feature}`}
                    className="border-b border-stone-800/80 text-stone-200 tabular-nums"
                  >
                    <td
                      className="py-1.5 sm:py-2 pr-2 sm:pr-3 whitespace-nowrap text-stone-100"
                      title={spec.label}
                    >
                      {shortInstrument}
                    </td>
                    <td className="py-1.5 sm:py-2 pr-2 sm:pr-3 whitespace-nowrap">
                      {FEATURE_LABELS[feature]}
                    </td>
                    <td className="py-1.5 sm:py-2 pr-2 sm:pr-3 text-right text-stone-400 whitespace-nowrap">
                      {nominal.toFixed(2)} mm
                    </td>
                    <td className="py-1.5 sm:py-2 pr-2 sm:pr-3 text-right text-white whitespace-nowrap">
                      {rec ? `${rec.observedMm.toFixed(2)} mm` : '—'}
                    </td>
                    <td className="py-1.5 sm:py-2 pr-2 sm:pr-3 text-right text-sky-200 whitespace-nowrap">
                      {rec ? `${rec.correctedMm.toFixed(2)} mm` : '—'}
                    </td>
                    <td className="py-1.5 sm:py-2 pr-2 sm:pr-3 text-right text-amber-200 whitespace-nowrap">
                      {rec ? `${rec.differenceMm >= 0 ? '+' : ''}${rec.differenceMm.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-1.5 sm:py-2 pr-2 sm:pr-3 text-right text-stone-400 whitespace-nowrap">
                      {spec.leastCountMm.toFixed(2)}
                    </td>
                    <td className="py-1.5 sm:py-2 pr-2 sm:pr-3 text-stone-400 whitespace-nowrap hidden sm:table-cell">
                      {rec ? rec.sessionDate : '—'}
                    </td>
                    <td className="py-1.5 sm:py-2 text-right whitespace-nowrap">
                      {rec?.status === 'pass' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          PASS
                        </span>
                      ) : rec?.status === 'retry' ? (
                        <span className="text-amber-300">RETRY</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-stone-500">
                          <Clock className="w-3 h-3" />
                          PENDING
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-800 text-xs">
          <div className="text-stone-300">
            {op02.operationComplete ? (
              <span className="text-emerald-300 font-semibold">
                OPERATION 02 — MEASURING TECHNIQUES COMPLETED · Ready to transfer to Workbench 03.
              </span>
            ) : (
              <span>
                Note: Vernier Caliper has a configured +{INSTRUMENT_SPECS.vernier_caliper.zeroErrorMm.toFixed(2)} mm positive zero error.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 font-semibold cursor-pointer"
          >
            Close Sheet
          </button>
        </div>
      </div>
    </div>
  );
};
