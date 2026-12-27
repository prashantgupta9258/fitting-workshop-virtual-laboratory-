export type CenterFindingTool = 'jenny_caliper' | 'center_head';

export interface ScribedCenterLine {
  id: string;
  tool: CenterFindingTool;
  barAngleDeg: number;
  offsetFromCenterMm: number; // 0 for true diameter; radius - legOpening for jenny caliper
  createdAt: number;
}

export interface CenterFindingSnapshot {
  workpieceDiameterMm: number;
  workpieceRadiusMm: number;
  surfacePlateCleanPct: number;
  surfacePlateClean: boolean;
  vBlockFlush: boolean;
  roundBarSeated: boolean;
  selectedTool: CenterFindingTool;
  barRotationDeg: number;
  jennyOpeningMm: number;
  scribedLines: ScribedCenterLine[];
  angularSpreadOk: boolean;
  markedCenterMm: { xMm: number; yMm: number } | null;
  centerErrorMm: number | null;
  centerToleranceMm: number;
  completed: boolean;
  feedback: { status: 'good' | 'warn' | 'error'; message: string };
}

export const CENTER_FINDING_STORAGE_KEY = 'fwvl_center_finding_v1';
export const ROUND_BAR_DIAMETER_MM = 60.0;
export const ROUND_BAR_RADIUS_MM = ROUND_BAR_DIAMETER_MM / 2;
export const CENTER_POINT_TOL_MM = 1.8;
export const JENNY_RADIUS_TOL_MM = 2.0;

function hasIntersectingSpread(lines: ScribedCenterLine[]): boolean {
  if (lines.length < 2) return false;
  for (let i = 0; i < lines.length; i += 1) {
    for (let j = i + 1; j < lines.length; j += 1) {
      const diff = Math.abs(lines[i].barAngleDeg - lines[j].barAngleDeg) % 180;
      const acute = Math.min(diff, 180 - diff);
      if (acute >= 60) return true;
    }
  }
  return false;
}

export class CenterFindingState {
  public readonly workpieceDiameterMm = ROUND_BAR_DIAMETER_MM;
  public readonly workpieceRadiusMm = ROUND_BAR_RADIUS_MM;

  private surfacePlateCleanPct = 0;
  private vBlockFlush = false;
  private roundBarSeated = false;
  private selectedTool: CenterFindingTool = 'jenny_caliper';
  private barRotationDeg = 0;
  private jennyOpeningMm = 26.0;
  private scribedLines: ScribedCenterLine[] = [];
  private markedCenterMm: { xMm: number; yMm: number } | null = null;
  private listeners = new Set<() => void>();

  constructor(private enablePersistence = true) {
    if (this.enablePersistence) this.loadFromStorage();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    if (this.enablePersistence) this.saveToStorage();
    this.listeners.forEach((l) => l());
  }

  public wipeSurfacePlate(deltaPct = 25): void {
    this.surfacePlateCleanPct = Math.min(100, this.surfacePlateCleanPct + Math.max(10, deltaPct));
    this.emit();
  }

  public setVBlockFlush(flush: boolean): void {
    this.vBlockFlush = flush;
    if (!flush) this.roundBarSeated = false;
    this.emit();
  }

  public setRoundBarSeated(seated: boolean): { accepted: boolean; message: string } {
    if (seated && this.surfacePlateCleanPct < 100) {
      return { accepted: false, message: 'Clean the surface plate completely (100%) before seating the V-block and round bar.' };
    }
    if (seated && !this.vBlockFlush) {
      return { accepted: false, message: 'Seat the V-block flush on the clean surface plate first.' };
    }
    this.roundBarSeated = seated;
    this.emit();
    return {
      accepted: true,
      message: seated
        ? 'Ø60 mm round workpiece seated securely in the V-block.'
        : 'Round workpiece removed from V-block.',
    };
  }

  public selectTool(tool: CenterFindingTool): void {
    this.selectedTool = tool;
    this.emit();
  }

  public setBarRotation(angleDeg: number): void {
    this.barRotationDeg = ((Math.round(angleDeg) % 360) + 360) % 360;
    this.emit();
  }

