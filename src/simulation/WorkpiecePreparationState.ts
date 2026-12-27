import {
  ALL_INSPECTION_REGIONS,
  EDGE_LABELS,
  EXERCISE_WORKPIECE_SPEC,
  InspectionRegionId,
  OP01_STORAGE_KEY,
  REGION_LABELS,
  SURFACE_CELL_COUNT,
  SURFACE_GRID_SIZE,
  WorkpieceEdgeId,
} from '../config/operation01Config';

export type Op01StepId =
  | 'identify'
  | 'inspect'
  | 'clean'
  | 'edges'
  | 'vice'
  | 'reference'
  | 'complete';

export type EdgeBurrStatus = 'burred' | 'filing' | 'smooth';

export interface EdgeConditionState {
  burrStatus: EdgeBurrStatus;
  filingProgress: number; // 0..100
  inspected: boolean;
  reinspectedAfterFiling: boolean;
}

export interface Op01Snapshot {
  workpieceId: string;
  dimensionsMm: { length: number; width: number; thickness: number };
  step: Op01StepId;
  stepNumber: number;
  identifiedCorrectly: boolean;
  inspectedRegions: InspectionRegionId[];
  initialInspectionComplete: boolean;
  brushGrid: number[];
  clothGrid: number[];
  brushProgress: number;
  clothProgress: number;
  surfaceCleanliness: number;
  surfaceCleaningComplete: boolean;
  edges: Record<WorkpieceEdgeId, EdgeConditionState>;
  edgeInspectionComplete: boolean;
  edgePreparationComplete: boolean;
  viceOpenedSufficiently: boolean;
  workpieceSeatedInVice: boolean;
  viceAlignedCorrectly: boolean;
  clamped: boolean;
  stabilityChecked: boolean;
  viceSetupComplete: boolean;
  ruleCheckedOnEdge: boolean;
  squareCheckedOnEdge: boolean;
  referenceEdge: WorkpieceEdgeId | null;
  preparationComplete: boolean;
  transferredToWb02: boolean;
  instructorMessage: string;
  errorMessage: string | null;
  lastUpdatedAt: number;
}

function createInitialEdges(): Record<WorkpieceEdgeId, EdgeConditionState> {
  const burred = new Set(EXERCISE_WORKPIECE_SPEC.initialBurredEdges);
  const make = (id: WorkpieceEdgeId): EdgeConditionState => ({
    burrStatus: burred.has(id) ? 'burred' : 'smooth',
    filingProgress: burred.has(id) ? 0 : 100,
    inspected: false,
    reinspectedAfterFiling: !burred.has(id),
  });
  return {
    front: make('front'),
    back: make('back'),
    left: make('left'),
    right: make('right'),
  };
}

function averageGrid(grid: number[]): number {
  let sum = 0;
  for (let i = 0; i < grid.length; i++) sum += grid[i];
  return Math.round(Math.min(100, Math.max(0, sum / grid.length)));
}

/**
 * Pure, decoupled Operation 01 workpiece condition & practical step tracker.
 * Persists across workbench transfers and page reloads via localStorage.
 */
export class WorkpiecePreparationState {
  public readonly workpieceId = EXERCISE_WORKPIECE_SPEC.canonicalId;
  public readonly dimensionsMm = {
    length: EXERCISE_WORKPIECE_SPEC.lengthMm,
    width: EXERCISE_WORKPIECE_SPEC.widthMm,
    thickness: EXERCISE_WORKPIECE_SPEC.thicknessMm,
  };

  private identifiedCorrectly = false;
  private inspectedRegions = new Set<InspectionRegionId>();
  private brushGrid = new Array<number>(SURFACE_CELL_COUNT).fill(0);
  private clothGrid = new Array<number>(SURFACE_CELL_COUNT).fill(0);
  private edges: Record<WorkpieceEdgeId, EdgeConditionState> = createInitialEdges();

  private viceOpenedSufficiently = false;
  private workpieceSeatedInVice = false;
  private viceAlignedCorrectly = false;
  private clamped = false;
  private stabilityChecked = false;

