import React, { useRef, useState } from 'react';
import { Camera, Compass, Eye, Hand, Lock, Minus, PenTool, Plus, RotateCw, Ruler, Search, Unlock, Wrench } from 'lucide-react';
import { mapObjectIdToInstrument } from '../config/operation02Config';
import { mapObjectIdToMarkingTool } from '../config/operation03Config';
import { mapObjectIdToLayoutTool } from '../config/operation04Config';
import { mapObjectIdToInspectionTool } from '../config/operation05Config';
import { ActivePrompt } from '../types/workshop';

interface MobileControlsProps {
  activePrompt: ActivePrompt | null;
  heldObjectId: string | null;
  heldObjectName: string | null;
  heldHasMechanism: boolean;
  heldHasLock: boolean;
  heldIsLocked: boolean;
  isCloseInspecting: boolean;
  onMoveVector: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onInteract: () => void;
  onPrimary: () => void;
  onPrimaryHoldChange: (active: boolean) => void;
  onSecondary: () => void;
  onCloseInspect: () => void;
  onLockToggle: () => void;
  onRotate: () => void;
  onAdjust: (dir: number) => void;
  onMeasure: () => void;
  onMark: () => void;
  onLayout: () => void;
  onInspectWb: () => void;
  onToggleCam: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  activePrompt,
  heldObjectId,
  heldObjectName,
  heldHasMechanism,
  heldHasLock,
  heldIsLocked,
  isCloseInspecting,
  onMoveVector,
  onLookDelta,
  onInteract,
  onPrimary,
  onPrimaryHoldChange,
  onSecondary,
  onCloseInspect,
  onLockToggle,
  onRotate,
  onAdjust,
  onMeasure,
  onMark,
  onLayout,
  onInspectWb,
  onToggleCam,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const joyOrigin = useRef<{ x: number; y: number; maxR: number } | null>(null);
  const lookPrev = useRef<{ x: number; y: number } | null>(null);

  const showMechanism = Boolean(heldHasMechanism || activePrompt?.hasMechanism);
  const showLock = Boolean(heldHasLock || activePrompt?.hasLock);
  const isLocked = heldObjectName && heldHasLock ? heldIsLocked : Boolean(activePrompt?.isLocked);
  const heldInstrument = mapObjectIdToInstrument(heldObjectId);
  const heldMarkingTool = mapObjectIdToMarkingTool(heldObjectId);
  const heldLayoutTool = mapObjectIdToLayoutTool(heldObjectId);
  const heldInspectTool = mapObjectIdToInspectionTool(heldObjectId);
  const workToolLabel =
    heldObjectId === 'wb01_steel_brush' ||
    heldObjectId === 'wb01_cleaning_cloth' ||
    heldObjectId === 'wb03_cleaning_cloth'
      ? 'SCRUB'
      : heldObjectId === 'wb03_marking_medium'
        ? 'DYE'
        : heldObjectId === 'wb01_flat_file_bastard' || heldObjectId === 'wb01_flat_file_smooth'
          ? 'FILE'
          : null;

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(24, rect.width / 2 - 18);
    joyOrigin.current = { x: cx, y: cy, maxR };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (clientX: number, clientY: number) => {
    if (!joyOrigin.current) return;
    const { x: ox, y: oy, maxR } = joyOrigin.current;
    let dx = clientX - ox;
    let dy = clientY - oy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onMoveVector(dx / maxR, -dy / maxR);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    joyOrigin.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMoveVector(0, 0);
  };

