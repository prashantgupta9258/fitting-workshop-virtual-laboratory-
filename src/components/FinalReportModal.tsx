import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Crosshair,
  History,
  Lock,
  Ruler,
  X,
} from 'lucide-react';
import { InspectionCheckId } from '../config/operation05Config';
import { Op05Snapshot } from '../simulation/FinalInspectionState';

interface FinalReportModalProps {
  op05: Op05Snapshot;
  onToggleCheck: (id: InspectionCheckId) => { accepted: boolean; message: string };
  onSignOff: () => { accepted: boolean; message: string; blockers: string[] };
  onClose: () => void;
}

type ReportTab = 'checklist' | 'measurements' | 'history';

export const FinalReportModal: React.FC<FinalReportModalProps> = ({
  op05,
  onToggleCheck,
  onSignOff,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ReportTab>('checklist');
  const [actionMessage, setActionMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const pendingCorrectiveRows = op05.rows.filter((r) => !r.autoVerified && r.correctiveInstruction);
  const failedTolerances = op05.toleranceChecks.filter((t) => t.status === 'FAIL');

  const statusPill = (status: 'PASS' | 'FAIL' | 'PENDING' | 'REWORK' | 'INFO') => {
    if (status === 'PASS') return 'border-emerald-500/70 bg-emerald-950/70 text-emerald-200';
    if (status === 'FAIL' || status === 'REWORK') return 'border-red-500/70 bg-red-950/70 text-red-200';
    if (status === 'INFO') return 'border-sky-500/70 bg-sky-950/70 text-sky-200';
    return 'border-stone-700 bg-stone-900 text-stone-400';
  };

  return (
    <div
      data-testid="final-report-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.86)' }}
    >
      <div className="w-full max-w-5xl max-h-[95vh] rounded-lg border border-amber-700/70 bg-[#181512] text-amber-50 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-stone-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardCheck className="w-4 h-4 text-[#e5a918] shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-mono uppercase tracking-widest text-[#e5a918]">
                Operation 05 · Form LAB-05 · {op05.completedStagesCount}/7 Stages · Min Pass {op05.minPassScorePct}%
              </div>
              <h2 className="text-xs sm:text-sm font-bold text-white truncate">
                Final Inspection &amp; Practical Quality Assurance Report
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Final Inspection Report"
            data-testid="close-final-report"
            className="p-1 rounded border border-stone-700 text-stone-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary KPI Strip + Tab Switcher */}
        <div className="px-3 py-1.5 border-b border-stone-800 bg-stone-950/70 flex flex-wrap items-center justify-between gap-2 shrink-0 font-mono text-[10px]">
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="text-amber-300 font-bold tabular-nums">
              Score {op05.totalScorePct.toFixed(1)}% ({op05.grade})
            </span>
            <span className="text-emerald-300 tabular-nums">P:{op05.tolerancePassCount}</span>
            <span className="text-red-300 tabular-nums">F:{op05.toleranceFailCount}</span>
            <span className="text-stone-400 tabular-nums">?:{op05.tolerancePendingCount}</span>
            <span className="hidden sm:inline text-stone-500">ID: {op05.workpieceId}</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              data-testid="lab05-tab-checklist"
              onClick={() => setActiveTab('checklist')}
              className={`px-2 py-1 rounded border flex items-center gap-1 cursor-pointer ${
                activeTab === 'checklist'
                  ? 'border-[#e5a918] bg-[#e5a918] text-stone-950 font-bold'
                  : 'border-stone-700 bg-stone-900 text-stone-300 hover:border-stone-500'
              }`}
            >
              <CheckCircle2 className="w-3 h-3" />
              Checklist
            </button>
            <button
              type="button"
              data-testid="lab05-tab-measurements"
              onClick={() => setActiveTab('measurements')}
              className={`px-2 py-1 rounded border flex items-center gap-1 cursor-pointer ${
                activeTab === 'measurements'
                  ? 'border-sky-400 bg-sky-950 text-sky-100 font-bold'
                  : 'border-stone-700 bg-stone-900 text-stone-300 hover:border-stone-500'
              }`}
            >
              <Ruler className="w-3 h-3" />
              Specs &amp; Punches
            </button>
            <button
              type="button"
              data-testid="lab05-tab-history"
              onClick={() => setActiveTab('history')}
              className={`px-2 py-1 rounded border flex items-center gap-1 cursor-pointer ${
                activeTab === 'history'
                  ? 'border-emerald-400 bg-emerald-950 text-emerald-100 font-bold'
                  : 'border-stone-700 bg-stone-900 text-stone-300 hover:border-stone-500'
              }`}
            >
              <History className="w-3 h-3" />
              History ({op05.readingHistory.length})
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-2.5 sm:p-3 overflow-y-auto flex-1 space-y-2.5 text-[10px] sm:text-[11px] font-mono">
          {/* TAB 1: Auto-Verified Checklist, Corrective Instructions & Strict Sign-Off */}
          {activeTab === 'checklist' && (
            <>
              <div className="overflow-x-auto border border-stone-800 rounded">
                <table className="w-full text-left border-collapse" data-testid="lab05-auto-checklist">
                  <thead className="bg-stone-900 text-stone-400">
                    <tr>
                      <th className="px-2 py-1.5 whitespace-nowrap">Auto</th>
                      <th className="px-2 py-1.5 whitespace-nowrap">Operation Check</th>
                      <th className="px-2 py-1.5 whitespace-nowrap">Recorded Tool Data</th>
                      <th className="px-2 py-1.5 whitespace-nowrap">Status</th>
                      <th className="px-2 py-1.5 whitespace-nowrap">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {op05.rows.map((row) => (
                      <tr key={row.id} className="border-t border-stone-800/80 align-top">
                        <td className="px-2 py-1.5">
                          <input
                            type="checkbox"
                            aria-label={`Auto-verified status for ${row.title}`}
                            data-testid={`op05-check-${row.id}`}
                            checked={row.autoVerified}
                            onChange={() => {
                              const res = onToggleCheck(row.id);
                              setActionMessage({ ok: res.accepted, text: res.message });
                            }}
                            className="w-3.5 h-3.5 accent-emerald-400 cursor-pointer align-middle"
                            style={{ colorScheme: 'dark' }}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <div className="text-stone-100 whitespace-nowrap">{row.title}</div>
                          {row.correctiveInstruction && (
                            <div className="text-[9px] text-amber-300/90 mt-0.5 leading-snug">
                              ↳ {row.correctiveInstruction}
                            </div>
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-stone-300 whitespace-nowrap">{row.measuredSummary}</td>
                        <td className="px-2 py-1.5 whitespace-nowrap">
                          <span className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold inline-flex items-center gap-1 ${statusPill(row.autoVerified ? 'PASS' : 'PENDING')}`}>
                            {row.autoVerified ? (
                              <>AUTO-VERIFIED</>
                            ) : (
                              <>
                                <Lock className="w-2.5 h-2.5" />
                                PENDING
                              </>
                            )}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 tabular-nums whitespace-nowrap text-amber-200">
                          {row.earnedPct.toFixed(1)}/{row.weightPct}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Corrective Instructions Panel */}
              {(pendingCorrectiveRows.length > 0 || failedTolerances.length > 0) && (
                <div
                  data-testid="lab05-corrective-box"
                  className="p-2.5 rounded border border-amber-600/60 bg-amber-950/35 space-y-1.5"
                >
                  <div className="text-amber-300 font-semibold flex items-center gap-1.5 text-[10px] uppercase tracking-wider">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Corrective Instructions for Incomplete / Failed Parameters
                  </div>
                  <ul className="space-y-1 text-[9.5px] text-amber-100/95 list-disc pl-4">
                    {failedTolerances.map((ft) => (
                      <li key={ft.id}>
                        <strong>{ft.parameter} (FAIL):</strong> {ft.correctiveInstruction}
                      </li>
                    ))}
                    {pendingCorrectiveRows.map((pr) => (
                      <li key={pr.id}>
                        <strong>{pr.title}:</strong> {pr.correctiveInstruction}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Strict Sign-Off Validation Footer */}
              {op05.overallPassed ? (
                <div
                  data-testid="lab05-passed-banner"
                  className="flex items-center gap-2 p-2.5 rounded border border-emerald-500/70 bg-emerald-950/60 text-emerald-200"
                >
                  <Award className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>
                    FINAL INSPECTION SIGNED OFF · Score {op05.totalScorePct.toFixed(1)}% (Grade {op05.grade}). All five workshop practical operations strictly verified!
                  </span>
                </div>
              ) : (
                <div className="p-2.5 rounded border border-stone-800 bg-stone-900/75 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5 text-[9.5px]">
                    {op05.canSignOff ? (
                      <span className="text-emerald-300 font-semibold">
                        All tool checks auto-verified, 0 tolerance failures, and score ≥ {op05.minPassScorePct}%. Ready to sign off.
                      </span>
                    ) : (
                      <>
                        <div className="text-red-300 font-semibold flex items-center gap-1">
                          <Lock className="w-3 h-3" /> Sign-off locked ({op05.signOffBlockers.length} requirement{op05.signOffBlockers.length === 1 ? '' : 's'} remaining)
                        </div>
                        <div className="text-stone-400">{op05.signOffBlockers[0]}</div>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    data-testid="op05-signoff-btn"
                    onClick={() => {
                      const res = onSignOff();
                      setActionMessage({ ok: res.accepted, text: res.message });
                    }}
                    disabled={!op05.canSignOff}
                    className={`px-3 py-1.5 rounded border font-bold text-xs flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${
                      op05.canSignOff
                        ? 'border-[#e5a918] bg-[#e5a918] text-stone-950 cursor-pointer'
                        : 'border-stone-700 bg-stone-950 text-stone-500 cursor-not-allowed'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    SIGN OFF LAB-05
                  </button>
                </div>
              )}
            </>
          )}

          {/* TAB 2: Specified vs Observed (18 Params) + Individual Centre-Punch Position Record */}
          {activeTab === 'measurements' && (
            <div className="space-y-3">
              {/* Specified vs Observed Comparison */}
              <div className="space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-sky-300 font-semibold">
                  Specified vs. Observed Measurement Comparison ({op05.toleranceChecks.length} Parameters)
                </div>
                <div className="overflow-x-auto border border-stone-800 rounded max-h-[210px] overflow-y-auto">
                  <table className="w-full text-left border-collapse" data-testid="lab05-comparison-table">
                    <thead className="bg-stone-900 text-stone-400 sticky top-0">
                      <tr>
                        <th className="px-2 py-1 whitespace-nowrap">Parameter</th>
                        <th className="px-2 py-1 whitespace-nowrap">Source</th>
                        <th className="px-2 py-1 whitespace-nowrap">Specified</th>
                        <th className="px-2 py-1 whitespace-nowrap">Observed</th>
                        <th className="px-2 py-1 whitespace-nowrap">Diff Δ</th>
                        <th className="px-2 py-1 whitespace-nowrap">Tol (±)</th>
                        <th className="px-2 py-1 whitespace-nowrap">Result</th>
                        <th className="px-2 py-1 whitespace-nowrap">Corrective Guidance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {op05.toleranceChecks.map((tc) => (
                        <tr key={tc.id} className="border-t border-stone-800/80 text-[9.5px]">
                          <td className="px-2 py-1 text-stone-100 whitespace-nowrap">{tc.parameter}</td>
                          <td className="px-2 py-1 text-stone-400 whitespace-nowrap">{tc.source}</td>
                          <td className="px-2 py-1 tabular-nums text-stone-300 whitespace-nowrap">
                            {tc.nominal.toFixed(2)} {tc.unit}
                          </td>
                          <td className="px-2 py-1 tabular-nums text-white whitespace-nowrap">
                            {tc.actual !== null ? `${tc.actual.toFixed(2)} ${tc.unit}` : '—'}
                          </td>
                          <td className={`px-2 py-1 tabular-nums whitespace-nowrap ${tc.status === 'FAIL' ? 'text-red-300 font-bold' : tc.status === 'PASS' ? 'text-emerald-300' : 'text-stone-500'}`}>
                            {tc.error !== null ? `${tc.error >= 0 ? '+' : ''}${tc.error.toFixed(2)} ${tc.unit}` : '—'}
                          </td>
                          <td className="px-2 py-1 tabular-nums text-stone-400 whitespace-nowrap">
                            ±{tc.tolerance.toFixed(2)}
                          </td>
                          <td className="px-2 py-1 whitespace-nowrap">
                            <span className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${statusPill(tc.status)}`}>
                              {tc.status}
                            </span>
                          </td>
                          <td className="px-2 py-1 text-amber-200/85 text-[9px] min-w-[180px]">
                            {tc.correctiveInstruction ?? 'Within tolerance'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Dedicated Individual Centre-Punch Positions Table (C1/C2/C3) */}
              <div className="space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold flex items-center gap-1">
                  <Crosshair className="w-3.5 h-3.5" />
                  Individual Centre-Punch Position Record (C1 / C2 / C3)
                </div>
                <div className="overflow-x-auto border border-stone-800 rounded">
                  <table className="w-full text-left border-collapse" data-testid="lab05-punch-table">
                    <thead className="bg-stone-900 text-stone-400">
                      <tr>
                        <th className="px-2 py-1 whitespace-nowrap">Point</th>
                        <th className="px-2 py-1 whitespace-nowrap">Nominal (X,Y)</th>
                        <th className="px-2 py-1 whitespace-nowrap">Actual (X,Y)</th>
                        <th className="px-2 py-1 whitespace-nowrap">ΔX / ΔY</th>
                        <th className="px-2 py-1 whitespace-nowrap">Radial Δ</th>
                        <th className="px-2 py-1 whitespace-nowrap">Loupe 3.5×</th>
                        <th className="px-2 py-1 whitespace-nowrap">Result</th>
                        <th className="px-2 py-1 whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {op05.punchDetailRecords.map((p) => (
                        <tr key={p.centreId} className="border-t border-stone-800/80 text-[9.5px]">
                          <td className="px-2 py-1 font-bold text-amber-200 whitespace-nowrap">{p.label}</td>
                          <td className="px-2 py-1 tabular-nums text-stone-300 whitespace-nowrap">
                            ({p.nominalXMm.toFixed(1)}, {p.nominalYMm.toFixed(1)})
                          </td>
                          <td className="px-2 py-1 tabular-nums text-white whitespace-nowrap">
                            {p.actualXMm !== null && p.actualYMm !== null
                              ? `(${p.actualXMm.toFixed(1)}, ${p.actualYMm.toFixed(1)})`
                              : 'Not struck'}
                          </td>
                          <td className="px-2 py-1 tabular-nums text-stone-300 whitespace-nowrap">
                            {p.dxMm !== null && p.dyMm !== null
                              ? `${p.dxMm >= 0 ? '+' : ''}${p.dxMm.toFixed(2)} / ${p.dyMm >= 0 ? '+' : ''}${p.dyMm.toFixed(2)}`
                              : '—'}
                          </td>
                          <td className="px-2 py-1 tabular-nums text-amber-200 whitespace-nowrap">
                            {p.radialErrorMm !== null ? `${p.radialErrorMm.toFixed(2)} / ±${p.toleranceMm}` : '—'}
                          </td>
                          <td className="px-2 py-1 whitespace-nowrap text-sky-200">
                            {p.inspectedWithLoupe ? (p.verdict ? p.verdict.toUpperCase() : 'VIEWED') : 'Unviewed'}
                          </td>
                          <td className="px-2 py-1 whitespace-nowrap">
                            <span className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${statusPill(p.status)}`}>
                              {p.status}
                            </span>
                          </td>
                          <td className="px-2 py-1 text-[9px] text-amber-200/85 min-w-[160px]">
                            {p.correctiveInstruction ?? 'Verified OK'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Complete Historical Tool Reading Log (WB-02 + WB-05) */}
          {activeTab === 'history' && (
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-semibold flex items-center justify-between">
                <span>Complete Historical Tool Reading Record (WB-02 &amp; WB-05)</span>
                <span className="text-stone-400 tabular-nums">{op05.readingHistory.length} entries</span>
              </div>
              {op05.readingHistory.length === 0 ? (
                <div className="p-4 rounded border border-stone-800 bg-stone-900/60 text-center text-stone-400">
                  No tool readings recorded yet. Complete measurements on Workbench 02 or inspection checks on Workbench 05 to populate the permanent audit log.
                </div>
              ) : (
                <div className="overflow-x-auto border border-stone-800 rounded max-h-[260px] overflow-y-auto">
                  <table className="w-full text-left border-collapse" data-testid="lab05-history-table">
                    <thead className="bg-stone-900 text-stone-400 sticky top-0">
                      <tr>
                        <th className="px-2 py-1 whitespace-nowrap">Station</th>
                        <th className="px-2 py-1 whitespace-nowrap">Tool</th>
                        <th className="px-2 py-1 whitespace-nowrap">Parameter</th>
                        <th className="px-2 py-1 whitespace-nowrap">Specified</th>
                        <th className="px-2 py-1 whitespace-nowrap">Observed</th>
                        <th className="px-2 py-1 whitespace-nowrap">Diff Δ</th>
                        <th className="px-2 py-1 whitespace-nowrap">Result</th>
                        <th className="px-2 py-1 whitespace-nowrap">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {op05.readingHistory.map((h) => (
                        <tr key={h.id} className="border-t border-stone-800/80 text-[9.5px]">
                          <td className="px-2 py-1 text-amber-300 whitespace-nowrap">{h.station}</td>
                          <td className="px-2 py-1 text-stone-200 capitalize whitespace-nowrap">{h.tool}</td>
                          <td className="px-2 py-1 text-stone-100 capitalize whitespace-nowrap">{h.parameter}</td>
                          <td className="px-2 py-1 tabular-nums text-stone-300 whitespace-nowrap">{h.specifiedText}</td>
                          <td className="px-2 py-1 tabular-nums text-white whitespace-nowrap">{h.observedText}</td>
                          <td className="px-2 py-1 tabular-nums text-amber-200 whitespace-nowrap">{h.diffText}</td>
                          <td className="px-2 py-1 whitespace-nowrap">
                            <span className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${statusPill(h.status)}`}>
                              {h.status}
                            </span>
                          </td>
                          <td className="px-2 py-1 text-stone-400 whitespace-nowrap">{h.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {actionMessage && (
            <div
              data-testid="lab05-action-feedback"
              className={`px-2.5 py-1.5 rounded border text-[9.5px] ${
                actionMessage.ok
                  ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-200'
                  : 'border-red-500/70 bg-red-950/60 text-red-200'
              }`}
            >
              {actionMessage.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
