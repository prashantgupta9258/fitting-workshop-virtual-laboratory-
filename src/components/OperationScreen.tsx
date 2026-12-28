import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  ListChecks,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Target,
  Wrench,
  XCircle,
} from 'lucide-react';
import { TEN_OPERATIONS, TenOperationId } from '../config/tenOperationsConfig';
import { WorkshopMan } from '../engine/WorkshopMan';
import {
  OPERATION_COMMON_MISTAKES,
  OPERATION_QUIZZES,
  OperationQuiz,
} from './OperationQuiz';

export type OperationCameraView =
  | '3d'
  | 'front'
  | 'top'
  | 'side'
  | 'full_man'
  | 'hands_closeup';

type InfoTab = 'aim' | 'tools' | 'safety' | 'steps' | 'mistakes' | 'quiz';
type SteelRuleMode = 'auto' | 'manual';

const INTERACTIVE_OPS = new Set<TenOperationId>([
  'drawing_interpretation',
  'surface_marking',
  'steel_rule',
  'scriber',
  'try_square',
  'divider',
  'v_block',
  'centre_finding',
  'layout',
  'marking_instruments',
]);

const MARKING_INSTRUMENT_CARDS = [
  { id: 'surface_plate', name: 'Surface Plate', use: 'Ultra-flat granite/cast-iron datum plane for accurate layout marking.' },
  { id: 'surface_gauge', name: 'Surface Gauge', use: 'Holds a scriber on the surface plate to draw parallel lines and find centres.' },
  { id: 'height_gauge', name: 'Vernier Height Gauge', use: 'Measures and scribes exact vertical heights from the surface plate.' },
  { id: 'scriber', name: 'Engineers Scriber', use: 'Draws fine, sharp, single-stroke layout lines on coated metal.' },
  { id: 'divider', name: 'Spring Divider', use: 'Transfers radii and sweeps clean circles/arcs from punched centres.' },
  { id: 'odd_leg', name: 'Odd-Leg Caliper', use: 'Marks lines parallel to an edge and locates centres of round bars.' },
  { id: 'centre_punch', name: 'Centre Punch', use: 'Creates permanent guide indentations for drill bits and dividers.' },
];

interface OperationScreenProps {
  onBackToLab: () => void;
}

const VIEW_LABELS: Array<{ id: OperationCameraView; label: string }> = [
  { id: '3d', label: '3D' },
  { id: 'front', label: 'Front' },
  { id: 'top', label: 'Top' },
  { id: 'side', label: 'Side' },
  { id: 'full_man', label: 'Full man' },
  { id: 'hands_closeup', label: 'Hands close-up' },
];

const VIEW_SPHERICAL: Record<
  OperationCameraView,
  { yaw: number; pitch: number; dist: number; targetY: number; targetX: number; targetZ: number }
> = {
  '3d': { yaw: 0.72, pitch: 0.34, dist: 2.8, targetX: -0.1, targetY: 0.96, targetZ: 0 },
  front: { yaw: 0, pitch: 0.14, dist: 2.5, targetX: 0, targetY: 0.95, targetZ: 0 },
  top: { yaw: 0, pitch: 1.44, dist: 1.25, targetX: 0.18, targetY: 0.9, targetZ: -0.05 },
  side: { yaw: Math.PI / 2, pitch: 0.16, dist: 2.45, targetX: 0, targetY: 0.96, targetZ: 0 },
  full_man: { yaw: 0.55, pitch: 0.16, dist: 3.35, targetX: -0.35, targetY: 0.95, targetZ: 0.15 },
  hands_closeup: { yaw: 0.35, pitch: 0.58, dist: 0.85, targetX: 0.18, targetY: 0.92, targetZ: -0.03 },
};

const SPEEDS = [0.5, 1, 1.5, 2];

// Steel rule & workpiece geometry constants (world meters)
const WP_CENTER_X = 0.18;
const WP_CENTER_Z = -0.05;
const WP_LENGTH = 0.24; // represents 100 mm
const WP_TOP_Y = 0.912; // tableTop max y (0.88) + workpiece height (0.032)
const WP_DATUM_X = WP_CENTER_X - WP_LENGTH / 2; // left edge = 0 mm datum edge
const RULE_LENGTH = 0.34;
const RULE_ZERO_OFFSET_FROM_CENTER = -RULE_LENGTH / 2 + 0.015; // 0 mm mark near left end
// Exact rule center X when its 0 mm mark sits flush on the datum edge
const RULE_ALIGNED_CENTER_X = WP_DATUM_X - RULE_ZERO_OFFSET_FROM_CENTER;
const MM_PER_METER = 100 / WP_LENGTH; // 100 mm corresponds to WP_LENGTH

function createProceduralWoodTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7c5636';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.08) * 14 + Math.sin(y * 0.023) * 10;
    const tone = Math.round(wave);
    ctx.fillStyle = `rgb(${120 + tone}, ${82 + Math.round(tone * 0.65)}, ${50 + Math.round(tone * 0.45)})`;
    ctx.fillRect(0, y, 512, 2);
  }
  ctx.strokeStyle = 'rgba(42,26,14,0.22)';
  for (let i = 0; i < 65; i++) {
    ctx.lineWidth = 1 + (i % 2);
    const y0 = (i * 8.1) % 512;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(170, y0 + Math.sin(i) * 8, 340, y0 - Math.cos(i) * 8, 512, y0);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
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
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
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
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 3200; i++) {
    const x = Math.floor(rand() * 128);
    const y = Math.floor(rand() * 128);
    const g = Math.floor(96 + rand() * 68);
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createSteelRuleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, c.width, c.height);

  // Brushed sheen lines
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let y = 0; y < c.height; y += 4) ctx.fillRect(0, y, c.width, 1);

  const pxPerMm = (c.width * (WP_LENGTH / RULE_LENGTH)) / 100;
  const zeroPx = Math.round(c.width * (0.015 / RULE_LENGTH));

  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';

  for (let mm = 0; mm <= 130; mm++) {
    const x = zeroPx + mm * pxPerMm;
    if (x > c.width - 4) break;
    const isMajor = mm % 10 === 0;
    const isHalf = mm % 5 === 0 && !isMajor;
    ctx.lineWidth = isMajor ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, isMajor ? 30 : isHalf ? 20 : 12);
    ctx.stroke();
    if (isMajor && mm <= 120) {
      ctx.fillText(String(mm), x, 48);
    }
  }

  // Highlight 0 mm datum line in amber/red for clarity
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(zeroPx, 0);
  ctx.lineTo(zeroPx, c.height);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Operation Screen:
 * - Left: list of 10 operations
 * - Centre: interactive 3D view (table, workpiece, vice, standing man, graduated Steel Rule)
 * - Right (bottom sheet on mobile): Aim, Tools, Safety, Steps + Quiz (for Steel Rule)
 * - Use of Steel Rule supports Auto animation (pick up → align 0 → overhead look → mark)
 *   and Manual drag-to-align with live zero-datum error feedback + 3-question Quiz with score.
 */
