import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Droplets,
  Lock,
  PenTool,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { WorkpieceEdgeId } from '../config/operation01Config';
import {
  datumOffsetMmToLineCoords,
  decomposeHeightGaugeVernier,
  DYE_READY_COVERAGE_PCT,
  MarkingLineId,
  MarkingPoint,
  OP03_EXERCISE_DRAWING,
  REQUIRED_MARKING_LINES,
} from '../config/operation03Config';
import { Op03Snapshot } from '../simulation/SurfaceMarkingState';
import { GuideStep, OperationStepGuide } from './OperationStepGuide';

interface MarkingPanelProps {
  op03: Op03Snapshot;
  expectedDatumEdge: WorkpieceEdgeId | null;
  isMobile: boolean;
  onWipeSurfacePlate: (motion: number) => void;
  onConfirmStability: () => void;
  onWipeWorkpiece: (motion: number) => void;
  onApplyDye: (u: number, v: number, motion: number) => void;
  onSelectDatum: (edge: WorkpieceEdgeId) => void;
  onSetHeightGauge: (partial: { heightMm?: number; locked?: boolean; onSurfacePlate?: boolean; fineOffsetMm?: number }) => void;
  onSetSurfaceGauge: (partial: { heightMm?: number; locked?: boolean; onSurfacePlate?: boolean; fineOffsetMm?: number }) => void;
  onSetActiveLine: (lineId: MarkingLineId) => void;
  onBeginScribe: (tool: 'scriber' | 'vernier_height_gauge' | 'surface_gauge', pt: MarkingPoint, lineId: MarkingLineId) => { started: boolean; reason?: string };
  onStepScribe: (pt: MarkingPoint) => void;
  onFinishScribe: (tool: 'scriber' | 'vernier_height_gauge' | 'surface_gauge', lineId: MarkingLineId) => { accepted: boolean; message: string };
  onEraseLine: (lineId: MarkingLineId) => void;
  onOpenReport: () => void;
  onClose: () => void;
  onPlaceWorkpiece?: () => void;
  initialTab?: 'dye' | 'gauges' | 'scribe';
}

type MarkingTab = 'dye' | 'gauges' | 'scribe';

const EDGE_BTNS: Array<{ id: WorkpieceEdgeId; label: string }> = [
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
];

