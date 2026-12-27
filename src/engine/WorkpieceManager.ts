import { EXERCISE_WORKPIECE_SPEC } from '../config/operation01Config';
import { FinalInspectionState, Op05Snapshot } from '../simulation/FinalInspectionState';
import { GeometricalLayoutState, Op04Snapshot } from '../simulation/GeometricalLayoutState';
import { MeasurementPracticalState, Op02Snapshot } from '../simulation/MeasurementPracticalState';
import { Op03Snapshot, SurfaceMarkingState } from '../simulation/SurfaceMarkingState';
import { Op01Snapshot, WorkpiecePreparationState } from '../simulation/WorkpiecePreparationState';
import { StationId } from '../types/workshop';

export interface WorkpieceState {
  id: string;
  stationId: StationId;
  material: 'Mild Steel (IS 2062 E250)';
  dimensionsMm: { length: number; width: number; thickness: number };
  surfaceCleaned: boolean;
  prussianBlueApplied: boolean;
  scribedLinesCount: number;
  centrePunchMarksCount: number;
  inspectionVerified: boolean;
}

/**
 * Manages the physical state and engineering metadata of mild-steel workpieces
 * across all five workshop stations, backed by persistent Operation 01–05 state machines.
 */
export class WorkpieceManager {
  private workpieces = new Map<string, WorkpieceState>();
  public readonly op01 = new WorkpiecePreparationState(true);
  public readonly op02 = new MeasurementPracticalState(true);
  public readonly op03 = new SurfaceMarkingState(true);
  public readonly op04 = new GeometricalLayoutState(true);
  public readonly op05 = new FinalInspectionState(true);

  public registerWorkpiece(
    id: string,
    stationId: StationId,
    prussianBlueApplied = false,
  ): WorkpieceState {
    const state: WorkpieceState = {
      id,
      stationId,
      material: 'Mild Steel (IS 2062 E250)',
      dimensionsMm: {
        length: EXERCISE_WORKPIECE_SPEC.lengthMm,
        width: EXERCISE_WORKPIECE_SPEC.widthMm,
        thickness: EXERCISE_WORKPIECE_SPEC.thicknessMm,
      },
      surfaceCleaned: stationId !== 'workbench_01',
      prussianBlueApplied,
      scribedLinesCount: stationId === 'workbench_04' || stationId === 'workbench_05' ? 4 : 0,
      centrePunchMarksCount: stationId === 'workbench_05' ? 6 : 0,
      inspectionVerified: false,
    };
    this.workpieces.set(id, state);
    return state;
  }

  public getWorkpiece(id: string): WorkpieceState | undefined {
    return this.workpieces.get(id);
  }

  public getOp01Snapshot(): Op01Snapshot {
    return this.op01.getSnapshot();
  }

  public getOp02Snapshot(): Op02Snapshot {
    return this.op02.getSnapshot();
  }

  public getOp03Snapshot(): Op03Snapshot {
    return this.op03.getSnapshot();
  }

  public getOp04Snapshot(): Op04Snapshot {
    return this.op04.getSnapshot();
  }

  public getOp05Snapshot(): Op05Snapshot {
    return this.op05.computeSnapshot(
      this.op01.getSnapshot(),
      this.op02.getSnapshot(),
      this.op03.getSnapshot(),
      this.op04.getSnapshot(),
    );
  }

  public reset(): void {
    this.workpieces.clear();
  }

  public resetPracticalProgress(): void {
    this.op01.reset();
  }

  public resetOp02Progress(): void {
    this.op02.reset();
  }

  public resetOp03Progress(): void {
    this.op03.reset();
  }

  public resetOp04Progress(): void {
    this.op04.reset();
  }

  public resetOp05Progress(): void {
    this.op05.reset();
  }
}
