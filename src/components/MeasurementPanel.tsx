import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Lock,
  Minus,
  Plus,
  RotateCw,
  Ruler,
  Unlock,
  X,
} from 'lucide-react';
import {
  decomposeMicrometerReading,
  decomposeVernierReading,
  FEATURE_LABELS,
  getTrueDimensionMm,
  INSTRUMENT_SPECS,
  MeasurementFeatureId,
  MeasurementInstrumentId,
} from '../config/operation02Config';
import { Op02Snapshot } from '../simulation/MeasurementPracticalState';

interface MeasurementPanelProps {
  instrument: MeasurementInstrumentId;
  displacementMm: number;
  locked: boolean;
  op02: Op02Snapshot;
  isMobile: boolean;
  onSetDisplacement: (nextMm: number) => void;
  onToggleLock: () => void;
  onSetRuleZeroOffset: (offsetMm: number) => void;
  onEngageRatchet: (feature: MeasurementFeatureId) => void;
  onToggleDepthAligned: () => void;
  onSubmitReading: (feature: MeasurementFeatureId, enteredMm: number) => {
    accepted: boolean;
    message: string;
  };
  onOpenRecordSheet: () => void;
  onClose: () => void;
}

const FEATURES_BY_INSTRUMENT: Record<MeasurementInstrumentId, MeasurementFeatureId[]> = {
  steel_rule: ['length', 'width', 'thickness'],
  vernier_caliper: ['length', 'width', 'thickness'],
  outside_micrometer: ['thickness'],
  inside_caliper: ['internal_slot'],
  depth_micrometer: ['pocket_depth'],
};

