import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Target,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import { TEN_OPERATIONS, TenOperationId } from '../config/tenOperationsConfig';
import { createOperationToolRig } from '../engine/OperationToolProps';
import { WorkshopMan } from '../engine/WorkshopMan';
import { OPERATION_COMMON_MISTAKES, OperationQuiz } from './OperationQuiz';

export type OperationCameraView = '3d' | 'front' | 'top' | 'side' | 'full_man' | 'hands_closeup';
type WorkflowStage = 'briefing' | 'execute' | 'inspect' | 'complete';
type InfoTab = 'aim' | 'tools' | 'safety' | 'steps' | 'mistakes' | 'quiz';

interface OperationScreenProps {
  initialOperationId?: TenOperationId;
  onBackToLab: () => void;
}

const PROGRESS_KEY = 'fwvl_operation_progress_v1';

const VIEW_LABELS: Array<{ id: OperationCameraView; label: string }> = [
  { id: '3d', label: '3D' },
  { id: 'top', label: 'Top' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'hands_closeup', label: 'Close-up' },
  { id: 'full_man', label: 'Full man' },
];

const VIEW_SPHERICAL: Record<
  OperationCameraView,
  { yaw: number; pitch: number; dist: number; targetX: number; targetY: number; targetZ: number }
> = {
  '3d': { yaw: 0.72, pitch: 0.34, dist: 2.55, targetX: 0.08, targetY: 0.94, targetZ: 0 },
  front: { yaw: 0, pitch: 0.16, dist: 2.2, targetX: 0.12, targetY: 0.95, targetZ: 0 },
  top: { yaw: 0, pitch: 1.44, dist: 1.15, targetX: 0.18, targetY: 0.9, targetZ: -0.05 },
  side: { yaw: Math.PI / 2, pitch: 0.18, dist: 2.15, targetX: 0.12, targetY: 0.96, targetZ: 0 },
  full_man: { yaw: 0.55, pitch: 0.16, dist: 3.25, targetX: -0.25, targetY: 0.95, targetZ: 0.12 },
  hands_closeup: { yaw: 0.35, pitch: 0.54, dist: 0.85, targetX: 0.18, targetY: 0.92, targetZ: -0.03 },
};

const MARKING_INSTRUMENTS = [
  { name: 'Surface Plate', use: 'Ultra-flat datum reference plane.' },
  { name: 'Surface Gauge', use: 'Holds scriber for parallel & centre lines.' },
  { name: 'Height Gauge', use: 'Measures & scribes vertical heights.' },
  { name: 'Scriber', use: 'Sharp single-stroke layout lines.' },
  { name: 'Spring Divider', use: 'Sweeps exact circles and arcs.' },
  { name: 'Odd-Leg Caliper', use: 'Marks lines parallel to edges.' },
  { name: 'Centre Punch', use: 'Indents permanent guide marks.' },
];

const WP_CENTER_X = 0.18;
const WP_CENTER_Z = -0.05;
const WP_LENGTH = 0.24;
const WP_WIDTH = 0.14;
const WP_TOP_Y = 0.912;
const WP_DATUM_X = WP_CENTER_X - WP_LENGTH / 2;
const RULE_LENGTH = 0.34;
const RULE_ZERO_OFFSET = -RULE_LENGTH / 2 + 0.015;
const RULE_ALIGNED_CENTER_X = WP_DATUM_X - RULE_ZERO_OFFSET;
const MM_PER_METER = 100 / WP_LENGTH;

function loadCompletedLevels(): TenOperationId[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is TenOperationId =>
      typeof x === 'string' && TEN_OPERATIONS.some((op) => op.id === x),
    );
  } catch {
    return [];
  }
}

function saveCompletedLevels(ids: TenOperationId[]): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

function createProceduralWoodTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7c5636';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const tone = Math.round(Math.sin(y * 0.08) * 14 + Math.sin(y * 0.023) * 10);
    ctx.fillStyle = `rgb(${120 + tone}, ${82 + Math.round(tone * 0.65)}, ${50 + Math.round(tone * 0.45)})`;
    ctx.fillRect(0, y, 512, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function createProceduralBrushedSteelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#aeb9c6';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = 160 + Math.round(Math.sin(y * 1.9) * 12 + Math.cos(y * 0.7) * 8);
    ctx.fillStyle = `rgb(${v}, ${v + 5}, ${v + 12})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createProceduralCastIronBump(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 42;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 2800; i++) {
    const g = Math.floor(96 + rand() * 68);
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    ctx.fillRect(Math.floor(rand() * 128), Math.floor(rand() * 128), 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Focused Mission-Based 3D Operation Screen:
 * - Clean 3D viewport dominates the screen; technical controls stay hidden until Start Mission.
 * - Real 3D PBR tool meshes & physical behavior per operation (no abstract floating marker).
 * - Full 4-stage workflow: Briefing → Execute → Inspect → Complete.
 * - Sequential 10-level mission progression persisted safely in localStorage.
 * - Optional compact Guide drawer (Aim/Tools/Safety/Steps/Mistakes/Quiz) + Fine Tune slider.
 */
export const OperationScreen: React.FC<OperationScreenProps> = ({
  initialOperationId,
  onBackToLab,
}) => {
  const initialIdx = initialOperationId
    ? Math.max(0, TEN_OPERATIONS.findIndex((o) => o.id === initialOperationId))
    : 0;
  const [selectedIndex, setSelectedIndex] = useState(initialIdx);
  const [stage, setStage] = useState<WorkflowStage>('briefing');
  const [completedIds, setCompletedIds] = useState<TenOperationId[]>(() => loadCompletedLevels());
  const [unlockAll, setUnlockAll] = useState(Boolean(initialOperationId));

  const [activeView, setActiveView] = useState<OperationCameraView>('3d');
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isManual, setIsManual] = useState(false);
  const [manualOffsetMm, setManualOffsetMm] = useState(-14);
  const [showFineTune, setShowFineTune] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [activeTab, setActiveTab] = useState<InfoTab>('aim');
  const [inspectMessage, setInspectMessage] = useState<string | null>(null);
  const [selectedInstrumentIdx, setSelectedInstrumentIdx] = useState(0);
  const [instrumentAngleDeg, setInstrumentAngleDeg] = useState(20);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const camStateRef = useRef({ ...VIEW_SPHERICAL['3d'] });
  const targetCamRef = useRef({ ...VIEW_SPHERICAL['3d'] });

  const opIdRef = useRef<TenOperationId>(TEN_OPERATIONS[0].id);
  const progressRef = useRef(0);
  const playingRef = useRef(false);
  const isManualRef = useRef(false);
  const manualOffsetRef = useRef(-14);
  const instrumentIdxRef = useRef(0);
  const instrumentAngleRef = useRef(20);
  const setProgressFnRef = useRef(setProgress);
  const setPlayingFnRef = useRef(setIsPlaying);
  const setStageFnRef = useRef(setStage);

  const operation = TEN_OPERATIONS[selectedIndex];
  const isSteelRule = operation.id === 'steel_rule';
  const isMarkingInstruments = operation.id === 'marking_instruments';
  const isUnlocked = (idx: number) =>
    unlockAll || idx === 0 || completedIds.includes(TEN_OPERATIONS[idx - 1].id);
  const isCompleted = (id: TenOperationId) => completedIds.includes(id);

  opIdRef.current = operation.id;
  playingRef.current = isPlaying;
  isManualRef.current = isManual;
  manualOffsetRef.current = manualOffsetMm;
  instrumentIdxRef.current = selectedInstrumentIdx;
  instrumentAngleRef.current = instrumentAngleDeg;
  setProgressFnRef.current = setProgress;
  setPlayingFnRef.current = setIsPlaying;
  setStageFnRef.current = setStage;

  const applyViewPreset = (view: OperationCameraView) => {
    setActiveView(view);
    targetCamRef.current = { ...VIEW_SPHERICAL[view] };
  };

  const selectMission = (idx: number) => {
    if (!isUnlocked(idx)) return;
    setSelectedIndex(idx);
    setStage('briefing');
    setIsPlaying(false);
    setIsManual(false);
    setShowFineTune(false);
    setInspectMessage(null);
    progressRef.current = 0;
    setProgress(0);
    setManualOffsetMm(-14);
    applyViewPreset(TEN_OPERATIONS[idx].id === 'surface_marking' ? 'top' : '3d');
  };

  const handleStartMission = () => {
    setStage('execute');
    setInspectMessage(null);
    progressRef.current = 0;
    setProgress(0);
    applyViewPreset(isSteelRule ? 'hands_closeup' : '3d');
    if (!isMarkingInstruments) {
      setIsPlaying(true);
    }
  };

  const handleInspectVerify = () => {
    if (isSteelRule && isManual && Math.abs(manualOffsetMm) > 1.5) {
      setInspectMessage(
        `Zero offset ${manualOffsetMm > 0 ? '+' : ''}${manualOffsetMm.toFixed(1)} mm — align the amber 0 mark flush with the left edge first!`,
      );
      return;
    }
    setInspectMessage('PASS: Tool alignment & workpiece finish verified within tolerance!');
    setStage('complete');
    setIsPlaying(false);
    setCompletedIds((prev) => {
      if (prev.includes(operation.id)) return prev;
      const next = [...prev, operation.id];
      saveCompletedLevels(next);
      return next;
    });
  };

  const handleNextMission = () => {
    if (selectedIndex < TEN_OPERATIONS.length - 1) {
      selectMission(selectedIndex + 1);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setIsManual(false);
    setInspectMessage(null);
    progressRef.current = 0;
    setProgress(0);
    setManualOffsetMm(-14);
    setStage('execute');
    applyViewPreset('3d');
  };

  // Dedicated PBR Three.js 3D viewport with REAL tool rig
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x191715);
    scene.fog = new THREE.FogExp2(0x191715, 0.085);

    const w = Math.max(host.clientWidth, 1);
    const h = Math.max(host.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(46, w / h, 0.05, 40);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    scene.add(new THREE.HemisphereLight(0xfffbeb, 0x334155, 0.85));
    const dir = new THREE.DirectionalLight(0xfff6e5, 1.85);
    dir.position.set(2.8, 4.6, 2.6);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.bias = -0.0005;
    dir.shadow.radius = 3;
    scene.add(dir);
    const rim = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rim.position.set(-3.0, 2.4, -2.5);
    scene.add(rim);

    const woodTex = createProceduralWoodTexture();
    const steelTex = createProceduralBrushedSteelTexture();
    const castIronBump = createProceduralCastIronBump();

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshStandardMaterial({ color: 0x262320, roughness: 0.92 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const grid = new THREE.GridHelper(10, 20, 0x44403c, 0x302d2a);
    grid.position.y = 0.002;
    scene.add(grid);

    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.07, 0.86),
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.68, metalness: 0.04, envMapIntensity: 0.45 }),
    );
    tableTop.position.set(0.18, 0.845, 0);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    scene.add(tableTop);

    const legMat = new THREE.MeshStandardMaterial({ color: 0x7a1f1f, roughness: 0.48, metalness: 0.45 });
    const legGeo = new THREE.BoxGeometry(0.06, 0.81, 0.06);
    for (const lx of [-0.6, 0.96]) {
      for (const lz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(lx, 0.405, lz);
        leg.castShadow = true;
        scene.add(leg);
      }
    }

    const castIronMat = new THREE.MeshStandardMaterial({
      color: 0x233042,
      bumpMap: castIronBump,
      bumpScale: 0.004,
      roughness: 0.56,
      metalness: 0.72,
      envMapIntensity: 1.0,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      map: steelTex,
      color: 0xd8e0ea,
      roughness: 0.24,
      metalness: 0.92,
      envMapIntensity: 1.35,
    });

    const viceBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.18), castIronMat);
    viceBase.position.set(-0.24, 0.905, 0.14);
    viceBase.castShadow = true;
    const jawF = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.036), castIronMat);
    jawF.position.set(-0.24, 0.955, 0.08);
    const jawM = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.036), castIronMat);
    jawM.position.set(-0.24, 0.955, 0.2);
    scene.add(viceBase, jawF, jawM);

    const workpiece = new THREE.Mesh(new THREE.BoxGeometry(WP_LENGTH, 0.032, WP_WIDTH), steelMat);
    workpiece.position.set(WP_CENTER_X, WP_TOP_Y - 0.016, WP_CENTER_Z);
    workpiece.castShadow = true;
    workpiece.receiveShadow = true;
    scene.add(workpiece);

    // Amber datum edge strip
    const datumStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.034, WP_WIDTH + 0.004),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    datumStrip.position.set(WP_DATUM_X, WP_TOP_Y - 0.015, WP_CENTER_Z);
    scene.add(datumStrip);

    const toolRig = createOperationToolRig(
      {
        wpCenterX: WP_CENTER_X,
        wpCenterZ: WP_CENTER_Z,
        wpLength: WP_LENGTH,
        wpWidth: WP_WIDTH,
        wpTopY: WP_TOP_Y,
        wpDatumX: WP_DATUM_X,
        ruleLength: RULE_LENGTH,
        ruleAlignedCenterX: RULE_ALIGNED_CENTER_X,
        mmPerMeter: MM_PER_METER,
      },
      steelMat,
      castIronMat,
    );
    scene.add(toolRig.group);

    const man = new WorkshopMan({ x: -0.72, y: 0, z: 0.42 }, Math.PI * 0.42);
    scene.add(man.group);

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetCamRef.current.yaw -= dx * 0.008;
      targetCamRef.current.pitch = Math.max(0.08, Math.min(1.5, targetCamRef.current.pitch + dy * 0.007));
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      renderer.domElement.releasePointerCapture?.(e.pointerId);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetCamRef.current.dist = Math.max(0.65, Math.min(5.2, targetCamRef.current.dist + e.deltaY * 0.002));
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      const nw = Math.max(host.clientWidth, 1);
      const nh = Math.max(host.clientHeight, 1);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    resizeObserver.observe(host);

    let rafId = 0;
    let lastNow = performance.now();
    let lastEmit = 0;
    const lookTarget = new THREE.Vector3();

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      man.update(dt);

      if (playingRef.current) {
        progressRef.current = Math.min(1, progressRef.current + dt / 5.5);
        if (progressRef.current >= 1) {
          playingRef.current = false;
          setPlayingFnRef.current(false);
          setStageFnRef.current('inspect');
        }
        if (now - lastEmit > 80) {
          lastEmit = now;
          setProgressFnRef.current(Number(progressRef.current.toFixed(3)));
        }
      }

      toolRig.update(
        opIdRef.current,
        progressRef.current,
        dt,
        manualOffsetRef.current,
        isManualRef.current,
        instrumentIdxRef.current,
        instrumentAngleRef.current,
      );

      const c = camStateRef.current;
      const t = targetCamRef.current;
      const damp = 1 - Math.exp(-8 * dt);
      c.yaw += (t.yaw - c.yaw) * damp;
      c.pitch += (t.pitch - c.pitch) * damp;
      c.dist += (t.dist - c.dist) * damp;
      c.targetX += (t.targetX - c.targetX) * damp;
      c.targetY += (t.targetY - c.targetY) * damp;
      c.targetZ += (t.targetZ - c.targetZ) * damp;

      lookTarget.set(c.targetX, c.targetY, c.targetZ);
      const horiz = Math.cos(c.pitch) * c.dist;
      camera.position.set(
        c.targetX + Math.sin(c.yaw) * horiz,
        c.targetY + Math.sin(c.pitch) * c.dist,
        c.targetZ + Math.cos(c.yaw) * horiz,
      );
      camera.lookAt(lookTarget);
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      toolRig.dispose();
      woodTex.dispose();
      steelTex.dispose();
      castIronBump.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, []);

  const commonMistakes = OPERATION_COMMON_MISTAKES[operation.id] ?? [];

  return (
    <div
      data-testid="operation-screen"
      className="fixed inset-0 z-40 flex flex-col bg-[#12100e] text-amber-50 overflow-hidden"
    >
      {/* Clean Minimal Top Header */}
      <header className="flex items-center justify-between gap-2 px-3 py-2 border-b border-amber-900/40 bg-[#171411] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            data-testid="back-to-lab-btn"
            onClick={onBackToLab}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 font-mono font-bold text-xs uppercase cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Lab
          </button>
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-widest text-[#e5a918]">
              Level {String(operation.number).padStart(2, '0')} · {completedIds.length}/10 Done
            </div>
            <h1 className="text-sm sm:text-base font-bold text-white truncate">
              {operation.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setUnlockAll((v) => !v)}
            className="hidden sm:inline-flex px-2 py-1 rounded border border-stone-700 bg-stone-900 text-[10px] font-mono text-stone-300 hover:border-amber-500/70 cursor-pointer"
          >
            {unlockAll ? 'Lock Mode' : 'Unlock All'}
          </button>
          <button
            type="button"
            data-testid="toggle-guide-btn"
            onClick={() => setShowGuide((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-mono cursor-pointer ${
              showGuide
                ? 'border-[#e5a918] bg-amber-950 text-amber-200'
                : 'border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-500/60'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Guide
          </button>
        </div>
      </header>

      {/* Main Workspace: Compact Level Rail | Huge 3D Viewport | Optional Collapsible Guide */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden relative">
        {/* LEFT: Mission / Level Selector */}
        <aside className="lg:w-[215px] shrink-0 border-b lg:border-b-0 lg:border-r border-amber-900/35 bg-[#15120f] overflow-x-auto lg:overflow-y-auto flex lg:flex-col gap-1 p-2">
          {TEN_OPERATIONS.map((op, idx) => {
            const active = idx === selectedIndex;
            const done = isCompleted(op.id);
            const unlocked = isUnlocked(idx);
            return (
              <button
                key={op.id}
                type="button"
                disabled={!unlocked}
                data-testid={`op-item-${op.id}`}
                onClick={() => selectMission(idx)}
                className={`text-left px-2.5 py-2 rounded border text-xs shrink-0 lg:shrink lg:w-full flex items-center justify-between gap-2 transition-colors ${
                  active
                    ? 'border-[#e5a918] bg-amber-950/80 text-amber-100 font-semibold cursor-pointer'
                    : unlocked
                      ? 'border-stone-800 bg-stone-900/60 text-stone-200 hover:border-amber-700/60 cursor-pointer'
                      : 'border-stone-900 bg-stone-950/60 text-stone-600 cursor-not-allowed'
                }`}
              >
                <span className="truncate">
                  <span className="font-mono text-[10px] text-[#e5a918] mr-1.5">
                    {String(op.number).padStart(2, '0')}
                  </span>
                  {op.title}
                </span>
                {done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : !unlocked ? (
                  <Lock className="w-3 h-3 text-stone-600 shrink-0" />
                ) : null}
              </button>
            );
          })}
        </aside>

        {/* CENTRE: Huge Clean 3D Viewport */}
        <main className="flex-1 min-h-[260px] relative overflow-hidden">
          <div
            ref={canvasHostRef}
            data-testid="operation-3d-viewport"
            className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
          />

          {/* Compact Stage Pill (top-left) */}
          <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-amber-700/60 bg-[#15120f]/85 text-[10px] font-mono uppercase tracking-wider">
            <span className={stage === 'briefing' ? 'text-[#e5a918] font-bold' : 'text-stone-400'}>1. Brief</span>
            <span className="text-stone-600">→</span>
            <span className={stage === 'execute' ? 'text-[#e5a918] font-bold' : 'text-stone-400'}>2. Execute</span>
            <span className="text-stone-600">→</span>
            <span className={stage === 'inspect' ? 'text-[#e5a918] font-bold' : 'text-stone-400'}>3. Inspect</span>
            <span className="text-stone-600">→</span>
            <span className={stage === 'complete' ? 'text-emerald-400 font-bold' : 'text-stone-400'}>4. Done</span>
          </div>

          {/* PRE-START: Clean Mission Briefing Card (NO technical sliders visible before start!) */}
          {stage === 'briefing' && (
            <div className="absolute inset-x-0 bottom-5 flex justify-center px-4 pointer-events-none">
              <div className="pointer-events-auto max-w-md w-full rounded-xl border border-amber-600/70 bg-[#161310]/94 p-4 shadow-2xl text-center space-y-2.5">
                <div className="text-[10px] font-mono uppercase tracking-widest text-[#e5a918]">
                  Mission {String(operation.number).padStart(2, '0')}
                </div>
                <p className="text-xs sm:text-sm text-stone-200 leading-snug">{operation.aim}</p>
                <button
                  type="button"
                  data-testid="start-mission-btn"
                  onClick={handleStartMission}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 font-mono font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Start Mission
                </button>
              </div>
            </div>
          )}

          {/* EXECUTE / INSPECT: Focused Minimal Action Bar */}
          {(stage === 'execute' || stage === 'inspect') && (
            <div className="absolute inset-x-3 bottom-3 flex flex-col gap-2 pointer-events-none">
              {/* Marking Instruments 3D Tool Switcher */}
              {isMarkingInstruments && (
                <div className="pointer-events-auto mx-auto max-w-xl w-full rounded-lg border border-amber-700/60 bg-[#15120f]/92 p-2.5 space-y-1.5">
                  <div className="flex flex-wrap gap-1 justify-center">
                    {MARKING_INSTRUMENTS.map((tool, i) => (
                      <button
                        key={tool.name}
                        type="button"
                        onClick={() => setSelectedInstrumentIdx(i)}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                          i === selectedInstrumentIdx
                            ? 'border-[#e5a918] bg-amber-950 text-amber-200 font-bold'
                            : 'border-stone-700 bg-stone-900 text-stone-300'
                        }`}
                      >
                        {tool.name}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-3 text-[11px]">
                    <span className="text-stone-200 truncate">{MARKING_INSTRUMENTS[selectedInstrumentIdx].use}</span>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={instrumentAngleDeg}
                      onChange={(e) => setInstrumentAngleDeg(Number(e.target.value))}
                      className="w-24 accent-[#e5a918] cursor-pointer shrink-0"
                    />
                  </div>
                </div>
              )}

              {/* Optional Fine Tune Slider (hidden by default so UI stays clutter-free!) */}
              {showFineTune && isSteelRule && (
                <div className="pointer-events-auto mx-auto max-w-md w-full rounded-lg border border-stone-700 bg-[#15120f]/94 px-3 py-2 flex items-center gap-3 text-[11px] font-mono">
                  <span>0 mm offset:</span>
                  <input
                    type="range"
                    min={-25}
                    max={25}
                    step={0.5}
                    value={manualOffsetMm}
                    onChange={(e) => {
                      setIsManual(true);
                      setIsPlaying(false);
                      setManualOffsetMm(Number(e.target.value));
                    }}
                    className="flex-1 accent-[#e5a918] cursor-pointer"
                  />
                  <span className={Math.abs(manualOffsetMm) <= 1.5 ? 'text-emerald-300' : 'text-amber-300'}>
                    {manualOffsetMm.toFixed(1)} mm
                  </span>
                </div>
              )}

              {inspectMessage && (
                <div className="pointer-events-auto mx-auto px-3 py-1 rounded border border-red-500/70 bg-red-950/90 text-red-100 text-[11px] font-mono">
                  {inspectMessage}
                </div>
              )}

              <div className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-amber-800/60 bg-[#15120f]/92 shadow-2xl">
                <button
                  type="button"
                  onClick={() => {
                    if (progress >= 0.99) {
                      progressRef.current = 0;
                      setProgress(0);
                    }
                    setIsManual(false);
                    setIsPlaying((v) => !v);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 text-xs font-mono font-bold cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                  {isPlaying ? 'Pause' : progress > 0 && progress < 1 ? 'Resume' : 'Run Tool'}
                </button>

                <button
                  type="button"
                  data-testid="inspect-verify-btn"
                  onClick={handleInspectVerify}
                  className="flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-mono font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Inspect &amp; Verify
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="p-1.5 rounded border border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-500/70 cursor-pointer"
                  title="Reset mission"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                {isSteelRule && (
                  <button
                    type="button"
                    onClick={() => setShowFineTune((v) => !v)}
                    className={`p-1.5 rounded border cursor-pointer ${
                      showFineTune ? 'border-[#e5a918] bg-amber-950 text-amber-200' : 'border-stone-700 bg-stone-900 text-stone-300'
                    }`}
                    title="Fine tune offset"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                  </button>
                )}

                <div className="hidden sm:flex items-center gap-1 pl-1 border-l border-stone-700">
                  {VIEW_LABELS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => applyViewPreset(v.id)}
                      className={`px-1.5 py-1 rounded text-[10px] font-mono cursor-pointer ${
                        activeView === v.id ? 'bg-amber-950 text-amber-200 border border-[#e5a918]' : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* COMPLETE STAGE */}
          {stage === 'complete' && (
            <div className="absolute inset-x-0 bottom-5 flex justify-center px-4 pointer-events-none">
              <div className="pointer-events-auto max-w-md w-full rounded-xl border border-emerald-500/80 bg-[#141a16]/95 p-4 shadow-2xl text-center space-y-2.5">
                <div className="flex items-center justify-center gap-2 text-emerald-400 font-mono text-xs font-bold uppercase tracking-widest">
                  <Trophy className="w-4 h-4" />
                  Level {String(operation.number).padStart(2, '0')} Complete
                </div>
                <p className="text-xs text-emerald-100">{inspectMessage}</p>
                <div className="flex gap-2 justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowGuide(true);
                      setActiveTab('quiz');
                    }}
                    className="px-3 py-2 rounded border border-amber-500/70 bg-amber-950/70 text-amber-100 text-xs font-mono font-semibold cursor-pointer"
                  >
                    Take Quiz
                  </button>
                  {selectedIndex < TEN_OPERATIONS.length - 1 ? (
                    <button
                      type="button"
                      data-testid="next-mission-btn"
                      onClick={handleNextMission}
                      className="flex items-center gap-1.5 px-4 py-2 rounded bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 text-xs font-mono font-bold uppercase cursor-pointer"
                    >
                      Next Mission
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onBackToLab}
                      className="px-4 py-2 rounded bg-emerald-500 text-stone-950 text-xs font-mono font-bold uppercase cursor-pointer"
                    >
                      Finish Lab
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Collapsible Right Guide Drawer (closed by default so 3D viewport stays huge!) */}
        {showGuide && (
          <aside className="lg:w-[320px] max-h-[42vh] lg:max-h-none shrink-0 border-t lg:border-t-0 lg:border-l border-amber-900/50 bg-[#15120f] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-amber-900/40 shrink-0">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#e5a918]">
                Mission Guide
              </span>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-6 border-b border-amber-900/40 shrink-0">
              {(
                [
                  { id: 'aim', label: 'Aim', Icon: Target },
                  { id: 'tools', label: 'Tools', Icon: Wrench },
                  { id: 'safety', label: 'Safe', Icon: ShieldCheck },
                  { id: 'steps', label: 'Steps', Icon: BookOpen },
                  { id: 'mistakes', label: 'Fix', Icon: RotateCcw },
                  { id: 'quiz', label: 'Quiz', Icon: Trophy },
                ] as Array<{ id: InfoTab; label: string; Icon: typeof Target }>
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`py-2 flex flex-col items-center gap-0.5 text-[9.5px] font-mono border-b-2 cursor-pointer ${
                    activeTab === id ? 'border-[#e5a918] text-[#e5a918]' : 'border-transparent text-stone-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
            <div className="p-3 overflow-y-auto flex-1 text-xs leading-relaxed text-stone-200 space-y-2">
              {activeTab === 'aim' && <p>{operation.aim}</p>}
              {activeTab === 'tools' && operation.tools.map((t) => <div key={t} className="px-2 py-1 rounded bg-stone-900 border border-stone-800">{t}</div>)}
              {activeTab === 'safety' && operation.safety.map((s) => <div key={s} className="px-2 py-1 rounded bg-emerald-950/30 border border-emerald-900/60 text-emerald-100">{s}</div>)}
              {activeTab === 'steps' && operation.steps.map((s, i) => <div key={s}><span className="font-mono text-[#e5a918] mr-1">{i + 1}.</span>{s}</div>)}
              {activeTab === 'mistakes' && commonMistakes.map((m) => <div key={m} className="px-2 py-1 rounded bg-amber-950/30 border border-amber-900/60 text-amber-100">{m}</div>)}
              {activeTab === 'quiz' && <OperationQuiz key={operation.id} operationId={operation.id} />}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
