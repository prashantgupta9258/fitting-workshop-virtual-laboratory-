import React, { useEffect } from 'react';
import { BookOpen, Gamepad2, LogOut, Play, Settings, ShieldCheck } from 'lucide-react';

interface TitleScreenProps {
  safetyCompleted: boolean;
  safetyProgressLabel: string;
  onStartPractical: () => void;
  onBlockedStart: () => void;
  onOpenInstructions: () => void;
  onOpenControls: () => void;
  onOpenSettings: () => void;
  onExit: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  safetyCompleted,
  onStartPractical,
  onOpenInstructions,
  onOpenControls,
  onOpenSettings,
  onExit,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        if (document.activeElement?.tagName === 'BUTTON') return;
        e.preventDefault();
        onStartPractical();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onStartPractical]);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between px-4 py-4 md:p-10 lg:p-12 overflow-hidden pointer-events-none"
      style={{
        background:
          'linear-gradient(90deg, rgba(16,14,12,0.90) 0%, rgba(18,16,13,0.60) 42%, rgba(18,16,13,0.12) 100%)',
      }}
    >
      {/* Clean Left-Aligned Title Lockup — keeps right side of sunlit 3D workshop open */}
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
              onStartPractical();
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
                'Safety Tour'
              )}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenInstructions}
              className="flex items-center justify-center gap-1.5 px-3 py-2 md:py-2.5 rounded bg-[#1d1915] hover:bg-[#29231d] text-amber-50 border border-amber-700/40 font-medium text-xs md:text-sm transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#e5a918]" />
              Instructions
            </button>

            <button
              type="button"
              onClick={onOpenControls}
              className="flex items-center justify-center gap-1.5 px-3 py-2 md:py-2.5 rounded bg-[#1d1915] hover:bg-[#29231d] text-amber-50 border border-amber-700/40 font-medium text-xs md:text-sm transition-colors cursor-pointer"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-[#e5a918]" />
              Controls
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center justify-center gap-1.5 px-3 py-2 md:py-2.5 rounded bg-[#1d1915] hover:bg-[#29231d] text-stone-200 border border-amber-700/40 font-medium text-xs md:text-sm transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-stone-400" />
              Settings
            </button>

            <button
              type="button"
              onClick={onExit}
              className="flex items-center justify-center gap-1.5 px-3 py-2 md:py-2.5 rounded bg-[#1d1915] hover:bg-[#2e1c1b] text-stone-300 hover:text-red-200 border border-amber-700/40 font-medium text-xs md:text-sm transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-stone-400" />
              Exit
            </button>
          </div>
        </nav>
      </div>

      {/* Bottom Safe-Margin Flat Control Hint Line */}
      <div className="mr-auto text-[11px] font-mono text-stone-300/90 tracking-wide truncate max-w-[80vw]">
        WASD Move &nbsp;·&nbsp; Mouse / Touch Look &nbsp;·&nbsp; E Inspect &nbsp;·&nbsp; LMB / RMB Tool Action &nbsp;·&nbsp; Esc Pause
      </div>
    </div>
  );
};
