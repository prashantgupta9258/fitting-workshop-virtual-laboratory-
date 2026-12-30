import React, { useEffect, useState } from 'react';
import { ArrowLeft, Gamepad2, Play, Settings, ShieldCheck } from 'lucide-react';
import { getTasksForStation } from '../config/autoTaskConfig';
import { WORKBENCH_STATIONS } from '../config/workshopConfig';
import { StationId } from '../types/workshop';

interface TitleScreenProps {
  safetyCompleted: boolean;
  safetyProgressLabel: string;
  onStartPractical: () => void;
  onStartWorkbench: (stationId: StationId) => void;
  onBlockedStart: () => void;
  onOpenInstructions: () => void;
  onOpenControls: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  safetyCompleted,
  onStartWorkbench,
  onOpenControls,
  onOpenSettings,
}) => {
  const [showWorkbenchPicker, setShowWorkbenchPicker] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (showWorkbenchPicker) {
        if (e.code === 'Escape') setShowWorkbenchPicker(false);
        return;
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        if (document.activeElement?.tagName === 'BUTTON') return;
        e.preventDefault();
        setShowWorkbenchPicker(true);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showWorkbenchPicker]);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between px-4 py-4 md:p-10 lg:p-12 overflow-hidden pointer-events-none"
      style={{
        background:
          'linear-gradient(90deg, rgba(16,14,12,0.90) 0%, rgba(18,16,13,0.60) 42%, rgba(18,16,13,0.16) 100%)',
      }}
    >
      {!showWorkbenchPicker ? (
        /* Clean Home Screen — Instructions & right-side cards removed */
        <div className="my-auto mr-auto max-w-[330px] sm:max-w-md lg:max-w-lg pointer-events-auto">
          <div className="mb-3 md:mb-5 flex items-center gap-3">
            <svg
              viewBox="0 0 64 64"
              className="w-10 h-10 md:w-13 md:h-13 shrink-0"
              aria-hidden="true"
            >
              <rect
                x="4"
                y="4"
                width="56"
                height="56"
                rx="6"
                fill="#1c1814"
                stroke="#e5a918"
                strokeWidth="2.5"
              />
              <path
                d="M18 16 H46 V23 H26 V48 H18 Z"
                fill="#e2e8f0"
                stroke="#0f172a"
                strokeWidth="1.5"
              />
              <path
                d="M32 23 H46 V31 H39 V44 L32 48 Z"
                fill="#e5a918"
                stroke="#0f172a"
                strokeWidth="1.5"
              />
              <line x1="22" y1="28" x2="22" y2="44" stroke="#1e293b" strokeWidth="2" />
              <circle cx="42" cy="19.5" r="2" fill="#0f172a" />
            </svg>

            <div>
              <div className="text-[10px] md:text-xs font-mono uppercase tracking-[0.2em] text-[#e5a918]">
                Mechanical Engineering Practical
              </div>
              <div className="text-[11px] md:text-xs font-mono text-amber-100/80 mt-0.5">
                Marking, Measuring &amp; Layout Techniques
              </div>
            </div>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-5xl font-bold tracking-tight text-amber-50 leading-[1.06]">
            FITTING WORKSHOP
            <span className="block text-[#e5a918] mt-0.5">VIRTUAL LABORATORY</span>
          </h1>

          <p className="hidden [@media(min-height:500px)]:block mt-3 text-xs sm:text-sm lg:text-base text-stone-300 leading-relaxed max-w-md">
            Explore a five-station industrial fitting workshop in first person. Inspect
            bench vices, precision metrology tools, surface marking plates, and layout setups.
          </p>

          <nav className="mt-4 md:mt-7 flex flex-col gap-2 max-w-xs sm:max-w-sm" aria-label="Main Menu">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                setShowWorkbenchPicker(true);
              }}
              className="flex items-center justify-between px-4 py-2.5 md:py-3.5 rounded font-bold text-xs md:text-sm tracking-wide bg-[#e5a918] hover:bg-[#f0b929] active:bg-[#d19710] text-stone-950 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Play className="w-4 h-4 fill-current" />
                START WORKSHOP
              </span>
              <span className="flex items-center gap-1 text-[10px] font-mono uppercase opacity-85">
                {safetyCompleted ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Enter
                  </>
                ) : (
                  'Select Bench'
                )}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenControls}
                className="flex items-center justify-center gap-1.5 px-3 py-2 md:py-2.5 rounded bg-[#1d1915] hover:bg-[#29231d] text-amber-50 border border-amber-700/40 font-medium text-xs md:text-sm transition-colors cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5 text-[#e5a918]" />
                Controls
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="flex items-center justify-center gap-1.5 px-3 py-2 md:py-2.5 rounded bg-[#1d1915] hover:bg-[#29231d] text-stone-200 border border-amber-700/40 font-medium text-xs md:text-sm transition-colors cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-stone-400" />
                Settings
              </button>
            </div>
          </nav>
        </div>
      ) : (
        /* Workbench Selection Screen — 2 Workbenches per Horizontal Row */
        <div
          data-testid="workbench-picker-overlay"
          className="my-auto mx-auto w-full max-w-3xl pointer-events-auto rounded-xl border border-amber-700/60 p-4 sm:p-6 shadow-2xl max-h-[84vh] overflow-y-auto"
          style={{ backgroundColor: 'rgba(18, 15, 12, 0.94)' }}
        >
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#e5a918]">
                Fitting Workshop
              </div>
              <h2 className="text-lg sm:text-2xl font-bold text-amber-50">
                Select a Workbench
              </h2>
            </div>

            <button
              type="button"
              data-testid="workbench-picker-back-btn"
              onClick={() => setShowWorkbenchPicker(false)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-stone-700 bg-stone-900 hover:border-amber-500/70 text-xs font-mono text-stone-200 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
          </div>

          <div
            data-testid="title-workbench-cards"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            {WORKBENCH_STATIONS.map((station) => {
              const taskCount = getTasksForStation(station.id).length;
              const shortName = station.title.replace(/^Workbench \d+\s*—\s*/, '');
              return (
                <div
                  key={station.id}
                  data-testid={`title-wb-card-${station.id}`}
                  className="flex flex-col justify-between gap-3 p-4 rounded-lg border border-amber-700/50 hover:border-[#f0b929] transition-colors bg-[#1d1915]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono uppercase tracking-wider text-[#e5a918] font-semibold">
                        {station.code}
                      </span>
                      <span className="text-[10.5px] font-mono text-stone-400">
                        {taskCount} tasks
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-amber-50 mt-1 leading-snug">
                      {shortName}
                    </h3>
                  </div>

                  <button
                    type="button"
                    data-testid={`title-wb-start-${station.id}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onStartWorkbench(station.id);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#e5a918] hover:bg-[#f0b929] active:bg-[#d19710] text-stone-950 text-xs font-mono font-bold uppercase tracking-wide cursor-pointer transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Perform Task
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Safe-Margin Flat Control Hint Line */}
      <div className="mr-auto text-[11px] font-mono text-stone-300/90 tracking-wide truncate max-w-[80vw]">
        WASD Move &nbsp;·&nbsp; Mouse / Touch Look &nbsp;·&nbsp; E Inspect &nbsp;·&nbsp; LMB / RMB Tool Action &nbsp;·&nbsp; Esc Pause
      </div>
    </div>
  );
};
