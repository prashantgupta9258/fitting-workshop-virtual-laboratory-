import React from 'react';
import { BookOpen, Gamepad2, Home, Play, RotateCcw, Settings, X } from 'lucide-react';
import { WORKBENCH_STATIONS } from '../config/workshopConfig';
import { WorkshopSettings } from '../types/workshop';

export type ActiveModalType = 'none' | 'pause' | 'instructions' | 'controls' | 'settings';

interface ModalsProps {
  activeModal: ActiveModalType;
  isPlayingOrPaused: boolean;
  settings: WorkshopSettings;
  onCloseModal: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
  onOpenModal: (modal: ActiveModalType) => void;
  onUpdateSettings: (partial: Partial<WorkshopSettings>) => void;
}

export const Modals: React.FC<ModalsProps> = ({
  activeModal,
  isPlayingOrPaused,
  settings,
  onCloseModal,
  onResume,
  onRestart,
  onReturnToTitle,
  onOpenModal,
  onUpdateSettings,
}) => {
  if (activeModal === 'none') return null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(9, 13, 19, 0.84)' }}
      role="dialog"
      aria-modal="true"
    >
      {activeModal === 'pause' && (
        <div className="w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-lg border border-amber-500/30 bg-[#1a1816] p-4 sm:p-6 text-amber-50 shadow-2xl">
          <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#e5a918]">
            Simulation Paused
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">Workshop Menu</h2>

          <div className="mt-4 sm:mt-6 flex flex-col gap-2">
            <button
              type="button"
              onClick={onResume}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded bg-[#e5a918] hover:bg-[#f0b929] text-slate-950 font-semibold text-sm cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Resume Practical
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('instructions')}
              className="flex items-center gap-2.5 py-2.5 px-4 rounded bg-[#1b2432] hover:bg-[#232f40] border border-slate-700 text-sm cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#e5a918]" />
              Workshop Instructions
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('controls')}
              className="flex items-center gap-2.5 py-2.5 px-4 rounded bg-[#1b2432] hover:bg-[#232f40] border border-slate-700 text-sm cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4 text-[#e5a918]" />
              Controls
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              className="flex items-center gap-2.5 py-2.5 px-4 rounded bg-[#1b2432] hover:bg-[#232f40] border border-slate-700 text-sm cursor-pointer"
            >
              <Settings className="w-4 h-4 text-[#e5a918]" />
              Settings
            </button>

            <div className="grid grid-cols-2 gap-2.5 mt-1">
              <button
                type="button"
                onClick={onRestart}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded bg-[#1b2432] hover:bg-[#232f40] border border-slate-700 text-xs font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Lab
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded bg-[#1b2432] hover:bg-[#2a1f24] border border-slate-700 text-xs font-medium cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {activeModal === 'instructions' && (
        <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border border-amber-500/30 bg-[#1a1816] p-4 sm:p-6 text-amber-50 shadow-2xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#e5a918]">
                Practical Guide
              </div>
              <h2 className="text-2xl font-bold text-white mt-0.5">
                Workshop Instructions
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close instructions"
              onClick={() => (isPlayingOrPaused ? onOpenModal('pause') : onCloseModal())}
              className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="mt-3 text-sm text-slate-300 leading-relaxed">
            Explore the connected Fitting Workshop hall and inspect each of the five
            engineering workstations. Each station houses dedicated metrology, marking,
            or layout instruments arranged in practical sequence:
          </p>

          <div className="mt-4 space-y-2.5">
            {WORKBENCH_STATIONS.map((st) => (
              <div
                key={st.id}
                className="p-3 rounded border border-slate-700/80 bg-[#17202d]"
              >
                <div className="text-xs font-mono text-[#e5a918]">
                  {st.boardHeading} · {st.boardSubheading}
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  Equipment: {st.reservedTools.join(' · ')}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => (isPlayingOrPaused ? onOpenModal('pause') : onCloseModal())}
              className="px-5 py-2 rounded bg-[#e5a918] text-slate-950 font-semibold text-sm cursor-pointer"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {activeModal === 'controls' && (
        <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-lg border border-amber-500/30 bg-[#1a1816] p-4 sm:p-6 text-amber-50 shadow-2xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#e5a918]">
                Input Reference
              </div>
              <h2 className="text-2xl font-bold text-white mt-0.5">
                PC &amp; Mobile Controls
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close controls"
              onClick={() => (isPlayingOrPaused ? onOpenModal('pause') : onCloseModal())}
              className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-4 grid sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded border border-slate-700/80 bg-[#17202d]">
              <div className="font-mono uppercase text-[#e5a918] mb-2">PC Controls</div>
              <ul className="space-y-1.5 text-slate-300">
                <li><strong className="text-white">W / A / S / D</strong> — Walk (<strong className="text-white">Shift</strong> faster)</li>
                <li><strong className="text-white">Mouse</strong> — Look (or rotate tool in inspection)</li>
                <li><strong className="text-white">E</strong> — Pick Up / Place / Inspect</li>
                <li><strong className="text-white">Left Click</strong> — Operate Vice, Drawer &amp; Mechanisms</li>
                <li><strong className="text-white">Right Click</strong> — Contextual Pick Up / Place</li>
                <li><strong className="text-white">I</strong> — Close 3D Tool Inspection</li>
                <li><strong className="text-white">L / R</strong> — Lock Screw / Rotate Tool 45°</li>
                <li><strong className="text-white">Wheel</strong> — Adjust Instrument / Zoom Inspection</li>
                <li><strong className="text-white">ESC</strong> — Exit Inspection / Pause</li>
              </ul>
            </div>

            <div className="p-3.5 rounded border border-slate-700/80 bg-[#17202d]">
              <div className="font-mono uppercase text-[#e5a918] mb-2">Mobile Controls</div>
              <ul className="space-y-1.5 text-slate-300">
                <li><strong className="text-white">Left Joystick</strong> — Walk</li>
                <li><strong className="text-white">Right Screen Drag</strong> — Look / Rotate Tool</li>
                <li><strong className="text-white">GRAB / INSPECT</strong> — Pick Up or Inspect</li>
                <li><strong className="text-white">OPERATE / + −</strong> — Adjust Vice, Jaw &amp; Caliper</li>
                <li><strong className="text-white">PICK UP / PLACE</strong> — Tool Handling</li>
                <li><strong className="text-white">LOCK / 45° / VIEW</strong> — Lock, Rotate &amp; Close-Up</li>
              </ul>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => (isPlayingOrPaused ? onOpenModal('pause') : onCloseModal())}
              className="px-5 py-2 rounded bg-[#e5a918] text-slate-950 font-semibold text-sm cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {activeModal === 'settings' && (
        <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-amber-500/30 bg-[#1a1816] p-4 sm:p-6 text-amber-50 shadow-2xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#e5a918]">
                Simulator Preferences
              </div>
              <h2 className="text-2xl font-bold text-white mt-0.5">Settings</h2>
            </div>
            <button
              type="button"
              aria-label="Close settings"
              onClick={() => (isPlayingOrPaused ? onOpenModal('pause') : onCloseModal())}
              className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-5 space-y-4 text-sm">
            <div>
              <label htmlFor="sens-range" className="flex justify-between text-xs text-slate-300 mb-1">
                <span>Look Sensitivity</span>
                <span className="font-mono tabular-nums">{settings.mouseSensitivity.toFixed(1)}×</span>
              </label>
              <input
                id="sens-range"
                type="range"
                min="0.4"
                max="2.2"
                step="0.1"
                value={settings.mouseSensitivity}
                onChange={(e) => onUpdateSettings({ mouseSensitivity: parseFloat(e.target.value) })}
                className="w-full accent-[#e5a918]"
              />
            </div>

            <div>
              <label htmlFor="height-range" className="flex justify-between text-xs text-slate-300 mb-1">
                <span>Camera Eye Height</span>
                <span className="font-mono tabular-nums">{settings.eyeHeight.toFixed(2)} m</span>
              </label>
              <input
                id="height-range"
                type="range"
                min="1.4"
                max="1.85"
                step="0.05"
                value={settings.eyeHeight}
                onChange={(e) => onUpdateSettings({ eyeHeight: parseFloat(e.target.value) })}
                className="w-full accent-[#e5a918]"
              />
            </div>

            <div>
              <label htmlFor="fov-range" className="flex justify-between text-xs text-slate-300 mb-1">
                <span>Field of View</span>
                <span className="font-mono tabular-nums">{settings.fov}°</span>
              </label>
              <input
                id="fov-range"
                type="range"
                min="55"
                max="85"
                step="1"
                value={settings.fov}
                onChange={(e) => onUpdateSettings({ fov: parseInt(e.target.value, 10) })}
                className="w-full accent-[#e5a918]"
              />
            </div>

            <label className="flex items-center justify-between pt-2 border-t border-slate-700/80 cursor-pointer">
              <span className="text-xs text-slate-200">Mute Workshop Audio</span>
              <input
                type="checkbox"
                checked={settings.audioMuted}
                onChange={(e) => onUpdateSettings({ audioMuted: e.target.checked })}
                className="w-4 h-4 accent-[#e5a918]"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-xs text-slate-200">Dynamic Shadows (GPU)</span>
              <input
                type="checkbox"
                checked={settings.shadowsEnabled}
                onChange={(e) => onUpdateSettings({ shadowsEnabled: e.target.checked })}
                className="w-4 h-4 accent-[#e5a918]"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-xs text-slate-200">On-Screen Mobile Touch Controls</span>
              <input
                type="checkbox"
                checked={settings.forceMobileControls}
                onChange={(e) => onUpdateSettings({ forceMobileControls: e.target.checked })}
                className="w-4 h-4 accent-[#e5a918]"
              />
            </label>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={() => (isPlayingOrPaused ? onOpenModal('pause') : onCloseModal())}
              className="px-5 py-2 rounded bg-[#e5a918] text-slate-950 font-semibold text-sm cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
