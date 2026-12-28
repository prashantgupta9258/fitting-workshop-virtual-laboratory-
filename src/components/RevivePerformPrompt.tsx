import React, { useEffect, useRef, useState } from 'react';

interface RevivePerformPromptProps {
  visible: boolean;
  screenX: number;
  screenY: number;
  holdDurationMs?: number;
  onComplete: () => void;
}

const RING_RADIUS = 24;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Game revive-style floating prompt positioned above the workshop man.
 * Hold E, mouse button, or touch for 1 second to fill the ring and trigger Operation.
 * Releasing early resets the ring immediately.
 */
export const RevivePerformPrompt: React.FC<RevivePerformPromptProps> = ({
  visible,
  screenX,
  screenY,
  holdDurationMs = 1000,
  onComplete,
}) => {
  const [progress, setProgress] = useState(0);
  const holdingRef = useRef(false);
  const startTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const stopAndReset = () => {
    holdingRef.current = false;
    startTimeRef.current = null;
    completedRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setProgress(0);
  };

  const startHold = () => {
    if (!visible || holdingRef.current || completedRef.current) return;
    holdingRef.current = true;
    startTimeRef.current = performance.now();

    const step = (now: number) => {
      if (!holdingRef.current || startTimeRef.current === null) return;
      const pct = Math.min(1, (now - startTimeRef.current) / holdDurationMs);
      setProgress(pct);
      if (pct >= 1) {
        completedRef.current = true;
        holdingRef.current = false;
        rafRef.current = null;
        if (document.pointerLockElement) document.exitPointerLock?.();
        onCompleteRef.current();
        setProgress(0);
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  // Reset if prompt hides while holding
  useEffect(() => {
    if (!visible) {
      stopAndReset();
    }
  }, [visible]);

  // Keyboard hold E support (capture phase so existing handlers stay untouched when prompt is shown)
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' && !e.repeat) {
        startHold();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyE') {
        stopAndReset();
      }
    };
    const onBlur = () => stopAndReset();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      stopAndReset();
    };
  }, [visible, holdDurationMs]);

  if (!visible) return null;

  const dashOffset = RING_CIRCUMFERENCE * (1 - progress);
  const clampedX = Math.max(72, Math.min(window.innerWidth - 72, screenX));
  const clampedY = Math.max(72, Math.min(window.innerHeight - 96, screenY));

  return (
    <div
      data-testid="revive-perform-prompt"
      className="fixed z-30 pointer-events-auto select-none -translate-x-1/2 -translate-y-full"
      style={{
        left: `${clampedX}px`,
        top: `${clampedY}px`,
      }}
    >
      <button
        type="button"
        data-testid="revive-perform-btn"
        aria-label="Hold to Perform Operation"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          startHold();
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          stopAndReset();
        }}
        onPointerLeave={stopAndReset}
        onPointerCancel={stopAndReset}
        onContextMenu={(e) => e.preventDefault()}
        className="flex flex-col items-center gap-1 bg-transparent border-0 cursor-pointer touch-none focus:outline-none"
      >
        <div className="relative w-14 h-14 flex items-center justify-center rounded-full shadow-2xl" style={{ backgroundColor: 'rgba(16, 14, 12, 0.86)' }}>
          <svg className="absolute inset-0 -rotate-90" width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
            <circle
              cx="28"
              cy="28"
              r={RING_RADIUS}
              fill="none"
              stroke="rgba(255, 255, 255, 0.22)"
              strokeWidth="4"
            />
            <circle
              cx="28"
              cy="28"
              r={RING_RADIUS}
              fill="none"
              stroke="#f0b929"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <span className="relative text-sm font-mono font-bold text-amber-50">
            E
          </span>
        </div>

        <span
          className="px-2.5 py-0.5 rounded-full border border-[#e5a918]/80 text-[11px] font-mono font-bold uppercase tracking-wider text-amber-50 shadow-lg"
          style={{ backgroundColor: 'rgba(16, 14, 12, 0.90)' }}
        >
          {progress > 0 ? `Perform ${Math.round(progress * 100)}%` : 'Perform'}
        </span>
      </button>
    </div>
  );
};