  public setJennyOpening(mm: number): void {
    this.jennyOpeningMm = Math.max(5, Math.min(55, Number(mm.toFixed(1))));
    this.emit();
  }

  public scribeLine(): { accepted: boolean; message: string } {
    if (this.surfacePlateCleanPct < 100) {
      return { accepted: false, message: 'Ensure the surface plate is 100% clean before scribing.' };
    }
    if (!this.vBlockFlush || !this.roundBarSeated) {
      return { accepted: false, message: 'Seat both the V-block and the round bar securely before scribing.' };
    }
    let offsetFromCenterMm = 0;
    if (this.selectedTool === 'jenny_caliper') {
      offsetFromCenterMm = Number((this.workpieceRadiusMm - this.jennyOpeningMm).toFixed(2));
      if (Math.abs(offsetFromCenterMm) > 8.0) {
        return {
          accepted: false,
          message: `Jenny caliper opening (${this.jennyOpeningMm.toFixed(1)} mm) is too far from radius ${this.workpieceRadiusMm.toFixed(1)} mm.`,
        };
      }
    }
    const line: ScribedCenterLine = {
      id: `cf_${Date.now()}_${this.scribedLines.length}`,
      tool: this.selectedTool,
      barAngleDeg: this.barRotationDeg,
      offsetFromCenterMm,
      createdAt: Date.now(),
    };
    this.scribedLines = [...this.scribedLines, line];
    this.emit();
    if (this.selectedTool === 'jenny_caliper' && Math.abs(offsetFromCenterMm) > JENNY_RADIUS_TOL_MM) {
      return {
        accepted: true,
        message: `Chord line scribed at ${this.barRotationDeg}° (offset Δ ${offsetFromCenterMm >= 0 ? '+' : ''}${offsetFromCenterMm.toFixed(1)} mm — set near 30.0 mm for tighter center).`,
      };
    }
    return {
      accepted: true,
      message: `${this.selectedTool === 'jenny_caliper' ? 'Jenny caliper' : 'Center head'} line scribed at ${this.barRotationDeg}°. Rotate 90° and scribe another intersecting line.`,
    };
  }

  public clearLines(): void {
    this.scribedLines = [];
    this.markedCenterMm = null;
    this.emit();
  }

  public markCenterPoint(xMm: number, yMm: number): { accepted: boolean; message: string; errorMm: number } {
    const x = Number(xMm.toFixed(2));
    const y = Number(yMm.toFixed(2));
    const errorMm = Number(Math.hypot(x, y).toFixed(2));
    if (!hasIntersectingSpread(this.scribedLines)) {
      return {
        accepted: false,
        errorMm,
        message: 'Scribe at least 2 intersecting lines (≥60° apart) before marking the center point.',
      };
    }
    this.markedCenterMm = { xMm: x, yMm: y };
    this.emit();
    if (errorMm <= CENTER_POINT_TOL_MM) {
      return {
        accepted: true,
        errorMm,
        message: `Center point located accurately at (${x.toFixed(1)}, ${y.toFixed(1)}) mm (Δ ${errorMm.toFixed(2)} mm) — PASS!`,
      };
    }
    return {
      accepted: false,
      errorMm,
      message: `Marked point (${x.toFixed(1)}, ${y.toFixed(1)}) is ${errorMm.toFixed(2)} mm off center (limit ±${CENTER_POINT_TOL_MM} mm). Aim at the scribed line intersection.`,
    };
  }

