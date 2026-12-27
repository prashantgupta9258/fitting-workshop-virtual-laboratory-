import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FlipVertical2,
  Lock,
  RotateCcw,
  RotateCw,
  Ruler,
  Search,
  Square,
  Unlock,
  X,
} from 'lucide-react';
import { CentrePointId, REQUIRED_CENTRE_POINTS } from '../config/operation04Config';
import {
  INSPECTION_STAGES,
  InspectionStageId,
  OP05_TOLERANCE_CONFIG,
  WB05_OUTSIDE_CALIPER_TARGETS,
} from '../config/operation05Config';
import {
  MARKING_INSPECT_TARGETS,
  MarkingInspectId,
  Op05Snapshot,
  OutsideCaliperFeature,
  ToolAlignmentFeedback,
} from '../simulation/FinalInspectionState';
import { Op04Snapshot } from '../simulation/GeometricalLayoutState';
import { GuideStep, OperationStepGuide } from './OperationStepGuide';

interface InspectionPanelProps {
  op05: Op05Snapshot;
  op04: Op04Snapshot | null;
  expectedDatumEdge: string | null;
  onConfirmSetup: () => void;
  onSetActiveStage: (id: InspectionStageId) => void;
  onToggleCamera: () => void;
  onSetCameraZoom: (zoom: number) => void;
  onRotateWorkpiece: (deltaDeg: number) => void;
  onFlipWorkpieceFace: () => void;
  onSetSteelRuleAlign: (partial: { edgeContact?: boolean; zeroOffsetMm?: number; tiltDeg?: number }) => void;
  onSetVernierJawAlign: (partial: {
    activeFeature?: OutsideCaliperFeature;
    fixedJawOffsetMm?: number;
    movableJawPosMm?: number;
    locked?: boolean;
  }) => void;
  onRecordDimensional: (params: {
    ruleLengthMm?: number;
    ruleWidthMm?: number;
    vernierLengthMm?: number;
    vernierWidthMm?: number;
    vernierThicknessMm?: number;
  }) => { accepted: boolean; message: string };
  onSetOutsideCaliper: (partial: { openingMm?: number; activeFeature?: OutsideCaliperFeature }) => void;
  onRecordOutsideCaliper: (feature: OutsideCaliperFeature) => { accepted: boolean; message: string };
  onSetTrySquare: (partial: { seatedAgainstDatum?: boolean; offsetXMm?: number; bladeAngleDeg?: number }) => void;
  onRecordTrySquare: (lineId: 'perp_line_1' | 'perp_line_2') => { accepted: boolean; message: string };
  onSetProtractor: (partial: { seatedAgainstDatum?: boolean; pivotOffsetMm?: number; bladeAngleDeg?: number }) => void;
  onRecordProtractor: () => { accepted: boolean; message: string };
  onMoveLoupe: (xMm: number, yMm: number) => void;
  onRecordLoupeLineVerdict: (id: MarkingInspectId, verdict: 'pass' | 'rework') => { accepted: boolean; message: string };
  onRecordLoupeVerdict: (centreId: CentrePointId, verdict: 'pass' | 'rework') => { accepted: boolean; message: string };
  onOpenReport: () => void;
  onClose: () => void;
}

const FeedbackBanner: React.FC<{ fb: ToolAlignmentFeedback; label?: string; testId?: string }> = ({
  fb,
  label,
  testId,
}) => {
  const cls =
    fb.status === 'good'
      ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-200'
      : fb.status === 'error'
        ? 'border-red-500/70 bg-red-950/60 text-red-200'
        : 'border-amber-500/70 bg-amber-950/50 text-amber-200';
  return (
    <div
      data-testid={testId}
      className={`px-2 py-1 rounded border text-[9.5px] leading-snug ${cls}`}
    >
      {label ? <strong className="mr-1 uppercase tracking-wide">{label}:</strong> : null}
      {fb.message}
    </div>
  );
};