  const handleLookStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPrev.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!lookPrev.current) return;
    const dx = e.clientX - lookPrev.current.x;
    const dy = e.clientY - lookPrev.current.y;
    lookPrev.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx * 1.6, dy * 1.6);
  };

  const handleLookEnd = () => {
    lookPrev.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-10 overflow-hidden pointer-events-none"
      data-testid="mobile-controls"
    >
      {/* Right-side Touch Look / Inspect Orbit Zone */}
      <div
        className="fixed top-14 bottom-24 left-[34%] right-0 pointer-events-auto touch-none"
        aria-label="Touch camera look area"
        onPointerDown={handleLookStart}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
      />

      {/* Bottom Safe-Area Bar: Joystick (left) + Compact Contextual Action Cluster (right) */}
      <div
        className="fixed inset-x-0 bottom-0 flex items-end justify-between gap-2 px-3 pb-2.5 sm:px-5 sm:pb-4 pointer-events-none"
        style={{
          paddingLeft: 'max(12px, env(safe-area-inset-left))',
          paddingRight: 'max(12px, env(safe-area-inset-right))',
          paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
        }}
      >
        {/* Left Virtual Movement Joystick */}
        <div
          className="w-24 h-24 md:w-28 md:h-28 shrink-0 rounded-full border-2 border-amber-400/55 flex items-center justify-center pointer-events-auto touch-none"
          style={{ backgroundColor: 'rgba(18, 16, 14, 0.62)' }}
          aria-label="Virtual movement joystick"
          data-testid="virtual-joystick"
          onPointerDown={handleJoyStart}
          onPointerMove={(e) => updateJoy(e.clientX, e.clientY)}
          onPointerUp={handleJoyEnd}
          onPointerCancel={handleJoyEnd}
        >
          <div
            className="w-9 h-9 md:w-11 md:h-11 rounded-full bg-[#e5a918] border-2 border-amber-100/90"
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          />
        </div>

        {/* Right Contextual Action Cluster (strictly capped inside viewport width) */}
        <div
          className="flex flex-col items-end gap-1.5 shrink-0 max-w-[60vw] pointer-events-auto"
          data-testid="mobile-action-cluster"
        >
          {/* Contextual Fine Mechanical / Inspection Row */}
          {(heldObjectName || showMechanism || showLock) && (
            <div className="flex flex-wrap justify-end items-center gap-1">
              {showMechanism && (
                <>
                  <button
                    type="button"
                    onClick={() => onAdjust(-1)}
                    aria-label="Decrease adjustment"
                    className="h-8 w-8 rounded border border-amber-500/50 text-amber-100 flex items-center justify-center active:scale-95 cursor-pointer"
                    style={{ backgroundColor: 'rgba(24, 21, 18, 0.90)' }}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdjust(1)}
                    aria-label="Increase adjustment"
                    className="h-8 w-8 rounded border border-amber-500/50 text-amber-100 flex items-center justify-center active:scale-95 cursor-pointer"
                    style={{ backgroundColor: 'rgba(24, 21, 18, 0.90)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              {showLock && (
                <button
                  type="button"
                  onClick={onLockToggle}
                  aria-label={isLocked ? 'Unlock mechanism' : 'Lock mechanism'}
                  className={`h-8 px-2 rounded border text-[10px] font-mono flex items-center gap-1 active:scale-95 cursor-pointer ${
                    isLocked
                      ? 'border-amber-400 text-amber-200 bg-amber-950/90'
                      : 'border-stone-500/60 text-stone-200 bg-[#181512]/90'
                  }`}
                >
                  {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  {isLocked ? 'LOCKED' : 'LOCK'}
                </button>
              )}

              {heldObjectName && (
                <>
                  <button
                    type="button"
                    onClick={onRotate}
                    aria-label="Rotate held tool"
                    className="h-8 px-2 rounded border border-stone-500/60 text-stone-200 text-[10px] font-mono flex items-center gap-1 active:scale-95 cursor-pointer"
                    style={{ backgroundColor: 'rgba(24, 21, 18, 0.90)' }}
                  >
                    <RotateCw className="w-3 h-3" />
                    45°
                  </button>
                  <button
                    type="button"
                    onClick={onCloseInspect}
                    aria-label={isCloseInspecting ? 'Exit close inspection' : 'Close 3D inspect'}
                    className={`h-8 px-2 rounded border text-[10px] font-mono flex items-center gap-1 active:scale-95 cursor-pointer ${
                      isCloseInspecting
                        ? 'border-sky-400 text-sky-100 bg-sky-950/90'
                        : 'border-sky-500/60 text-sky-200 bg-[#121c26]/90'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    {isCloseInspecting ? 'EXIT' : 'VIEW'}
                  </button>
                </>
              )}
            </div>
          )}

          {/* Core Action Row */}
          <div className="flex flex-wrap justify-end items-center gap-1.5">
            {workToolLabel && !isCloseInspecting && (
              <button
                type="button"
                aria-label={`Hold to ${workToolLabel.toLowerCase()} workpiece`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onPrimaryHoldChange(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onPrimaryHoldChange(false);
                }}
                onPointerCancel={() => onPrimaryHoldChange(false)}
                onPointerLeave={() => onPrimaryHoldChange(false)}
                className="h-9 md:h-10 px-2.5 md:px-3.5 rounded border border-sky-400/80 text-sky-100 text-[11px] font-mono font-semibold flex items-center gap-1 active:scale-95 touch-none cursor-pointer"
                style={{ backgroundColor: 'rgba(18, 36, 52, 0.92)' }}
              >
                <Wrench className="w-3.5 h-3.5 text-sky-300" />
                {workToolLabel}
              </button>
            )}

            {heldInstrument && !isCloseInspecting && (
              <button
                type="button"
                data-testid="mobile-measure-btn"
                onClick={onMeasure}
                aria-label="Open optical measurement scale"
                className="h-9 md:h-10 px-2.5 md:px-3.5 rounded border border-sky-400/80 text-sky-100 text-[11px] font-mono font-semibold flex items-center gap-1 active:scale-95 cursor-pointer"
                style={{ backgroundColor: 'rgba(18, 36, 52, 0.92)' }}
              >
                <Ruler className="w-3.5 h-3.5 text-sky-300" />
                MEASURE
              </button>
            )}

            {heldMarkingTool && heldMarkingTool !== 'cleaning_cloth' && !isCloseInspecting && (
              <button
                type="button"
                data-testid="mobile-mark-btn"
                onClick={onMark}
                aria-label="Open surface marking pad"
                className="h-9 md:h-10 px-2.5 md:px-3.5 rounded border border-amber-400/80 text-amber-100 text-[11px] font-mono font-semibold flex items-center gap-1 active:scale-95 cursor-pointer"
                style={{ backgroundColor: 'rgba(42, 30, 14, 0.92)' }}
              >
                <PenTool className="w-3.5 h-3.5 text-[#e5a918]" />
                MARK
              </button>
            )}

            {heldLayoutTool && !isCloseInspecting && (
              <button
                type="button"
                data-testid="mobile-layout-btn"
                onClick={onLayout}
                aria-label="Open geometrical layout pad"
                className="h-9 md:h-10 px-2.5 md:px-3.5 rounded border border-amber-400/80 text-amber-100 text-[11px] font-mono font-semibold flex items-center gap-1 active:scale-95 cursor-pointer"
                style={{ backgroundColor: 'rgba(42, 30, 14, 0.92)' }}
              >
                <Compass className="w-3.5 h-3.5 text-[#e5a918]" />
                LAYOUT
              </button>
            )}

            {heldInspectTool && !isCloseInspecting && (
              <>
                <button
                  type="button"
                  data-testid="mobile-inspect-wb-btn"
                  onClick={onInspectWb}
                  aria-label="Open WB-05 inspection workbench"
                  className="h-9 md:h-10 px-2.5 md:px-3.5 rounded border border-emerald-400/80 text-emerald-100 text-[11px] font-mono font-semibold flex items-center gap-1 active:scale-95 cursor-pointer"
                  style={{ backgroundColor: 'rgba(18, 46, 36, 0.92)' }}
                >
                  <Search className="w-3.5 h-3.5 text-emerald-300" />
                  CHK
                </button>
                <button
                  type="button"
                  data-testid="mobile-cam-btn"
                  onClick={onToggleCam}
                  aria-label="Toggle inspection zoom camera"
                  className="h-9 md:h-10 px-2 rounded border border-sky-400/80 text-sky-100 text-[11px] font-mono font-semibold flex items-center gap-1 active:scale-95 cursor-pointer"
                  style={{ backgroundColor: 'rgba(18, 36, 52, 0.92)' }}
                >
                  <Camera className="w-3.5 h-3.5 text-sky-300" />
                  Z
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onPrimary}
              aria-label="Primary tool action"
              className="h-9 md:h-10 px-2.5 md:px-3.5 rounded border border-amber-500/50 text-amber-50 text-[11px] font-mono font-semibold flex items-center gap-1 active:scale-95 cursor-pointer"
              style={{ backgroundColor: 'rgba(24, 21, 18, 0.90)' }}
            >
              <Wrench className="w-3.5 h-3.5 text-[#e5a918]" />
              OPERATE
            </button>

            {(activePrompt?.pickupEligible || activePrompt?.placementEligible || heldObjectName) && (
              <button
                type="button"
                onClick={onSecondary}
                aria-label={heldObjectName ? 'Place or return tool' : 'Pick up tool'}
                className="h-9 md:h-10 px-2.5 md:px-3.5 rounded border border-emerald-500/75 text-emerald-100 text-[11px] font-mono font-semibold flex items-center gap-1 active:scale-95 cursor-pointer"
                style={{ backgroundColor: 'rgba(18, 46, 36, 0.92)' }}
              >
                <Hand className="w-3.5 h-3.5 text-emerald-400" />
                {heldObjectName ? 'PLACE' : 'PICK UP'}
              </button>
            )}

            <button
              type="button"
              onClick={onInteract}
              disabled={!activePrompt && !isCloseInspecting}
              aria-label="Interact with targeted object"
              className={`h-10 md:h-11 px-3.5 md:px-4 rounded border font-semibold text-xs flex items-center gap-1.5 transition-opacity cursor-pointer ${
                activePrompt || isCloseInspecting
                  ? 'border-[#e5a918] text-slate-950 bg-[#e5a918] active:scale-95'
                  : 'border-amber-900/50 text-amber-100/60 bg-[#181512]/85 opacity-70'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {isCloseInspecting
                ? 'EXIT'
                : activePrompt?.pickupEligible && !heldObjectName
                  ? 'GRAB'
                  : 'INSPECT'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
