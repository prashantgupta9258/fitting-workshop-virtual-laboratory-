import React from 'react';
import { Camera, X } from 'lucide-react';

interface MultiCameraOverlayProps {
  visible: boolean;
  onClose: () => void;
  stationLabel?: string;
}

const VIEWS = [
  { id: 'top', label: 'TOP VIEW', sub: 'Overhead Contact' },
  { id: 'front', label: 'FRONT VIEW', sub: 'Grip & Operation' },
  { id: 'side', label: 'SIDE VIEW', sub: 'Tool Angle & Stroke' },
] as const;

/**
 * Crisp labeled frame overlays matching the 3 live WebGL scissor inspection viewports
 * rendered directly from the 3D scene in WorkshopScene.ts.
 */
export const MultiCameraOverlay: React.FC<MultiCameraOverlayProps> = ({
  visible,
  onClose,
  stationLabel,
}) => {
  if (!visible) return null;

  return (
    <div
      data-testid="multi-cam-overlay"
      className="fixed left-3 top-[76px] z-20 flex flex-col gap-2 pointer-events-none select-none"
      style={{ width: 321 }}
    >
      {VIEWS.map((v, idx) => (
        <div
          key={v.id}
          className="relative rounded border border-amber-500/75 shadow-lg overflow-hidden"
          style={{ width: 321, height: 183 }}
        >
          <div
            className="flex items-center justify-between px-2 py-0.5 text-[9.5px] font-mono"
            style={{ backgroundColor: 'rgba(17, 15, 13, 0.88)' }}
          >
            <span className="flex items-center gap-1 text-[#e5a918] font-bold tracking-wider">
              <Camera className="w-2.5 h-2.5" />
              {v.label}
              {idx === 0 && stationLabel && (
                <span className="ml-0.5 px-1 rounded bg-amber-500/20 text-amber-200 text-[8px] font-bold">
                  {stationLabel}
                </span>
              )}
            </span>
            <span className="text-stone-300 text-[8.5px]">{v.sub}</span>
            {idx === 0 && (
              <button
                type="button"
                onClick={onClose}
                title="Close 3-Cam View (C)"
                className="pointer-events-auto ml-1 text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          {/* Crosshair guide in center of inspection feed */}
          <div className="absolute inset-0 top-4 flex items-center justify-center opacity-35">
            <div className="w-4 h-px bg-amber-300" />
            <div className="absolute h-4 w-px bg-amber-300" />
          </div>
        </div>
      ))}
    </div>
  );
};