export const MeasurementPanel: React.FC<MeasurementPanelProps> = ({
  instrument,
  displacementMm,
  locked,
  op02,
  isMobile,
  onSetDisplacement,
  onToggleLock,
  onSetRuleZeroOffset,
  onEngageRatchet,
  onToggleDepthAligned,
  onSubmitReading,
  onOpenRecordSheet,
  onClose,
}) => {
  const spec = INSTRUMENT_SPECS[instrument];
  const features = FEATURES_BY_INSTRUMENT[instrument];
  const [selectedFeature, setSelectedFeature] = useState<MeasurementFeatureId>(features[0]);
  const [readingInput, setReadingInput] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    setSelectedFeature(FEATURES_BY_INSTRUMENT[instrument][0]);
    setReadingInput('');
    setFeedback(null);
  }, [instrument]);

  const trueMm = getTrueDimensionMm(selectedFeature);
  const contact =
    instrument === 'steel_rule'
      ? Math.abs(op02.ruleZeroOffsetMm) <= 0.5
        ? 'contact'
        : 'open'
      : instrument === 'inside_caliper'
        ? trueMm - displacementMm > spec.contactWindowMm
          ? 'open'
          : trueMm - displacementMm < -spec.overforceThresholdMm
            ? 'overforce'
            : 'contact'
        : instrument === 'depth_micrometer'
          ? trueMm - displacementMm > spec.contactWindowMm
            ? 'open'
            : trueMm - displacementMm < -spec.overforceThresholdMm
              ? 'overforce'
              : 'contact'
          : displacementMm - (trueMm + spec.zeroErrorMm) > spec.contactWindowMm
            ? 'open'
            : displacementMm - (trueMm + spec.zeroErrorMm) < -spec.overforceThresholdMm
              ? 'overforce'
              : 'contact';

  const vernierParts = decomposeVernierReading(displacementMm, 0.02);
  const microParts = decomposeMicrometerReading(displacementMm, 0.5, 0.01);

  const handleStep = (delta: number) => {
    const next = Math.max(spec.minMm, Math.min(spec.maxMm, displacementMm + delta));
    onSetDisplacement(Number(next.toFixed(2)));
    setFeedback(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(readingInput);
    const res = onSubmitReading(selectedFeature, val);
    setFeedback({ ok: res.accepted, msg: res.message });
    if (res.accepted) {
      setReadingInput('');
    }
  };

  const isFeatureDone = (f: MeasurementFeatureId) =>
    op02.records.some((r) => r.instrument === instrument && r.feature === f && r.status === 'pass');

  return (
    <div
      data-testid="measurement-panel"
      className={`fixed z-20 pointer-events-auto rounded-lg border border-amber-500/60 text-amber-50 shadow-2xl ${
        isMobile
          ? 'right-2 bottom-2 top-12 w-[390px] max-w-[92vw] overflow-y-auto p-2.5'
          : 'right-4 bottom-4 w-[440px] max-h-[82vh] overflow-y-auto p-4'
      }`}
      style={{ backgroundColor: 'rgba(18, 16, 14, 0.96)' }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-stone-700/80">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#e5a918]">
            <Ruler className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{spec.label}</span>
          </div>
          <div className="text-[10px] font-mono text-stone-400 mt-0.5 tabular-nums">
            LC: {spec.leastCountMm.toFixed(2)} mm
            {spec.zeroErrorMm !== 0 && (
              <span className="text-amber-300 ml-2">
                Zero Err: {spec.zeroErrorMm >= 0 ? '+' : ''}
                {spec.zeroErrorMm.toFixed(2)} mm
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={onOpenRecordSheet}
            title="Open Measurement Record Sheet (LAB-02)"
            className="px-2 py-1 rounded border border-stone-600 text-[10px] font-mono text-stone-200 hover:border-amber-400 flex items-center gap-1 cursor-pointer"
          >
            <ClipboardList className="w-3 h-3 text-[#e5a918]" />
            LAB-02
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close measurement panel"
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Feature Selector */}
      <div className="mt-2 flex flex-wrap gap-1">
        {features.map((f) => {
          const done = isFeatureDone(f);
          const active = selectedFeature === f;
          return (
            <button
              key={f}
              type="button"
              tabIndex={-1}
              onClick={() => {
                setSelectedFeature(f);
                setFeedback(null);
              }}
              className={`px-2 py-1 rounded text-[10px] font-mono border flex items-center gap-1 cursor-pointer ${
                active
                  ? 'border-[#e5a918] bg-amber-500/20 text-amber-100'
                  : done
                    ? 'border-emerald-600/70 bg-emerald-950/50 text-emerald-300'
                    : 'border-stone-700 bg-stone-900 text-stone-300'
              }`}
            >
              {done && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
              {FEATURE_LABELS[f]}
            </button>
          );
        })}
      </div>

      {/* Optical Scale Viewport — Derived Directly From Instrument Displacement */}
      <div className="mt-2.5 p-2 rounded border border-stone-700 bg-[#0f0e0c]">
        {/* Contact Status Row */}
        <div className="flex items-center justify-between text-[10px] font-mono mb-1.5">
          <span className="text-stone-400">
            {instrument === 'inside_caliper' || instrument === 'depth_micrometer'
              ? 'Specimen Feature'
              : 'Workpiece Contact'}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded tabular-nums ${
              contact === 'contact'
                ? 'bg-emerald-900/80 text-emerald-200 border border-emerald-500/60'
                : contact === 'overforce'
                  ? 'bg-red-950/90 text-red-200 border border-red-500/70'
                  : 'bg-stone-800 text-stone-300 border border-stone-600'
            }`}
          >
            {contact === 'contact'
              ? '✓ LIGHT CONTACT'
              : contact === 'overforce'
                ? '⚠ EXCESSIVE FORCE'
                : '○ OPEN / MISALIGNED'}
          </span>
        </div>

        {/* STEEL RULE SVG */}
        {instrument === 'steel_rule' && (
          <div>
            <svg viewBox="0 0 360 88" className="w-full h-auto block">
              {/* Workpiece edge bar (0..trueMm centered inside viewport) */}
              <rect x="28" y="44" width="290" height="30" rx="2" fill="#525a64" stroke="#9aa4b2" strokeWidth="1" />
              <text x="173" y="63" fill="#e2e8f0" fontSize="10" fontFamily="monospace" textAnchor="middle">
                Mild Steel Edge ({selectedFeature.toUpperCase()})
              </text>
              {/* Steel rule shifted by ruleZeroOffsetMm */}
              {(() => {
                const pxPerMm = 290 / Math.max(trueMm, 12);
                const zeroShiftPx = op02.ruleZeroOffsetMm * pxPerMm * 0.45;
                const ticks = [];
                const totalTicks = Math.min(Math.ceil(trueMm) + 4, 108);
                const step = totalTicks > 50 ? 2 : 1;
                for (let mm = 0; mm <= totalTicks; mm += step) {
                  const x = 28 + zeroShiftPx + (mm / trueMm) * 290;
                  if (x < 10 || x > 352) continue;
                  const isMajor = mm % 10 === 0;
                  const isMid = mm % 5 === 0 && !isMajor;
                  const h = isMajor ? 20 : isMid ? 14 : 9;
                  ticks.push(
                    <g key={mm}>
                      <line x1={x} y1={42} x2={x} y2={42 - h} stroke="#111" strokeWidth={isMajor ? 1.4 : 0.8} />
                      {isMajor && (
                        <text x={x} y={19} fontSize="8" fill="#111" fontFamily="monospace" textAnchor="middle">
                          {mm}
                        </text>
                      )}
                    </g>,
                  );
                }
                return (
                  <g>
                    <rect x={14 + zeroShiftPx} y="8" width="336" height="34" fill="#cfd6de" stroke="#64748b" strokeWidth="1" />
                    {ticks}
                    <line x1={28} y1="42" x2={28} y2="78" stroke="#e5a918" strokeWidth="1.5" strokeDasharray="3 2" />
                    <line x1={318} y1="42" x2={318} y2="78" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 2" />
                  </g>
                );
              })()}
            </svg>
            <div className="mt-2 flex items-center gap-2 text-[10px] font-mono">
              <span className="text-stone-400 whitespace-nowrap">Zero Offset:</span>
              <input
                type="range"
                min="-3"
                max="3"
                step="0.5"
                value={op02.ruleZeroOffsetMm}
                onChange={(e) => onSetRuleZeroOffset(parseFloat(e.target.value))}
                className="flex-1 accent-[#e5a918]"
              />
              <span className="tabular-nums text-amber-200 w-12 text-right">
                {op02.ruleZeroOffsetMm > 0 ? '+' : ''}
                {op02.ruleZeroOffsetMm.toFixed(1)} mm
              </span>
            </div>
          </div>
        )}

        {/* VERNIER CALIPER SVG (Main Scale + 50-div 0.02mm Vernier Scale) */}
        {instrument === 'vernier_caliper' && (
          <div>
            <svg viewBox="0 0 380 96" className="w-full h-auto block">
              <rect x="6" y="10" width="368" height="38" fill="#d5dce3" stroke="#64748b" strokeWidth="1" />
              {/* Main scale centered on integer mm under vernier zero */}
              {(() => {
                const startMm = Math.max(0, vernierParts.mainScaleMm - 6);
                const pxPerMm = 22;
                const originX = 36;
                const mainTicks = [];
                for (let mm = startMm; mm <= startMm + 16; mm++) {
                  const x = originX + (mm - startMm) * pxPerMm;
                  if (x > 370) break;
                  const isMajor = mm % 10 === 0;
                  const isMid = mm % 5 === 0 && !isMajor;
                  mainTicks.push(
                    <g key={mm}>
                      <line x1={x} y1={48} x2={x} y2={48 - (isMajor ? 22 : isMid ? 16 : 11)} stroke="#111" strokeWidth={isMajor ? 1.5 : 1} />
                      {(isMajor || isMid) && (
                        <text x={x} y={23} fontSize="8.5" fill="#111" fontFamily="monospace" textAnchor="middle">
                          {mm}
                        </text>
                      )}
                    </g>,
                  );
                }
                const vernierZeroX = originX + (displacementMm - startMm) * pxPerMm;
                const vernierTicks = [];
                for (let d = 0; d <= 50; d += 5) {
                  // 49 main divisions / 50 vernier divisions = 0.98 mm per div -> spaced visibly for optical clarity
                  const vx = vernierZeroX + d * 0.98 * 4.4;
                  if (vx > 372) break;
                  vernierTicks.push(
                    <g key={d}>
                      <line
                        x1={vx}
                        y1={50}
                        x2={vx}
                        y2={68}
                        stroke={d === vernierParts.coincidingDiv || Math.abs(d - vernierParts.coincidingDiv) < 2.5 ? '#e5a918' : '#0f172a'}
                        strokeWidth={d % 10 === 0 ? 1.4 : 0.9}
                      />
                      {d % 10 === 0 && (
                        <text x={vx} y={81} fontSize="8" fill="#0f172a" fontFamily="monospace" textAnchor="middle">
                          {d / 5}
                        </text>
                      )}
                    </g>,
                  );
                }
                return (
                  <g>
                    {mainTicks}
                    <rect x={vernierZeroX - 8} y="49" width="232" height="36" rx="2" fill="#b8c4d0" stroke="#475569" strokeWidth="1" />
                    <line x1={vernierZeroX} y1="48" x2={vernierZeroX} y2="62" stroke="#dc2626" strokeWidth="1.6" />
                    {vernierTicks}
                  </g>
                );
              })()}
            </svg>
            <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-stone-300 tabular-nums">
              <span>Main: <strong className="text-white">{vernierParts.mainScaleMm} mm</strong></span>
              <span>Vernier Div: <strong className="text-amber-300">{vernierParts.coincidingDiv} × 0.02</strong></span>
              <span>Slider: <strong className="text-sky-300">{vernierParts.totalMm.toFixed(2)} mm</strong></span>
            </div>
          </div>
        )}

        {/* OUTSIDE MICROMETER SVG (Sleeve 0.5 mm + Rotating Thimble 0.01 mm) */}
        {instrument === 'outside_micrometer' && (
          <div>
            <svg viewBox="0 0 360 92" className="w-full h-auto block">
              {/* Sleeve barrel */}
              <rect x="18" y="22" width="190" height="48" fill="#cfd6de" stroke="#64748b" strokeWidth="1" />
              <line x1="18" y1="46" x2="208" y2="46" stroke="#111" strokeWidth="1.3" />
              {(() => {
                const startMm = Math.max(0, microParts.sleeveMainMm - 5);
                const pxPerMm = 18;
                const marks = [];
                for (let mm = startMm; mm <= startMm + 10; mm++) {
                  const x = 32 + (mm - startMm) * pxPerMm;
                  if (x > 205) break;
                  const visible = mm <= displacementMm + 0.001;
                  if (!visible) continue;
                  marks.push(
                    <g key={mm}>
                      <line x1={x} y1={46} x2={x} y2={30} stroke="#111" strokeWidth={mm % 5 === 0 ? 1.5 : 1} />
                      {mm % 5 === 0 && (
                        <text x={x} y={28} fontSize="8" fill="#111" fontFamily="monospace" textAnchor="middle">
                          {mm}
                        </text>
                      )}
                      {mm + 0.5 <= displacementMm + 0.001 && (
                        <line x1={x + pxPerMm * 0.5} y1={46} x2={x + pxPerMm * 0.5} y2={58} stroke="#111" strokeWidth="1" />
                      )}
                    </g>,
                  );
                }
                const thimbleEdgeX = Math.min(212, Math.max(36, 32 + (displacementMm - startMm) * pxPerMm));
                const thTicks = [];
                for (let offset = -4; offset <= 4; offset++) {
                  const div = ((microParts.thimbleDiv + offset) % 50 + 50) % 50;
                  const y = 46 - offset * 8;
                  if (y < 14 || y > 78) continue;
                  thTicks.push(
                    <g key={offset}>
                      <line
                        x1={thimbleEdgeX}
                        y1={y}
                        x2={thimbleEdgeX + (div % 5 === 0 ? 18 : 11)}
                        y2={y}
                        stroke={offset === 0 ? '#d97706' : '#0f172a'}
                        strokeWidth={offset === 0 ? 1.6 : 0.9}
                      />
                      {div % 5 === 0 && (
                        <text x={thimbleEdgeX + 24} y={y + 3} fontSize="8.5" fill="#0f172a" fontFamily="monospace">
                          {div}
                        </text>
                      )}
                    </g>,
                  );
                }
                return (
                  <g>
                    {marks}
                    <polygon
                      points={`${thimbleEdgeX},12 ${thimbleEdgeX + 76},12 ${thimbleEdgeX + 76},80 ${thimbleEdgeX},80`}
                      fill="#b8c4d0"
                      stroke="#475569"
                      strokeWidth="1.2"
                    />
                    {thTicks}
                  </g>
                );
              })()}
            </svg>
            <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-stone-300 tabular-nums">
              <span>Sleeve: <strong className="text-white">{microParts.sleeveReadingMm.toFixed(2)} mm</strong></span>
              <span>Thimble: <strong className="text-amber-300">{microParts.thimbleDiv} × 0.01</strong></span>
              <span>Spindle: <strong className="text-sky-300">{microParts.totalMm.toFixed(2)} mm</strong></span>
            </div>
          </div>
        )}

        {/* INSIDE CALIPER SVG */}
        {instrument === 'inside_caliper' && (
          <div>
            <svg viewBox="0 0 360 88" className="w-full h-auto block">
              {/* Slotted calibration specimen walls (slot = 28.40 mm mapped to 140 px) */}
              <rect x="30" y="14" width="80" height="62" fill="#4f5761" stroke="#9aa4b2" />
              <rect x="250" y="14" width="80" height="62" fill="#4f5761" stroke="#9aa4b2" />
              <rect x="110" y="64" width="140" height="12" fill="#2c3138" />
              <text x="180" y="74" fontSize="8" fill="#cbd5e1" fontFamily="monospace" textAnchor="middle">
                Dedicated Slotted Specimen Opening
              </text>
              {/* Expanding caliper legs centered inside slot */}
              {(() => {
                const halfSpanPx = (displacementMm / 28.4) * 70;
                const leftX = 180 - halfSpanPx;
                const rightX = 180 + halfSpanPx;
                return (
                  <g>
                    <line x1={leftX} y1="42" x2={rightX} y2="42" stroke="#e5a918" strokeWidth="4" />
                    <circle cx={leftX} cy="42" r="4.5" fill="#fef3c7" stroke="#111" />
                    <circle cx={rightX} cy="42" r="4.5" fill="#fef3c7" stroke="#111" />
                    <line x1="180" y1="8" x2="180" y2="42" stroke="#cbd5e1" strokeWidth="5" />
                  </g>
                );
              })()}
            </svg>
            <div className="mt-1 text-center text-[10px] font-mono text-sky-300 tabular-nums">
              Current Gauge Span: <strong>{displacementMm.toFixed(1)} mm</strong>
            </div>
          </div>
        )}

        {/* DEPTH MICROMETER SVG */}
        {instrument === 'depth_micrometer' && (
          <div>
            <svg viewBox="0 0 360 92" className="w-full h-auto block">
              {/* Stepped blind pocket */}
              <rect x="40" y="34" width="85" height="50" fill="#4f5761" stroke="#9aa4b2" />
              <rect x="235" y="34" width="85" height="50" fill="#4f5761" stroke="#9aa4b2" />
              <rect x="125" y="70" width="110" height="14" fill="#2c3138" stroke="#64748b" />
              {/* Reference base bridge */}
              {(() => {
                const tiltY = op02.depthBaseAligned ? 0 : -6;
                const rodLenPx = (displacementMm / 14.6) * 36;
                return (
                  <g transform={`translate(0, ${tiltY})`}>
                    <rect x="92" y="24" width="176" height="10" fill="#d4dbe3" stroke="#334155" />
                    <rect x="171" y="6" width="18" height="20" fill="#b8c4d0" stroke="#334155" />
                    <line x1="180" y1="34" x2="180" y2={34 + rodLenPx} stroke="#e5a918" strokeWidth="4" />
                  </g>
                );
              })()}
              <text x="180" y="81" fontSize="8" fill="#cbd5e1" fontFamily="monospace" textAnchor="middle">
                Blind Pocket Bottom Datum
              </text>
            </svg>
            <div className="mt-1 flex items-center justify-between text-[10px] font-mono">
              <button
                type="button"
                tabIndex={-1}
                onClick={onToggleDepthAligned}
                className={`px-2 py-0.5 rounded border cursor-pointer ${
                  op02.depthBaseAligned
                    ? 'border-emerald-500 bg-emerald-950/80 text-emerald-200'
                    : 'border-amber-500 bg-stone-900 text-amber-200'
                }`}
              >
                {op02.depthBaseAligned ? '✓ Base Seated Flat' : 'Seat Base Flat'}
              </button>
              <span className="text-sky-300 tabular-nums">
                Rod Depth: <strong>{displacementMm.toFixed(2)} mm</strong>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Mechanical Adjustment Controls */}
      {instrument !== 'steel_rule' && (
        <div className="mt-2.5 space-y-1.5">
          <div className="grid grid-cols-6 gap-1 text-[10px] font-mono">
            <button
              type="button"
              tabIndex={-1}
              onClick={() => handleStep(-spec.coarseStepMm)}
              className="py-1 rounded border border-stone-700 bg-stone-900 hover:border-amber-500 text-stone-200 cursor-pointer"
            >
              −{spec.coarseStepMm}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => handleStep(-spec.mediumStepMm)}
              className="py-1 rounded border border-stone-700 bg-stone-900 hover:border-amber-500 text-stone-200 cursor-pointer"
            >
              −{spec.mediumStepMm}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => handleStep(-spec.fineStepMm)}
              className="py-1 rounded border border-stone-700 bg-stone-900 hover:border-amber-500 text-amber-200 flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-3 h-3" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => handleStep(spec.fineStepMm)}
              className="py-1 rounded border border-stone-700 bg-stone-900 hover:border-amber-500 text-amber-200 flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => handleStep(spec.mediumStepMm)}
              className="py-1 rounded border border-stone-700 bg-stone-900 hover:border-amber-500 text-stone-200 cursor-pointer"
            >
              +{spec.mediumStepMm}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => handleStep(spec.coarseStepMm)}
              className="py-1 rounded border border-stone-700 bg-stone-900 hover:border-amber-500 text-stone-200 cursor-pointer"
            >
              +{spec.coarseStepMm}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="range"
              min={spec.minMm}
              max={spec.maxMm}
              step={spec.fineStepMm}
              value={displacementMm}
              disabled={locked}
              onChange={(e) => {
                onSetDisplacement(parseFloat(e.target.value));
                setFeedback(null);
              }}
              className="flex-1 accent-[#e5a918]"
            />

            <button
              type="button"
              tabIndex={-1}
              onClick={onToggleLock}
              className={`px-2 py-1 rounded border text-[10px] font-mono flex items-center gap-1 cursor-pointer ${
                locked
                  ? 'border-amber-400 bg-amber-950/90 text-amber-200'
                  : 'border-stone-600 bg-stone-900 text-stone-300'
              }`}
            >
              {locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              {locked ? 'LOCKED' : 'LOCK'}
            </button>

            {instrument === 'outside_micrometer' && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="ratchet-stop-btn"
                onClick={() => onEngageRatchet(selectedFeature)}
                className={`px-2 py-1 rounded border text-[10px] font-mono flex items-center gap-1 cursor-pointer ${
                  op02.micrometerRatchetEngaged
                    ? 'border-emerald-400 bg-emerald-950/90 text-emerald-200'
                    : 'border-sky-400 bg-sky-950/80 text-sky-200'
                }`}
              >
                <RotateCw className="w-3 h-3" />
                {op02.micrometerRatchetEngaged ? 'RATCHET OK' : 'RATCHET'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Student Manual Reading Entry Form (NEVER auto-filled!) */}
      <form onSubmit={handleSubmit} className="mt-2.5 flex items-center gap-1.5">
        <input
          type="number"
          step="0.01"
          placeholder={`Observed ${selectedFeature.replace('_', ' ')} (mm)`}
          value={readingInput}
          onChange={(e) => setReadingInput(e.target.value)}
          data-testid="measurement-reading-input"
          className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-stone-900 border border-stone-600 focus:border-[#e5a918] outline-none text-xs font-mono text-white tabular-nums"
        />
        <button
          type="submit"
          data-testid="record-reading-btn"
          className="px-3 py-1.5 rounded bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 font-semibold text-xs whitespace-nowrap cursor-pointer"
        >
          Record
        </button>
      </form>

      {feedback && (
        <div
          data-testid="measurement-feedback"
          className={`mt-2 px-2 py-1.5 rounded border text-[10px] font-mono flex items-start gap-1.5 ${
            feedback.ok
              ? 'border-emerald-500/60 bg-emerald-950/70 text-emerald-200'
              : 'border-amber-500/70 bg-amber-950/60 text-amber-200'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}
    </div>
  );
};