export const InspectionPanel: React.FC<InspectionPanelProps> = ({
  op05,
  op04,
  expectedDatumEdge,
  onConfirmSetup,
  onSetActiveStage,
  onToggleCamera,
  onSetCameraZoom,
  onRotateWorkpiece,
  onFlipWorkpieceFace,
  onSetSteelRuleAlign,
  onSetVernierJawAlign,
  onRecordDimensional,
  onSetOutsideCaliper,
  onRecordOutsideCaliper,
  onSetTrySquare,
  onRecordTrySquare,
  onSetProtractor,
  onRecordProtractor,
  onMoveLoupe,
  onRecordLoupeLineVerdict,
  onRecordLoupeVerdict,
  onOpenReport,
  onClose,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [ruleLen, setRuleLen] = useState(String(op05.dimensionalChecks.ruleLengthMm ?? 100.0));
  const [ruleWid, setRuleWid] = useState(String(op05.dimensionalChecks.ruleWidthMm ?? 60.0));
  const [verLen, setVerLen] = useState(String(op05.dimensionalChecks.vernierLengthMm ?? 100.0));
  const [verWid, setVerWid] = useState(String(op05.dimensionalChecks.vernierWidthMm ?? 60.0));
  const [verThk, setVerThk] = useState(String(op05.dimensionalChecks.vernierThicknessMm ?? 8.0));
  const [loupeTab, setLoupeTab] = useState<'punches' | 'lines'>('punches');
  const loupePadRef = useRef<HTMLDivElement>(null);

  const activeStage = op05.activeStageId;
  const activeStageSpec = INSPECTION_STAGES.find((s) => s.id === activeStage) ?? INSPECTION_STAGES[0];
  const calSpec =
    WB05_OUTSIDE_CALIPER_TARGETS.find((t) => t.id === op05.outsideCaliper.activeFeature) ??
    WB05_OUTSIDE_CALIPER_TARGETS[0];

  const handleLoupePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = loupePadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onMoveLoupe(u * 100, v * 60);
  };

  const wpTransformCss = `rotate(${op05.workpieceRotationDeg}deg) scaleY(${op05.workpieceFlippedFace === 'bottom' ? -1 : 1})`;

  const nearestCentre = REQUIRED_CENTRE_POINTS.map((c) => ({
    spec: c,
    dist: Math.hypot(op05.magnifierInspection.loupeXMm - c.coord.xMm, op05.magnifierInspection.loupeYMm - c.coord.yMm),
    punch: op04?.punchIndentations.find((p) => p.centreId === c.id && p.valid) ?? null,
    review: op05.magnifierInspection.reviews[c.id],
  })).sort((a, b) => a.dist - b.dist)[0];

  const currentTolBadge = (status: 'PASS' | 'FAIL' | 'PENDING') =>
    status === 'PASS'
      ? 'border-emerald-500/70 bg-emerald-950/70 text-emerald-200'
      : status === 'FAIL'
        ? 'border-red-500/70 bg-red-950/70 text-red-200'
        : 'border-stone-700 bg-stone-900 text-stone-400';

  const calSpreadPx = 14 + (op05.outsideCaliper.openingMm / 120) * 34;

  // Vernier jaw diagram math
  const vernierNom =
    op05.vernierJawAlign.activeFeature === 'length'
      ? 100
      : op05.vernierJawAlign.activeFeature === 'width'
        ? 60
        : 8;
  const jawScale = 110 / Math.max(vernierNom, 10);
  const fixedJawX = 28 + op05.vernierJawAlign.fixedJawOffsetMm * Math.min(2.2, jawScale);
  const movableJawX = 28 + op05.vernierJawAlign.movableJawPosMm * Math.min(1.15, jawScale);
  const wpRightX = 28 + vernierNom * Math.min(1.15, jawScale);

  // Loupe SVG true viewBox zoom (3.5× -> 28 × 28 mm window over 100 × 60 mm plate)
  const loupeX = op05.magnifierInspection.loupeXMm;
  const loupeY = op05.magnifierInspection.loupeYMm;
  const zoomBoxW = 28;
  const zoomBoxH = 28;

  // Try square diagram X coordinate
  const trySqX = 20 + (op05.trySquareCheck.offsetXMm / 100) * 140;
  const trySqY = op05.trySquareCheck.seatedAgainstDatum ? 96 : 103;
  const trySqTilt = op05.trySquareCheck.bladeAngleDeg - 90;

  // Protractor diagram pivot offset
  const protPivotX = 80 + op05.protractorCheck.pivotOffsetMm * 2.5;
  const protPivotY = op05.protractorCheck.seatedAgainstDatum ? 90 : 98;

  // Op 04 reference line geometry helper (same coords on 100×60 plate)
  const renderBlueprintLines = (strokeWidthScale = 1) => (
    <>
      {/* Op 03 horizontal parallel marking lines (from front datum y=60) */}
      <line x1="0" y1="52" x2="100" y2="52" stroke="#bae6fd" strokeWidth={0.35 * strokeWidthScale} opacity="0.7" />
      <line x1="0" y1="35" x2="100" y2="35" stroke="#bae6fd" strokeWidth={0.35 * strokeWidthScale} opacity="0.75" />
      <line x1="0" y1="15" x2="100" y2="15" stroke="#bae6fd" strokeWidth={0.35 * strokeWidthScale} opacity="0.7" />
      {/* Op 04 perpendicular vertical lines */}
      <line x1="22" y1="0" x2="22" y2="60" stroke="#e2e8f0" strokeWidth={0.4 * strokeWidthScale} opacity="0.85" />
      <line x1="78" y1="0" x2="78" y2="60" stroke="#e2e8f0" strokeWidth={0.4 * strokeWidthScale} opacity="0.85" />
      {/* Op 04 45° angular line from (56, 52) toward (88, 20) */}
      <line x1="56" y1="52" x2="88" y2="20" stroke="#fde047" strokeWidth={0.45 * strokeWidthScale} opacity="0.85" />
      {/* Op 04 R14 Circle at (50, 30) & R10 Arc at (78, 35) */}
      <circle cx="50" cy="30" r="14" fill="none" stroke="#e2e8f0" strokeWidth={0.45 * strokeWidthScale} opacity="0.8" />
      <path d="M 68 35 A 10 10 0 0 1 88 35" fill="none" stroke="#93c5fd" strokeWidth={0.42 * strokeWidthScale} opacity="0.8" />
    </>
  );

  return (
    <div
      data-testid="inspection-panel"
      className="fixed inset-0 z-30 flex items-center justify-center p-1.5 sm:p-3 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.82)' }}
    >
      <div className="w-full max-w-4xl max-h-[96vh] rounded-lg border border-emerald-600/70 bg-[#171412] text-amber-50 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-stone-800 shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] font-mono uppercase tracking-widest text-emerald-400">
              Operation 05 · WB-05 Inspection ({op05.completedStagesCount}/7 Stages)
            </div>
            <h2 className="text-xs sm:text-sm font-bold text-white truncate">
              {activeStageSpec.order}. {activeStageSpec.title}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="toggle-inspect-cam-btn"
              onClick={onToggleCamera}
              className={`px-2 py-1 rounded border text-[9.5px] font-mono flex items-center gap-1 cursor-pointer ${
                op05.inspectionCameraActive
                  ? 'border-sky-400 bg-sky-950 text-sky-200'
                  : 'border-stone-700 bg-stone-900 text-stone-300 hover:border-sky-500'
              }`}
            >
              <Camera className="w-3 h-3" />
              {op05.inspectionCameraActive ? `CAM ${op05.inspectionCameraZoom.toFixed(1)}×` : 'ZOOM CAM'}
            </button>
            <button
              type="button"
              data-testid="op05-open-report-btn"
              onClick={onOpenReport}
              className="px-2 py-1 rounded border border-emerald-500/70 bg-emerald-950/70 text-[9.5px] font-mono text-emerald-200 flex items-center gap-1 cursor-pointer"
            >
              <ClipboardCheck className="w-3 h-3" />
              LAB-05
            </button>
            <button
              type="button"
              data-testid="close-inspection-panel"
              onClick={onClose}
              aria-label="Close Inspection Workbench"
              className="p-1 rounded border border-stone-700 text-stone-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 7-Stage Sequential Bar + Persistent Workpiece Rotate/Flip Controls */}
        <div className="flex items-center justify-between gap-2 px-2 py-1 border-b border-stone-800 bg-stone-950/75 shrink-0 overflow-x-auto">
          <div className="flex items-center gap-1">
            {op05.stages.map((st) => {
              const active = st.id === activeStage;
              return (
                <button
                  key={st.id}
                  type="button"
                  data-testid={`op05-stage-${st.order}`}
                  onClick={() => {
                    setFeedback(null);
                    onSetActiveStage(st.id);
                  }}
                  className={`px-1.5 py-0.5 rounded border text-[9.5px] font-mono whitespace-nowrap cursor-pointer flex items-center gap-0.5 ${
                    active
                      ? 'border-[#e5a918] bg-[#e5a918] text-stone-950 font-bold'
                      : st.complete
                        ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-200'
                        : 'border-stone-800 bg-stone-900 text-stone-300 hover:border-stone-600'
                  }`}
                >
                  {st.complete && !active && <CheckCircle2 className="w-2.5 h-2.5" />}
                  {st.shortLabel}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1 shrink-0 font-mono text-[9.5px] border-l border-stone-800 pl-2">
            <span data-testid="op05-wp-orient" className="text-amber-300 tabular-nums whitespace-nowrap">
              {op05.workpieceRotationDeg}° · {op05.workpieceFlippedFace.toUpperCase()}
            </span>
            <button
              type="button"
              data-testid="op05-rotate-ccw"
              title="Rotate workpiece -90°"
              aria-label="Rotate workpiece counter-clockwise 90 degrees"
              onClick={() => onRotateWorkpiece(-90)}
              className="p-1 rounded border border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-400 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              type="button"
              data-testid="op05-rotate-cw"
              title="Rotate workpiece +90°"
              aria-label="Rotate workpiece clockwise 90 degrees"
              onClick={() => onRotateWorkpiece(90)}
              className="p-1 rounded border border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-400 cursor-pointer"
            >
              <RotateCw className="w-3 h-3" />
            </button>
            <button
              type="button"
              data-testid="op05-flip-face"
              title="Flip workpiece top/bottom face"
              aria-label="Flip workpiece face"
              onClick={onFlipWorkpieceFace}
              className="px-1.5 py-0.5 rounded border border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-400 cursor-pointer flex items-center gap-0.5"
            >
              <FlipVertical2 className="w-3 h-3" />
              Flip
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-2 sm:p-2.5 overflow-y-auto flex-1 space-y-2 text-[10px] sm:text-[11px] font-mono">
          {/* STAGE 1: Setup & Inspection Camera */}
          {activeStage === 'stage_1_setup' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded border border-stone-800 bg-stone-900/75 space-y-2">
                <div className="text-[#e5a918] font-semibold">Workpiece Transfer, Orientation &amp; Datum</div>
                <p className="text-stone-300 leading-snug">
                  Confirm <strong className="text-white">{op05.workpieceId}</strong> (100 × 60 × 8 mm) is seated flush on the cast-iron WB-05 Inspection Table Pad.
                  Op 01 datum edge: <strong className="text-amber-300 uppercase">{expectedDatumEdge ?? 'Confirm'}</strong>.
                  Use the Rotate / Flip buttons above to inspect all edges and faces (synced with the 3D workpiece on WB-05).
                </p>
                <div className="flex justify-center py-1">
                  <div
                    className="w-36 aspect-[100/60] rounded border border-sky-600/70 bg-[#1e3a8a] flex items-center justify-center transition-transform duration-200"
                    style={{ transform: wpTransformCss }}
                  >
                    <svg viewBox="0 0 100 60" className="w-full h-full">
                      {renderBlueprintLines(1)}
                      <text x="50" y="57.5" fill="#fde047" fontSize="4.8" textAnchor="middle">
                        DATUM {op05.workpieceFlippedFace.toUpperCase()}
                      </text>
                    </svg>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="op05-confirm-setup-btn"
                  onClick={() => {
                    onConfirmSetup();
                    setFeedback('Workpiece seated & datum confirmed. Proceed to Stage 2.');
                  }}
                  className="px-3 py-1.5 rounded border border-emerald-500 bg-emerald-900/60 text-emerald-100 font-semibold cursor-pointer w-full"
                >
                  {op05.setupConfirmed ? '✓ Setup Confirmed' : 'Confirm Seated & Begin Inspection'}
                </button>
              </div>
              <div className="p-2.5 rounded border border-stone-800 bg-stone-900/75 space-y-2">
                <div className="text-sky-300 font-semibold flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" /> Inspection Camera Magnification
                </div>
                <p className="text-stone-300 leading-snug">
                  Use the optical inspection camera (hotkey <strong>Z</strong>) to zoom directly into the workbench 3D scene while checking edges, lines, and punch marks.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleCamera}
                    className={`px-2.5 py-1 rounded border cursor-pointer ${
                      op05.inspectionCameraActive
                        ? 'border-sky-400 bg-sky-900 text-sky-100'
                        : 'border-stone-700 bg-stone-950 text-stone-300'
                    }`}
                  >
                    {op05.inspectionCameraActive ? 'Disable Zoom' : 'Enable Zoom'}
                  </button>
                  <input
                    type="range"
                    aria-label="Inspection camera optical zoom"
                    min={OP05_TOLERANCE_CONFIG.minInspectionZoom}
                    max={OP05_TOLERANCE_CONFIG.maxInspectionZoom}
                    step={0.1}
                    value={op05.inspectionCameraZoom}
                    onChange={(e) => onSetCameraZoom(Number(e.target.value))}
                    className="flex-1 accent-sky-400"
                  />
                  <span className="tabular-nums text-sky-200">{op05.inspectionCameraZoom.toFixed(1)}×</span>
                </div>
              </div>
            </div>
          )}

          {/* STAGE 2: Steel Rule Alignment & Vernier Caliper Jaw Positioning */}
          {activeStage === 'stage_2_dimensional' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* Left: Steel Rule Physical Alignment */}
              <div className="p-2 rounded border border-stone-800 bg-stone-900/75 space-y-1.5">
                <div className="text-[#e5a918] font-semibold flex items-center justify-between">
                  <span className="flex items-center gap-1"><Ruler className="w-3.5 h-3.5" /> 1. Steel Rule Edge Alignment</span>
                  <span className={`text-[9px] px-1 rounded border ${op05.steelRuleAlign.alignedConfirmed ? 'border-emerald-500 text-emerald-300' : 'border-amber-500 text-amber-300'}`}>
                    {op05.steelRuleAlign.alignedConfirmed ? 'ALIGNED' : 'UNALIGNED'}
                  </span>
                </div>
                <svg viewBox="0 0 180 62" className="w-full max-w-[300px] mx-auto block rounded border border-stone-800 bg-stone-950">
                  {/* Workpiece reference block */}
                  <rect x="28" y="8" width="124" height="32" fill="#1e3a8a" stroke="#93c5fd" strokeWidth="1" />
                  <text x="90" y="26" fill="#dbeafe" fontSize="7" textAnchor="middle">WORKPIECE (100 mm)</text>
                  {/* Datum edge vertical dashed marker */}
                  <line x1="28" y1="3" x2="28" y2="59" stroke="#fde047" strokeWidth="0.8" strokeDasharray="2 2" />
                  {/* Steel rule translated by zeroOffset, rotated by tilt, shifted down if not touching */}
                  <g transform={`translate(${28 + op05.steelRuleAlign.zeroOffsetMm * 2.5}, ${op05.steelRuleAlign.edgeContact ? 40 : 48}) rotate(${op05.steelRuleAlign.tiltDeg})`}>
                    <rect x="0" y="0" width="132" height="11" fill="#cbd5e1" stroke={op05.steelRuleAlign.alignedConfirmed ? '#22c55e' : '#f59e0b'} strokeWidth="1.2" />
                    {[0, 12.4, 24.8, 37.2, 49.6, 62, 74.4, 86.8, 99.2, 111.6, 124].map((x, idx) => (
                      <line key={x} x1={x} y1="0" x2={x} y2={idx % 5 === 0 ? 7 : 4} stroke="#0f172a" strokeWidth={idx === 0 ? 1.2 : 0.7} />
                    ))}
                    <text x="2" y="10" fill="#0f172a" fontSize="5">0</text>
                    <text x="116" y="10" fill="#0f172a" fontSize="5">100</text>
                  </g>
                </svg>
                <div className="space-y-1 text-[9.5px]">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="op05-rule-contact"
                      checked={op05.steelRuleAlign.edgeContact}
                      onChange={(e) => onSetSteelRuleAlign({ edgeContact: e.target.checked })}
                      className="w-3.5 h-3.5 accent-emerald-400"
                      style={{ colorScheme: 'dark' }}
                    />
                    <span>Rule touching workpiece reference edge</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="w-16 text-stone-400">Zero Δ</span>
                    <input
                      type="range"
                      data-testid="op05-rule-zero"
                      min={-6}
                      max={6}
                      step={0.1}
                      value={op05.steelRuleAlign.zeroOffsetMm}
                      onChange={(e) => onSetSteelRuleAlign({ zeroOffsetMm: Number(e.target.value) })}
                      className="flex-1 accent-amber-400"
                    />
                    <span className="w-12 text-right tabular-nums">{op05.steelRuleAlign.zeroOffsetMm.toFixed(1)} mm</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="w-16 text-stone-400">Tilt</span>
                    <input
                      type="range"
                      data-testid="op05-rule-tilt"
                      min={-5}
                      max={5}
                      step={0.1}
                      value={op05.steelRuleAlign.tiltDeg}
                      onChange={(e) => onSetSteelRuleAlign({ tiltDeg: Number(e.target.value) })}
                      className="flex-1 accent-amber-400"
                    />
                    <span className="w-12 text-right tabular-nums">{op05.steelRuleAlign.tiltDeg.toFixed(1)}°</span>
                  </label>
                </div>
                <FeedbackBanner fb={op05.steelRuleAlign.feedback} testId="op05-rule-feedback" />
              </div>

              {/* Right: Vernier Caliper Jaw Contact Positioning */}
              <div className="p-2 rounded border border-stone-800 bg-stone-900/75 space-y-1.5">
                <div className="text-sky-300 font-semibold flex items-center justify-between">
                  <span>2. Vernier Jaw Contact Positioning</span>
                  <button
                    type="button"
                    data-testid="op05-vernier-lock"
                    onClick={() => onSetVernierJawAlign({ locked: !op05.vernierJawAlign.locked })}
                    className={`px-1.5 py-0.5 rounded border text-[9px] flex items-center gap-0.5 cursor-pointer ${
                      op05.vernierJawAlign.locked
                        ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
                        : 'border-stone-700 bg-stone-950 text-stone-300'
                    }`}
                  >
                    {op05.vernierJawAlign.locked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
                    {op05.vernierJawAlign.locked ? 'Locked' : 'Lock'}
                  </button>
                </div>
                <div className="flex gap-1">
                  {(['length', 'width', 'thickness'] as OutsideCaliperFeature[]).map((feat) => (
                    <button
                      key={feat}
                      type="button"
                      onClick={() => onSetVernierJawAlign({ activeFeature: feat })}
                      className={`flex-1 py-0.5 rounded border text-[9px] capitalize cursor-pointer ${
                        op05.vernierJawAlign.activeFeature === feat
                          ? 'border-sky-400 bg-sky-950 text-sky-100 font-bold'
                          : 'border-stone-700 bg-stone-950 text-stone-400'
                      }`}
                    >
                      {feat} ({feat === 'length' ? 100 : feat === 'width' ? 60 : 8})
                    </button>
                  ))}
                </div>
                <svg viewBox="0 0 180 62" className="w-full max-w-[300px] mx-auto block rounded border border-stone-800 bg-stone-950">
                  {/* Caliper beam */}
                  <rect x="14" y="8" width="152" height="9" fill="#94a3b8" />
                  {/* Fixed jaw */}
                  <rect x={Math.max(8, fixedJawX - 6)} y="8" width="6" height="44" fill="#e2e8f0" stroke={Math.abs(op05.vernierJawAlign.fixedJawOffsetMm) <= 0.5 ? '#22c55e' : '#f59e0b'} strokeWidth="1" />
                  {/* Workpiece */}
                  <rect x="28" y="25" width={Math.max(8, wpRightX - 28)} height="22" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="1" />
                  {/* Movable jaw */}
                  <rect
                    x={Math.max(18, Math.min(162, movableJawX))}
                    y="8"
                    width="6"
                    height="44"
                    fill="#cbd5e1"
                    stroke={op05.vernierJawAlign.feedback.status === 'good' ? '#22c55e' : op05.vernierJawAlign.feedback.status === 'error' ? '#ef4444' : '#f59e0b'}
                    strokeWidth="1.2"
                  />
                  <text x="90" y="58" fill="#bae6fd" fontSize="6" textAnchor="middle">
                    Span {op05.vernierJawAlign.movableJawPosMm.toFixed(2)} mm · Nom {vernierNom.toFixed(1)} mm
                  </text>
                </svg>
                <div className="space-y-1 text-[9.5px]">
                  <label className="flex items-center gap-2">
                    <span className="w-16 text-stone-400">Fixed Jaw</span>
                    <input
                      type="range"
                      data-testid="op05-vernier-fixed"
                      min={-5}
                      max={5}
                      step={0.1}
                      disabled={op05.vernierJawAlign.locked}
                      value={op05.vernierJawAlign.fixedJawOffsetMm}
                      onChange={(e) => onSetVernierJawAlign({ fixedJawOffsetMm: Number(e.target.value) })}
                      className="flex-1 accent-sky-400"
                    />
                    <span className="w-12 text-right tabular-nums">{op05.vernierJawAlign.fixedJawOffsetMm.toFixed(1)} mm</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="w-16 text-stone-400">Movable</span>
                    <input
                      type="range"
                      data-testid="op05-vernier-movable"
                      min={0}
                      max={120}
                      step={0.1}
                      disabled={op05.vernierJawAlign.locked}
                      value={op05.vernierJawAlign.movableJawPosMm}
                      onChange={(e) => onSetVernierJawAlign({ movableJawPosMm: Number(e.target.value) })}
                      className="flex-1 accent-sky-400"
                    />
                    <span className="w-12 text-right tabular-nums">{op05.vernierJawAlign.movableJawPosMm.toFixed(1)} mm</span>
                  </label>
                </div>
                <FeedbackBanner fb={op05.vernierJawAlign.feedback} testId="op05-vernier-feedback" />
              </div>

              {/* Bottom full-width reading entry + live tolerance */}
              <div className="sm:col-span-2 p-2 rounded border border-stone-800 bg-stone-900/75 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <div className="sm:col-span-8 grid grid-cols-5 gap-1.5 text-[9px]">
                  <label>
                    <span className="text-stone-400">Rule L</span>
                    <input type="number" step="0.5" value={ruleLen} onChange={(e) => setRuleLen(e.target.value)} className="w-full px-1 py-0.5 rounded bg-stone-950 border border-stone-700 text-white" />
                  </label>
                  <label>
                    <span className="text-stone-400">Rule W</span>
                    <input type="number" step="0.5" value={ruleWid} onChange={(e) => setRuleWid(e.target.value)} className="w-full px-1 py-0.5 rounded bg-stone-950 border border-stone-700 text-white" />
                  </label>
                  <label>
                    <span className="text-stone-400">Vern L</span>
                    <input type="number" step="0.02" value={verLen} onChange={(e) => setVerLen(e.target.value)} className="w-full px-1 py-0.5 rounded bg-stone-950 border border-stone-700 text-white" />
                  </label>
                  <label>
                    <span className="text-stone-400">Vern W</span>
                    <input type="number" step="0.02" value={verWid} onChange={(e) => setVerWid(e.target.value)} className="w-full px-1 py-0.5 rounded bg-stone-950 border border-stone-700 text-white" />
                  </label>
                  <label>
                    <span className="text-stone-400">Vern T</span>
                    <input type="number" step="0.02" value={verThk} onChange={(e) => setVerThk(e.target.value)} className="w-full px-1 py-0.5 rounded bg-stone-950 border border-stone-700 text-white" />
                  </label>
                </div>
                <div className="sm:col-span-4 flex gap-1">
                  <button
                    type="button"
                    disabled={!op05.vernierJawAlign.contactConfirmed}
                    onClick={() => {
                      const v = op05.vernierJawAlign.movableJawPosMm.toFixed(2);
                      if (op05.vernierJawAlign.activeFeature === 'length') setVerLen(v);
                      else if (op05.vernierJawAlign.activeFeature === 'width') setVerWid(v);
                      else setVerThk(v);
                    }}
                    className="px-1.5 py-1 rounded border border-stone-600 bg-stone-950 text-[9px] text-sky-200 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    Use Jaw
                  </button>
                  <button
                    type="button"
                    data-testid="op05-save-dim-btn"
                    onClick={() => {
                      const res = onRecordDimensional({
                        ruleLengthMm: Number(ruleLen),
                        ruleWidthMm: Number(ruleWid),
                        vernierLengthMm: Number(verLen),
                        vernierWidthMm: Number(verWid),
                        vernierThicknessMm: Number(verThk),
                      });
                      setFeedback(res.message);
                    }}
                    className="flex-1 py-1 rounded border border-sky-400 bg-sky-950 text-sky-100 text-[9.5px] font-semibold cursor-pointer"
                  >
                    Log Readings
                  </button>
                </div>
                <div className="sm:col-span-12 flex flex-wrap gap-1.5">
                  {op05.toleranceChecks.slice(0, 3).map((tc) => (
                    <span key={tc.id} className={`px-1.5 py-0.5 rounded border text-[9px] ${currentTolBadge(tc.status)}`}>
                      {tc.parameter.split(' ')[0]}: {tc.actual !== null ? `${tc.actual.toFixed(2)}${tc.unit}` : '—'} [{tc.status}]
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STAGE 3: Outside Caliper Inspection */}
          {activeStage === 'stage_3_outside_caliper' && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-6 p-2.5 rounded border border-stone-800 bg-stone-900/75 space-y-2">
                <div className="text-[#e5a918] font-semibold">Spring-Bow Outside Caliper</div>
                <div className="flex gap-1">
                  {WB05_OUTSIDE_CALIPER_TARGETS.map((t) => {
                    const rec = op05.outsideCaliper.records[t.id];
                    return (
                      <button
                        key={t.id}
                        type="button"
                        data-testid={`outside-cal-feat-${t.id}`}
                        onClick={() => onSetOutsideCaliper({ activeFeature: t.id })}
                        className={`flex-1 py-1 rounded border cursor-pointer ${
                          op05.outsideCaliper.activeFeature === t.id
                            ? 'border-[#e5a918] bg-amber-950 text-amber-200 font-bold'
                            : rec?.passed
                              ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-200'
                              : 'border-stone-700 bg-stone-950 text-stone-300'
                        }`}
                      >
                        {rec?.passed ? '✓ ' : ''}{t.label}
                      </button>
                    );
                  })}
                </div>
                <label className="block space-y-1">
                  <div className="flex justify-between">
                    <span>Jaw Opening</span>
                    <span className="tabular-nums text-amber-200">
                      {op05.outsideCaliper.openingMm.toFixed(2)} mm (Nom {calSpec.nominalMm} ±{calSpec.tolMm})
                    </span>
                  </div>
                  <input
                    type="range"
                    data-testid="outside-cal-slider"
                    min={0}
                    max={120}
                    step={0.1}
                    value={op05.outsideCaliper.openingMm}
                    onChange={(e) => onSetOutsideCaliper({ openingMm: Number(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                </label>
                <FeedbackBanner fb={op05.outsideCaliper.feedback} testId="op05-outside-feedback" />
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSetOutsideCaliper({ openingMm: calSpec.nominalMm })}
                    className="px-2 py-1 rounded border border-stone-700 text-stone-300 cursor-pointer"
                  >
                    Set {calSpec.nominalMm} mm
                  </button>
                  <button
                    type="button"
                    data-testid="record-outside-cal-btn"
                    onClick={() => {
                      const res = onRecordOutsideCaliper(op05.outsideCaliper.activeFeature);
                      setFeedback(res.message);
                    }}
                    className="flex-1 py-1 rounded border border-emerald-500 bg-emerald-900/70 text-emerald-100 font-semibold cursor-pointer"
                  >
                    Log {calSpec.label} Check
                  </button>
                </div>
              </div>
              <div className="sm:col-span-6 p-2.5 rounded border border-stone-800 bg-stone-950 flex flex-col items-center justify-center">
                <svg viewBox="0 0 180 110" className="w-full max-w-[260px]">
                  <circle cx="90" cy="14" r="6" fill="none" stroke="#94a3b8" strokeWidth="3" />
                  <path d={`M 86 20 Q ${90 - calSpreadPx * 1.4} 58 ${90 - calSpreadPx} 96`} fill="none" stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" />
                  <path d={`M 94 20 Q ${90 + calSpreadPx * 1.4} 58 ${90 + calSpreadPx} 96`} fill="none" stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" />
                  <line x1={90 - calSpreadPx * 0.9} y1="54" x2={90 + calSpreadPx * 0.9} y2="54" stroke="#f5b81e" strokeWidth="2.5" />
                  <rect x={90 - calSpreadPx + 3} y="82" width={Math.max(6, calSpreadPx * 2 - 6)} height="14" fill="#334155" stroke="#64748b" />
                  <text x="90" y="106" fill="#fde68a" fontSize="9" textAnchor="middle" fontFamily="monospace">
                    {op05.outsideCaliper.openingMm.toFixed(2)} mm
                  </text>
                </svg>
              </div>
            </div>
          )}

          {/* STAGE 4: Try Square Verification with Datum Slide & Light-Gap Feedback */}
          {activeStage === 'stage_4_squareness' && (() => {
            const p1Done = Boolean(op05.trySquareCheck.records.perp_line_1?.passed);
            const p2Done = Boolean(op05.trySquareCheck.records.perp_line_2?.passed);
            const nearLine =
              Math.abs(op05.trySquareCheck.offsetXMm - 22) <= 2.2 ||
              Math.abs(op05.trySquareCheck.offsetXMm - 78) <= 2.2;
            const angleOk = Math.abs(op05.trySquareCheck.bladeAngleDeg - 90) <= OP05_TOLERANCE_CONFIG.squarenessTolDeg;
            const tsSteps: GuideStep[] = [
              { number: 1, label: 'Seat Stock', done: op05.trySquareCheck.seatedAgainstDatum, active: !op05.trySquareCheck.seatedAgainstDatum },
              { number: 2, label: 'Slide X=22 / 78', done: nearLine || (p1Done && p2Done), active: op05.trySquareCheck.seatedAgainstDatum && !nearLine && !(p1Done && p2Done) },
              { number: 3, label: 'Blade 90.0°', done: angleOk || (p1Done && p2Done), active: op05.trySquareCheck.seatedAgainstDatum && nearLine && !angleOk },
              { number: 4, label: 'Check Both Lines', done: p1Done && p2Done, active: op05.trySquareCheck.seatedAgainstDatum && nearLine && angleOk && !(p1Done && p2Done) },
            ];
            const tsDoNow = !op05.trySquareCheck.seatedAgainstDatum
              ? 'Check "Seat stock firmly against datum edge" below.'
              : p1Done && p2Done
                ? 'Both perpendicular edges verified 90° square with zero light gap!'
                : !nearLine
                  ? `Click "${!p1Done ? 'At X=22 mm' : 'At X=78 mm'}" or slide Try Square to ${!p1Done ? '22.0' : '78.0'} mm.`
                  : !angleOk
                    ? 'Set Blade Squareness Angle to 90.0° (click "90.0°" button) so no light gap shows.'
                    : `Click "Check ${Math.abs(op05.trySquareCheck.offsetXMm - 22) <= 2.2 ? 'X=22 mm' : 'X=78 mm'}" to record the check!`;
            return (
            <div className="space-y-2">
              <div className="rounded overflow-hidden border border-stone-800">
                <OperationStepGuide
                  testId="op05-trysq-guide"
                  steps={tsSteps}
                  doNowText={tsDoNow}
                  allDone={p1Done && p2Done}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-6 p-2.5 rounded border border-stone-800 bg-stone-900/75 space-y-1.5">
                <div className="text-[#e5a918] font-semibold flex items-center gap-1.5">
                  <Square className="w-3.5 h-3.5" /> WB-05 Try Square Verification (90°)
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="op05-trysq-seated"
                    checked={op05.trySquareCheck.seatedAgainstDatum}
                    onChange={(e) => onSetTrySquare({ seatedAgainstDatum: e.target.checked })}
                    className="w-3.5 h-3.5 accent-emerald-400"
                    style={{ colorScheme: 'dark' }}
                  />
                  <span>Seat stock firmly against datum edge</span>
                </label>
                <div className="space-y-0.5">
                  <div className="flex justify-between items-center gap-1">
                    <span>Slide Along Datum (X)</span>
                    <div className="flex items-center gap-1">
                      <span className="tabular-nums text-amber-200">{op05.trySquareCheck.offsetXMm.toFixed(1)} mm</span>
                      <button
                        type="button"
                        data-testid="op05-trysq-jump-22"
                        onClick={() => onSetTrySquare({ offsetXMm: 22 })}
                        className="px-1 py-0.5 rounded border border-sky-600/70 bg-sky-950/70 text-sky-200 text-[8.5px] cursor-pointer"
                      >
                        At X=22
                      </button>
                      <button
                        type="button"
                        data-testid="op05-trysq-jump-78"
                        onClick={() => onSetTrySquare({ offsetXMm: 78 })}
                        className="px-1 py-0.5 rounded border border-sky-600/70 bg-sky-950/70 text-sky-200 text-[8.5px] cursor-pointer"
                      >
                        At X=78
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    data-testid="op05-trysq-x-slider"
                    min={0}
                    max={100}
                    step={0.5}
                    value={op05.trySquareCheck.offsetXMm}
                    onChange={(e) => onSetTrySquare({ offsetXMm: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />
                </div>
                <div className="space-y-0.5">
                  <div className="flex justify-between items-center gap-1">
                    <span>Blade Squareness Angle</span>
                    <div className="flex items-center gap-1">
                      <span className="tabular-nums text-white">{op05.trySquareCheck.bladeAngleDeg.toFixed(1)}°</span>
                      <button
                        type="button"
                        data-testid="op05-trysq-set-90"
                        onClick={() => onSetTrySquare({ bladeAngleDeg: 90.0 })}
                        className="px-1 py-0.5 rounded border border-amber-500/70 bg-amber-950/70 text-amber-200 text-[8.5px] cursor-pointer"
                      >
                        90.0°
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    data-testid="op05-trysq-angle-slider"
                    min={84}
                    max={96}
                    step={0.1}
                    value={op05.trySquareCheck.bladeAngleDeg}
                    onChange={(e) => onSetTrySquare({ bladeAngleDeg: Number(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                </div>
                <FeedbackBanner fb={op05.trySquareCheck.feedback} testId="op05-trysq-feedback" />
                <div className="flex gap-1.5">
                  {(['perp_line_1', 'perp_line_2'] as const).map((lid) => {
                    const rec = op05.trySquareCheck.records[lid];
                    return (
                      <button
                        key={lid}
                        type="button"
                        data-testid={`verify-${lid}-btn`}
                        onClick={() => {
                          const res = onRecordTrySquare(lid);
                          setFeedback(res.message);
                        }}
                        className={`flex-1 py-1.5 rounded border font-semibold cursor-pointer ${
                          rec?.passed
                            ? 'border-emerald-500 bg-emerald-900/70 text-emerald-100'
                            : 'border-amber-500 bg-amber-950/70 text-amber-100'
                        }`}
                      >
                        {rec?.passed ? '✓ ' : ''}Check {lid === 'perp_line_1' ? 'X=22 mm' : 'X=78 mm'}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="sm:col-span-6 p-2.5 rounded border border-stone-800 bg-stone-950 flex items-center justify-center">
                <svg viewBox="0 0 180 112" className="w-full max-w-[270px]">
                  <g style={{ transform: wpTransformCss, transformOrigin: '90px 60px' }}>
                    <rect x="20" y="18" width="140" height="84" fill="#1e3a8a" stroke="#64748b" />
                    <line x1="50.8" y1="18" x2="50.8" y2="102" stroke="#f8fafc" strokeWidth="1" strokeDasharray="3 2" />
                    <line x1="129.2" y1="18" x2="129.2" y2="102" stroke="#f8fafc" strokeWidth="1" strokeDasharray="3 2" />
                    <text x="50.8" y="28" fill="#fde047" fontSize="6" textAnchor="middle">X=22</text>
                    <text x="129.2" y="28" fill="#fde047" fontSize="6" textAnchor="middle">X=78</text>
                  </g>
                  <g transform={`translate(${trySqX}, ${trySqY}) rotate(${trySqTilt})`}>
                    <rect x="-12" y="-5" width="38" height="9" fill="#b45309" stroke={op05.trySquareCheck.seatedAgainstDatum ? '#22c55e' : '#f59e0b'} />
                    <rect x="-2" y="-76" width="7" height="72" fill="#e2e8f0" stroke={Math.abs(trySqTilt) > OP05_TOLERANCE_CONFIG.squarenessTolDeg ? '#ef4444' : '#22c55e'} strokeWidth="0.9" />
                  </g>
                  {Math.abs(trySqTilt) > OP05_TOLERANCE_CONFIG.squarenessTolDeg && (
                    <line x1={trySqX} y1="96" x2={trySqX + Math.sin((trySqTilt * Math.PI) / 180) * 60} y2="36" stroke="#fca5a5" strokeWidth="1.2" opacity="0.85" />
                  )}
                  <text x="90" y="12" fill="#fde68a" fontSize="8" textAnchor="middle" fontFamily="monospace">
                    Tol ±{OP05_TOLERANCE_CONFIG.squarenessTolDeg}° · X={op05.trySquareCheck.offsetXMm.toFixed(1)} · Δ{Math.abs(trySqTilt).toFixed(1)}°
                  </text>
                </svg>
              </div>
              </div>
            </div>
            );
          })()}

          {/* STAGE 5: Bevel Protractor Verification with Pivot Alignment */}
          {activeStage === 'stage_5_angles' && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-6 p-2.5 rounded border border-stone-800 bg-stone-900/75 space-y-1.5">
                <div className="text-[#e5a918] font-semibold flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" /> WB-05 Bevel Protractor (45°)
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="op05-prot-seated"
                    checked={op05.protractorCheck.seatedAgainstDatum}
                    onChange={(e) => onSetProtractor({ seatedAgainstDatum: e.target.checked })}
                    className="w-3.5 h-3.5 accent-emerald-400"
                    style={{ colorScheme: 'dark' }}
                  />
                  <span>Seat protractor stock flat on datum edge</span>
                </label>
                <label className="block space-y-0.5">
                  <div className="flex justify-between">
                    <span>Pivot Origin Offset</span>
                    <span className="tabular-nums text-amber-200">{op05.protractorCheck.pivotOffsetMm.toFixed(1)} mm (tol ±2.0)</span>
                  </div>
                  <input
                    type="range"
                    data-testid="op05-prot-pivot"
                    min={-8}
                    max={8}
                    step={0.1}
                    value={op05.protractorCheck.pivotOffsetMm}
                    onChange={(e) => onSetProtractor({ pivotOffsetMm: Number(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                </label>
                <label className="block space-y-0.5">
                  <div className="flex justify-between">
                    <span>Blade Angle</span>
                    <span className="tabular-nums text-white">
                      {op05.protractorCheck.bladeAngleDeg.toFixed(1)}° (Target 45.0° ±{OP05_TOLERANCE_CONFIG.protractorAngleTolDeg}°)
                    </span>
                  </div>
                  <input
                    type="range"
                    data-testid="op05-prot-slider"
                    min={0}
                    max={90}
                    step={0.1}
                    value={op05.protractorCheck.bladeAngleDeg}
                    onChange={(e) => onSetProtractor({ bladeAngleDeg: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />
                </label>
                <FeedbackBanner fb={op05.protractorCheck.feedback} testId="op05-prot-feedback" />
                <button
                  type="button"
                  data-testid="verify-protractor-btn"
                  onClick={() => {
                    const res = onRecordProtractor();
                    setFeedback(res.message);
                  }}
                  className="w-full py-1.5 rounded border border-emerald-500 bg-emerald-900/70 text-emerald-100 font-semibold cursor-pointer"
                >
                  {op05.protractorCheck.record?.passed ? '✓ Protractor Verified' : 'Log 45° Angle Verification'}
                </button>
              </div>
              <div className="sm:col-span-6 p-2.5 rounded border border-stone-800 bg-stone-950 flex items-center justify-center">
                <svg viewBox="0 0 160 112" className="w-full max-w-[235px]">
                  <line x1="15" y1="90" x2="145" y2="90" stroke="#64748b" strokeWidth="2" />
                  <line x1="80" y1="90" x2="118" y2="52" stroke="#22c55e" strokeWidth="1.4" strokeDasharray="3 2" />
                  <text x="122" y="48" fill="#86efac" fontSize="6">45° line</text>
                  <g transform={`translate(${protPivotX}, ${protPivotY})`}>
                    <path d="M -46 0 A 46 46 0 0 1 46 0 Z" fill="#1e293b" stroke={op05.protractorCheck.seatedAgainstDatum ? '#22c55e' : '#94a3b8'} strokeWidth="1.5" opacity="0.88" />
                    <g transform={`rotate(${-op05.protractorCheck.bladeAngleDeg})`}>
                      <line x1="0" y1="0" x2="54" y2="0" stroke="#f5b81e" strokeWidth="2.8" />
                    </g>
                    <circle cx="0" cy="0" r="3.5" fill="#f5b81e" />
                  </g>
                  <text x="80" y="108" fill="#fde68a" fontSize="8.5" textAnchor="middle" fontFamily="monospace">
                    {op05.protractorCheck.bladeAngleDeg.toFixed(1)}° · Pivot Δ{op05.protractorCheck.pivotOffsetMm.toFixed(1)} mm
                  </text>
                </svg>
              </div>
            </div>
          )}

          {/* STAGE 6: True 3.5× Magnified View (Marking Lines + Individual Punch Coordinates) */}
          {activeStage === 'stage_6_magnifier_punch' && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-6 space-y-1">
                  <div className="flex items-center justify-between text-[9.5px]">
                    <span className="text-[#e5a918] font-semibold flex items-center gap-1">
                      <Search className="w-3 h-3" /> Drag 3.5× Loupe Over Lines &amp; Punches
                    </span>
                    <span className="text-stone-400 tabular-nums">
                      ({loupeX.toFixed(1)}, {loupeY.toFixed(1)} mm)
                    </span>
                  </div>
                  <div
                    ref={loupePadRef}
                    data-testid="magnifier-pad"
                    onPointerDown={handleLoupePointer}
                    onPointerMove={(e) => {
                      if (e.buttons === 1) handleLoupePointer(e);
                    }}
                    className="relative w-full max-w-[330px] mx-auto aspect-[100/60] rounded border border-sky-700/70 overflow-hidden cursor-crosshair select-none touch-none"
                    style={{ backgroundColor: '#1e3a8a' }}
                  >
                    <svg
                      viewBox="0 0 100 60"
                      className="w-full h-full block transition-transform duration-200"
                      style={{ transform: wpTransformCss }}
                    >
                      {renderBlueprintLines(1)}
                      {REQUIRED_CENTRE_POINTS.map((c) => {
                        const rev = op05.magnifierInspection.reviews[c.id];
                        const punch = op04?.punchIndentations.find((p) => p.centreId === c.id && p.valid);
                        return (
                          <g key={c.id}>
                            <circle
                              cx={punch ? punch.actualCoordMm.xMm : c.coord.xMm}
                              cy={punch ? punch.actualCoordMm.yMm : c.coord.yMm}
                              r="2.4"
                              fill={punch ? '#0f172a' : 'none'}
                              stroke={rev.verdict === 'pass' ? '#22c55e' : rev.inspectedWithLoupe ? '#fde047' : '#cbd5e1'}
                              strokeWidth="0.6"
                            />
                            <text x={c.coord.xMm + 3.2} y={c.coord.yMm - 2.2} fill="#fde68a" fontSize="3.3">
                              {c.shortLabel.split(' ')[0]}
                            </text>
                          </g>
                        );
                      })}
                      {/* Magnifying loupe bezel */}
                      <circle
                        cx={loupeX}
                        cy={loupeY}
                        r="8.5"
                        fill="rgba(186,230,253,0.16)"
                        stroke="#fbbf24"
                        strokeWidth="0.9"
                      />
                    </svg>
                  </div>
                  <div className="flex flex-wrap gap-1 justify-center">
                    {REQUIRED_CENTRE_POINTS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        data-testid={`focus-${c.id}`}
                        onClick={() => onMoveLoupe(c.coord.xMm, c.coord.yMm)}
                        className="px-1.5 py-0.5 rounded border border-stone-700 bg-stone-900 text-stone-300 hover:border-amber-400 cursor-pointer text-[9px]"
                      >
                        {c.shortLabel.split(' ')[0]}
                      </button>
                    ))}
                    <button
                      type="button"
                      data-testid="focus-line-base"
                      onClick={() => onMoveLoupe(50, 52)}
                      className="px-1.5 py-0.5 rounded border border-sky-800 bg-stone-900 text-sky-300 cursor-pointer text-[9px]"
                    >
                      Base 8
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveLoupe(72, 36)}
                      className="px-1.5 py-0.5 rounded border border-sky-800 bg-stone-900 text-sky-300 cursor-pointer text-[9px]"
                    >
                      45° Line
                    </button>
                  </div>
                </div>

                {/* True 3.5× Optical Zoom ViewBox + Tabbed Punches/Lines Verdicts */}
                <div className="sm:col-span-6 p-2 rounded border border-amber-700/60 bg-stone-950 space-y-1.5 flex flex-col">
                  <div className="flex items-center gap-2">
                    <svg
                      data-testid="magnifier-zoom-svg"
                      viewBox={`${loupeX - zoomBoxW / 2} ${loupeY - zoomBoxH / 2} ${zoomBoxW} ${zoomBoxH}`}
                      className="w-24 h-24 shrink-0 rounded-full border-2 border-amber-400 bg-[#172554]"
                    >
                      <rect x="0" y="0" width="100" height="60" fill="#1e3a8a" stroke="#93c5fd" strokeWidth="0.6" />
                      {renderBlueprintLines(1.15)}
                      {REQUIRED_CENTRE_POINTS.map((c) => {
                        const punch = op04?.punchIndentations.find((p) => p.centreId === c.id && p.valid);
                        return (
                          <g key={c.id}>
                            <circle cx={c.coord.xMm} cy={c.coord.yMm} r="1.4" fill="none" stroke="#fde047" strokeWidth="0.3" strokeDasharray="0.8 0.5" />
                            {punch && (
                              <>
                                <circle cx={punch.actualCoordMm.xMm} cy={punch.actualCoordMm.yMm} r="1.2" fill="#0f172a" stroke="#f8fafc" strokeWidth="0.3" />
                                <circle cx={punch.actualCoordMm.xMm} cy={punch.actualCoordMm.yMm} r="0.35" fill="#94a3b8" />
                              </>
                            )}
                          </g>
                        );
                      })}
                      <line x1={loupeX - 4} y1={loupeY} x2={loupeX + 4} y2={loupeY} stroke="#fde047" strokeWidth="0.22" opacity="0.8" />
                      <line x1={loupeX} y1={loupeY - 4} x2={loupeX} y2={loupeY + 4} stroke="#fde047" strokeWidth="0.22" opacity="0.8" />
                    </svg>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-sky-300 font-semibold text-[10px]">
                        3.5× Zoom · Near {nearestCentre.spec.shortLabel.split(' ')[0]}
                      </div>
                      <div className="text-[9px] text-stone-300">
                        {nearestCentre.punch
                          ? `Actual (${nearestCentre.punch.actualCoordMm.xMm.toFixed(1)}, ${nearestCentre.punch.actualCoordMm.yMm.toFixed(1)}) · Δ ${nearestCentre.punch.deviationMm.toFixed(2)} mm`
                          : `Nominal (${nearestCentre.spec.coord.xMm}, ${nearestCentre.spec.coord.yMm}) mm · No punch struck`}
                      </div>
                      <div className="flex gap-1 pt-0.5">
                        <button
                          type="button"
                          data-testid="loupe-tab-punches"
                          onClick={() => setLoupeTab('punches')}
                          className={`px-2 py-0.5 rounded border text-[9px] cursor-pointer ${
                            loupeTab === 'punches' ? 'border-amber-400 bg-amber-950 text-amber-200 font-bold' : 'border-stone-700 bg-stone-900 text-stone-400'
                          }`}
                        >
                          Punches (3)
                        </button>
                        <button
                          type="button"
                          data-testid="loupe-tab-lines"
                          onClick={() => setLoupeTab('lines')}
                          className={`px-2 py-0.5 rounded border text-[9px] cursor-pointer ${
                            loupeTab === 'lines' ? 'border-sky-400 bg-sky-950 text-sky-200 font-bold' : 'border-stone-700 bg-stone-900 text-stone-400'
                          }`}
                        >
                          Marking Lines (6)
                        </button>
                      </div>
                    </div>
                  </div>

                  {loupeTab === 'punches' ? (
                    <div className="space-y-1">
                      {REQUIRED_CENTRE_POINTS.map((c) => {
                        const rev = op05.magnifierInspection.reviews[c.id];
                        const p = op04?.punchIndentations.find((x) => x.centreId === c.id && x.valid);
                        return (
                          <div key={c.id} className="flex items-center justify-between gap-1 text-[9px] bg-stone-900/70 px-1.5 py-0.5 rounded border border-stone-800">
                            <span className={rev.inspectedWithLoupe ? 'text-amber-200' : 'text-stone-400'}>
                              {c.shortLabel.split(' ')[0]} {rev.inspectedWithLoupe ? '●' : '○'}{' '}
                              {p ? `(${p.actualCoordMm.xMm.toFixed(1)},${p.actualCoordMm.yMm.toFixed(1)}) Δ${p.deviationMm.toFixed(2)}` : `nom (${c.coord.xMm},${c.coord.yMm})`}
                            </span>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                data-testid={`loupe-pass-${c.id}`}
                                onClick={() => setFeedback(onRecordLoupeVerdict(c.id, 'pass').message)}
                                className={`px-1.5 py-0.5 rounded border cursor-pointer ${rev.verdict === 'pass' ? 'border-emerald-400 bg-emerald-900 text-emerald-100' : 'border-stone-700 bg-stone-950 text-stone-300'}`}
                              >
                                PASS
                              </button>
                              <button
                                type="button"
                                onClick={() => setFeedback(onRecordLoupeVerdict(c.id, 'rework').message)}
                                className={`px-1.5 py-0.5 rounded border cursor-pointer ${rev.verdict === 'rework' ? 'border-red-400 bg-red-900 text-red-100' : 'border-stone-700 bg-stone-950 text-stone-300'}`}
                              >
                                RWK
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-1 max-h-28 overflow-y-auto pr-0.5">
                      {MARKING_INSPECT_TARGETS.map((lt) => {
                        const rev = op05.magnifierInspection.lineReviews[lt.id];
                        return (
                          <div key={lt.id} className="flex items-center justify-between gap-1 text-[9px] bg-stone-900/70 px-1.5 py-0.5 rounded border border-stone-800">
                            <span className={rev.inspectedWithLoupe ? 'text-sky-200' : 'text-stone-400'}>
                              {rev.label} {rev.inspectedWithLoupe ? '●' : '○'}
                            </span>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                data-testid={`loupe-line-pass-${lt.id}`}
                                onClick={() => setFeedback(onRecordLoupeLineVerdict(lt.id, 'pass').message)}
                                className={`px-1.5 py-0.5 rounded border cursor-pointer ${rev.verdict === 'pass' ? 'border-emerald-400 bg-emerald-900 text-emerald-100' : 'border-stone-700 bg-stone-950 text-stone-300'}`}
                              >
                                PASS
                              </button>
                              <button
                                type="button"
                                onClick={() => setFeedback(onRecordLoupeLineVerdict(lt.id, 'rework').message)}
                                className={`px-1.5 py-0.5 rounded border cursor-pointer ${rev.verdict === 'rework' ? 'border-red-400 bg-red-900 text-red-100' : 'border-stone-700 bg-stone-950 text-stone-300'}`}
                              >
                                RWK
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              <FeedbackBanner fb={op05.magnifierInspection.feedback} testId="op05-mag-feedback" />
            </div>
          )}

          {/* STAGE 7: Summary & Launch LAB-05 */}
          {activeStage === 'stage_7_final_report' && (
            <div className="p-3 rounded border border-emerald-700/60 bg-stone-900/80 space-y-2.5 text-center">
              <div className="flex justify-center gap-3 text-[11px]">
                <span className="px-2 py-1 rounded border border-emerald-500/70 bg-emerald-950/70 text-emerald-200">
                  PASS: {op05.tolerancePassCount}
                </span>
                <span className="px-2 py-1 rounded border border-red-500/70 bg-red-950/70 text-red-200">
                  FAIL: {op05.toleranceFailCount}
                </span>
                <span className="px-2 py-1 rounded border border-stone-700 bg-stone-950 text-stone-300">
                  PENDING: {op05.tolerancePendingCount}
                </span>
              </div>
              <p className="text-stone-300">
                Open <strong className="text-emerald-300">Form LAB-05</strong> to review all 16 actual-vs-nominal measurement comparisons, verify each checklist row, and sign off.
              </p>
              <button
                type="button"
                onClick={onOpenReport}
                className="px-4 py-1.5 rounded border border-emerald-400 bg-emerald-500 text-stone-950 font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <ClipboardCheck className="w-4 h-4" />
                Open Final Report LAB-05
              </button>
            </div>
          )}

          {feedback && (
            <div data-testid="op05-action-feedback" className="px-2.5 py-1 rounded border border-amber-700/60 bg-amber-950/50 text-amber-200 text-[9.5px]">
              {feedback}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