export const MarkingPanel: React.FC<MarkingPanelProps> = ({
  op03,
  expectedDatumEdge,
  isMobile,
  onWipeSurfacePlate,
  onConfirmStability,
  onWipeWorkpiece,
  onApplyDye,
  onSelectDatum,
  onSetHeightGauge,
  onSetSurfaceGauge,
  onSetActiveLine,
  onBeginScribe,
  onStepScribe,
  onFinishScribe,
  onEraseLine,
  onOpenReport,
  onClose,
  onPlaceWorkpiece,
  initialTab,
}) => {
  const prepReady =
    op03.transferredToWb03 &&
    op03.workpieceStability === 'verified' &&
    op03.markingMediumReady &&
    op03.datumConfirmed;
  const [tab, setTab] = useState<MarkingTab>(
    initialTab ?? (prepReady ? 'scribe' : 'dye'),
  );
  const [scribeTool, setScribeTool] = useState<'scriber' | 'vernier_height_gauge' | 'surface_gauge'>('scriber');
  const [paintingDye, setPaintingDye] = useState(false);
  const [scribing, setScribing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const dyeRef = useRef<HTMLDivElement | null>(null);
  const scribeRef = useRef<HTMLDivElement | null>(null);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const hgDecomp = useMemo(
    () => decomposeHeightGaugeVernier(op03.heightGaugeSetting.heightMm + op03.heightGaugeSetting.fineOffsetMm),
    [op03.heightGaugeSetting.heightMm, op03.heightGaugeSetting.fineOffsetMm],
  );

  const activeSpec =
    REQUIRED_MARKING_LINES.find((l) => l.id === op03.activeTargetLineId) ?? REQUIRED_MARKING_LINES[0];

  const getNorm = (el: HTMLDivElement | null, cx: number, cy: number): MarkingPoint => {
    if (!el) return { u: 0.5, v: 0.5 };
    const r = el.getBoundingClientRect();
    return {
      u: Math.max(0, Math.min(1, (cx - r.left) / Math.max(1, r.width))),
      v: Math.max(0, Math.min(1, (cy - r.top) / Math.max(1, r.height))),
    };
  };

  const handleDyePointer = (e: React.PointerEvent<HTMLDivElement>, force = false) => {
    if (!paintingDye && !force) return;
    const pt = getNorm(dyeRef.current, e.clientX, e.clientY);
    let motion = 0.24;
    if (lastPtRef.current) {
      motion = Math.min(0.45, Math.max(0.14, Math.hypot(e.clientX - lastPtRef.current.x, e.clientY - lastPtRef.current.y) * 0.015));
    }
    lastPtRef.current = { x: e.clientX, y: e.clientY };
    onApplyDye(pt.u, pt.v, motion);
  };

  const handleScribeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNorm(scribeRef.current, e.clientX, e.clientY);
    const res = onBeginScribe(scribeTool, pt, op03.activeTargetLineId);
    if (!res.started) {
      setFeedback(res.reason ?? 'Cannot start scribing yet.');
      return;
    }
    setFeedback(null);
    setScribing(true);
  };

  const handleScribeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scribing) return;
    const pt = getNorm(scribeRef.current, e.clientX, e.clientY);
    onStepScribe(pt);
  };

  const handleScribeEnd = () => {
    if (!scribing) return;
    setScribing(false);
    const res = onFinishScribe(scribeTool, op03.activeTargetLineId);
    setFeedback(res.message);
  };

  const targetRefLine = datumOffsetMmToLineCoords(
    activeSpec.nominalOffsetMm,
    op03.datumEdge ?? expectedDatumEdge ?? 'front',
  );

  const mStep1 = op03.transferredToWb03 && op03.surfacePlateCleanliness >= 80 && op03.workpieceStability === 'verified';
  const mStep2 = op03.surfaceCleanliness >= 80 && op03.markingMediumReady;
  const mStep3 = op03.datumConfirmed;
  const mStep4 = op03.surfaceMarkingComplete;
  const mActive = !mStep1 ? 1 : !mStep2 ? 2 : !mStep3 ? 3 : !mStep4 ? 4 : 5;
  const mGuideSteps: GuideStep[] = [
    { number: 1, label: 'Place & Clean Plate', done: mStep1, active: mActive === 1 },
    { number: 2, label: 'Dye & Dry', done: mStep2, active: mActive === 2 },
    { number: 3, label: 'Confirm Datum', done: mStep3, active: mActive === 3 },
    { number: 4, label: 'Scribe Lines', done: mStep4, active: mActive === 4 },
  ];
  const mDoNow = !op03.transferredToWb03
    ? 'Click "Place Workpiece on Surface Plate" in Tab 1 below.'
    : op03.surfacePlateCleanliness < 80
      ? `Click "Wipe Plate" until Plate Cleanliness ≥ 80% (${op03.surfacePlateCleanliness}%).`
      : op03.workpieceStability !== 'verified'
        ? 'Click "Verify Seating Stability" to seat the steel plate flat.'
        : op03.surfaceCleanliness < 80
          ? `Click "Wipe Steel" until Workpiece Cleanliness ≥ 80% (${op03.surfaceCleanliness}%).`
          : op03.markingMediumCoverage < DYE_READY_COVERAGE_PCT
            ? `Drag across the grey pad to brush Prussian Blue dye (${op03.markingMediumCoverage}% / ${DYE_READY_COVERAGE_PCT}%).`
            : op03.dyeDryingProgress < 100
              ? `Wait 2–3 sec for dye to dry matte (${Math.round(op03.dyeDryingProgress)}%).`
              : !op03.datumConfirmed
                ? `Click the datum edge button (${(expectedDatumEdge ?? 'FRONT').toUpperCase()}) to confirm your reference edge.`
                : !mStep4
                  ? 'Go to Tab 3 ("3. Scribe Lines") and drag steadily along the yellow dashed guide line.'
                  : 'All required layout lines scribed accurately!';

  return (
    <div
      data-testid="marking-panel"
      className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.78)' }}
    >
      <div
        className={`w-full ${isMobile ? 'max-w-[780px] max-h-[95vh]' : 'max-w-3xl max-h-[90vh]'} rounded-lg border border-amber-700/70 text-amber-50 flex flex-col overflow-hidden`}
        style={{ backgroundColor: 'rgba(20, 18, 15, 0.97)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-stone-800">
          <div className="min-w-0">
            <div className="text-[9px] sm:text-[10px] font-mono uppercase tracking-widest text-[#e5a918]">
              Operation 03 · {OP03_EXERCISE_DRAWING.drawingCode}
            </div>
            <h2 className="text-xs sm:text-sm font-bold text-white truncate">
              Surface Marking &amp; Datum Scribing Pad
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenReport}
              data-testid="op03-open-report-btn"
              className="px-2 py-1 rounded border border-amber-700/70 bg-stone-900 text-[10px] font-mono text-amber-200 hover:border-amber-400 flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ClipboardList className="w-3 h-3 text-[#e5a918]" />
              DWG-03
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Surface Marking Pad"
              data-testid="close-marking-panel"
              className="p-1 rounded border border-stone-700 text-stone-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Guided Stepper & Do Now Banner */}
        <OperationStepGuide
          testId="marking-step-guide"
          steps={mGuideSteps}
          doNowText={mDoNow}
          allDone={mStep4}
        />

        {/* Tab Bar */}
        <div className="flex items-center gap-1 px-3 py-1.5 border-b border-stone-800 bg-stone-950/60 overflow-x-auto">
          {(
            [
              { id: 'dye', label: '1. Dye & Datum', icon: Droplets },
              { id: 'gauges', label: '2. Height & Surface Gauge', icon: Lock },
              { id: 'scribe', label: '3. Scribe Lines', icon: PenTool },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-testid={`marking-tab-${id}`}
              onClick={() => setTab(id)}
              className={`px-2.5 py-1 rounded text-[10px] sm:text-xs font-mono flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'border-[#e5a918] bg-[#e5a918] text-stone-950 font-semibold'
                  : 'border-stone-700 bg-stone-900 text-stone-300 hover:text-white'
              }`}
            >
              <Icon className="w-3 h-3" />
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-2.5 sm:p-3.5 space-y-2.5">
          {tab === 'dye' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Left: Setup & Datum Controls */}
              <div className="space-y-2 text-[10px] sm:text-xs">
                <div className="p-2 rounded border border-stone-800 bg-stone-900/70 space-y-1.5">
                  <div className="font-mono text-[10px] uppercase text-[#e5a918]">Surface Plate &amp; Stability</div>
                  {!op03.transferredToWb03 && onPlaceWorkpiece && (
                    <button
                      type="button"
                      data-testid="op03-place-wp-btn"
                      onClick={onPlaceWorkpiece}
                      className="w-full py-1.5 rounded border border-[#e5a918] bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 font-mono font-bold text-[10px] cursor-pointer"
                    >
                      Place Workpiece on Surface Plate
                    </button>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-300">Plate Cleanliness: {op03.surfacePlateCleanliness}%</span>
                    <button
                      type="button"
                      data-testid="op03-wipe-plate-btn"
                      onClick={() => onWipeSurfacePlate(0.35)}
                      className="px-2 py-0.5 rounded border border-sky-500/70 bg-sky-950/80 text-sky-200 font-mono text-[10px] cursor-pointer whitespace-nowrap"
                    >
                      Wipe Plate
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-300">Workpiece Cleanliness: {op03.surfaceCleanliness}%</span>
                    <button
                      type="button"
                      data-testid="op03-wipe-steel-btn"
                      onClick={() => onWipeWorkpiece(0.35)}
                      className="px-2 py-0.5 rounded border border-sky-500/70 bg-sky-950/80 text-sky-200 font-mono text-[10px] cursor-pointer whitespace-nowrap"
                    >
                      Wipe Steel
                    </button>
                  </div>
                  <button
                    type="button"
                    data-testid="op03-confirm-stability-btn"
                    onClick={onConfirmStability}
                    className={`w-full py-1 rounded border font-mono text-[10px] cursor-pointer ${
                      op03.workpieceStability === 'verified'
                        ? 'border-emerald-500/70 bg-emerald-950/70 text-emerald-200'
                        : 'border-amber-500/70 bg-amber-950/60 text-amber-200 hover:bg-amber-900/60'
                    }`}
                  >
                    {op03.workpieceStability === 'verified' ? '✓ Stability Verified on Plate' : 'Verify Seating Stability'}
                  </button>
                </div>

                <div className="p-2 rounded border border-stone-800 bg-stone-900/70 space-y-1.5">
                  <div className="font-mono text-[10px] uppercase text-[#e5a918]">
                    Confirm Op 01 Datum Edge {expectedDatumEdge ? `(Ref: ${expectedDatumEdge.toUpperCase()})` : ''}
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {EDGE_BTNS.map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        data-testid={`op03-datum-${e.id}`}
                        onClick={() => onSelectDatum(e.id)}
                        className={`py-1 rounded border font-mono text-[10px] cursor-pointer ${
                          op03.datumConfirmed && op03.datumEdge === e.id
                            ? 'border-emerald-400 bg-emerald-950/80 text-emerald-200 font-semibold'
                            : 'border-stone-700 bg-stone-950 text-stone-300 hover:border-amber-400'
                        }`}
                      >
                        {e.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Manual Prussian Blue Brush Pad */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-sky-300">Drag to Brush Prussian Blue Dye</span>
                  <span className="tabular-nums text-amber-200">
                    {op03.markingMediumCoverage}% (need {DYE_READY_COVERAGE_PCT}%)
                  </span>
                </div>
                <div
                  ref={dyeRef}
                  data-testid="dye-brush-pad"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setPaintingDye(true);
                    lastPtRef.current = { x: e.clientX, y: e.clientY };
                    handleDyePointer(e, true);
                  }}
                  onPointerMove={(e) => handleDyePointer(e)}
                  onPointerUp={() => {
                    setPaintingDye(false);
                    lastPtRef.current = null;
                  }}
                  onPointerCancel={() => {
                    setPaintingDye(false);
                    lastPtRef.current = null;
                  }}
                  className="relative w-full max-w-[280px] mx-auto aspect-[100/60] rounded border border-stone-600 overflow-hidden cursor-crosshair select-none touch-none"
                  style={{ backgroundColor: '#98a2ad' }}
                >
                  <div className="grid grid-cols-4 grid-rows-4 w-full h-full">
                    {op03.dyeGrid.map((val, idx) => (
                      <div
                        key={idx}
                        style={{
                          backgroundColor: `rgba(24, 66, 162, ${Math.min(0.92, val / 100)})`,
                        }}
                        className="border border-white/10"
                      />
                    ))}
                  </div>
                </div>
                <div className="text-[10px] font-mono text-stone-300 flex items-center justify-between">
                  <span>
                    Drying: <strong className="text-sky-300 tabular-nums">{Math.round(op03.dyeDryingProgress)}%</strong>
                  </span>
                  {op03.markingMediumReady && (
                    <span className="text-emerald-300 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Matte &amp; Ready
                    </span>
                  )}
                </div>
                {prepReady && (
                  <button
                    type="button"
                    data-testid="op03-next-scribe-btn"
                    onClick={() => setTab('scribe')}
                    className="w-full py-1.5 rounded border border-emerald-500 bg-emerald-900/80 text-emerald-100 font-mono font-bold text-[10px] cursor-pointer"
                  >
                    All Ready! Next: Go to 3. Scribe Lines →
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'gauges' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[10px] sm:text-xs">
              {/* Vernier Height Gauge */}
              <div className="p-2.5 rounded border border-stone-700 bg-stone-900/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-[#e5a918]">Vernier Height Gauge (Target 25.00 mm)</span>
                  <button
                    type="button"
                    data-testid="hg-lock-btn"
                    onClick={() => onSetHeightGauge({ locked: !op03.heightGaugeSetting.locked })}
                    className={`px-2 py-0.5 rounded border font-mono text-[10px] flex items-center gap-1 cursor-pointer ${
                      op03.heightGaugeSetting.locked
                        ? 'border-amber-400 bg-amber-950 text-amber-200'
                        : 'border-stone-600 bg-stone-950 text-stone-300'
                    }`}
                  >
                    {op03.heightGaugeSetting.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    {op03.heightGaugeSetting.locked ? 'LOCKED' : 'UNLOCKED'}
                  </button>
                </div>

                {/* Compact Vernier Scale SVG */}
                <svg viewBox="0 0 260 52" className="w-full h-12 rounded bg-stone-950 border border-stone-800">
                  <line x1="16" y1="26" x2="244" y2="26" stroke="#94a3b8" strokeWidth="1" />
                  {Array.from({ length: 13 }).map((_, i) => {
                    const x = 16 + i * 18;
                    const mmVal = Math.max(0, hgDecomp.mainScaleMm - 6 + i);
                    return (
                      <g key={i}>
                        <line x1={x} y1={i % 5 === 0 ? 12 : 18} x2={x} y2="26" stroke="#e2e8f0" strokeWidth="1" />
                        {i % 2 === 0 && (
                          <text x={x} y="10" fill="#cbd5e1" fontSize="7" textAnchor="middle" fontFamily="monospace">
                            {mmVal}
                          </text>
                        )}
                      </g>
                    );
                  })}
                  <line x1="124" y1="26" x2="124" y2="46" stroke="#f5b81e" strokeWidth="1.5" />
                  <text x="130" y="45" fill="#f5b81e" fontSize="9" fontFamily="monospace">
                    {hgDecomp.totalMm.toFixed(2)} mm (div #{hgDecomp.coincidingDiv})
                  </text>
                </svg>

                <input
                  type="range"
                  aria-label="Vernier Height Gauge reading"
                  min={0}
                  max={60}
                  step={0.1}
                  value={op03.heightGaugeSetting.heightMm}
                  onChange={(e) => onSetHeightGauge({ heightMm: Number(e.target.value) })}
                  className="w-full accent-amber-400"
                />
                <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                  <button type="button" onClick={() => onSetHeightGauge({ heightMm: op03.heightGaugeSetting.heightMm - 1 })} className="px-1.5 py-0.5 border border-stone-700 rounded cursor-pointer">-1</button>
                  <button type="button" onClick={() => onSetHeightGauge({ heightMm: op03.heightGaugeSetting.heightMm - 0.1 })} className="px-1.5 py-0.5 border border-stone-700 rounded cursor-pointer">-0.1</button>
                  <span className="tabular-nums text-white">{hgDecomp.totalMm.toFixed(2)} mm</span>
                  <button type="button" onClick={() => onSetHeightGauge({ heightMm: op03.heightGaugeSetting.heightMm + 0.1 })} className="px-1.5 py-0.5 border border-stone-700 rounded cursor-pointer">+0.1</button>
                  <button type="button" onClick={() => onSetHeightGauge({ heightMm: op03.heightGaugeSetting.heightMm + 1 })} className="px-1.5 py-0.5 border border-stone-700 rounded cursor-pointer">+1</button>
                </div>
              </div>

              {/* Surface Gauge */}
              <div className="p-2.5 rounded border border-stone-700 bg-stone-900/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-sky-300">Surface Gauge (Target 45.00 mm)</span>
                  <button
                    type="button"
                    data-testid="sg-lock-btn"
                    onClick={() => onSetSurfaceGauge({ locked: !op03.surfaceGaugeSetting.locked })}
                    className={`px-2 py-0.5 rounded border font-mono text-[10px] flex items-center gap-1 cursor-pointer ${
                      op03.surfaceGaugeSetting.locked
                        ? 'border-amber-400 bg-amber-950 text-amber-200'
                        : 'border-stone-600 bg-stone-950 text-stone-300'
                    }`}
                  >
                    {op03.surfaceGaugeSetting.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    {op03.surfaceGaugeSetting.locked ? 'LOCKED' : 'UNLOCKED'}
                  </button>
                </div>

                <div className="p-2 rounded bg-stone-950 border border-stone-800 font-mono text-xs text-sky-200 tabular-nums text-center">
                  Offset Height: {(op03.surfaceGaugeSetting.heightMm + op03.surfaceGaugeSetting.fineOffsetMm).toFixed(2)} mm
                </div>

                <input
                  type="range"
                  aria-label="Surface Gauge height"
                  min={0}
                  max={60}
                  step={0.5}
                  value={op03.surfaceGaugeSetting.heightMm}
                  onChange={(e) => onSetSurfaceGauge({ heightMm: Number(e.target.value) })}
                  className="w-full accent-sky-400"
                />
                <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                  <button type="button" onClick={() => onSetSurfaceGauge({ heightMm: op03.surfaceGaugeSetting.heightMm - 5 })} className="px-1.5 py-0.5 border border-stone-700 rounded cursor-pointer">-5</button>
                  <button type="button" onClick={() => onSetSurfaceGauge({ heightMm: op03.surfaceGaugeSetting.heightMm - 0.5 })} className="px-1.5 py-0.5 border border-stone-700 rounded cursor-pointer">-0.5</button>
                  <span className="tabular-nums text-white">{op03.surfaceGaugeSetting.heightMm.toFixed(1)} mm</span>
                  <button type="button" onClick={() => onSetSurfaceGauge({ heightMm: op03.surfaceGaugeSetting.heightMm + 0.5 })} className="px-1.5 py-0.5 border border-stone-700 rounded cursor-pointer">+0.5</button>
                  <button type="button" onClick={() => onSetSurfaceGauge({ heightMm: op03.surfaceGaugeSetting.heightMm + 5 })} className="px-1.5 py-0.5 border border-stone-700 rounded cursor-pointer">+5</button>
                </div>
              </div>
            </div>
          )}

          {tab === 'scribe' && (
            <div className="space-y-2">
              {!prepReady && (
                <div className="p-2 rounded border border-amber-500/70 bg-amber-950/40 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-amber-100">
                  <span>Complete Step 1 (place, clean, dye, dry &amp; datum) before scribing on the plate.</span>
                  <button
                    type="button"
                    onClick={() => setTab('dye')}
                    className="px-2 py-1 rounded border border-[#e5a918] bg-[#e5a918] text-stone-950 font-bold cursor-pointer whitespace-nowrap"
                  >
                    Go to 1. Dye &amp; Datum
                  </button>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono">
                <div className="flex flex-wrap items-center gap-1">
                  {REQUIRED_MARKING_LINES.map((l) => {
                    const passed = op03.markingGeometry.some((r) => r.id === l.id && r.status === 'pass');
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          onSetActiveLine(l.id);
                          setScribeTool(l.recommendedTool);
                        }}
                        className={`px-2 py-0.5 rounded border cursor-pointer whitespace-nowrap ${
                          op03.activeTargetLineId === l.id
                            ? 'border-[#e5a918] bg-amber-950/90 text-amber-200 font-semibold'
                            : passed
                              ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-200'
                              : 'border-stone-700 bg-stone-900 text-stone-300'
                        }`}
                      >
                        {passed ? '✓ ' : ''}{l.shortLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1">
                  <select
                    aria-label="Scribing tool"
                    value={scribeTool}
                    onChange={(e) => setScribeTool(e.target.value as typeof scribeTool)}
                    className="px-1.5 py-0.5 rounded bg-stone-950 border border-stone-700 text-stone-200 text-[10px]"
                  >
                    <option value="scriber">Scriber</option>
                    <option value="vernier_height_gauge">Height Gauge</option>
                    <option value="surface_gauge">Surface Gauge</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => onEraseLine(op03.activeTargetLineId)}
                    title="Clear active line"
                    className="p-1 rounded border border-stone-700 text-stone-300 hover:text-amber-300 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div
                ref={scribeRef}
                data-testid="scribing-pad"
                onPointerDown={handleScribeStart}
                onPointerMove={handleScribeMove}
                onPointerUp={handleScribeEnd}
                onPointerCancel={handleScribeEnd}
                className="relative w-full max-w-[316px] aspect-[100/60] mx-auto rounded border border-sky-700/70 overflow-hidden cursor-crosshair select-none touch-none"
                style={{ backgroundColor: '#1e3a8a' }}
              >
                <svg viewBox="0 0 100 60" className="w-full h-full block">
                  {/* Faint blueprint target line */}
                  <line
                    x1={targetRefLine.p1.u * 100}
                    y1={targetRefLine.p1.v * 60}
                    x2={targetRefLine.p2.u * 100}
                    y2={targetRefLine.p2.v * 60}
                    stroke="#f5b81e"
                    strokeWidth="0.45"
                    strokeDasharray="1.8 1.2"
                    opacity={0.75}
                  />
                  {/* Scribed records */}
                  {op03.markingGeometry.map((rec) =>
                    rec.points.length >= 2 ? (
                      <polyline
                        key={rec.id}
                        fill="none"
                        stroke={rec.status === 'pass' ? '#f8fafc' : '#fca5a5'}
                        strokeWidth={rec.status === 'pass' ? 0.65 : 0.55}
                        points={rec.points.map((p) => `${p.u * 100},${p.v * 60}`).join(' ')}
                      />
                    ) : null,
                  )}
                  {/* Active live stroke */}
                  {op03.scriberPath.length >= 2 && (
                    <polyline
                      fill="none"
                      stroke="#fde047"
                      strokeWidth="0.7"
                      points={op03.scriberPath.map((p) => `${p.u * 100},${p.v * 60}`).join(' ')}
                    />
                  )}
                </svg>
                <div className="absolute bottom-1 left-2 text-[9px] font-mono text-amber-200/85 pointer-events-none">
                  Drag steadily along dashed {activeSpec.nominalOffsetMm.toFixed(1)} mm guide
                </div>
              </div>
            </div>
          )}

          {(feedback || op03.errorMessage) && (
            <div className="flex items-start gap-1.5 px-2.5 py-1.5 rounded border border-amber-700/60 bg-amber-950/50 text-[10px] font-mono text-amber-200">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>{feedback ?? op03.errorMessage}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
