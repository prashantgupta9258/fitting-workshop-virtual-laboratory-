import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FastForward,
  ShieldCheck,
  Sparkles,
  Wrench,
  Eye,
  Footprints,
  Shirt,
  Flame,
  ClipboardCheck,
} from 'lucide-react';
import {
  GLOVES_SAFETY_NOTE,
  MANDATORY_SAFETY_PRECAUTIONS,
  SafetyCategory,
} from '../config/safetyPrecautionsConfig';

interface SafetyWalkthroughOverlayProps {
  isMobile: boolean;
  onStepChange: (stepId: string, stepIndex: number) => void;
  onVerifyStep: (stepId: string) => void;
  onComplete: () => void;
  onSkip: () => void;
}

function getCategoryMeta(cat: SafetyCategory): { label: string; color: string } {
  switch (cat) {
    case 'ppe':
      return { label: 'PPE GEAR', color: '#e5a918' };
    case 'workplace':
      return { label: 'WORKPLACE', color: '#38bdf8' };
    case 'tools':
      return { label: 'TOOL CHECK', color: '#34d399' };
    case 'emergency':
      return { label: 'EMERGENCY', color: '#f87171' };
  }
}

function getStepIcon(id: string) {
  switch (id) {
    case 'safety_goggles':
      return <Eye className="w-5 h-5" />;
    case 'safety_shoes':
      return <Footprints className="w-5 h-5" />;
    case 'safety_apron':
    case 'safety_hair_clothing':
      return <Shirt className="w-5 h-5" />;
    case 'safety_emergency_locations':
      return <Flame className="w-5 h-5" />;
    case 'safety_acknowledge_rules':
      return <ClipboardCheck className="w-5 h-5" />;
    case 'safety_inspect_tools':
    case 'safety_file_handles':
    case 'safety_clean_measuring_tools':
      return <Wrench className="w-5 h-5" />;
    default:
      return <ShieldCheck className="w-5 h-5" />;
  }
}

/**
 * Interactive 3D Safety Walkthrough HUD (manual step navigation only:
 * Prev, Next, Skip, or step dots — no auto-play or auto-advance).
 */
export const SafetyWalkthroughOverlay: React.FC<SafetyWalkthroughOverlayProps> = ({
  isMobile,
  onStepChange,
  onVerifyStep,
  onComplete,
  onSkip,
}) => {
  const total = MANDATORY_SAFETY_PRECAUTIONS.length;
  const [index, setIndex] = useState(0);

  const current = MANDATORY_SAFETY_PRECAUTIONS[Math.min(index, total - 1)];
  const cat = getCategoryMeta(current.category);

  // Move 3D camera & verify step whenever player navigates manually
  useEffect(() => {
    onStepChange(current.id, index);
    onVerifyStep(current.id);
  }, [index, current.id, onStepChange, onVerifyStep]);

  const handleNext = () => {
    if (index + 1 < total) setIndex(index + 1);
    else onComplete();
  };

  const handlePrev = () => {
    if (index > 0) setIndex(index - 1);
  };

  const overallPct = Math.round(((index + 1) / total) * 100);

  return (
    <div
      data-testid="safety-walkthrough-overlay"
      className="fixed inset-x-0 bottom-0 z-30 pointer-events-none flex flex-col items-center px-3 pb-14 sm:pb-16"
    >
      {/* Subtle Top Safety Briefing Pill */}
      <div
        className="pointer-events-auto mb-auto fixed top-3 left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border border-amber-500/50 text-[11px] font-mono text-amber-100 shadow-lg"
        style={{ backgroundColor: 'rgba(19, 17, 15, 0.9)' }}
      >
        <Sparkles className="w-3.5 h-3.5 text-[#e5a918]" />
        <span className="font-bold tracking-wider uppercase">
          SAFETY BRIEFING WALKTHROUGH
        </span>
        <span className="text-stone-400">·</span>
        <span className="text-[#e5a918] tabular-nums font-bold">
          {index + 1}/{total}
        </span>
      </div>

      {/* Main Slim Bottom-Center Manual Navigation Card */}
      <div
        className={`pointer-events-auto w-full rounded-lg border border-amber-500/55 shadow-2xl overflow-hidden text-amber-50 ${
          isMobile ? 'max-w-[540px]' : 'max-w-[660px]'
        }`}
        style={{ backgroundColor: 'rgba(19, 17, 15, 0.93)' }}
      >
        {/* Top Progress Strip */}
        <div className="h-1 w-full bg-stone-800">
          <div
            className="h-full transition-all duration-200"
            style={{ width: `${overallPct}%`, backgroundColor: cat.color }}
          />
        </div>

        <div className={isMobile ? 'p-3' : 'p-4'}>
          <div className="flex items-start gap-3">
            {/* Icon Badge */}
            <div
              className="w-11 h-11 rounded-md flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: `${cat.color}1c`,
                borderColor: `${cat.color}66`,
                color: cat.color,
              }}
            >
              {getStepIcon(current.id)}
            </div>

            {/* Step Copy */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="text-[10px] font-mono font-bold uppercase tracking-widest px-1.5 py-0.5 rounded"
                  style={{
                    backgroundColor: `${cat.color}24`,
                    color: cat.color,
                  }}
                >
                  {cat.label}
                </span>
                <span className="flex items-center gap-1 text-[10px] font-mono text-emerald-400 uppercase tracking-wider">
                  <CheckCircle2 className="w-3 h-3" />
                  Verified
                </span>
              </div>

              <h3 className="text-sm sm:text-base font-bold text-white leading-snug mt-1">
                {current.order}. {current.title}
              </h3>

              <p className="text-xs text-stone-200 mt-0.5 leading-relaxed">
                {current.shortExplanation}
              </p>

              <p className="text-[11px] text-amber-200/80 mt-1 italic">
                “{current.instructorWhy}”
              </p>

              {current.category === 'ppe' && !isMobile && (
                <div className="mt-2 flex items-start gap-1.5 text-[10.5px] text-sky-200/90 bg-sky-950/50 border border-sky-700/40 rounded px-2 py-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span>{GLOVES_SAFETY_NOTE}</span>
                </div>
              )}
            </div>
          </div>

          {/* Step Dots + Manual Controls Row (Prev, Next, Skip) */}
          <div className="mt-3 pt-2.5 border-t border-stone-800 flex items-center justify-between gap-2 flex-wrap">
            <div className="hidden sm:flex items-center gap-1">
              {MANDATORY_SAFETY_PRECAUTIONS.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  title={item.title}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    i === index
                      ? 'w-5 bg-[#e5a918]'
                      : i < index
                        ? 'w-1.5 bg-emerald-400'
                        : 'w-1.5 bg-stone-600'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={handlePrev}
                disabled={index === 0}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-mono border border-stone-700 bg-stone-900 hover:bg-stone-800 disabled:opacity-35 text-stone-200 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>

              <button
                type="button"
                onClick={handleNext}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-mono font-bold bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 cursor-pointer"
              >
                {index + 1 < total ? 'Next' : 'Start'}
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                data-testid="skip-safety-walkthrough-btn"
                onClick={onSkip}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-mono border border-amber-700/50 bg-[#1f1a15] hover:bg-[#2c251d] text-amber-200 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                Skip
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