  public getSnapshot(): CenterFindingSnapshot {
    const surfacePlateClean = this.surfacePlateCleanPct >= 100;
    const angularSpreadOk = hasIntersectingSpread(this.scribedLines);
    const centerErrorMm = this.markedCenterMm
      ? Number(Math.hypot(this.markedCenterMm.xMm, this.markedCenterMm.yMm).toFixed(2))
      : null;
    const completed = Boolean(
      surfacePlateClean &&
        this.vBlockFlush &&
        this.roundBarSeated &&
        angularSpreadOk &&
        centerErrorMm !== null &&
        centerErrorMm <= CENTER_POINT_TOL_MM,
    );

    let feedback: { status: 'good' | 'warn' | 'error'; message: string };
    if (completed) {
      feedback = {
        status: 'good',
        message: `Center located accurately (Δ ${centerErrorMm!.toFixed(2)} mm ≤ ±${CENTER_POINT_TOL_MM} mm). Ready for center punching!`,
      };
    } else if (!surfacePlateClean) {
      feedback = {
        status: 'warn',
        message: `Step 1: Wipe the surface plate clean (${this.surfacePlateCleanPct}%).`,
      };
    } else if (!this.vBlockFlush || !this.roundBarSeated) {
      feedback = {
        status: 'warn',
        message: 'Step 2: Seat the V-block flush and clamp the Ø60 mm round bar securely inside the V-groove.',
      };
    } else if (!angularSpreadOk) {
      feedback = {
        status: 'warn',
        message: `Step 3: Scribe at least 2 intersecting lines ≥60° apart (${this.scribedLines.length} scribed).`,
      };
    } else if (centerErrorMm !== null && centerErrorMm > CENTER_POINT_TOL_MM) {
      feedback = {
        status: 'error',
        message: `Marked center is ${centerErrorMm.toFixed(2)} mm off true center — tap right on the scribed intersection!`,
      };
    } else {
      feedback = {
        status: 'warn',
        message: 'Step 4: Tap directly on the intersecting lines on the round face to mark the true center point.',
      };
    }

    return {
      workpieceDiameterMm: this.workpieceDiameterMm,
      workpieceRadiusMm: this.workpieceRadiusMm,
      surfacePlateCleanPct: this.surfacePlateCleanPct,
      surfacePlateClean,
      vBlockFlush: this.vBlockFlush,
      roundBarSeated: this.roundBarSeated,
      selectedTool: this.selectedTool,
      barRotationDeg: this.barRotationDeg,
      jennyOpeningMm: this.jennyOpeningMm,
      scribedLines: [...this.scribedLines],
      angularSpreadOk,
      markedCenterMm: this.markedCenterMm ? { ...this.markedCenterMm } : null,
      centerErrorMm,
      centerToleranceMm: CENTER_POINT_TOL_MM,
      completed,
      feedback,
    };
  }

  public saveToStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(
        CENTER_FINDING_STORAGE_KEY,
        JSON.stringify({
          surfacePlateCleanPct: this.surfacePlateCleanPct,
          vBlockFlush: this.vBlockFlush,
          roundBarSeated: this.roundBarSeated,
          selectedTool: this.selectedTool,
          barRotationDeg: this.barRotationDeg,
          jennyOpeningMm: this.jennyOpeningMm,
          scribedLines: this.scribedLines,
          markedCenterMm: this.markedCenterMm,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  public loadFromStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(CENTER_FINDING_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      if (typeof data.surfacePlateCleanPct === 'number') this.surfacePlateCleanPct = data.surfacePlateCleanPct;
      this.vBlockFlush = Boolean(data.vBlockFlush);
      this.roundBarSeated = Boolean(data.roundBarSeated);
      if (data.selectedTool === 'center_head' || data.selectedTool === 'jenny_caliper') {
        this.selectedTool = data.selectedTool;
      }
      if (typeof data.barRotationDeg === 'number') this.barRotationDeg = data.barRotationDeg;
      if (typeof data.jennyOpeningMm === 'number') this.jennyOpeningMm = data.jennyOpeningMm;
      if (Array.isArray(data.scribedLines)) this.scribedLines = data.scribedLines;
      if (data.markedCenterMm && typeof data.markedCenterMm.xMm === 'number') {
        this.markedCenterMm = data.markedCenterMm;
      }
    } catch {
      // Ignore
    }
  }

  public reset(): void {
    this.surfacePlateCleanPct = 0;
    this.vBlockFlush = false;
    this.roundBarSeated = false;
    this.selectedTool = 'jenny_caliper';
    this.barRotationDeg = 0;
    this.jennyOpeningMm = 26.0;
    this.scribedLines = [];
    this.markedCenterMm = null;
    if (this.enablePersistence && typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(CENTER_FINDING_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    this.emit();
  }
}
