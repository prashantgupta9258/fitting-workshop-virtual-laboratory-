import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Crosshair,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CORE_FITTING_OPERATIONS } from '../config/coreOperationsConfig';
import {
  CENTER_POINT_TOL_MM,
  CenterFindingSnapshot,
  CenterFindingTool,
} from '../simulation/CenterFindingState';
import { GuideStep, OperationStepGuide } from './OperationStepGuide';

interface CenterFindingPanelProps {
  snapshot: CenterFindingSnapshot;
  onWipePlate: () => void;
  onSetVBlockFlush: (flush: boolean) => void;
  onSetRoundBarSeated: (seated: boolean) => { accepted: boolean; message: string };
  onSelectTool: (tool: CenterFindingTool) => void;
  onSetBarRotation: (deg: number) => void;
  onSetJennyOpening: (mm: number) => void;
  onScribeLine: () => { accepted: boolean; message: string };
  onClearLines: () => void;
  onMarkCenter: (xMm: number, yMm: number) => { accepted: boolean; message: string };
  onReset: () => void;
  onClose: () => void;
}

const OP_SPEC = CORE_FITTING_OPERATIONS.find((o) => o.id === 'center_finding')!;

export const CenterFindingPanel: React.FC<CenterFindingPanelProps> = ({
  snapshot,
  onWipePlate,
  onSetVBlockFlush,
  onSetRoundBarSeated,
  onSelectTool,
  onSetBarRotation,
  onSetJennyOpening,
  onScribeLine,
  onClearLines,
  onMarkCenter,
  onReset,
  onClose,
}) => {
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const padRef = useRef<HTMLDivElement>(null);

  const handleFaceClick = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    // Map [0..width] × [0..height] onto [-40..+40] mm around cylinder center (0, 0)
    const xMm = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 80;
    const yMm = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 80;
    if (Math.hypot(xMm, yMm) > snapshot.workpieceRadiusMm + 2) {
      setActionMsg('Click inside the Ø60 mm cylindrical workpiece face.');
      return;
    }
    const res = onMarkCenter(xMm, yMm);
    setActionMsg(res.message);
  };

  const fbCls =
    snapshot.feedback.status === 'good'
      ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-200'
      : snapshot.feedback.status === 'error'
        ? 'border-red-500/70 bg-red-950/60 text-red-200'
        : 'border-amber-500/70 bg-amber-950/50 text-amber-200';

  const step1Done = snapshot.surfacePlateClean;
  const step2Done = step1Done && snapshot.vBlockFlush && snapshot.roundBarSeated;
  const step3Done = step2Done && snapshot.angularSpreadOk;
  const step4Done = snapshot.completed;

  const activeStepNum = !step1Done ? 1 : !step2Done ? 2 : !step3Done ? 3 : !step4Done ? 4 : 5;
  const guideSteps: GuideStep[] = [
    { number: 1, label: 'Clean Plate', done: step1Done, active: activeStepNum === 1 },
    { number: 2, label: 'Seat V-Block & Bar', done: step2Done, active: activeStepNum === 2 },
    { number: 3, label: 'Scribe 2 Lines (0° & 90°)', done: step3Done, active: activeStepNum === 3 },
    { number: 4, label: 'Tap Intersection', done: step4Done, active: activeStepNum === 4 },
  ];

  const firstLineAngle = snapshot.scribedLines[0]?.barAngleDeg ?? null;
  const suggestedNextAngle = firstLineAngle !== null ? (firstLineAngle + 90) % 360 : 0;
  const doNowText = !step1Done
    ? `Click "Wipe Surface Plate (+25%)" until cleanliness reaches 100% (currently ${snapshot.surfacePlateCleanPct}%).`
    : !snapshot.vBlockFlush
      ? 'Check "Seat V-block flush on surface plate".'
      : !snapshot.roundBarSeated
        ? 'Check "Seat Ø60 mm round workpiece securely in V-groove".'
        : !step3Done
          ? snapshot.scribedLines.length === 0
            ? 'Click "Scribe Line at 0°" (tip: set Jenny Caliper to 30.0 mm or use Center Head).'
            : `Now rotate the bar to ${suggestedNextAngle}° (click "${suggestedNextAngle}°" button) and click "Scribe Line" again so two lines cross.`
          : !step4Done
            ? 'Tap directly on the pulsing crosshair where the scribed lines cross on the blue circle!'
            : `Accurate center marked (Δ ${snapshot.centerErrorMm?.toFixed(2)} mm)! Ready for center punching.`;

  return (
    <div
      data-testid="center-finding-panel"
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.85)' }}
    >
      <div className="w-full max-w-4xl max-h-[95vh] rounded-lg border border-sky-600/70 bg-[#151311] text-amber-50 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-stone-800 shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] font-mono uppercase tracking-widest text-sky-400 flex items-center gap-1.5">
              <span>Core Operation 2 · V-Block &amp; Surface Plate</span>
              {snapshot.completed && (
                <span className="px-1.5 rounded bg-emerald-900/80 border border-emerald-500 text-emerald-200 inline-flex items-center gap-0.5">
                  <CheckCircle2 className="w-2.5 h-2.5" /> DONE
                </span>
              )}
            </div>
            <h2 className="text-xs sm:text-sm font-bold text-white truncate">
              Center Finding — Ø60 mm Cylindrical Workpiece
            </h2>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                onReset();
                setActionMsg('Center Finding practical reset.');
              }}
              title="Reset Center Finding"
              aria-label="Reset Center Finding"
              className="p-1 rounded border border-stone-700 text-stone-300 hover:text-amber-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-testid="close-center-finding"
              onClick={onClose}
              aria-label="Close Center Finding"
              className="p-1 rounded border border-stone-700 text-stone-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Guided Stepper & Do Now Banner */}
        <OperationStepGuide
          testId="cf-step-guide"
          steps={guideSteps}
          doNowText={doNowText}
          allDone={step4Done}
        />

        {/* Purpose / Tools / Precaution strip */}
        <div className="px-3 py-1 border-b border-stone-800 bg-stone-950/75 text-[9px] font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-1 shrink-0">
          <div className="text-stone-300">
            <strong className="text-sky-300">Tools:</strong> {OP_SPEC.requiredTools}
          </div>
          <div className="text-amber-200/90 flex items-start gap-1 sm:max-w-[52%]">
            <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5 text-amber-400" />
            <span>{OP_SPEC.precaution}</span>
          </div>
        </div>

        {/* Main Interactive Content */}
        <div className="p-2.5 sm:p-3 overflow-y-auto flex-1 grid grid-cols-1 sm:grid-cols-12 gap-3 text-[10px] sm:text-[11px] font-mono">
          {/* Left: Physical Controls */}
          <div className="sm:col-span-6 space-y-2">
            {/* Step 1: Clean Surface Plate */}
            <div className={`p-2 rounded border space-y-1.5 ${activeStepNum === 1 ? 'border-[#e5a918] bg-amber-950/20' : step1Done ? 'border-emerald-700/60 bg-emerald-950/15' : 'border-stone-800 bg-stone-900/75'}`}>
              <div className="flex items-center justify-between">
                <span className="text-[#e5a918] font-semibold">1. Clean Surface Plate</span>
                <span className={`tabular-nums text-[9.5px] ${snapshot.surfacePlateClean ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {snapshot.surfacePlateCleanPct}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded bg-stone-950 overflow-hidden">
                <div
                  className={`h-full transition-all ${snapshot.surfacePlateClean ? 'bg-emerald-400' : 'bg-amber-400'}`}
                  style={{ width: `${snapshot.surfacePlateCleanPct}%` }}
                />
              </div>
              <button
                type="button"
                data-testid="cf-wipe-plate-btn"
                onClick={onWipePlate}
                disabled={snapshot.surfacePlateClean}
                className="w-full py-1 rounded border border-sky-500/70 bg-sky-950/70 text-sky-100 font-semibold cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                {snapshot.surfacePlateClean ? 'Surface Plate Clean ✓' : 'Wipe Surface Plate (+25%)'}
              </button>
            </div>

            {/* Step 2: Seat V-block & Round Bar */}
            <div className={`p-2 rounded border space-y-1.5 ${activeStepNum === 2 ? 'border-[#e5a918] bg-amber-950/20' : step2Done ? 'border-emerald-700/60 bg-emerald-950/15' : 'border-stone-800 bg-stone-900/75 opacity-80'}`}>
              <div className="text-[#e5a918] font-semibold">2. V-Block &amp; Round Workpiece</div>
              <label className={`flex items-center gap-2 text-[10px] ${!step1Done ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                <input
                  type="checkbox"
                  data-testid="cf-vblock-flush"
                  disabled={!step1Done}
                  checked={snapshot.vBlockFlush}
                  onChange={(e) => onSetVBlockFlush(e.target.checked)}
                  className="w-3.5 h-3.5 accent-emerald-400"
                  style={{ colorScheme: 'dark' }}
                />
                <span>Seat V-block flush on surface plate</span>
              </label>
              <label className={`flex items-center gap-2 text-[10px] ${!snapshot.vBlockFlush ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                <input
                  type="checkbox"
                  data-testid="cf-bar-seated"
                  disabled={!snapshot.vBlockFlush}
                  checked={snapshot.roundBarSeated}
                  onChange={(e) => {
                    const res = onSetRoundBarSeated(e.target.checked);
                    setActionMsg(res.message);
                  }}
                  className="w-3.5 h-3.5 accent-emerald-400"
                  style={{ colorScheme: 'dark' }}
                />
                <span>Seat Ø60 mm round workpiece securely in V-groove</span>
              </label>
            </div>

            {/* Step 3: Tool Selection, Leg Opening & Bar Rotation */}
            <div className="p-2 rounded border border-stone-800 bg-stone-900/75 space-y-1.5">
              <div className="text-[#e5a918] font-semibold">3. Scribe Intersecting Lines</div>
              <div className="flex gap-1">
                <button
                  type="button"
                  data-testid="cf-tool-jenny"
                  onClick={() => onSelectTool('jenny_caliper')}
                  className={`flex-1 py-1 rounded border cursor-pointer text-[9.5px] ${
                    snapshot.selectedTool === 'jenny_caliper'
                      ? 'border-[#e5a918] bg-amber-950 text-amber-100 font-bold'
                      : 'border-stone-700 bg-stone-950 text-stone-300'
                  }`}
                >
                  Jenny Caliper
                </button>
                <button
                  type="button"
                  data-testid="cf-tool-centerhead"
                  onClick={() => onSelectTool('center_head')}
                  className={`flex-1 py-1 rounded border cursor-pointer text-[9.5px] ${
                    snapshot.selectedTool === 'center_head'
                      ? 'border-sky-400 bg-sky-950 text-sky-100 font-bold'
                      : 'border-stone-700 bg-stone-950 text-stone-300'
                  }`}
                >
                  Center Head
                </button>
              </div>

              {snapshot.selectedTool === 'jenny_caliper' && (
                <div className="space-y-1 text-[9.5px]">
                  <div className="flex items-center justify-between gap-1">
                    <span>Leg Opening (Radius = 30.0 mm)</span>
                    <div className="flex items-center gap-1">
                      <span className="tabular-nums text-amber-200">{snapshot.jennyOpeningMm.toFixed(1)} mm</span>
                      <button
                        type="button"
                        data-testid="cf-set-radius-30"
                        onClick={() => onSetJennyOpening(30.0)}
                        className="px-1.5 py-0.5 rounded border border-amber-500/70 bg-amber-950/70 text-amber-200 text-[8.5px] cursor-pointer"
                      >
                        Set 30 mm
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    data-testid="cf-jenny-slider"
                    min={5}
                    max={55}
                    step={0.5}
                    value={snapshot.jennyOpeningMm}
                    onChange={(e) => onSetJennyOpening(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>
              )}

              <div className="space-y-1 text-[9.5px]">
                <div className="flex justify-between items-center">
                  <span>Rotate Workpiece</span>
                  <span className="tabular-nums text-sky-200">{snapshot.barRotationDeg}°</span>
                </div>
                <input
                  type="range"
                  data-testid="cf-rot-slider"
                  min={0}
                  max={270}
                  step={1}
                  value={snapshot.barRotationDeg}
                  onChange={(e) => onSetBarRotation(Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
                <div className="flex gap-1">
                  {[0, 90, 180, 270].map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      data-testid={`cf-rot-${deg}`}
                      onClick={() => onSetBarRotation(deg)}
                      className={`flex-1 py-0.5 rounded border text-[9px] cursor-pointer ${
                        snapshot.barRotationDeg === deg
                          ? 'border-sky-400 bg-sky-950 text-sky-100'
                          : 'border-stone-700 bg-stone-950 text-stone-300'
                      }`}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-1.5 pt-0.5">
                <button
                  type="button"
                  data-testid="cf-scribe-btn"
                  onClick={() => {
                    const res = onScribeLine();
                    setActionMsg(res.message);
                  }}
                  className="flex-1 py-1.5 rounded border border-emerald-500 bg-emerald-900/70 text-emerald-100 font-semibold cursor-pointer flex items-center justify-center gap-1"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Scribe Line at {snapshot.barRotationDeg}°
                </button>
                <button
                  type="button"
                  onClick={onClearLines}
                  title="Clear scribed lines"
                  aria-label="Clear scribed lines"
                  className="px-2 py-1.5 rounded border border-stone-700 bg-stone-950 text-stone-300 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Exact 1:1 Round Workpiece Seated in Cast-Iron V-Block */}
          <div className="sm:col-span-6 flex flex-col items-center justify-between gap-2 p-2.5 rounded border border-stone-800 bg-stone-950">
            <div className="w-full flex items-center justify-between text-[9.5px]">
              <span className="text-sky-300 font-semibold flex items-center gap-1">
                <Crosshair className="w-3 h-3" /> Tap Intersection to Mark Center
              </span>
              <span className="text-stone-400 tabular-nums">
                Lines: {snapshot.scribedLines.length} · Tol ±{CENTER_POINT_TOL_MM} mm
              </span>
            </div>

            <div
              ref={padRef}
              data-testid="cf-round-pad"
              onPointerDown={handleFaceClick}
              className="relative w-full max-w-[235px] mx-auto aspect-square cursor-crosshair select-none touch-none"
            >
              <svg viewBox="-40 -40 80 80" className="w-full h-full block">
                {/* Ground Surface Plate base */}
                <rect x="-38" y="31" width="76" height="7" fill="#334155" stroke="#64748b" strokeWidth="0.6" />
                {/* Cast-Iron V-Block Cradle */}
                <polygon
                  points="-30,31 -30,2 0,30 30,2 30,31"
                  fill={snapshot.vBlockFlush ? '#475569' : '#292524'}
                  stroke={snapshot.vBlockFlush ? '#22c55e' : '#f59e0b'}
                  strokeWidth="0.9"
                />
                {/* Ø60 mm Cylindrical Mild-Steel End Face (true circle r=30) */}
                <circle
                  cx="0"
                  cy={snapshot.roundBarSeated ? '0' : '-6'}
                  r="30"
                  fill="#1e3a8a"
                  stroke={snapshot.roundBarSeated ? '#e2e8f0' : '#f59e0b'}
                  strokeWidth="1.2"
                />
                {/* Scribed Chord / Diametral Lines */}
                {snapshot.scribedLines.map((line) => (
                  <g key={line.id} transform={`rotate(${line.barAngleDeg})`}>
                    <line
                      x1="-29"
                      y1={line.offsetFromCenterMm}
                      x2="29"
                      y2={line.offsetFromCenterMm}
                      stroke={line.tool === 'center_head' ? '#38bdf8' : '#fde047'}
                      strokeWidth="0.85"
                    />
                  </g>
                ))}
                {/* Pulsing target ring when ready to tap intersection */}
                {snapshot.angularSpreadOk && !snapshot.completed && (
                  <g pointerEvents="none">
                    <circle cx="0" cy="0" r="4.5" fill="none" stroke="#22c55e" strokeWidth="0.7" strokeDasharray="1.8 1.2" opacity="0.95" />
                    <line x1="-6" y1="0" x2="6" y2="0" stroke="#22c55e" strokeWidth="0.45" opacity="0.8" />
                    <line x1="0" y1="-6" x2="0" y2="6" stroke="#22c55e" strokeWidth="0.45" opacity="0.8" />
                  </g>
                )}
                {/* Active Center Head V-blade / Jenny preview guide */}
                {snapshot.roundBarSeated && !snapshot.angularSpreadOk && (
                  <g transform={`rotate(${snapshot.barRotationDeg})`} opacity="0.65">
                    <line
                      x1="-31"
                      y1={snapshot.selectedTool === 'center_head' ? 0 : snapshot.workpieceRadiusMm - snapshot.jennyOpeningMm}
                      x2="31"
                      y2={snapshot.selectedTool === 'center_head' ? 0 : snapshot.workpieceRadiusMm - snapshot.jennyOpeningMm}
                      stroke="#ffffff"
                      strokeWidth="0.6"
                      strokeDasharray="2 1.5"
                    />
                  </g>
                )}
                {/* Marked Center Point */}
                {snapshot.markedCenterMm && (
                  <g>
                    <circle
                      cx={snapshot.markedCenterMm.xMm}
                      cy={snapshot.markedCenterMm.yMm}
                      r="2.2"
                      fill={snapshot.completed ? '#22c55e' : '#ef4444'}
                      stroke="#ffffff"
                      strokeWidth="0.6"
                    />
                    <line x1={snapshot.markedCenterMm.xMm - 4} y1={snapshot.markedCenterMm.yMm} x2={snapshot.markedCenterMm.xMm + 4} y2={snapshot.markedCenterMm.yMm} stroke="#ffffff" strokeWidth="0.45" />
                    <line x1={snapshot.markedCenterMm.xMm} y1={snapshot.markedCenterMm.yMm - 4} x2={snapshot.markedCenterMm.xMm} y2={snapshot.markedCenterMm.yMm + 4} stroke="#ffffff" strokeWidth="0.45" />
                  </g>
                )}
              </svg>
            </div>

            <div className="w-full space-y-1">
              <div data-testid="cf-feedback" className={`px-2 py-1 rounded border text-[9.5px] leading-snug ${fbCls}`}>
                {snapshot.feedback.message}
              </div>
              {actionMsg && (
                <div data-testid="cf-action-msg" className="px-2 py-1 rounded border border-stone-700 bg-stone-900 text-stone-200 text-[9px]">
                  {actionMsg}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
