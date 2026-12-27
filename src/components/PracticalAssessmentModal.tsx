import React from 'react';
import { Award, CheckCircle2, ClipboardCheck, RotateCcw, X } from 'lucide-react';
import {
  PracticalAssessmentReport,
  StageAssessmentStatus,
} from '../simulation/VirtualInstructorState';

interface PracticalAssessmentModalProps {
  report: PracticalAssessmentReport;
  onResetOperation: () => void;
  onClose: () => void;
}

const STATUS_CLASS: Record<StageAssessmentStatus, string> = {
  Completed: 'text-emerald-300 border-emerald-500/50 bg-emerald-950/50',
  Incomplete: 'text-amber-200 border-amber-500/50 bg-amber-950/40',
  Incorrect: 'text-red-300 border-red-500/50 bg-red-950/40',
  'Not attempted': 'text-stone-400 border-stone-700 bg-stone-900/60',
};

export const PracticalAssessmentModal: React.FC<PracticalAssessmentModalProps> = ({
  report,
  onResetOperation,
  onClose,
}) => {
  return (
    <div
      data-testid="practical-assessment-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(10, 8, 7, 0.88)' }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-lg border border-amber-700/70 bg-[#171411] text-amber-50 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-amber-900/60 bg-[#1e1915]">
          <div className="flex items-center gap-2.5">
            {report.overallStatus === 'Completed' ? (
              <Award className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <ClipboardCheck className="w-5 h-5 text-[#e5a918] shrink-0" />
            )}
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#e5a918]">
                {report.opCode} · Virtual Instructor Evaluation
              </div>
              <h2 className="text-sm sm:text-base font-bold text-white leading-tight">
                Practical Assessment Report — {report.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close assessment report"
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {/* Summary KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="p-2.5 rounded border border-stone-700 bg-stone-900/80">
              <div className="text-[9.5px] font-mono uppercase text-stone-400">Stages Done</div>
              <div className="text-lg font-bold tabular-nums text-white mt-0.5">
                {report.completedStages}/{report.totalStages}
              </div>
            </div>
            <div className="p-2.5 rounded border border-stone-700 bg-stone-900/80">
              <div className="text-[9.5px] font-mono uppercase text-stone-400">Mistakes</div>
              <div
                className={`text-lg font-bold tabular-nums mt-0.5 ${
                  report.incorrectAttempts > 0 ? 'text-red-300' : 'text-emerald-300'
                }`}
              >
                {report.incorrectAttempts}
              </div>
            </div>
            <div className="p-2.5 rounded border border-stone-700 bg-stone-900/80">
              <div className="text-[9.5px] font-mono uppercase text-stone-400">Tool Accuracy</div>
              <div className="text-lg font-bold tabular-nums text-sky-300 mt-0.5">
                {report.toolSelectionAccuracyPct}%
              </div>
            </div>
            <div className="p-2.5 rounded border border-stone-700 bg-stone-900/80">
              <div className="text-[9.5px] font-mono uppercase text-stone-400">
                {report.measurementAccuracyPct !== null ? 'Meas. Accuracy' : 'Interaction Acc.'}
              </div>
              <div className="text-lg font-bold tabular-nums text-amber-300 mt-0.5">
                {report.measurementAccuracyPct !== null
                  ? `${report.measurementAccuracyPct}%`
                  : `${report.interactionAccuracyPct}%`}
              </div>
            </div>
          </div>

          {/* Status Banner */}
          <div className="px-3 py-2 rounded border border-stone-700 bg-stone-900/60 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-stone-400 font-mono text-[10px] uppercase mr-2">
                Workpiece Result:
              </span>
              <span className="text-stone-100">{report.workpieceResult}</span>
            </div>
            <span
              className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold ${
                report.overallStatus === 'Completed'
                  ? 'border-emerald-500/70 bg-emerald-950/70 text-emerald-300'
                  : report.overallStatus === 'Needs Correction'
                    ? 'border-red-500/70 bg-red-950/70 text-red-300'
                    : 'border-amber-500/60 bg-amber-950/50 text-amber-200'
              }`}
            >
              {report.overallStatus}
            </span>
          </div>

          {/* Stage-by-Stage Table */}
          <div className="rounded border border-stone-700 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-900 text-[10px] font-mono uppercase text-stone-400 border-b border-stone-700">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Stage</th>
                  <th className="px-2 py-2 text-center">Attempts</th>
                  <th className="px-2 py-2 text-center">Errors</th>
                  <th className="px-2 py-2 text-center">Demos</th>
                  <th className="px-3 py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/80">
                {report.stages.map((st) => (
                  <tr key={st.stageId} className="bg-[#171411]">
                    <td className="px-3 py-2 font-mono text-stone-400 tabular-nums">
                      {st.stageNumber}
                    </td>
                    <td className="px-3 py-2 text-stone-100 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        {st.status === 'Completed' && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        )}
                        {st.title}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-center font-mono tabular-nums text-stone-300">
                      {st.attempts}
                    </td>
                    <td
                      className={`px-2 py-2 text-center font-mono tabular-nums ${
                        st.incorrectAttempts > 0 ? 'text-red-300 font-semibold' : 'text-stone-500'
                      }`}
                    >
                      {st.incorrectAttempts}
                    </td>
                    <td className="px-2 py-2 text-center font-mono tabular-nums text-sky-300">
                      {st.demoCount}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded border text-[9.5px] font-mono ${STATUS_CLASS[st.status]}`}
                      >
                        {st.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-amber-900/60 bg-[#1e1915]">
          <button
            type="button"
            onClick={onResetOperation}
            className="px-3 py-1.5 rounded border border-stone-700 text-xs font-mono text-stone-300 hover:text-amber-200 hover:border-amber-500/70 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Instructor Stats
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#e5a918] text-stone-950 font-semibold text-xs hover:bg-amber-400 cursor-pointer"
          >
            Close Report
          </button>
        </div>
      </div>
    </div>
  );
};