  private ruleCheckedOnEdge = false;
  private squareCheckedOnEdge = false;
  private referenceEdge: WorkpieceEdgeId | null = null;
  private preparationComplete = false;
  private transferredToWb02 = false;

  private errorMessage: string | null = null;
  private lastUpdatedAt = 0;
  private listeners = new Set<(snap: Op01Snapshot) => void>();

  constructor(private enablePersistence = true) {
    if (this.enablePersistence) {
      this.loadFromStorage();
    }
  }

  public subscribe(listener: (snap: Op01Snapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.lastUpdatedAt = Date.now();
    if (this.enablePersistence) {
      this.saveToStorage();
    }
    const snap = this.getSnapshot();
    this.listeners.forEach((l) => l(snap));
  }

  public setError(msg: string | null): void {
    if (this.errorMessage === msg) return;
    this.errorMessage = msg;
    this.emit();
  }

  public clearError(): void {
    this.setError(null);
  }

  // --- Step 01: Identify the Workpiece ---
  public reportWrongWorkpiece(reason: string): void {
    this.errorMessage = reason;
    this.emit();
  }

  public confirmCorrectWorkpiece(): boolean {
    if (this.identifiedCorrectly) return false;
    this.identifiedCorrectly = true;
    this.errorMessage = null;
    this.emit();
    return true;
  }

  // --- Step 02: Initial Visual Inspection ---
  public recordInspectionRegion(region: InspectionRegionId): boolean {
    if (!this.identifiedCorrectly) {
      this.confirmCorrectWorkpiece();
    }
    const added = !this.inspectedRegions.has(region);
    if (added) {
      this.inspectedRegions.add(region);
      this.errorMessage = null;
      this.emit();
    }
    return added;
  }

  public isInitialInspectionComplete(): boolean {
    return ALL_INSPECTION_REGIONS.every((r) => this.inspectedRegions.has(r));
  }

  // --- Step 03: Physical Surface Cleaning (4x4 grid, no one-click!) ---
  public applyBrushContact(u: number, v: number, motionAmount: number): { changed: boolean; cellIndex: number; progress: number } {
    if (motionAmount <= 0.0001) return { changed: false, cellIndex: -1, progress: this.getBrushProgress() };
    if (!this.identifiedCorrectly) {
      this.errorMessage = 'Identify the 100 × 60 × 8 mm mild-steel plate before cleaning.';
      this.emit();
      return { changed: false, cellIndex: -1, progress: this.getBrushProgress() };
    }
    const col = Math.max(0, Math.min(SURFACE_GRID_SIZE - 1, Math.floor(u * SURFACE_GRID_SIZE)));
    const row = Math.max(0, Math.min(SURFACE_GRID_SIZE - 1, Math.floor(v * SURFACE_GRID_SIZE)));
    const idx = row * SURFACE_GRID_SIZE + col;
    const prev = this.brushGrid[idx];
    if (prev >= 100) return { changed: false, cellIndex: idx, progress: this.getBrushProgress() };

    const gain = Math.min(34, motionAmount * 140);
    // Affect primary contacted cell and lightly blend immediate orthogonal neighbor
    this.brushGrid[idx] = Math.min(100, prev + gain);
    if (col + 1 < SURFACE_GRID_SIZE) {
      this.brushGrid[idx + 1] = Math.min(100, this.brushGrid[idx + 1] + gain * 0.32);
    }
    if (row + 1 < SURFACE_GRID_SIZE) {
      this.brushGrid[idx + SURFACE_GRID_SIZE] = Math.min(
        100,
        this.brushGrid[idx + SURFACE_GRID_SIZE] + gain * 0.32,
      );
    }

    this.errorMessage = null;
    this.emit();
    return { changed: true, cellIndex: idx, progress: this.getBrushProgress() };
  }

  public applyClothContact(u: number, v: number, motionAmount: number): { changed: boolean; cellIndex: number; progress: number } {
    if (motionAmount <= 0.0001) return { changed: false, cellIndex: -1, progress: this.getClothProgress() };
    if (this.getBrushProgress() < 40) {
      this.errorMessage = 'Use the steel wire brush first to loosen mill scale and rust.';
      this.emit();
      return { changed: false, cellIndex: -1, progress: this.getClothProgress() };
    }
    const col = Math.max(0, Math.min(SURFACE_GRID_SIZE - 1, Math.floor(u * SURFACE_GRID_SIZE)));
    const row = Math.max(0, Math.min(SURFACE_GRID_SIZE - 1, Math.floor(v * SURFACE_GRID_SIZE)));
    const idx = row * SURFACE_GRID_SIZE + col;
    const maxAllowed = Math.max(25, this.brushGrid[idx]);
    const prev = this.clothGrid[idx];
    if (prev >= maxAllowed) return { changed: false, cellIndex: idx, progress: this.getClothProgress() };

    const gain = Math.min(38, motionAmount * 155);
    this.clothGrid[idx] = Math.min(maxAllowed, prev + gain);
    if (col - 1 >= 0) {
      const nb = idx - 1;
      this.clothGrid[nb] = Math.min(Math.max(25, this.brushGrid[nb]), this.clothGrid[nb] + gain * 0.35);
    }
    if (row - 1 >= 0) {
      const nb = idx - SURFACE_GRID_SIZE;
      this.clothGrid[nb] = Math.min(Math.max(25, this.brushGrid[nb]), this.clothGrid[nb] + gain * 0.35);
    }

    this.errorMessage = null;
    this.emit();
    return { changed: true, cellIndex: idx, progress: this.getClothProgress() };
  }

  public getBrushProgress(): number {
    return averageGrid(this.brushGrid);
  }

  public getClothProgress(): number {
    return averageGrid(this.clothGrid);
  }

  public getSurfaceCleanliness(): number {
    return Math.round(this.getBrushProgress() * 0.55 + this.getClothProgress() * 0.45);
  }

  public isSurfaceCleaningComplete(): boolean {
    return this.getBrushProgress() >= 82 && this.getClothProgress() >= 80;
  }

  // --- Step 04: Edge & Burr Inspection + Filing ---
  public inspectEdge(edge: WorkpieceEdgeId): EdgeConditionState {
    const e = this.edges[edge];
    e.inspected = true;
    this.inspectedRegions.add(`edge_${edge}` as InspectionRegionId);
    if (e.burrStatus === 'smooth') {
      e.reinspectedAfterFiling = true;
    }
    this.errorMessage = null;
    this.emit();
    return { ...e };
  }

  public applyFileStroke(
    edge: WorkpieceEdgeId,
    motionAmount: number,
  ): { changed: boolean; edgeState: EdgeConditionState } {
    const e = this.edges[edge];
    if (motionAmount <= 0.0001) return { changed: false, edgeState: { ...e } };
    if (this.getSurfaceCleanliness() < 35) {
      this.errorMessage = 'Clean loose rust and scale from the workpiece before filing edges.';
      this.emit();
      return { changed: false, edgeState: { ...e } };
    }

    e.inspected = true;
    if (e.burrStatus === 'smooth') {
      return { changed: false, edgeState: { ...e } };
    }

    const gain = Math.min(28, motionAmount * 120);
    e.filingProgress = Math.min(100, e.filingProgress + gain);
    e.burrStatus = e.filingProgress >= 95 ? 'smooth' : 'filing';
    if (e.burrStatus === 'smooth') {
      e.filingProgress = 100;
    }

    this.errorMessage = null;
    this.emit();
    return { changed: true, edgeState: { ...e } };
  }

  public isEdgeInspectionComplete(): boolean {
    return (['front', 'back', 'left', 'right'] as WorkpieceEdgeId[]).every(
      (k) => this.edges[k].inspected,
    );
  }

  public isEdgePreparationComplete(): boolean {
    return (['front', 'back', 'left', 'right'] as WorkpieceEdgeId[]).every(
      (k) => this.edges[k].burrStatus === 'smooth' && this.edges[k].reinspectedAfterFiling,
    );
  }

  // --- Step 05: Bench Vice Setup ---
  public setViceJawOpened(jawMm: number): void {
    if (jawMm >= EXERCISE_WORKPIECE_SPEC.widthMm + 4 && !this.viceOpenedSufficiently) {
      this.viceOpenedSufficiently = true;
      this.errorMessage = null;
      this.emit();
    }
  }

  public setWorkpieceSeatedInVice(seated: boolean, alignedCorrectly = true): void {
    const changed =
      this.workpieceSeatedInVice !== seated || this.viceAlignedCorrectly !== alignedCorrectly;
    this.workpieceSeatedInVice = seated;
    this.viceAlignedCorrectly = seated && alignedCorrectly;
    if (!seated) {
      this.clamped = false;
    } else if (!alignedCorrectly) {
      this.errorMessage = 'Workpiece is misaligned between the jaws. Re-seat squarely before clamping.';
    } else {
      this.errorMessage = null;
    }
    if (changed) this.emit();
  }

  public setClampedState(clamped: boolean): void {
    if (clamped && this.workpieceSeatedInVice && !this.viceAlignedCorrectly) {
      this.errorMessage = 'Cannot clamp a misaligned workpiece. Re-center it inside the jaws.';
      this.emit();
      return;
    }
    if (this.clamped === clamped) return;
    this.clamped = clamped;
    if (clamped) {
      this.errorMessage = null;
    }
    this.emit();
  }

  public confirmStabilityChecked(): boolean {
    if (!this.clamped) {
      this.errorMessage = 'Close the bench vice handle until the workpiece is clamped at 60 mm first.';
      this.emit();
      return false;
    }
    if (!this.stabilityChecked) {
      this.stabilityChecked = true;
      this.errorMessage = null;
      this.emit();
    }
    return true;
  }

  public isViceSetupComplete(): boolean {
    return this.viceOpenedSufficiently && this.stabilityChecked;
  }

  // --- Step 06: Reference Edge Identification ---
  public recordRuleCheckOnEdge(): void {
    if (!this.ruleCheckedOnEdge) {
      this.ruleCheckedOnEdge = true;
      this.errorMessage = null;
      this.emit();
    }
  }

  public recordSquareCheckOnEdge(): void {
    if (!this.squareCheckedOnEdge) {
      this.squareCheckedOnEdge = true;
      this.errorMessage = null;
      this.emit();
    }
  }

  public selectReferenceEdge(edge: WorkpieceEdgeId): boolean {
    if (this.edges[edge].burrStatus !== 'smooth') {
      this.errorMessage = `The ${EDGE_LABELS[edge]} still has burrs. File it smooth before selecting it as your datum edge.`;
      this.emit();
      return false;
    }
    if (!this.ruleCheckedOnEdge && !this.squareCheckedOnEdge) {
      this.errorMessage = 'Check the edge with the Steel Rule or Try Square before confirming it as your reference edge.';
      this.emit();
      return false;
    }
    this.referenceEdge = edge;
    this.errorMessage = null;
    this.evaluateCompletion();
    this.emit();
    return true;
  }

  public markTransferredToWb02(): void {
    if (!this.preparationComplete) return;
    if (!this.transferredToWb02) {
      this.transferredToWb02 = true;
      this.emit();
    }
  }

  public evaluateCompletion(): boolean {
    const complete =
      this.identifiedCorrectly &&
      this.isInitialInspectionComplete() &&
      this.isSurfaceCleaningComplete() &&
      this.isEdgeInspectionComplete() &&
      this.isEdgePreparationComplete() &&
      this.isViceSetupComplete() &&
      this.referenceEdge !== null;
    this.preparationComplete = complete;
    return complete;
  }

  public getCurrentStep(): { step: Op01StepId; stepNumber: number } {
    this.evaluateCompletion();
    if (this.preparationComplete) return { step: 'complete', stepNumber: 6 };
    if (!this.identifiedCorrectly) return { step: 'identify', stepNumber: 1 };
    if (!this.isInitialInspectionComplete()) return { step: 'inspect', stepNumber: 2 };
    if (!this.isSurfaceCleaningComplete()) return { step: 'clean', stepNumber: 3 };
    if (!this.isEdgeInspectionComplete() || !this.isEdgePreparationComplete()) {
      return { step: 'edges', stepNumber: 4 };
    }
    if (!this.isViceSetupComplete()) return { step: 'vice', stepNumber: 5 };
    return { step: 'reference', stepNumber: 6 };
  }

  private buildInstructorMessage(step: Op01StepId): string {
    switch (step) {
      case 'identify':
        return 'Identify the assigned mild-steel workpiece (100 × 60 × 8 mm) from the Workbench 01 tray.';
      case 'inspect': {
        const missing = ALL_INSPECTION_REGIONS.filter((r) => !this.inspectedRegions.has(r));
        const nextHint = missing.length > 0 ? REGION_LABELS[missing[0]] : 'all regions';
        return `Inspect the workpiece closely (I / VIEW & drag to rotate). Next region: ${nextHint}.`;
      }
      case 'clean':
        if (this.getBrushProgress() < 82) {
          return 'Select the steel brush and scrub across the dirty steel surface (hold LMB + move).';
        }
        return 'Return the brush, pick up the cleaning cloth, and wipe the brushed surface clean.';
      case 'edges': {
        const burred = (['front', 'right', 'back', 'left'] as WorkpieceEdgeId[]).find(
          (e) => this.edges[e].burrStatus !== 'smooth',
        );
        if (burred) {
          return `Pick up the flat file and deburr the ${EDGE_LABELS[burred]} with controlled strokes.`;
        }
        const needCheck = (['front', 'right', 'back', 'left'] as WorkpieceEdgeId[]).find(
          (e) => !this.edges[e].reinspectedAfterFiling,
        );
        return needCheck
          ? `Inspect the filed ${EDGE_LABELS[needCheck]} again to verify smoothness.`
          : 'Inspect all four workpiece edges for remaining burrs.';
      }
      case 'vice':
        if (!this.viceOpenedSufficiently) {
          return 'Open the bench vice handle (LMB) until jaws exceed 64 mm.';
        }
        if (!this.workpieceSeatedInVice) {
          return 'Pick up the prepared workpiece and seat it between the vice jaws.';
        }
        if (!this.clamped) {
          return 'Rotate the bench vice handle to close the jaws until the workpiece is clamped at 60 mm.';
        }
        return 'Inspect the clamped workpiece (E / LMB) to confirm it is stable.';
      case 'reference':
        if (!this.ruleCheckedOnEdge && !this.squareCheckedOnEdge) {
          return 'Check an edge using the steel rule or try square before selecting your reference edge.';
        }
        return 'Confirm a smooth datum/reference edge (E on edge or choose edge button).';
      case 'complete':
        return 'OPERATION 01 — WORKPIECE PREPARATION COMPLETED. Transfer this same workpiece to Workbench 02.';
    }
  }

  public getSnapshot(): Op01Snapshot {
    const { step, stepNumber } = this.getCurrentStep();
    return {
      workpieceId: this.workpieceId,
      dimensionsMm: { ...this.dimensionsMm },
      step,
      stepNumber,
      identifiedCorrectly: this.identifiedCorrectly,
      inspectedRegions: Array.from(this.inspectedRegions),
      initialInspectionComplete: this.isInitialInspectionComplete(),
      brushGrid: [...this.brushGrid],
      clothGrid: [...this.clothGrid],
      brushProgress: this.getBrushProgress(),
      clothProgress: this.getClothProgress(),
      surfaceCleanliness: this.getSurfaceCleanliness(),
      surfaceCleaningComplete: this.isSurfaceCleaningComplete(),
      edges: {
        front: { ...this.edges.front },
        back: { ...this.edges.back },
        left: { ...this.edges.left },
        right: { ...this.edges.right },
      },
      edgeInspectionComplete: this.isEdgeInspectionComplete(),
      edgePreparationComplete: this.isEdgePreparationComplete(),
      viceOpenedSufficiently: this.viceOpenedSufficiently,
      workpieceSeatedInVice: this.workpieceSeatedInVice,
      viceAlignedCorrectly: this.viceAlignedCorrectly,
      clamped: this.clamped,
      stabilityChecked: this.stabilityChecked,
      viceSetupComplete: this.isViceSetupComplete(),
      ruleCheckedOnEdge: this.ruleCheckedOnEdge,
      squareCheckedOnEdge: this.squareCheckedOnEdge,
      referenceEdge: this.referenceEdge,
      preparationComplete: this.preparationComplete,
      transferredToWb02: this.transferredToWb02,
      instructorMessage: this.buildInstructorMessage(step),
      errorMessage: this.errorMessage,
      lastUpdatedAt: this.lastUpdatedAt,
    };
  }

  public saveToStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const data = {
        identifiedCorrectly: this.identifiedCorrectly,
        inspectedRegions: Array.from(this.inspectedRegions),
        brushGrid: this.brushGrid,
        clothGrid: this.clothGrid,
        edges: this.edges,
        viceOpenedSufficiently: this.viceOpenedSufficiently,
        workpieceSeatedInVice: this.workpieceSeatedInVice,
        viceAlignedCorrectly: this.viceAlignedCorrectly,
        clamped: this.clamped,
        stabilityChecked: this.stabilityChecked,
        ruleCheckedOnEdge: this.ruleCheckedOnEdge,
        squareCheckedOnEdge: this.squareCheckedOnEdge,
        referenceEdge: this.referenceEdge,
        preparationComplete: this.preparationComplete,
        transferredToWb02: this.transferredToWb02,
      };
      localStorage.setItem(OP01_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota/sandbox failures
    }
  }