export const OperationScreen: React.FC<OperationScreenProps> = ({ onBackToLab }) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeView, setActiveView] = useState<OperationCameraView>('3d');
  const [activeTab, setActiveTab] = useState<InfoTab>('aim');
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);

  // Steel Rule dedicated state
  const [ruleMode, setRuleMode] = useState<SteelRuleMode>('auto');
  const [autoProgress, setAutoProgress] = useState(0); // 0..1
  const [manualOffsetMm, setManualOffsetMm] = useState(-18); // start misaligned so student aligns it
  const [lengthMarked, setLengthMarked] = useState(false);
  const [manualFeedback, setManualFeedback] = useState<string | null>(null);

  // Surface marking / Scriber / Try square / Divider manual controls
  const [smCleaned, setSmCleaned] = useState(false);
  const [smCoatPct, setSmCoatPct] = useState(25);
  const [smDried, setSmDried] = useState(false);
  const [scriberTiltDeg, setScriberTiltDeg] = useState(0);
  const [scriberStrokes, setScriberStrokes] = useState(1);
  const [trySquareGapMm, setTrySquareGapMm] = useState(8);
  const [trySquareAngleDeg, setTrySquareAngleDeg] = useState(83);
  const [dividerRadiusMm, setDividerRadiusMm] = useState(10);
  const [dividerPunched, setDividerPunched] = useState(false);
  const [dividerSweepDeg, setDividerSweepDeg] = useState(180);
  const [genericAutoProg, setGenericAutoProg] = useState(0);
  const [genericFeedback, setGenericFeedback] = useState<string | null>(null);

  // V-block, Centre finding, Drawing interpretation, Layout, Marking instruments states
  const [vbClean, setVbClean] = useState(false);
  const [vbSeated, setVbSeated] = useState(false);
  const [vbClampPct, setVbClampPct] = useState(30);
  const [cfRotations, setCfRotations] = useState(1);
  const [cfDiagonals, setCfDiagonals] = useState(false);
  const [cfPunched, setCfPunched] = useState(false);
  const [diChecks, setDiChecks] = useState<Record<string, boolean>>({});
  const [lyChecks, setLyChecks] = useState<Record<string, boolean>>({});
  const [selectedInstrumentIdx, setSelectedInstrumentIdx] = useState(0);
  const [instrumentAngleDeg, setInstrumentAngleDeg] = useState(0);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const camStateRef = useRef({ ...VIEW_SPHERICAL['3d'] });
  const targetCamRef = useRef({ ...VIEW_SPHERICAL['3d'] });

  // Refs synced into the Three.js animation loop (zero React re-renders per frame)
  const isSteelRuleRef = useRef(false);
  const ruleModeRef = useRef<SteelRuleMode>('auto');
  const isPlayingRef = useRef(false);
  const speedRef = useRef(1);
  const autoProgressRef = useRef(0);
  const manualOffsetMmRef = useRef(-18);
  const lengthMarkedRef = useRef(false);
  const setAutoProgressFnRef = useRef(setAutoProgress);
  const setCurrentStepIdxFnRef = useRef(setCurrentStepIdx);
  const setIsPlayingFnRef = useRef(setIsPlaying);
  const setManualOffsetFnRef = useRef(setManualOffsetMm);
  const setActiveViewFnRef = useRef(setActiveView);
  const setLengthMarkedFnRef = useRef(setLengthMarked);

  const operation = TEN_OPERATIONS[selectedIndex];
  const isSteelRule = operation.id === 'steel_rule';
  const hasInteractive = INTERACTIVE_OPS.has(operation.id);
  const hasQuiz = Boolean(OPERATION_QUIZZES[operation.id]?.length);
  const commonMistakes = OPERATION_COMMON_MISTAKES[operation.id] ?? [];
  const isZeroAligned = Math.abs(manualOffsetMm) <= 1.5;

  isSteelRuleRef.current = isSteelRule;
  ruleModeRef.current = ruleMode;
  isPlayingRef.current = isPlaying;
  speedRef.current = speed;
  manualOffsetMmRef.current = manualOffsetMm;
  lengthMarkedRef.current = lengthMarked;
  setAutoProgressFnRef.current = setAutoProgress;
  setCurrentStepIdxFnRef.current = setCurrentStepIdx;
  setIsPlayingFnRef.current = setIsPlaying;
  setManualOffsetFnRef.current = setManualOffsetMm;
  setActiveViewFnRef.current = setActiveView;
  setLengthMarkedFnRef.current = setLengthMarked;

  const applyViewPreset = (view: OperationCameraView) => {
    setActiveView(view);
    targetCamRef.current = { ...VIEW_SPHERICAL[view] };
  };

  const handleSelectOperation = (idx: number) => {
    const clamped = Math.max(0, Math.min(TEN_OPERATIONS.length - 1, idx));
    setSelectedIndex(clamped);
    setCurrentStepIdx(0);
    setIsPlaying(false);
    autoProgressRef.current = 0;
    setAutoProgress(0);
    setLengthMarked(false);
    setManualFeedback(null);
    setGenericAutoProg(0);
    setGenericFeedback(null);
    const nextId = TEN_OPERATIONS[clamped].id;
    if (!INTERACTIVE_OPS.has(nextId) && (activeTab === 'quiz' || activeTab === 'mistakes')) {
      setActiveTab('aim');
    }
    if (INTERACTIVE_OPS.has(nextId)) {
      applyViewPreset(nextId === 'surface_marking' ? 'top' : 'hands_closeup');
    }
  };

  const handlePlay = () => {
    if (isSteelRule && ruleMode === 'auto' && autoProgressRef.current >= 0.99) {
      autoProgressRef.current = 0;
      setAutoProgress(0);
      setLengthMarked(false);
      setCurrentStepIdx(0);
    }
    if (isSteelRule && ruleMode === 'manual') {
      setRuleMode('auto');
    }
    setIsPlaying(true);
  };

  const handleNext = () => {
    if (currentStepIdx < operation.steps.length - 1) {
      const next = currentStepIdx + 1;
      setCurrentStepIdx(next);
      if (isSteelRule && ruleMode === 'auto') {
        const p = next / Math.max(1, operation.steps.length - 1);
        autoProgressRef.current = p;
        setAutoProgress(p);
        if (p >= 0.72) applyViewPreset('top');
        if (p >= 0.95) setLengthMarked(true);
      }
    } else if (selectedIndex < TEN_OPERATIONS.length - 1) {
      handleSelectOperation(selectedIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentStepIdx > 0) {
      const prev = currentStepIdx - 1;
      setCurrentStepIdx(prev);
      if (isSteelRule && ruleMode === 'auto') {
        const p = prev / Math.max(1, operation.steps.length - 1);
        autoProgressRef.current = p;
        setAutoProgress(p);
        if (p < 0.95) setLengthMarked(false);
      }
    } else if (selectedIndex > 0) {
      const prevIdx = selectedIndex - 1;
      setSelectedIndex(prevIdx);
      setCurrentStepIdx(TEN_OPERATIONS[prevIdx].steps.length - 1);
      setIsPlaying(false);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentStepIdx(0);
    setSpeed(1);
    autoProgressRef.current = 0;
    setAutoProgress(0);
    setLengthMarked(false);
    setManualOffsetMm(-18);
    setManualFeedback(null);
    applyViewPreset(isSteelRule ? 'hands_closeup' : '3d');
  };

  const handleMarkLengthManual = () => {
    if (Math.abs(manualOffsetMm) <= 1.5) {
      setLengthMarked(true);
      setCurrentStepIdx(4);
      setManualFeedback('PASS: Zero aligned flush with datum edge. Marked length = 100.0 mm!');
    } else {
      setLengthMarked(false);
      const sign = manualOffsetMm > 0 ? '+' : '';
      setManualFeedback(
        `Zero not aligned (${sign}${manualOffsetMm.toFixed(1)} mm off datum edge). Drag rule so the amber 0 mark sits flush on the left edge.`,
      );
    }
  };

  // Dedicated Three.js 3D viewport
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b1917);
    scene.fog = new THREE.FogExp2(0x1b1917, 0.085);

    const w = Math.max(host.clientWidth, 1);
    const h = Math.max(host.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(48, w / h, 0.05, 40);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    // Built-in MIT-licensed HDR-style studio environment via PMREMGenerator (zero external download!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    // Soft industrial lighting with 1024px mobile-friendly soft shadows
    scene.add(new THREE.HemisphereLight(0xfffbeb, 0x334155, 0.85));
    const dir = new THREE.DirectionalLight(0xfff6e5, 1.85);
    dir.position.set(2.8, 4.6, 2.6);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.near = 0.5;
    dir.shadow.camera.far = 14;
    dir.shadow.camera.left = -2.2;
    dir.shadow.camera.right = 2.2;
    dir.shadow.camera.top = 2.4;
    dir.shadow.camera.bottom = -1.2;
    dir.shadow.bias = -0.0005;
    dir.shadow.radius = 3;
    scene.add(dir);
    const rim = new THREE.DirectionalLight(0x93c5fd, 0.58);
    rim.position.set(-3.0, 2.4, -2.5);
    scene.add(rim);

    // Procedural PBR Textures
    const woodTex = createProceduralWoodTexture();
    const steelTex = createProceduralBrushedSteelTexture();
    const castIronBump = createProceduralCastIronBump();

    // Floor & subtle industrial workshop backdrop wall
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.9, metalness: 0.06 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const grid = new THREE.GridHelper(10, 20, 0x44403c, 0x312e2b);
    grid.position.y = 0.002;
    scene.add(grid);

    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 4.2),
      new THREE.MeshStandardMaterial({ color: 0x262320, roughness: 0.94, metalness: 0.02 }),
    );
    backWall.position.set(0.15, 2.1, -1.85);
    backWall.receiveShadow = true;
    scene.add(backWall);

    // PBR Hardwood Workbench Table
    const benchTopMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.68,
      metalness: 0.04,
      envMapIntensity: 0.45,
    });
    const legMat = new THREE.MeshStandardMaterial({
      color: 0x7a1f1f,
      roughness: 0.48,
      metalness: 0.45,
      envMapIntensity: 0.8,
    });
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.07, 0.85), benchTopMat);
    tableTop.position.set(0.15, 0.845, 0);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    scene.add(tableTop);
    const legGeo = new THREE.BoxGeometry(0.06, 0.81, 0.06);
    for (const lx of [-0.62, 0.92]) {
      for (const lz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(lx, 0.405, lz);
        leg.castShadow = true;
        leg.receiveShadow = true;
        scene.add(leg);
      }
    }

    // PBR Cast Iron Bench Vice + Brushed Mild Steel Workpiece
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
    const viceBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.2), castIronMat);
    viceBase.position.set(-0.22, 0.905, 0.14);
    viceBase.castShadow = true;
    viceBase.receiveShadow = true;
    const jawFixed = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.04), castIronMat);
    jawFixed.position.set(-0.22, 0.96, 0.08);
    jawFixed.castShadow = true;
    const jawMove = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.04), castIronMat);
    jawMove.position.set(-0.22, 0.96, 0.2);
    jawMove.castShadow = true;
    scene.add(viceBase, jawFixed, jawMove);

    const workpiece = new THREE.Mesh(new THREE.BoxGeometry(WP_LENGTH, 0.032, 0.14), steelMat);
    workpiece.position.set(WP_CENTER_X, WP_TOP_Y - 0.016, WP_CENTER_Z);
    workpiece.castShadow = true;
    workpiece.receiveShadow = true;
    scene.add(workpiece);

    // Amber glowing datum edge strip along left edge (X = WP_DATUM_X)
    const datumStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.034, 0.144),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    datumStrip.position.set(WP_DATUM_X, WP_TOP_Y - 0.015, WP_CENTER_Z);
    scene.add(datumStrip);

    // Green length mark line at 100 mm edge (visible once marked!)
    const markLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.003, 0.142),
      new THREE.MeshBasicMaterial({ color: 0x10b981 }),
    );
    markLine.position.set(WP_DATUM_X + WP_LENGTH, WP_TOP_Y + 0.002, WP_CENTER_Z);
    markLine.visible = false;
    scene.add(markLine);

    // Graduated 3D Steel Rule resting on table / held by hand
    const ruleTex = createSteelRuleTexture();
    const ruleGroup = new THREE.Group();
    const ruleMesh = new THREE.Mesh(
      new THREE.BoxGeometry(RULE_LENGTH, 0.004, 0.056),
      [
        steelMat,
        steelMat,
        new THREE.MeshStandardMaterial({ map: ruleTex, roughness: 0.35, metalness: 0.65 }),
        steelMat,
        steelMat,
        steelMat,
      ],
    );
    ruleGroup.add(ruleMesh);
    // Resting position on the right side of the table
    const restPos = new THREE.Vector3(0.56, 0.882, 0.16);
    ruleGroup.position.copy(restPos);
    scene.add(ruleGroup);

    // Simple hand/wrist indicator that moves the rule during Auto mode
    const handMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.72, metalness: 0.0 });
    const autoHand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.034, 0.095), handMat);
    autoHand.visible = false;
    scene.add(autoHand);

    // Standing Workshop Man next to table
    const man = new WorkshopMan({ x: -0.68, y: 0, z: 0.42 }, Math.PI * 0.42);
    scene.add(man.group);

    // Raycaster for direct mouse/touch dragging of the Steel Rule in Manual mode
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WP_TOP_Y);
    const hitPoint = new THREE.Vector3();

    let mode: 'none' | 'orbit' | 'drag_rule' = 'none';
    let lastX = 0;
    let lastY = 0;
    let dragGrabOffsetX = 0;

    const toNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture?.(e.pointerId);

      if (isSteelRuleRef.current && ruleModeRef.current === 'manual') {
        toNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObject(ruleMesh, false);
        if (hits.length > 0 && raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
          mode = 'drag_rule';
          dragGrabOffsetX = ruleGroup.position.x - hitPoint.x;
          return;
        }
      }
      mode = 'orbit';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (mode === 'drag_rule') {
        toNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
          const desiredCenterX = hitPoint.x + dragGrabOffsetX;
          const offsetMm = Math.max(
            -40,
            Math.min(40, (desiredCenterX - RULE_ALIGNED_CENTER_X) * MM_PER_METER),
          );
          manualOffsetMmRef.current = offsetMm;
          setManualOffsetFnRef.current(Number(offsetMm.toFixed(1)));
        }
        return;
      }
      if (mode !== 'orbit') return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetCamRef.current.yaw -= dx * 0.008;
      targetCamRef.current.pitch = Math.max(0.06, Math.min(1.5, targetCamRef.current.pitch + dy * 0.007));
    };

    const onPointerUp = (e: PointerEvent) => {
      mode = 'none';
      renderer.domElement.releasePointerCapture?.(e.pointerId);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetCamRef.current.dist = Math.max(0.65, Math.min(5.5, targetCamRef.current.dist + e.deltaY * 0.002));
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
    let triggeredOverhead = false;
    const lookTarget = new THREE.Vector3();

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      man.update(dt);

      // Update Steel Rule position for Auto / Manual modes
      if (isSteelRuleRef.current) {
        if (ruleModeRef.current === 'auto') {
          if (isPlayingRef.current) {
            autoProgressRef.current = Math.min(
              1,
              autoProgressRef.current + (dt / 6.5) * speedRef.current,
            );
            if (autoProgressRef.current >= 1) {
              isPlayingRef.current = false;
              setIsPlayingFnRef.current(false);
              setLengthMarkedFnRef.current(true);
              lengthMarkedRef.current = true;
            }
          }

          const p = autoProgressRef.current;
          // Phase 1 (0..0.28): pick up from table & lift
          // Phase 2 (0.28..0.62): carry & align 0 mm flush with datum edge
          // Phase 3 (0.62..0.82): camera looks straight above (zero parallax)
          // Phase 4 (0.82..1.0): mark 100 mm length line
          const targetX = RULE_ALIGNED_CENTER_X;
          const targetZ = WP_CENTER_Z + 0.01;
          const flushY = WP_TOP_Y + 0.002; // exact bottom-to-top contact (half of 0.004 rule height)

          if (p <= 0.001) {
            ruleGroup.position.copy(restPos);
            autoHand.visible = false;
            triggeredOverhead = false;
          } else if (p < 0.28) {
            const u = p / 0.28;
            const ease = 1 - Math.pow(1 - u, 3);
            ruleGroup.position.set(
              restPos.x,
              restPos.y + ease * 0.11,
              restPos.z,
            );
            autoHand.visible = true;
            triggeredOverhead = false;
          } else if (p < 0.62) {
            const u = (p - 0.28) / 0.34;
            const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
            ruleGroup.position.set(
              THREE.MathUtils.lerp(restPos.x, targetX, ease),
              THREE.MathUtils.lerp(restPos.y + 0.11, flushY, ease) + Math.sin(ease * Math.PI) * 0.05,
              THREE.MathUtils.lerp(restPos.z, targetZ, ease),
            );
            autoHand.visible = true;
          } else {
            ruleGroup.position.set(targetX, flushY, targetZ);
            autoHand.visible = p < 0.96;
            if (!triggeredOverhead) {
              triggeredOverhead = true;
              targetCamRef.current = { ...VIEW_SPHERICAL.top };
              setActiveViewFnRef.current('top');
            }
            if (p >= 0.88 && !lengthMarkedRef.current) {
              lengthMarkedRef.current = true;
              setLengthMarkedFnRef.current(true);
            }
          }

          autoHand.position.set(
            ruleGroup.position.x + 0.08,
            ruleGroup.position.y + 0.02,
            ruleGroup.position.z + 0.02,
          );

          if (now - lastEmit > 80) {
            lastEmit = now;
            setAutoProgressFnRef.current(Number(p.toFixed(3)));
            const stepIdx = p < 0.28 ? 0 : p < 0.62 ? 1 : p < 0.82 ? 2 : p < 0.96 ? 3 : 4;
            setCurrentStepIdxFnRef.current(stepIdx);
          }
        } else {
          // Manual mode: rule sits flush on top of the steel workpiece, offset along X by student drag
          ruleGroup.position.set(
            RULE_ALIGNED_CENTER_X + manualOffsetMmRef.current / MM_PER_METER,
            WP_TOP_Y + 0.002,
            WP_CENTER_Z + 0.01,
          );
          autoHand.visible = false;
        }
      } else {
        ruleGroup.position.copy(restPos);
        autoHand.visible = false;
      }

      markLine.visible = isSteelRuleRef.current && lengthMarkedRef.current;

      // Smooth damped camera orbit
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
      ruleTex.dispose();
      woodTex.dispose();
      steelTex.dispose();
      castIronBump.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      data-testid="operation-screen"
      className="fixed inset-0 z-40 flex flex-col bg-[#12100e] text-amber-50 overflow-hidden"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 px-3 py-2 border-b border-amber-900/50 bg-[#171411] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            data-testid="back-to-lab-btn"
            onClick={onBackToLab}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 font-mono font-bold text-xs uppercase tracking-wide cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Lab
          </button>
          <div className="min-w-0 pl-1">
            <div className="text-[10px] font-mono uppercase tracking-widest text-[#e5a918]">
              Operation {String(operation.number).padStart(2, '0')} / 10
            </div>
            <h1 className="text-sm sm:text-base font-bold text-white truncate">
              {operation.title}
            </h1>
          </div>
        </div>

        {/* Camera Views */}
        <div className="hidden lg:flex items-center gap-1 shrink-0" aria-label="Camera views">
          {VIEW_LABELS.map((v) => (
            <button
              key={v.id}
              type="button"
              data-testid={`op-view-${v.id}`}
              onClick={() => applyViewPreset(v.id)}
              className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer whitespace-nowrap ${
                activeView === v.id
                  ? 'border-[#e5a918] bg-amber-950/90 text-amber-200 font-semibold'
                  : 'border-stone-700 bg-stone-900/80 text-stone-300 hover:border-stone-500'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT: 10 Operations List */}
        <aside
          aria-label="Operations List"
          className="lg:w-[235px] shrink-0 border-b lg:border-b-0 lg:border-r border-amber-900/40 bg-[#15120f] overflow-x-auto lg:overflow-y-auto flex lg:flex-col gap-1 p-2"
        >
          {TEN_OPERATIONS.map((op, idx) => {
            const active = idx === selectedIndex;
            return (
              <button
                key={op.id}
                type="button"
                data-testid={`op-item-${op.id}`}
                onClick={() => handleSelectOperation(idx)}
                className={`text-left px-2.5 py-2 rounded border text-xs shrink-0 lg:shrink lg:w-full cursor-pointer transition-colors ${
                  active
                    ? 'border-[#e5a918] bg-amber-950/80 text-amber-100 font-semibold'
                    : 'border-stone-800 bg-stone-900/60 text-stone-300 hover:border-amber-700/60 hover:text-white'
                }`}
              >
                <span className="font-mono text-[10px] text-[#e5a918] mr-1.5">
                  {String(op.number).padStart(2, '0')}
                </span>
                <span className="whitespace-nowrap lg:whitespace-normal">{op.title}</span>
              </button>
            );
          })}
        </aside>

        {/* CENTRE: Large 3D View */}
        <main className="flex-1 min-h-[260px] flex flex-col relative overflow-hidden">
          <div
            ref={canvasHostRef}
            data-testid="operation-3d-viewport"
            className="flex-1 min-h-0 w-full touch-none cursor-grab active:cursor-grabbing relative"
          />

          {/* Steel Rule Mode & Live Alignment Overlay */}
          {isSteelRule && (
            <div
              data-testid="steel-rule-overlay"
              className="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2 pointer-events-none"
            >
              <div className="pointer-events-auto flex items-center rounded border border-stone-700 bg-[#15120f]/95 overflow-hidden">
                {(['auto', 'manual'] as SteelRuleMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    data-testid={`steel-rule-mode-${m}`}
                    onClick={() => {
                      setRuleMode(m);
                      setIsPlaying(false);
                      setManualFeedback(null);
                      if (m === 'manual') {
                        applyViewPreset('top');
                      }
                    }}
                    className={`px-3 py-1 text-[11px] font-mono uppercase font-bold cursor-pointer ${
                      ruleMode === m
                        ? 'bg-[#e5a918] text-stone-950'
                        : 'text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {ruleMode === 'auto' ? (
                <div
                  className={`px-2.5 py-1 rounded border text-[11px] font-mono flex items-center gap-1.5 ${
                    lengthMarked
                      ? 'border-emerald-500/80 bg-emerald-950/90 text-emerald-200'
                      : 'border-amber-700/70 bg-[#15120f]/90 text-amber-100'
                  }`}
                >
                  {lengthMarked ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      Marked 100.0 mm (Zero aligned!)
                    </>
                  ) : (
                    <span>Auto: {Math.round(autoProgress * 100)}%</span>
                  )}
                </div>
              ) : (
                <div
                  data-testid="steel-rule-alignment-badge"
                  className={`px-2.5 py-1 rounded border text-[11px] font-mono flex items-center gap-1.5 ${
                    isZeroAligned
                      ? 'border-emerald-500/80 bg-emerald-950/90 text-emerald-200'
                      : 'border-red-500/80 bg-red-950/90 text-red-200'
                  }`}
                >
                  {isZeroAligned ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      Zero aligned! ({manualOffsetMm.toFixed(1)} mm)
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5 text-red-400" />
                      Not aligned ({manualOffsetMm > 0 ? '+' : ''}
                      {manualOffsetMm.toFixed(1)} mm)
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Manual drag slider fallback + Mark Length button */}
          {isSteelRule && ruleMode === 'manual' && (
            <div className="px-3 py-2 bg-[#1a1612]/95 border-t border-amber-800/60 flex flex-wrap items-center gap-3 shrink-0">
              <div className="flex-1 min-w-[180px]">
                <div className="flex justify-between text-[10px] font-mono text-stone-300 mb-0.5">
                  <span>Drag rule on 3D workpiece or slide to align 0 mm:</span>
                  <span className={isZeroAligned ? 'text-emerald-300' : 'text-amber-300'}>
                    {manualOffsetMm > 0 ? '+' : ''}
                    {manualOffsetMm.toFixed(1)} mm
                  </span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  step={0.5}
                  data-testid="steel-rule-manual-slider"
                  value={manualOffsetMm}
                  onChange={(e) => {
                    setManualOffsetMm(Number(e.target.value));
                    setManualFeedback(null);
                  }}
                  className="w-full h-1.5 accent-[#e5a918] cursor-pointer"
                />
              </div>
              <button
                type="button"
                data-testid="steel-rule-mark-btn"
                onClick={handleMarkLengthManual}
                className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-mono font-bold uppercase cursor-pointer shrink-0"
              >
                Mark 100 mm
              </button>
              {manualFeedback && (
                <div
                  data-testid="steel-rule-feedback"
                  className={`w-full text-[11px] font-mono ${
                    manualFeedback.startsWith('PASS') ? 'text-emerald-300' : 'text-red-300'
                  }`}
                >
                  {manualFeedback}
                </div>
              )}
            </div>
          )}

          {/* Non-Steel-Rule Interactive Operations: Auto / Manual Overlay */}
          {hasInteractive && !isSteelRule && (
            <div
              data-testid={`op-interactive-${operation.id}`}
              className="px-3 py-2 bg-[#1a1612]/95 border-t border-amber-800/60 flex flex-col gap-2 shrink-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center rounded border border-stone-700 bg-[#15120f] overflow-hidden">
                  {(['auto', 'manual'] as SteelRuleMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      data-testid={`op-mode-${m}`}
                      onClick={() => {
                        setRuleMode(m);
                        setIsPlaying(false);
                        setGenericFeedback(null);
                        if (m === 'auto') setGenericAutoProg(0);
                      }}
                      className={`px-3 py-1 text-[10.5px] font-mono uppercase font-bold cursor-pointer ${
                        ruleMode === m
                          ? 'bg-[#e5a918] text-stone-950'
                          : 'text-stone-300 hover:bg-stone-800'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                {ruleMode === 'auto' ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-amber-200">
                      Step {Math.min(operation.steps.length, Math.floor(genericAutoProg * operation.steps.length) + 1)}/{operation.steps.length} · {Math.round(genericAutoProg * 100)}%
                    </span>
                    <button
                      type="button"
                      data-testid="op-auto-advance-btn"
                      onClick={() => {
                        const next = genericAutoProg >= 1 ? 0 : Math.min(1, genericAutoProg + 0.25);
                        setGenericAutoProg(next);
                        setCurrentStepIdx(Math.min(operation.steps.length - 1, Math.floor(next * operation.steps.length)));
                        if (next >= 1) {
                          setGenericFeedback(`PASS: ${operation.title} Auto sequence complete!`);
                        }
                      }}
                      className="px-2.5 py-1 rounded bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 text-[10.5px] font-mono font-bold uppercase cursor-pointer"
                    >
                      {genericAutoProg >= 1 ? 'Replay Auto' : 'Step Auto'}
                    </button>
                  </div>
                ) : (
                  <span className="text-[10.5px] font-mono text-stone-300">
                    Adjust controls below &amp; click Check
                  </span>
                )}
              </div>

              {ruleMode === 'manual' && operation.id === 'surface_marking' && (
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={smCleaned}
                      onChange={(e) => setSmCleaned(e.target.checked)}
                    />
                    <span>Deburred &amp; Cleaned</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <span>Coat: {smCoatPct}%</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={smCoatPct}
                      onChange={(e) => setSmCoatPct(Number(e.target.value))}
                      className="w-24 accent-sky-400 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={smDried}
                      onChange={(e) => setSmDried(e.target.checked)}
                    />
                    <span>Dried Matte</span>
                  </label>
                  <button
                    type="button"
                    data-testid="sm-verify-btn"
                    onClick={() => {
                      if (!smCleaned) setGenericFeedback('Mistake: Deburr and clean oil/dust before applying marking blue.');
                      else if (smCoatPct < 35) setGenericFeedback('Mistake: Coating too thin/patchy (aim for 40–70%).');
                      else if (smCoatPct > 75) setGenericFeedback('Mistake: Coating too thick — will flake during scribing (aim for 40–70%).');
                      else if (!smDried) setGenericFeedback('Mistake: Let Prussian blue dry matte before scribing.');
                      else setGenericFeedback('PASS: Clean surface, thin uniform matte coat ready for scribing!');
                    }}
                    className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase cursor-pointer"
                  >
                    Verify Coating
                  </button>
                </div>
              )}

              {ruleMode === 'manual' && operation.id === 'scriber' && (
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
                  <label className="flex items-center gap-2">
                    <span>Tilt: {scriberTiltDeg}°</span>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      step={1}
                      value={scriberTiltDeg}
                      onChange={(e) => setScriberTiltDeg(Number(e.target.value))}
                      className="w-24 accent-[#e5a918] cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    <span>Strokes: {scriberStrokes}</span>
                    <input
                      type="range"
                      min={1}
                      max={4}
                      step={1}
                      value={scriberStrokes}
                      onChange={(e) => setScriberStrokes(Number(e.target.value))}
                      className="w-20 accent-sky-400 cursor-pointer"
                    />
                  </label>
                  <button
                    type="button"
                    data-testid="scriber-verify-btn"
                    onClick={() => {
                      if (scriberTiltDeg < 10 || scriberTiltDeg > 25) setGenericFeedback('Mistake: Tilt scriber ~15° toward travel direction (10°–25°).');
                      else if (scriberStrokes > 1) setGenericFeedback('Mistake: Avoid double scribing! Draw one crisp single stroke.');
                      else setGenericFeedback('PASS: Clean single-stroke line scribed at proper tilt angle!');
                    }}
                    className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase cursor-pointer"
                  >
                    Scribe Line
                  </button>
                </div>
              )}

              {ruleMode === 'manual' && operation.id === 'try_square' && (
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
                  <label className="flex items-center gap-2">
                    <span>Stock Gap: {trySquareGapMm} mm</span>
                    <input
                      type="range"
                      min={0}
                      max={15}
                      step={0.5}
                      value={trySquareGapMm}
                      onChange={(e) => setTrySquareGapMm(Number(e.target.value))}
                      className="w-24 accent-red-400 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    <span>Angle: {trySquareAngleDeg}°</span>
                    <input
                      type="range"
                      min={75}
                      max={105}
                      step={0.5}
                      value={trySquareAngleDeg}
                      onChange={(e) => setTrySquareAngleDeg(Number(e.target.value))}
                      className="w-24 accent-[#e5a918] cursor-pointer"
                    />
                  </label>
                  <button
                    type="button"
                    data-testid="trysquare-verify-btn"
                    onClick={() => {
                      if (trySquareGapMm > 0.5) setGenericFeedback('Mistake: Press heavy stock flush against datum edge (gap must be 0 mm).');
                      else if (Math.abs(trySquareAngleDeg - 90) > 0.5) setGenericFeedback('Mistake: Blade angle must be exactly 90° perpendicular.');
                      else setGenericFeedback('PASS: Stock flush on datum — crisp 90° line scribed!');
                    }}
                    className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase cursor-pointer"
                  >
                    Scribe 90°
                  </button>
                </div>
              )}

              {ruleMode === 'manual' && operation.id === 'divider' && (
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
                  <label className="flex items-center gap-2">
                    <span>Radius: {dividerRadiusMm} mm</span>
                    <input
                      type="range"
                      min={5}
                      max={25}
                      step={0.5}
                      value={dividerRadiusMm}
                      onChange={(e) => setDividerRadiusMm(Number(e.target.value))}
                      className="w-24 accent-[#e5a918] cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dividerPunched}
                      onChange={(e) => setDividerPunched(e.target.checked)}
                    />
                    <span>Light Centre Punch</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <span>Sweep: {dividerSweepDeg}°</span>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      step={15}
                      value={dividerSweepDeg}
                      onChange={(e) => setDividerSweepDeg(Number(e.target.value))}
                      className="w-24 accent-sky-400 cursor-pointer"
                    />
                  </label>
                  <button
                    type="button"
                    data-testid="divider-verify-btn"
                    onClick={() => {
                      if (!dividerPunched) setGenericFeedback('Mistake: Punch the centre lightly first so the pivot leg does not slip.');
                      else if (Math.abs(dividerRadiusMm - 14) > 0.5) setGenericFeedback('Mistake: Set divider radius on steel rule to target R14 mm.');
                      else if (dividerSweepDeg < 180) setGenericFeedback('Mistake: Sweep full arc/circle smoothly (at least 180°–360°).');
                      else setGenericFeedback('PASS: Pivot anchored, R14 arc swept cleanly!');
                    }}
                    className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase cursor-pointer"
                  >
                    Verify Arc
                  </button>
                </div>
              )}

              {ruleMode === 'manual' && operation.id === 'v_block' && (
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={vbClean} onChange={(e) => setVbClean(e.target.checked)} />
                    <span>V-Groove Clean</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={vbSeated} onChange={(e) => setVbSeated(e.target.checked)} />
                    <span>Round Bar Seated</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <span>Clamp: {vbClampPct}%</span>
                    <input type="range" min={0} max={100} step={5} value={vbClampPct} onChange={(e) => setVbClampPct(Number(e.target.value))} className="w-24 accent-sky-400 cursor-pointer" />
                  </label>
                  <button
                    type="button"
                    data-testid="vblock-verify-btn"
                    onClick={() => {
                      if (!vbClean) setGenericFeedback('Mistake: Clean the V-groove before seating the round bar.');
                      else if (!vbSeated) setGenericFeedback('Mistake: Seat the round bar centrally inside the 90° V-groove.');
                      else if (vbClampPct < 45) setGenericFeedback('Mistake: Clamp too loose — shaft may slip (aim for 50–85%).');
                      else if (vbClampPct > 85) setGenericFeedback('Mistake: Over-clamped — risk of marring the shaft (aim for 50–85%).');
                      else setGenericFeedback('PASS: Clean V-block, round bar seated & clamped securely!');
                    }}
                    className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase cursor-pointer"
                  >
                    Verify Clamp
                  </button>
                </div>
              )}

              {ruleMode === 'manual' && operation.id === 'centre_finding' && (
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
                  <label className="flex items-center gap-2">
                    <span>90° Rotations: {cfRotations}/4</span>
                    <input type="range" min={0} max={4} step={1} value={cfRotations} onChange={(e) => setCfRotations(Number(e.target.value))} className="w-20 accent-[#e5a918] cursor-pointer" />
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={cfDiagonals} onChange={(e) => setCfDiagonals(e.target.checked)} />
                    <span>Diagonals Drawn</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={cfPunched} onChange={(e) => setCfPunched(e.target.checked)} />
                    <span>Centre Punched</span>
                  </label>
                  <button
                    type="button"
                    data-testid="centrefinding-verify-btn"
                    onClick={() => {
                      if (cfRotations < 4) setGenericFeedback('Mistake: Rotate the round bar 90° four full times to close the small square.');
                      else if (!cfDiagonals) setGenericFeedback('Mistake: Draw both intersecting diagonals of the small square first.');
                      else if (!cfPunched) setGenericFeedback('Mistake: Punch the exact intersection of the diagonals.');
                      else setGenericFeedback('PASS: All 4 rotations, diagonals & true centre punch verified!');
                    }}
                    className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase cursor-pointer"
                  >
                    Verify Centre
                  </button>
                </div>
              )}

              {ruleMode === 'manual' && operation.id === 'drawing_interpretation' && (
                <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono">
                  {[
                    ['title', 'Title Block'],
                    ['units', 'Units (mm)'],
                    ['views', 'Views'],
                    ['dims', 'Dimensions'],
                    ['datum', 'Primary Datum'],
                  ].map(([k, label]) => (
                    <label key={k} className="flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={Boolean(diChecks[k])} onChange={(e) => setDiChecks((p) => ({ ...p, [k]: e.target.checked }))} />
                      <span>{label}</span>
                    </label>
                  ))}
                  <button
                    type="button"
                    data-testid="drawing-verify-btn"
                    onClick={() => {
                      const done = ['title', 'units', 'views', 'dims', 'datum'].every((k) => diChecks[k]);
                      setGenericFeedback(done ? 'PASS: Drawing fully interpreted — ready to mark!' : 'Mistake: Review all 5 items (title block, units, views, dimensions, datum).');
                    }}
                    className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase cursor-pointer"
                  >
                    Verify Drawing
                  </button>
                </div>
              )}

              {ruleMode === 'manual' && operation.id === 'layout' && (
                <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono">
                  {[
                    ['datum', 'Datum Lines'],
                    ['holes', 'Hole Centres'],
                    ['outline', 'Outline'],
                    ['check', 'Check'],
                    ['punch', 'Punch'],
                  ].map(([k, label]) => (
                    <label key={k} className="flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={Boolean(lyChecks[k])} onChange={(e) => setLyChecks((p) => ({ ...p, [k]: e.target.checked }))} />
                      <span>{label}</span>
                    </label>
                  ))}
                  <button
                    type="button"
                    data-testid="layout-verify-btn"
                    onClick={() => {
                      const done = ['datum', 'holes', 'outline', 'check', 'punch'].every((k) => lyChecks[k]);
                      setGenericFeedback(done ? 'PASS: Complete job layout verified & punched!' : 'Mistake: Follow full order — datum, hole centres, outline, check, punch.');
                    }}
                    className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase cursor-pointer"
                  >
                    Verify Layout
                  </button>
                </div>
              )}

              {operation.id === 'marking_instruments' && (() => {
                const inst = MARKING_INSTRUMENT_CARDS[selectedInstrumentIdx];
                return (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap gap-1">
                      {MARKING_INSTRUMENT_CARDS.map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSelectedInstrumentIdx(idx);
                            setInstrumentAngleDeg(0);
                          }}
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                            idx === selectedInstrumentIdx
                              ? 'border-[#e5a918] bg-amber-950 text-amber-200 font-bold'
                              : 'border-stone-700 bg-stone-900 text-stone-300'
                          }`}
                        >
                          {item.name}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block w-8 h-8 rounded border border-[#e5a918]/70 bg-stone-900 flex items-center justify-center text-[#e5a918] font-mono font-bold transition-transform"
                          style={{ transform: `rotate(${instrumentAngleDeg}deg)` }}
                        >
                          T
                        </span>
                        <div>
                          <div className="font-bold text-amber-100">{inst.name}</div>
                          <div className="text-stone-300 text-[10.5px]">{inst.use}</div>
                        </div>
                      </div>
                      <label className="flex items-center gap-2 font-mono text-[10.5px]">
                        <span>Rotate: {instrumentAngleDeg}°</span>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          step={5}
                          data-testid="instrument-rotate-slider"
                          value={instrumentAngleDeg}
                          onChange={(e) => {
                            const deg = Number(e.target.value);
                            setInstrumentAngleDeg(deg);
                            targetCamRef.current.yaw = THREE.MathUtils.degToRad(deg);
                          }}
                          className="w-24 accent-[#e5a918] cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                );
              })()}

              {genericFeedback && (
                <div
                  data-testid="op-generic-feedback"
                  className={`text-[11px] font-mono ${
                    genericFeedback.startsWith('PASS') ? 'text-emerald-300' : 'text-red-300'
                  }`}
                >
                  {genericFeedback}
                </div>
              )}
            </div>
          )}

          {/* Mobile view pills */}
          <div className="lg:hidden flex items-center gap-1 overflow-x-auto px-2 py-1.5 bg-[#161310]/95 border-t border-amber-900/40 shrink-0">
            {VIEW_LABELS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => applyViewPreset(v.id)}
                className={`px-2 py-1 rounded text-[10.5px] font-mono border shrink-0 cursor-pointer ${
                  activeView === v.id
                    ? 'border-[#e5a918] bg-amber-950 text-amber-200 font-semibold'
                    : 'border-stone-700 bg-stone-900 text-stone-300'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          {/* Bottom Controls Bar */}
          <div
            data-testid="operation-controls-bar"
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#171411] border-t border-amber-900/50 shrink-0"
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="op-ctrl-prev"
                onClick={handlePrev}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded border border-stone-700 bg-stone-900 hover:border-amber-500/70 text-xs font-mono text-stone-200 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>

              {isPlaying ? (
                <button
                  type="button"
                  data-testid="op-ctrl-pause"
                  onClick={() => setIsPlaying(false)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-mono font-bold cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="op-ctrl-play"
                  onClick={handlePlay}
                  className="flex items-center gap-1 px-3 py-1.5 rounded bg-[#e5a918] hover:bg-[#f0b929] text-stone-950 text-xs font-mono font-bold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Play
                </button>
              )}

              <button
                type="button"
                data-testid="op-ctrl-next"
                onClick={handleNext}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded border border-stone-700 bg-stone-900 hover:border-amber-500/70 text-xs font-mono text-stone-200 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                data-testid="op-ctrl-reset"
                onClick={handleReset}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded border border-stone-700 bg-stone-900 hover:border-amber-500/70 text-xs font-mono text-stone-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[10px] font-mono uppercase text-stone-400 mr-1">Speed</span>
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  data-testid={`op-speed-${s}`}
                  onClick={() => setSpeed(s)}
                  className={`px-2 py-1 rounded border text-[11px] font-mono cursor-pointer ${
                    speed === s
                      ? 'border-sky-400 bg-sky-950 text-sky-200 font-semibold'
                      : 'border-stone-700 bg-stone-900 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
          </div>
        </main>

        {/* RIGHT (Bottom Sheet on Mobile): Aim, Tools, Safety, Steps (+ Quiz for Steel Rule) */}
        <aside
          data-testid="operation-info-panel"
          className="lg:w-[310px] xl:w-[330px] max-h-[38vh] lg:max-h-none shrink-0 border-t lg:border-t-0 lg:border-l border-amber-900/50 bg-[#15120f] flex flex-col overflow-hidden"
        >
          <div
            className={`grid border-b border-amber-900/40 shrink-0 ${
              hasQuiz ? 'grid-cols-6' : 'grid-cols-4'
            }`}
          >
            {(
              [
                { id: 'aim', label: 'Aim', Icon: Target },
                { id: 'tools', label: 'Tools', Icon: Wrench },
                { id: 'safety', label: 'Safety', Icon: ShieldCheck },
                { id: 'steps', label: 'Steps', Icon: ListChecks },
                ...(hasQuiz ? [{ id: 'mistakes', label: 'Mistakes', Icon: AlertTriangle }] : []),
                ...(hasQuiz ? [{ id: 'quiz', label: 'Quiz', Icon: HelpCircle }] : []),
              ] as Array<{ id: InfoTab; label: string; Icon: typeof Target }>
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`op-tab-${id}`}
                  onClick={() => setActiveTab(id)}
                  className={`py-2 px-1 flex flex-col items-center gap-0.5 text-[10px] font-mono border-b-2 cursor-pointer ${
                    active
                      ? 'border-[#e5a918] text-[#e5a918] bg-amber-950/30 font-semibold'
                      : 'border-transparent text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          <div className="p-3 overflow-y-auto flex-1 text-xs sm:text-[13px] leading-relaxed text-stone-200 space-y-3">
            {activeTab === 'aim' && (
              <div>
                <h2 className="text-[11px] font-mono uppercase tracking-widest text-[#e5a918] mb-1.5">
                  Aim
                </h2>
                <p>{operation.aim}</p>
              </div>
            )}

            {activeTab === 'tools' && (
              <div>
                <h2 className="text-[11px] font-mono uppercase tracking-widest text-[#e5a918] mb-2">
                  Required Tools
                </h2>
                <ul className="space-y-1.5">
                  {operation.tools.map((tool) => (
                    <li
                      key={tool}
                      className="px-2.5 py-1.5 rounded border border-stone-800 bg-stone-900/70 text-stone-100"
                    >
                      {tool}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activeTab === 'safety' && (
              <div>
                <h2 className="text-[11px] font-mono uppercase tracking-widest text-emerald-400 mb-2">
                  Safety Rules
                </h2>
                <ul className="space-y-1.5">
                  {operation.safety.map((rule) => (
                    <li
                      key={rule}
                      className="px-2.5 py-1.5 rounded border border-emerald-900/60 bg-emerald-950/30 text-emerald-100"
                    >
                      {rule}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activeTab === 'steps' && (
              <div>
                <h2 className="text-[11px] font-mono uppercase tracking-widest text-[#e5a918] mb-2">
                  Steps ({currentStepIdx + 1}/{operation.steps.length})
                </h2>
                <ol className="space-y-1.5">
                  {operation.steps.map((step, i) => {
                    const isCurr = i === currentStepIdx;
                    return (
                      <li key={step}>
                        <button
                          type="button"
                          onClick={() => setCurrentStepIdx(i)}
                          className={`w-full text-left px-2.5 py-1.5 rounded border cursor-pointer ${
                            isCurr
                              ? 'border-[#e5a918] bg-amber-950/60 text-amber-50 font-medium'
                              : 'border-stone-800 bg-stone-900/60 text-stone-300 hover:border-stone-600'
                          }`}
                        >
                          <span className="font-mono text-[10.5px] text-[#e5a918] mr-1.5">
                            {i + 1}.
                          </span>
                          {step}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {activeTab === 'mistakes' && commonMistakes.length > 0 && (
              <div data-testid="operation-common-mistakes">
                <h2 className="text-[11px] font-mono uppercase tracking-widest text-amber-400 mb-2">
                  Common Mistakes
                </h2>
                <ul className="space-y-1.5">
                  {commonMistakes.map((m) => (
                    <li
                      key={m}
                      className="px-2.5 py-1.5 rounded border border-amber-900/70 bg-amber-950/30 text-amber-100"
                    >
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activeTab === 'quiz' && hasQuiz && (
              <OperationQuiz key={operation.id} operationId={operation.id} />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
