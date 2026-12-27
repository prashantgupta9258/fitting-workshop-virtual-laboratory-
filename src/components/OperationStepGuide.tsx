import React from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

export interface GuideStep {
  number: number;
  label: string;
  done: boolean;
  active: boolean;
}

interface OperationStepGuideProps {
  steps: GuideStep[];
  doNowText: string;
  allDone?: boolean;
  testId?: string;
}

export const OperationStepGuide: React.FC<OperationStepGuideProps> = ({
  steps,
  doNowText,
  allDone = false,
  testId,
}) => {
  return (
    <div
      data-testid={testId}
      className="px-3 py-1.5 border-b border-stone-800 bg-[#1c1814] font-mono text-[9.5px] space-y-1.5 shrink-0"
    >
      <div className="flex flex-wrap items-center gap-1">
        {steps.map((step, idx) => (
          <React.Fragment key={step.number}>
            <div
              className={`px-1.5 py-0.5 rounded border inline-flex items-center gap-1 whitespace-nowrap ${
                step.done
                  ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-200'
                  : step.active
                    ? 'border-[#e5a918] bg-amber-950/90 text-[#fde68a] font-bold'
                    : 'border-stone-700/80 bg-stone-900/70 text-stone-400'
              }`}
            >
              {step.done ? (
                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
              ) : (
                <span className="inline-flex items-center justify-center w-3 h-3 rounded-full bg-black/40 text-[8px]">
                  {step.number}
                </span>
              )}
              <span>{step.label}</span>
            </div>
            {idx < steps.length - 1 && (
              <ArrowRight className="w-2.5 h-2.5 text-stone-600 shrink-0 hidden sm:inline" />
            )}
          </React.Fragment>
        ))}
      </div>
      <div
        className={`px-2 py-1 rounded border flex items-center gap-1.5 leading-snug ${
          allDone
            ? 'border-emerald-500/70 bg-emerald-950/50 text-emerald-200'
            : 'border-amber-500/70 bg-amber-950/50 text-amber-100'
        }`}
      >
        <span
          className={`px-1 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider shrink-0 ${
            allDone ? 'bg-emerald-600 text-stone-950' : 'bg-[#e5a918] text-stone-950'
          }`}
        >
          {allDone ? 'Complete' : 'Do Now'}
        </span>
        <span className="text-[9.5px]">{doNowText}</span>
      </div>
    </div>
  );
};
