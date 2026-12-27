import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Crosshair,
  Play,
  ShieldCheck,
  Square,
  Wrench,
  X,
} from 'lucide-react';
import { VirtualInstructorSnapshot } from '../simulation/VirtualInstructorState';

interface VirtualInstructorCardProps {
  instructor: VirtualInstructorSnapshot;
  isMobile: boolean;
  onStartDemo: () => void;
  onStopDemo: () => void;
  onGoToBench: () => void;
  onOpenSafety: () => void;
  onOpenReport: () => void;
  onClose: () => void;
}

export const VirtualInstructorCard: React.FC<VirtualInstructorCardProps> = ({
  instructor,
  isMobile,
  onStartDemo,
  onStopDemo,
  onGoToBench,
  onOpenSafety,
  onOpenReport,
  onClose,
}) => {
  const stage = instructor.currentStage;
  const isError =
    instructor.feedbackKind === 'mistake_tool' ||
    instructor.feedbackKind === 'mistake_target' ||
    instructor.feedbackKind === 'mistake_position';
  const isSuccess =
    instructor.feedbackKind === 'success' ||
    instructor.feedbackKind === 'stage_complete' ||
    instructor.allStagesDone;
  const isDemo = instructor.demoActive;

  const borderClass = isError
    ? 'border-red-500/85'
    : isDemo
      ? 'border-sky-400/85'
      : isSuccess
        ? 'border-emerald-500/80'
        : 'border-amber-600/75';

  const statusLabel = isError
    ? 'CORRECTION NEEDED'
    : isDemo
      ? '3D DEMO ACTIVE'
      : instructor.allStagesDone
        ? 'ALL STAGES COMPLETE'
        : isSuccess
          ? 'VALIDATED'
          : `STAGE ${stage.stageNumber}/${instructor.totalStages}`;

  const statusTextClass = isError
    ? 'text-red-300'
    : isDemo
      ? 'text-sky-300'
      : isSuccess
        ? 'text-emerald-300'
        : 'text-[#e5a918]';

  return (
    <div
      data-testid="virtual-instructor-coach"
      className={`fixed z-20 pointer-events-auto rounded border ${borderClass} text-amber-50 shadow-xl ${
        isMobile
          ? 'left-2 bottom-[106px] w-[256px] max-h-[184px] overflow-y-auto p-1.5'
          : 'left-4 top-[110px] w-[286px] p-2.5'
      }`}
      style={{ backgroundColor: 'rgba(18, 15, 13, 0.93)' }}
    >
      {/* Top Row: Stage Badge + Close */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {isError ? (
            <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
          ) : isSuccess ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <Wrench className="w-3.5 h-3.5 text-[#e5a918] shrink-0" />
          )}
          <span
            className={`text-[9.5px] font-mono uppercase tracking-wider font-semibold truncate ${statusTextClass}`}
          >
            {instructor.opCode} · {statusLabel}
          </span>
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Hide instructor guide"
          onClick={onClose}
          className="p-0.5 text-stone-400 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Stage Title & Primary Action */}
      <div className={`font-semibold text-white mt-1 leading-tight ${isMobile ? 'text-xs' : 'text-sm'}`}>
        {stage.title}
      </div>

      <p
        data-testid="coach-instruction-text"
        className={`mt-1 leading-snug ${isMobile ? 'text-[10px]' : 'text-[11px]'} ${
          isError ? 'text-red-200' : 'text-stone-200'
        }`}
      >
        {instructor.feedbackMessage}
      </p>

      {/* Required Tool & Target Area */}
      <div className="mt-2 pt-1.5 border-t border-stone-700/80 space-y-0.5 text-[10px] font-mono">
        <div className="flex items-center justify-between gap-2">
          <span className="text-stone-400 shrink-0">Tool:</span>
          <span className="text-amber-300 truncate">{stage.requiredToolLabel}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-stone-400 shrink-0">Target:</span>
          <span className="text-sky-300 truncate">{stage.targetAreaLabel}</span>
        </div>
      </div>

      {/* 4 Compact Actions — ZERO fake Next / Complete buttons */}
      <div className="mt-2.5 grid grid-cols-4 gap-1">
        <button
          type="button"
          tabIndex={-1}
          data-testid="coach-demo-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            if (isDemo) onStopDemo();
            else onStartDemo();
          }}
          className={`py-1.5 px-1 rounded border text-[9px] font-mono font-semibold flex items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap ${
            isDemo
              ? 'border-sky-400 bg-sky-900/90 text-sky-100'
              : 'border-sky-600/80 bg-sky-950/70 text-sky-200 hover:border-sky-300'
          }`}
        >
          {isDemo ? <Square className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
          <span>{isDemo ? 'STOP' : 'DEMO'}</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="coach-bench-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onGoToBench();
          }}
          className="py-1.5 px-1 rounded border border-amber-600/80 bg-amber-950/60 text-[9px] font-mono font-semibold text-amber-200 hover:border-amber-300 flex items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap"
        >
          <Crosshair className="w-2.5 h-2.5" />
          <span>BENCH</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="coach-safety-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenSafety();
          }}
          className={`py-1.5 px-1 rounded border text-[9px] font-mono font-semibold flex items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap ${
            instructor.safetyCleared
              ? 'border-emerald-600/80 bg-emerald-950/50 text-emerald-200'
              : 'border-amber-500/80 bg-stone-900 text-amber-300'
          }`}
        >
          <ShieldCheck className="w-2.5 h-2.5" />
          <span>{instructor.safetyCleared ? 'PPE OK' : 'SAFETY'}</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="coach-report-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenReport();
          }}
          className="py-1.5 px-1 rounded border border-stone-600 bg-stone-900 text-[9px] font-mono font-semibold text-stone-200 hover:border-amber-400 flex items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap"
        >
          <ClipboardList className="w-2.5 h-2.5" />
          <span>REPORT</span>
        </button>
      </div>
    </div>
  );
};