  public loadFromStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(OP01_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data !== 'object' || !data) return;
      this.identifiedCorrectly = Boolean(data.identifiedCorrectly);
      if (Array.isArray(data.inspectedRegions)) {
        this.inspectedRegions = new Set(data.inspectedRegions);
      }
      if (Array.isArray(data.brushGrid) && data.brushGrid.length === SURFACE_CELL_COUNT) {
        this.brushGrid = data.brushGrid.map((v: number) => Math.max(0, Math.min(100, Number(v) || 0)));
      }
      if (Array.isArray(data.clothGrid) && data.clothGrid.length === SURFACE_CELL_COUNT) {
        this.clothGrid = data.clothGrid.map((v: number) => Math.max(0, Math.min(100, Number(v) || 0)));
      }
      if (data.edges) {
        this.edges = { ...createInitialEdges(), ...data.edges };
      }
      this.viceOpenedSufficiently = Boolean(data.viceOpenedSufficiently);
      this.workpieceSeatedInVice = Boolean(data.workpieceSeatedInVice);
      this.viceAlignedCorrectly = Boolean(data.viceAlignedCorrectly);
      this.clamped = Boolean(data.clamped);
      this.stabilityChecked = Boolean(data.stabilityChecked);
      this.ruleCheckedOnEdge = Boolean(data.ruleCheckedOnEdge);
      this.squareCheckedOnEdge = Boolean(data.squareCheckedOnEdge);
      this.referenceEdge = data.referenceEdge ?? null;
      this.preparationComplete = Boolean(data.preparationComplete);
      this.transferredToWb02 = Boolean(data.transferredToWb02);
    } catch {
      // Ignore malformed storage
    }
  }

  public reset(): void {
    this.identifiedCorrectly = false;
    this.inspectedRegions.clear();
    this.brushGrid = new Array<number>(SURFACE_CELL_COUNT).fill(0);
    this.clothGrid = new Array<number>(SURFACE_CELL_COUNT).fill(0);
    this.edges = createInitialEdges();
    this.viceOpenedSufficiently = false;
    this.workpieceSeatedInVice = false;
    this.viceAlignedCorrectly = false;
    this.clamped = false;
    this.stabilityChecked = false;
    this.ruleCheckedOnEdge = false;
    this.squareCheckedOnEdge = false;
    this.referenceEdge = null;
    this.preparationComplete = false;
    this.transferredToWb02 = false;
    this.errorMessage = null;
    if (this.enablePersistence && typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(OP01_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    this.emit();
  }
}
