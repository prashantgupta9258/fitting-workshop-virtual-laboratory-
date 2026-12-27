import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  ClipboardList,
  Compass,
  Hammer,
  Lock,
  Square,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { WorkpieceEdgeId } from '../config/operation01Config';
import { MarkingPoint } from '../config/operation03Config';
import {
  CentrePointId,
  OP04_EXERCISE_DRAWING,
  OP04_TOLERANCE_CONFIG,
  REQUIRED_ANGULAR_LINE,
  REQUIRED_CENTRE_POINTS,
  REQUIRED_CIRCULAR_FEATURES,
  REQUIRED_PERP_LINES,
} from '../config/operation04Config';
import { Op04Snapshot } from '../simulation/GeometricalLayoutState';
import { GuideStep, OperationStepGuide } from './OperationStepGuide';

interface LayoutPanelProps {
  op04: Op04Snapshot;
  expectedDatumEdge: WorkpieceEdgeId | null;
  isMobile: boolean;
  onConfirmDatumAndStability: (edge: WorkpieceEdgeId) => void;
  onSetTrySquare: (partial: { seatedAgainstDatum?: boolean; bladeAligned?: boolean; offsetXMm?: number }) => void;
  onBeginPerpStroke: (pt: MarkingPoint) => { started: boolean; reason?: string };
  onStepLiveStroke: (pt: MarkingPoint) => void;
  onFinishPerpStroke: (lineId: 'perp_line_1' | 'perp_line_2') => { accepted: boolean; message: string };
  onSetProtractor: (partial: { angleDeg?: number; locked?: boolean; seatedAgainstDatum?: boolean }) => void;
  onBeginAngularStroke: (pt: MarkingPoint) => { started: boolean; reason?: string };
  onFinishAngularStroke: () => { accepted: boolean; message: string };
  onSetDivider: (partial: { radiusMm?: number; pivotMm?: { xMm: number; yMm: number }; pivotPlaced?: boolean; activeFeatureId?: 'circle_1' | 'arc_1' }) => void;
  onBeginDividerSweep: (angleDeg: number) => { started: boolean; reason?: string };
  onStepDividerSweep: (angleDeg: number) => void;
  onFinishDividerSweep: () => { accepted: boolean; message: string };
  onSetPunchPosition: (params: { xMm?: number; yMm?: number; inContact?: boolean; tiltDeg?: number; selectedCentreId?: CentrePointId }) => void;
  onPerformHammerStrike: (params: { hammerVelocity: number; hitPunchHead: boolean }) => { valid: boolean; message: string };
  onEraseFeature: (id: string) => void;
  onOpenReport: () => void;
  onClose: () => void;
  onPlaceWorkpiece?: () => void;
  initialTab?: 'setup' | 'lines' | 'divider' | 'punch';
}

type LayoutTab = 'setup' | 'lines' | 'divider' | 'punch';

const EDGE_BTNS: Array<{ id: WorkpieceEdgeId; label: string }> = [
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
];

export const LayoutPanel: React.FC<LayoutPanelProps> = ({
  op04,
  expectedDatumEdge,
  isMobile,
  onConfirmDatumAndStability,
  onSetTrySquare,
  onBeginPerpStroke,
  onStepLiveStroke,
  onFinishPerpStroke,
  onSetProtractor,
  onBeginAngularStroke,
  onFinishAngularStroke,
  onSetDivider,
  onBeginDividerSweep,
  onStepDividerSweep,
  onFinishDividerSweep,
  onSetPunchPosition,
  onPerformHammerStrike,
  onEraseFeature,
  onOpenReport,
  onClose,
  onPlaceWorkpiece,
  initialTab,
}) => {
  const [tab, setTab] = useState<LayoutTab>(
    initialTab ??
      (op04.workpieceStability === 'verified'
        ? op04.geometricalLayoutComplete
          ? 'punch'
          : 'lines'
        : 'setup'),
  );
  const [lineMode, setLineMode] = useState<'perp_line_1' | 'perp_line_2' | 'angle_line_1'>('perp_line_1');
  const [drawingLine, setDrawingLine] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [strikeVelocity, setStrikeVelocity] = useState(0.76);
  const [hammerTargetOffset, setHammerTargetOffset] = useState(0); // 0 = dead-on punch head
  const [feedback, setFeedback] = useState<string | null>(null);
  const [hammerAnimating, setHammerAnimating] = useState(false);

  const linePadRef = useRef<HTMLDivElement | null>(null);
  const divPadRef = useRef<HTMLDivElement | null>(null);
  const punchPadRef = useRef<HTMLDivElement | null>(null);

  const getNorm = (el: HTMLDivElement | null, cx: number, cy: number): MarkingPoint => {
    if (!el) return { u: 0.5, v: 0.5 };
    const r = el.getBoundingClientRect();
    return {
      u: Math.max(0, Math.min(1, (cx - r.left) / Math.max(1, r.width))),
      v: Math.max(0, Math.min(1, (cy - r.top) / Math.max(1, r.height))),
    };
  };

  // --- Try Square & Bevel Protractor Stroke Handlers ---
  const handleLineStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNorm(linePadRef.current, e.clientX, e.clientY);
    const res =
      lineMode === 'angle_line_1'
        ? onBeginAngularStroke(pt)
        : onBeginPerpStroke(pt);
    if (!res.started) {
      setFeedback(res.reason ?? 'Tool setup incomplete.');
      return;
    }
    setFeedback(null);
    setDrawingLine(true);
  };

  const handleLineMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawingLine) return;
    onStepLiveStroke(getNorm(linePadRef.current, e.clientX, e.clientY));
  };

  const handleLineEnd = () => {
    if (!drawingLine) return;
    setDrawingLine(false);
    const res =
      lineMode === 'angle_line_1'
        ? onFinishAngularStroke()
        : onFinishPerpStroke(lineMode);
    setFeedback(res.message);
  };

  // --- Spring Divider Sweep Handlers ---
  const getDividerAngle = (cx: number, cy: number): number => {
    const pt = getNorm(divPadRef.current, cx, cy);
    const xMm = pt.u * 100;
    const yMm = pt.v * 60;
    return (Math.atan2(yMm - op04.dividerSettings.pivotMm.yMm, xMm - op04.dividerSettings.pivotMm.xMm) * 180) / Math.PI;
  };

  const handleDivStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const res = onBeginDividerSweep(getDividerAngle(e.clientX, e.clientY));
    if (!res.started) {
      setFeedback(res.reason ?? 'Place pivot on centre first.');
      return;
    }
    setFeedback(null);
    setSweeping(true);
  };

  const handleDivMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!sweeping) return;
    onStepDividerSweep(getDividerAngle(e.clientX, e.clientY));
  };

  const handleDivEnd = () => {
    if (!sweeping) return;
    setSweeping(false);
    const res = onFinishDividerSweep();
    setFeedback(res.message);
  };

  // --- Separate Centre Punch Alignment ---
  const handlePunchDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = getNorm(punchPadRef.current, e.clientX, e.clientY);
    onSetPunchPosition({
      xMm: Number((pt.u * 100).toFixed(1)),
      yMm: Number((pt.v * 60).toFixed(1)),
    });
  };

  // --- Separate Ball-Peen Hammer Strike ---
  const executeHammerStrike = () => {
    setHammerAnimating(true);
    window.setTimeout(() => setHammerAnimating(false), 180);
    const hitPunchHead = Math.abs(hammerTargetOffset) <= 0.35;
    const res = onPerformHammerStrike({
      hammerVelocity: strikeVelocity,
      hitPunchHead,
    });
    setFeedback(res.message);
  };

  const activeCircSpec =
    REQUIRED_CIRCULAR_FEATURES.find((f) => f.id === op04.dividerSettings.activeFeatureId) ??
    REQUIRED_CIRCULAR_FEATURES[0];

  const activeCentreSpec =
    REQUIRED_CENTRE_POINTS.find((c) => c.id === op04.centrePunchState.selectedCentreId) ??
    REQUIRED_CENTRE_POINTS[0];

  const perpTarget = REQUIRED_PERP_LINES.find((l) => l.id === lineMode);
  const angleEndMm = {
    xMm: REQUIRED_ANGULAR_LINE.origin.xMm + Math.cos((REQUIRED_ANGULAR_LINE.angleDeg * Math.PI) / 180) * REQUIRED_ANGULAR_LINE.lengthMm,
    yMm: REQUIRED_ANGULAR_LINE.origin.yMm - Math.sin((REQUIRED_ANGULAR_LINE.angleDeg * Math.PI) / 180) * REQUIRED_ANGULAR_LINE.lengthMm,
  };

  const wb04Ready =
    op04.transferredToWb04 &&
    op04.workpieceStability === 'verified' &&
    op04.datumAlignment.aligned;
  const targetEdge = expectedDatumEdge ?? 'front';

  const circOk =
    Math.abs(op04.dividerSettings.pivotMm.xMm - activeCircSpec.centre.xMm) <= 2.0 &&
    Math.abs(op04.dividerSettings.pivotMm.yMm - activeCircSpec.centre.yMm) <= 2.0;
  const radiusOk = Math.abs(op04.dividerSettings.radiusMm - activeCircSpec.radiusMm) <= 0.6;
  const circAllDone = op04.layoutAccuracy.circularDone >= op04.layoutAccuracy.circularTotal;

  const tipAligned = op04.centrePunchState.deviationMm <= OP04_TOLERANCE_CONFIG.punchAlignTolMm;
  const tiltOk = op04.centrePunchState.tiltDeg <= OP04_TOLERANCE_CONFIG.punchMinStableTiltDeg;
  const forceOk = strikeVelocity >= OP04_TOLERANCE_CONFIG.hammerMinStrikeVelocity;
  const aimOk = Math.abs(hammerTargetOffset) <= 0.35;
  const punchAllDone = op04.layoutAccuracy.punchDone >= op04.layoutAccuracy.punchTotal;

  let guideSteps: GuideStep[] = [];
  let doNowText = '';
  let guideAllDone = false;

  if (tab === 'divider') {
    guideSteps = [
      { number: 1, label: 'WB-04 Setup', done: wb04Ready, active: !wb04Ready },
      { number: 2, label: 'Pivot & Anchor', done: wb04Ready && circOk && op04.dividerSettings.pivotPlaced, active: wb04Ready && (!circOk || !op04.dividerSettings.pivotPlaced) },
      { number: 3, label: `Radius ${activeCircSpec.radiusMm} mm`, done: wb04Ready && radiusOk, active: wb04Ready && circOk && op04.dividerSettings.pivotPlaced && !radiusOk },
      { number: 4, label: 'Drag Circle / Arc', done: circAllDone, active: wb04Ready && circOk && op04.dividerSettings.pivotPlaced && radiusOk && !circAllDone },
    ];
    guideAllDone = circAllDone;
    doNowText = !op04.transferredToWb04
      ? 'Click "Place Workpiece on WB-04 Anvil" in the amber bar below.'
      : !wb04Ready
        ? `Click "Confirm Datum (${targetEdge.toUpperCase()})" in the amber bar below.`
        : circAllDone
          ? 'Both Circle R14 and Arc R10 scribed cleanly with the divider!'
          : !circOk
            ? `Click "Center (${activeCircSpec.centre.xMm}, ${activeCircSpec.centre.yMm})" to place the divider pivot.`
            : !op04.dividerSettings.pivotPlaced
              ? 'Check "Anchor fixed divider leg at pivot".'
              : !radiusOk
                ? `Set radius to ${activeCircSpec.radiusMm} mm (click "Set ${activeCircSpec.radiusMm} mm" button).`
                : `Drag smoothly around the yellow dashed ring (sweep ≥${activeCircSpec.minSweepDeg}°).`;
  } else if (tab === 'punch') {
    guideSteps = [
      { number: 1, label: 'WB-04 Setup', done: wb04Ready, active: !wb04Ready },
      { number: 2, label: 'Aim Tip on Ring', done: wb04Ready && tipAligned, active: wb04Ready && !tipAligned },
      { number: 3, label: 'Contact & Tilt ≤5°', done: wb04Ready && op04.centrePunchState.inContact && tiltOk, active: wb04Ready && tipAligned && (!op04.centrePunchState.inContact || !tiltOk) },
      { number: 4, label: 'Strike C1–C3', done: punchAllDone, active: wb04Ready && tipAligned && op04.centrePunchState.inContact && tiltOk && !punchAllDone },
    ];
    guideAllDone = punchAllDone;
    doNowText = !op04.transferredToWb04
      ? 'Click "Place Workpiece on WB-04 Anvil" in the amber bar below.'
      : !wb04Ready
        ? `Click "Confirm Datum (${targetEdge.toUpperCase()})" in the amber bar below.`
        : punchAllDone
          ? 'All 3 centre-punch indentations (C1, C2, C3) completed accurately!'
          : !tipAligned
            ? `Click inside the yellow ${activeCentreSpec.shortLabel.split(' ')[0]} ring (${activeCentreSpec.coord.xMm}, ${activeCentreSpec.coord.yMm}) on the blue pad.`
            : !op04.centrePunchState.inContact
              ? 'Check "Tip in contact" so the punch rests on the steel surface.'
              : !tiltOk
                ? `Lower Tilt slider to ≤ ${OP04_TOLERANCE_CONFIG.punchMinStableTiltDeg}° (vertical).`
                : !aimOk
                  ? 'Center the "Head Aim Offset" slider to 0.00 (CENTER).'
                  : !forceOk
                    ? `Increase Swing Velocity to ≥ ${OP04_TOLERANCE_CONFIG.hammerMinStrikeVelocity.toFixed(2)}.`
                    : `Press "STRIKE ${activeCentreSpec.shortLabel.split(' ')[0]}" to make a clean indentation!`;
  } else {
    guideSteps = [
      { number: 1, label: 'Place on Anvil', done: op04.transferredToWb04, active: !op04.transferredToWb04 },
      { number: 2, label: 'Confirm Datum', done: wb04Ready, active: op04.transferredToWb04 && !wb04Ready },
      { number: 3, label: 'Lines / Angles', done: op04.layoutAccuracy.perpDone >= 2, active: wb04Ready && op04.layoutAccuracy.perpDone < 2 },
      { number: 4, label: 'Divider & Punch', done: circAllDone && punchAllDone, active: wb04Ready && op04.layoutAccuracy.perpDone >= 2 && !(circAllDone && punchAllDone) },
    ];
    guideAllDone = op04.operation04Complete;
    doNowText = !op04.transferredToWb04
      ? 'Click "Place Workpiece on WB-04 Anvil" first.'
      : !wb04Ready
        ? `Click "${targetEdge.toUpperCase()}" to confirm the datum edge from Operation 01.`
        : op04.layoutAccuracy.perpDone < 2
          ? 'Use Tab 2 to seat Try Square and drag along X=22 and X=78 mm guides.'
          : !circAllDone
            ? 'Go to Tab 3 ("3. Divider") to scribe Circle R14 and Arc R10.'
            : !punchAllDone
              ? 'Go to Tab 4 ("4. Punch & Hammer") to punch C1, C2, and C3.'
              : 'Operation 04 Layout & Centre Punching Complete!';
  }

  return (
    <div
      data-testid="layout-panel"
      className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.78)' }}
    >
      <div
        className={`w-full ${isMobile ? 'max-w-[810px] max-h-[96vh]' : 'max-w-4xl max-h-[92vh]'} rounded-lg border border-amber-700/70 text-amber-50 flex flex-col overflow-hidden`}
        style={{ backgroundColor: 'rgba(20, 18, 15, 0.97)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-stone-800">
          <div className="min-w-0">
            <div className="text-[9px] font-mono uppercase tracking-widest text-[#e5a918]">
              Operation 04 · {OP04_EXERCISE_DRAWING.drawingCode}
            </div>
            <h2 className="text-xs sm:text-sm font-bold text-white truncate">
              Geometrical Layout &amp; Centre Punching Workbench
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenReport}
              data-testid="op04-open-report-btn"
              className="px-2 py-1 rounded border border-amber-700/70 bg-stone-900 text-[10px] font-mono text-amber-200 hover:border-amber-400 flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ClipboardList className="w-3 h-3 text-[#e5a918]" />
              DWG-04
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Layout Panel"
              data-testid="close-layout-panel"
              className="p-1 rounded border border-stone-700 text-stone-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Guided Stepper & Do Now Banner */}
        <OperationStepGuide
          testId="layout-step-guide"
          steps={guideSteps}
          doNowText={doNowText}
          allDone={guideAllDone}
        />

        {/* Inline WB-04 Setup Helper when prerequisites aren't complete */}
        {!wb04Ready && tab !== 'setup' && (
          <div className="px-3 py-1.5 border-b border-amber-600/70 bg-amber-950/50 flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] shrink-0">
            <span className="text-amber-100">
              {!op04.transferredToWb04
                ? 'Step 1 required: Place workpiece onto WB-04 Anvil Support first.'
                : `Step 2 required: Confirm Op 01 datum edge (${targetEdge.toUpperCase()}) on WB-04.`}
            </span>
            <div className="flex items-center gap-1.5">
              {!op04.transferredToWb04 && onPlaceWorkpiece && (
                <button
                  type="button"
                  data-testid="op04-inline-place-btn"
                  onClick={onPlaceWorkpiece}
                  className="px-2 py-1 rounded border border-[#e5a918] bg-[#e5a918] text-stone-950 font-bold cursor-pointer whitespace-nowrap"
                >
                  Place Workpiece on WB-04 Anvil
                </button>
              )}
              {op04.transferredToWb04 && (
                <button
                  type="button"
                  data-testid="op04-inline-datum-btn"
                  onClick={() => onConfirmDatumAndStability(targetEdge)}
                  className="px-2 py-1 rounded border border-emerald-400 bg-emerald-900/90 text-emerald-100 font-bold cursor-pointer whitespace-nowrap"
                >
                  Confirm Datum ({targetEdge.toUpperCase()})
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tab Bar */}
        <div className="flex items-center gap-1 px-3 py-1.5 border-b border-stone-800 bg-stone-950/60 overflow-x-auto">
          {(
            [
              { id: 'setup', label: '1. Setup', icon: Square },
              { id: 'lines', label: '2. Try Sq / Angle', icon: Compass },
              { id: 'divider', label: '3. Divider', icon: Circle },
              { id: 'punch', label: '4. Punch & Hammer', icon: Hammer },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-testid={`layout-tab-${id}`}
              onClick={() => setTab(id)}
              className={`px-2 py-1 rounded text-[10px] sm:text-xs font-mono flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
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
        <div className="flex-1 overflow-y-auto p-2.5 sm:p-3 space-y-2">
          {tab === 'setup' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[10px] sm:text-xs">
              <div className="p-2.5 rounded border border-stone-800 bg-stone-900/70 space-y-2">
                <div className="font-mono text-[10px] uppercase text-[#e5a918]">
                  WB-04 Anvil Placement &amp; Datum Confirmation
                </div>
                <div className="font-mono text-stone-300 space-y-1">
                  <div>
                    Workpiece on Anvil:{' '}
                    <strong className={op04.transferredToWb04 ? 'text-emerald-300' : 'text-amber-300'}>
                      {op04.transferredToWb04 ? 'PLACED' : 'NOT YET PLACED'}
                    </strong>
                  </div>
                  <div>
                    Stability Status:{' '}
                    <strong className={op04.workpieceStability === 'verified' ? 'text-emerald-300' : 'text-amber-300'}>
                      {op04.workpieceStability.toUpperCase()}
                    </strong>
                  </div>
                  <div>
                    Expected Op 01 Datum:{' '}
                    <strong className="text-[#e5a918]">{expectedDatumEdge?.toUpperCase() ?? 'FRONT'}</strong>
                  </div>
                </div>

                {!op04.transferredToWb04 && onPlaceWorkpiece && (
                  <button
                    type="button"
                    data-testid="op04-place-wp-btn"
                    onClick={onPlaceWorkpiece}
                    className="w-full py-1.5 rounded border border-[#e5a918] bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 font-mono font-bold text-[10px] cursor-pointer"
                  >
                    Place Workpiece on WB-04 Anvil
                  </button>
                )}

                <div className="grid grid-cols-4 gap-1 pt-1">
                  {EDGE_BTNS.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      data-testid={`op04-datum-${e.id}`}
                      onClick={() => onConfirmDatumAndStability(e.id)}
                      className={`py-1.5 rounded border font-mono text-[10px] cursor-pointer ${
                        op04.datumAlignment.aligned && op04.datumAlignment.edge === e.id
                          ? 'border-emerald-400 bg-emerald-950/80 text-emerald-200 font-semibold'
                          : 'border-stone-700 bg-stone-950 text-stone-300 hover:border-amber-400'
                      }`}
                    >
                      {e.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Compact DWG-04 Reference Thumbnail */}
              <div className="p-2.5 rounded border border-stone-800 bg-stone-900/70 space-y-1">
                <div className="font-mono text-[10px] uppercase text-sky-300">
                  Reference Drawing DWG-04 (100 × 60 mm)
                </div>
                <svg viewBox="0 0 100 60" className="w-full aspect-[100/60] max-h-[150px] rounded border border-sky-900 bg-[#172554]">
                  <line x1="22" y1="4" x2="22" y2="56" stroke="#f8fafc" strokeWidth="0.6" strokeDasharray="1.5 1" />
                  <line x1="78" y1="4" x2="78" y2="56" stroke="#f8fafc" strokeWidth="0.6" strokeDasharray="1.5 1" />
                  <line x1="2" y1="35" x2="98" y2="35" stroke="#93c5fd" strokeWidth="0.4" strokeDasharray="2 1" />
                  <line x1="56" y1="52" x2={angleEndMm.xMm} y2={angleEndMm.yMm} stroke="#fde047" strokeWidth="0.65" />
                  <circle cx="50" cy="30" r="14" fill="none" stroke="#f8fafc" strokeWidth="0.6" />
                  <path d="M 22 20 A 10 10 0 0 1 22 40" fill="none" stroke="#7dd3fc" strokeWidth="0.6" />
                  {REQUIRED_CENTRE_POINTS.map((c) => (
                    <g key={c.id}>
                      <circle cx={c.coord.xMm} cy={c.coord.yMm} r="1.4" fill="#f5b81e" />
                      <text x={c.coord.xMm + 2} y={c.coord.yMm - 2} fill="#fde68a" fontSize="3.4" fontFamily="monospace">
                        {c.shortLabel.split(' ')[0]}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </div>
          )}

          {tab === 'lines' && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-[10px] sm:text-xs">
              <div className="sm:col-span-5 space-y-2">
                <div className="flex flex-wrap gap-1 font-mono">
                  <button
                    type="button"
                    onClick={() => setLineMode('perp_line_1')}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      lineMode === 'perp_line_1' ? 'border-[#e5a918] bg-amber-950 text-amber-200' : 'border-stone-700 bg-stone-900 text-stone-300'
                    }`}
                  >
                    Perp X=22
                  </button>
                  <button
                    type="button"
                    onClick={() => setLineMode('perp_line_2')}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      lineMode === 'perp_line_2' ? 'border-[#e5a918] bg-amber-950 text-amber-200' : 'border-stone-700 bg-stone-900 text-stone-300'
                    }`}
                  >
                    Perp X=78
                  </button>
                  <button
                    type="button"
                    onClick={() => setLineMode('angle_line_1')}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      lineMode === 'angle_line_1' ? 'border-[#e5a918] bg-amber-950 text-amber-200' : 'border-stone-700 bg-stone-900 text-stone-300'
                    }`}
                  >
                    45° Angle
                  </button>
                </div>

                {lineMode !== 'angle_line_1' ? (
                  <div className="p-2 rounded border border-stone-800 bg-stone-900/75 space-y-1.5 font-mono">
                    <div className="text-[#e5a918]">Try Square Setup</div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={op04.trySquareState.seatedAgainstDatum}
                        onChange={(e) => onSetTrySquare({ seatedAgainstDatum: e.target.checked })}
                        className="accent-amber-400"
                      />
                      <span>Stock seated flush against datum</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={op04.trySquareState.bladeAligned}
                        onChange={(e) => onSetTrySquare({ bladeAligned: e.target.checked })}
                        className="accent-amber-400"
                      />
                      <span>90° blade aligned to target X</span>
                    </label>
                  </div>
                ) : (
                  <div className="p-2 rounded border border-stone-800 bg-stone-900/75 space-y-1.5 font-mono">
                    <div className="flex items-center justify-between">
                      <span className="text-[#e5a918]">Bevel Protractor ({op04.protractorSettings.angleDeg.toFixed(1)}°)</span>
                      <button
                        type="button"
                        onClick={() => onSetProtractor({ locked: !op04.protractorSettings.locked })}
                        className={`px-1.5 py-0.5 rounded border flex items-center gap-1 cursor-pointer ${
                          op04.protractorSettings.locked
                            ? 'border-amber-400 bg-amber-950 text-amber-200'
                            : 'border-stone-600 bg-stone-950 text-stone-300'
                        }`}
                      >
                        {op04.protractorSettings.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                        {op04.protractorSettings.locked ? 'LOCKED' : 'OPEN'}
                      </button>
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={op04.protractorSettings.seatedAgainstDatum}
                        onChange={(e) => onSetProtractor({ seatedAgainstDatum: e.target.checked })}
                        className="accent-amber-400"
                      />
                      <span>Base seated against datum edge</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={90}
                      step={0.5}
                      value={op04.protractorSettings.angleDeg}
                      onChange={(e) => onSetProtractor({ angleDeg: Number(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                    <div className="flex items-center justify-between gap-1 text-[9px]">
                      {[-5, -1, -0.5, 0.5, 1, 5].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => onSetProtractor({ angleDeg: op04.protractorSettings.angleDeg + d })}
                          className="px-1.5 py-0.5 rounded border border-stone-700 cursor-pointer"
                        >
                          {d > 0 ? `+${d}` : d}°
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onEraseFeature(lineMode)}
                  className="px-2 py-1 rounded border border-stone-700 text-stone-300 hover:text-amber-300 font-mono text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Clear Selected Line
                </button>
              </div>

              <div className="sm:col-span-7">
                <div
                  ref={linePadRef}
                  data-testid="layout-line-pad"
                  onPointerDown={handleLineStart}
                  onPointerMove={handleLineMove}
                  onPointerUp={handleLineEnd}
                  onPointerCancel={handleLineEnd}
                  className="relative w-full max-w-[325px] mx-auto aspect-[100/60] rounded border border-sky-700/70 overflow-hidden cursor-crosshair select-none touch-none"
                  style={{ backgroundColor: '#1e3a8a' }}
                >
                  <svg viewBox="0 0 100 60" className="w-full h-full block">
                    {lineMode !== 'angle_line_1' && perpTarget && (
                      <line
                        x1={perpTarget.xMm}
                        y1={perpTarget.yStartMm}
                        x2={perpTarget.xMm}
                        y2={perpTarget.yEndMm}
                        stroke="#f5b81e"
                        strokeWidth="0.55"
                        strokeDasharray="1.8 1.2"
                      />
                    )}
                    {lineMode === 'angle_line_1' && (
                      <line
                        x1={REQUIRED_ANGULAR_LINE.origin.xMm}
                        y1={REQUIRED_ANGULAR_LINE.origin.yMm}
                        x2={angleEndMm.xMm}
                        y2={angleEndMm.yMm}
                        stroke="#f5b81e"
                        strokeWidth="0.55"
                        strokeDasharray="1.8 1.2"
                      />
                    )}
                    {op04.perpendicularLines.map((p) => (
                      <polyline
                        key={p.id}
                        fill="none"
                        stroke={p.status === 'pass' ? '#f8fafc' : '#fca5a5'}
                        strokeWidth="0.65"
                        points={p.points.map((pt) => `${pt.u * 100},${pt.v * 60}`).join(' ')}
                      />
                    ))}
                    {op04.angularLines.map((a) => (
                      <polyline
                        key={a.id}
                        fill="none"
                        stroke={a.status === 'pass' ? '#e0f2fe' : '#fca5a5'}
                        strokeWidth="0.65"
                        points={a.points.map((pt) => `${pt.u * 100},${pt.v * 60}`).join(' ')}
                      />
                    ))}
                    {op04.liveStrokePath.length >= 2 && (
                      <polyline
                        fill="none"
                        stroke="#fde047"
                        strokeWidth="0.7"
                        points={op04.liveStrokePath.map((pt) => `${pt.u * 100},${pt.v * 60}`).join(' ')}
                      />
                    )}
                  </svg>
                  <div className="absolute bottom-1 left-2 text-[9px] font-mono text-amber-200 pointer-events-none">
                    Drag manually along the dashed guide line
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'divider' && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-[10px] sm:text-xs font-mono">
              <div className="sm:col-span-5 space-y-2">
                <div className="flex gap-1">
                  {REQUIRED_CIRCULAR_FEATURES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onSetDivider({ activeFeatureId: f.id })}
                      className={`flex-1 py-1 rounded border cursor-pointer ${
                        op04.dividerSettings.activeFeatureId === f.id
                          ? 'border-[#e5a918] bg-amber-950 text-amber-200 font-semibold'
                          : 'border-stone-700 bg-stone-900 text-stone-300'
                      }`}
                    >
                      {f.kind === 'circle' ? 'Circle R14' : 'Arc R10'}
                    </button>
                  ))}
                </div>

                <div className="p-2 rounded border border-stone-800 bg-stone-900/75 space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-sky-300">Radius</span>
                    <div className="flex items-center gap-1">
                      <span className="tabular-nums text-white">{op04.dividerSettings.radiusMm.toFixed(1)} mm</span>
                      <button
                        type="button"
                        data-testid="divider-set-radius-btn"
                        onClick={() => onSetDivider({ radiusMm: activeCircSpec.radiusMm })}
                        className="px-1.5 py-0.5 rounded border border-sky-500/70 bg-sky-950/70 text-sky-200 text-[8.5px] cursor-pointer"
                      >
                        Set {activeCircSpec.radiusMm} mm
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={40}
                    step={0.5}
                    value={op04.dividerSettings.radiusMm}
                    onChange={(e) => onSetDivider({ radiusMm: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />

                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <span className="text-[9px] text-stone-400">Pivot Target: ({activeCircSpec.centre.xMm}, {activeCircSpec.centre.yMm})</span>
                    <button
                      type="button"
                      data-testid="divider-snap-pivot-btn"
                      onClick={() => onSetDivider({ pivotMm: { ...activeCircSpec.centre } })}
                      className="px-1.5 py-0.5 rounded border border-amber-500/70 bg-amber-950/70 text-amber-200 text-[8.5px] cursor-pointer"
                    >
                      Center ({activeCircSpec.centre.xMm}, {activeCircSpec.centre.yMm})
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <label className="space-y-0.5">
                      <span className="text-stone-400 text-[9px]">Pivot X (mm)</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={op04.dividerSettings.pivotMm.xMm}
                        onChange={(e) =>
                          onSetDivider({ pivotMm: { xMm: Number(e.target.value), yMm: op04.dividerSettings.pivotMm.yMm } })
                        }
                        className="w-full px-1.5 py-0.5 rounded bg-stone-950 border border-stone-700 text-white"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-stone-400 text-[9px]">Pivot Y (mm)</span>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        step={0.5}
                        value={op04.dividerSettings.pivotMm.yMm}
                        onChange={(e) =>
                          onSetDivider({ pivotMm: { xMm: op04.dividerSettings.pivotMm.xMm, yMm: Number(e.target.value) } })
                        }
                        className="w-full px-1.5 py-0.5 rounded bg-stone-950 border border-stone-700 text-white"
                      />
                    </label>
                  </div>

                  <label className="flex items-center gap-2 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={op04.dividerSettings.pivotPlaced}
                      onChange={(e) => onSetDivider({ pivotPlaced: e.target.checked })}
                      className="accent-sky-400"
                    />
                    <span>Anchor fixed divider leg at pivot</span>
                  </label>
                  <div className="text-[10px] text-amber-200 tabular-nums">
                    Sweep: {Math.round(op04.dividerSettings.liveSweepDeg)}° (need ≥{activeCircSpec.minSweepDeg}°)
                  </div>
                </div>
              </div>

              <div className="sm:col-span-7">
                <div
                  ref={divPadRef}
                  data-testid="divider-sweep-pad"
                  onPointerDown={handleDivStart}
                  onPointerMove={handleDivMove}
                  onPointerUp={handleDivEnd}
                  onPointerCancel={handleDivEnd}
                  className="relative w-full max-w-[325px] mx-auto aspect-[100/60] rounded border border-sky-700/70 overflow-hidden cursor-crosshair select-none touch-none"
                  style={{ backgroundColor: '#1e3a8a' }}
                >
                  <svg viewBox="0 0 100 60" className="w-full h-full block">
                    <circle
                      cx={activeCircSpec.centre.xMm}
                      cy={activeCircSpec.centre.yMm}
                      r={activeCircSpec.radiusMm}
                      fill="none"
                      stroke="#f5b81e"
                      strokeWidth="0.45"
                      strokeDasharray="1.6 1.2"
                    />
                    <circle
                      cx={op04.dividerSettings.pivotMm.xMm}
                      cy={op04.dividerSettings.pivotMm.yMm}
                      r="1.3"
                      fill="#fde047"
                    />
                    {[...op04.circleGeometry, ...op04.arcGeometry].map((c) => (
                      <polyline
                        key={c.id}
                        fill="none"
                        stroke={c.status === 'pass' ? '#f8fafc' : '#fca5a5'}
                        strokeWidth="0.65"
                        points={c.points.map((pt) => `${pt.u * 100},${pt.v * 60}`).join(' ')}
                      />
                    ))}
                    {op04.liveStrokePath.length >= 2 && (
                      <polyline
                        fill="none"
                        stroke="#fde047"
                        strokeWidth="0.7"
                        points={op04.liveStrokePath.map((pt) => `${pt.u * 100},${pt.v * 60}`).join(' ')}
                      />
                    )}
                  </svg>
                  <div className="absolute bottom-1 left-2 text-[9px] text-amber-200 pointer-events-none">
                    Target centre ({activeCircSpec.centre.xMm}, {activeCircSpec.centre.yMm}) · Drag around pivot
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'punch' && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-[10px] sm:text-xs font-mono">
              {/* Left: SEPARATE Tool 1 — Centre Punch Alignment */}
              <div className="sm:col-span-7 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-[#e5a918] font-semibold">Tool A: 90° Centre Punch Alignment</span>
                  <div className="flex gap-1">
                    {REQUIRED_CENTRE_POINTS.map((c) => {
                      const done = op04.punchIndentations.some((p) => p.centreId === c.id && p.valid);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onSetPunchPosition({ selectedCentreId: c.id })}
                          className={`px-1.5 py-0.5 rounded border cursor-pointer ${
                            op04.centrePunchState.selectedCentreId === c.id
                              ? 'border-[#e5a918] bg-amber-950 text-amber-200 font-semibold'
                              : done
                                ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-200'
                                : 'border-stone-700 bg-stone-900 text-stone-300'
                          }`}
                        >
                          {done ? '✓ ' : ''}{c.shortLabel.split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  ref={punchPadRef}
                  data-testid="centre-punch-pad"
                  onPointerDown={handlePunchDrag}
                  onPointerMove={(e) => {
                    if (e.buttons === 1) handlePunchDrag(e);
                  }}
                  className="relative w-full max-w-[264px] mx-auto aspect-[100/60] rounded border border-stone-600 overflow-hidden cursor-crosshair select-none touch-none"
                  style={{ backgroundColor: '#1e3a8a' }}
                >
                  <svg viewBox="0 0 100 60" className="w-full h-full block">
                    {/* Layout reference crosshairs */}
                    <line x1="22" y1="0" x2="22" y2="60" stroke="#93c5fd" strokeWidth="0.35" opacity="0.55" />
                    <line x1="78" y1="0" x2="78" y2="60" stroke="#93c5fd" strokeWidth="0.35" opacity="0.55" />
                    <line x1="0" y1="35" x2="100" y2="35" stroke="#93c5fd" strokeWidth="0.35" opacity="0.55" />
                    <circle cx="50" cy="30" r="14" fill="none" stroke="#cbd5e1" strokeWidth="0.4" opacity="0.6" />
                    {REQUIRED_CENTRE_POINTS.map((c) => {
                      const active = c.id === activeCentreSpec.id;
                      const rec = op04.punchIndentations.find((p) => p.centreId === c.id && p.valid);
                      return (
                        <g key={c.id}>
                          <circle
                            cx={c.coord.xMm}
                            cy={c.coord.yMm}
                            r={active ? 2.5 : 1.7}
                            fill={rec ? '#10b981' : 'none'}
                            stroke={active ? '#fde047' : '#cbd5e1'}
                            strokeWidth="0.55"
                          />
                          <text x={c.coord.xMm + 2.8} y={c.coord.yMm - 2} fill="#fde68a" fontSize="3.3">
                            {c.shortLabel.split(' ')[0]}
                          </text>
                        </g>
                      );
                    })}
                    {/* Live punch tip crosshair */}
                    <circle
                      cx={op04.centrePunchState.tipCoordMm.xMm}
                      cy={op04.centrePunchState.tipCoordMm.yMm}
                      r="1.4"
                      fill={op04.centrePunchState.aligned ? '#22c55e' : '#ef4444'}
                    />
                  </svg>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <span className="tabular-nums text-stone-300">
                    Tip ({op04.centrePunchState.tipCoordMm.xMm.toFixed(1)}, {op04.centrePunchState.tipCoordMm.yMm.toFixed(1)}) · Δ{' '}
                    <strong className={op04.centrePunchState.deviationMm <= OP04_TOLERANCE_CONFIG.punchAlignTolMm ? 'text-emerald-300' : 'text-amber-300'}>
                      {op04.centrePunchState.deviationMm.toFixed(2)} mm
                    </strong>
                  </span>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={op04.centrePunchState.inContact}
                      onChange={(e) => onSetPunchPosition({ inContact: e.target.checked })}
                      className="accent-emerald-400"
                    />
                    <span>Tip in contact</span>
                  </label>
                </div>
                <div className="flex items-center gap-2 text-[10px]">
                  <span className="text-stone-400 whitespace-nowrap">Tilt: {op04.centrePunchState.tiltDeg.toFixed(1)}°</span>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    step={0.5}
                    value={op04.centrePunchState.tiltDeg}
                    onChange={(e) => onSetPunchPosition({ tiltDeg: Number(e.target.value) })}
                    className="flex-1 accent-amber-400"
                  />
                </div>
              </div>

              {/* Right: SEPARATE Tool 2 — Ball-Peen Hammer Strike */}
              <div className="sm:col-span-5 p-2.5 rounded border border-amber-700/60 bg-stone-900/85 space-y-2 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="text-[#e5a918] font-semibold">Tool B: Ball-Peen Hammer</div>
                  <p className="text-[9.5px] text-stone-300 leading-snug">
                    Separate from the punch. Set swing velocity ≥{OP04_TOLERANCE_CONFIG.hammerMinStrikeVelocity.toFixed(2)}, aim directly at the striking head, and execute each strike manually.
                  </p>

                  <label className="block space-y-0.5">
                    <div className="flex justify-between text-[10px]">
                      <span>Swing Velocity</span>
                      <span className={strikeVelocity >= OP04_TOLERANCE_CONFIG.hammerMinStrikeVelocity ? 'text-emerald-300' : 'text-amber-300'}>
                        {strikeVelocity.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={1.0}
                      step={0.05}
                      value={strikeVelocity}
                      onChange={(e) => setStrikeVelocity(Number(e.target.value))}
                      className="w-full accent-amber-400"
                    />
                  </label>

                  <label className="block space-y-0.5">
                    <div className="flex justify-between text-[10px]">
                      <span>Head Aim Offset</span>
                      <span className={Math.abs(hammerTargetOffset) <= 0.35 ? 'text-emerald-300' : 'text-rose-300'}>
                        {hammerTargetOffset === 0 ? 'CENTER' : `${hammerTargetOffset > 0 ? '+' : ''}${hammerTargetOffset.toFixed(2)}`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.05}
                      value={hammerTargetOffset}
                      onChange={(e) => setHammerTargetOffset(Number(e.target.value))}
                      className="w-full accent-sky-400"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-1 text-[8.5px] pt-0.5">
                    <span className={`px-1.5 py-0.5 rounded border ${tipAligned ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200' : 'border-stone-700 bg-stone-950 text-stone-400'}`}>
                      {tipAligned ? '✓' : '○'} Tip on {activeCentreSpec.shortLabel.split(' ')[0]}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded border ${op04.centrePunchState.inContact ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200' : 'border-stone-700 bg-stone-950 text-stone-400'}`}>
                      {op04.centrePunchState.inContact ? '✓' : '○'} Tip Contact
                    </span>
                    <span className={`px-1.5 py-0.5 rounded border ${tiltOk ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200' : 'border-stone-700 bg-stone-950 text-stone-400'}`}>
                      {tiltOk ? '✓' : '○'} Tilt ≤5°
                    </span>
                    <span className={`px-1.5 py-0.5 rounded border ${aimOk && forceOk ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200' : 'border-stone-700 bg-stone-950 text-stone-400'}`}>
                      {aimOk && forceOk ? '✓' : '○'} Hammer Ready
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <button
                    type="button"
                    data-testid="hammer-strike-btn"
                    onClick={executeHammerStrike}
                    className={`w-full py-2 rounded border border-[#e5a918] bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-transform ${
                      hammerAnimating ? 'scale-95' : ''
                    }`}
                  >
                    <Hammer className="w-3.5 h-3.5" />
                    STRIKE {activeCentreSpec.shortLabel.split(' ')[0]}
                  </button>
                  <div className="text-[9.5px] text-center text-stone-300 tabular-nums">
                    Valid Marks: {op04.layoutAccuracy.punchDone}/{op04.layoutAccuracy.punchTotal} · Strikes: {op04.hammerStrikeEvents.length}
                  </div>
                </div>
              </div>
            </div>
          )}

          {(feedback || op04.errorMessage) && (
            <div className="flex items-start gap-1.5 px-2.5 py-1.5 rounded border border-amber-700/60 bg-amber-950/50 text-[10px] font-mono text-amber-200">
              {op04.operation04Complete ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              )}
              <span>{feedback ?? op04.errorMessage}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
