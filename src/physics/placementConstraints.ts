import { WORKBENCH_STATIONS } from '../config/workshopConfig';
import { StationId, Vec3 } from '../types/workshop';

export interface PlacedFootprint {
  id: string;
  localX: number;
  localZ: number;
  radiusM: number;
  surfaceY: number;
}

export interface PlacementZone {
  id: string;
  stationId: StationId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  surfaceY: number;
  isViceClampZone?: boolean;
}

export interface PlacementResult {
  valid: boolean;
  localPos: Vec3;
  surfaceY: number;
  clampedInVice: boolean;
  reason?: string;
}

export const WORKPIECE_WIDTH_MM = 60;
export const VICE_CLAMP_CLEARANCE_MM = 64;

const BENCH_EDGE_MARGIN = 0.06;

export function getStationSupportZones(stationId: StationId): PlacementZone[] {
  const station = WORKBENCH_STATIONS.find((s) => s.id === stationId);
  if (!station) return [];
  const halfW = station.benchDimensions.width / 2;
  const halfD = station.benchDimensions.depth / 2;
  const h = station.benchDimensions.height;

  const zones: PlacementZone[] = [
    {
      id: `${stationId}_top`,
      stationId,
      minX: -halfW + BENCH_EDGE_MARGIN,
      maxX: halfW - BENCH_EDGE_MARGIN,
      minZ: -halfD + BENCH_EDGE_MARGIN,
      maxZ: halfD - BENCH_EDGE_MARGIN,
      surfaceY: h,
    },
  ];

  if (stationId === 'workbench_01') {
    zones.unshift({
      id: 'wb01_bench_vice',
      stationId,
      minX: -0.84,
      maxX: -0.60,
      minZ: 0.24,
      maxZ: 0.44,
      surfaceY: h + 0.145,
      isViceClampZone: true,
    });
    zones.push({
      id: 'wb01_workpiece_support',
      stationId,
      minX: -0.50,
      maxX: -0.26,
      minZ: -0.34,
      maxZ: -0.02,
      surfaceY: h + 0.039,
    });
  } else if (stationId === 'workbench_02') {
    zones.unshift({
      id: 'wb02_workpiece_support',
      stationId,
      minX: -0.32,
      maxX: -0.04,
      minZ: -0.34,
      maxZ: -0.04,
      surfaceY: h + 0.039,
    });
  } else if (stationId === 'workbench_03') {
    zones.unshift({
      id: 'wb03_surface_plate',
      stationId,
      minX: -0.52,
      maxX: 0.04,
      minZ: -0.20,
      maxZ: 0.24,
      surfaceY: h + 0.082,
    });
  } else if (stationId === 'workbench_04') {
    zones.unshift({
      id: 'wb04_workpiece_support',
      stationId,
      minX: 0.48,
      maxX: 0.64,
      minZ: -0.01,
      maxZ: 0.13,
      surfaceY: h + 0.047,
    });
  } else if (stationId === 'workbench_05') {
    zones.unshift({
      id: 'wb05_inspection_table',
      stationId,
      minX: -0.87,
      maxX: -0.23,
      minZ: -0.22,
      maxZ: 0.26,
      surfaceY: h + 0.022,
    });
  }

  return zones;
}

export function resolveWorkbenchPlacement(params: {
  stationId: StationId;
  targetId: string;
  objectId: string;
  isWorkpiece: boolean;
  desiredLocalX: number;
  desiredLocalZ: number;
  objectHalfExtentsM: Vec3;
  existingFootprints: PlacedFootprint[];
  viceJawOpeningMm?: number;
}): PlacementResult {
  const {
    stationId,
    targetId,
    objectId,
    isWorkpiece,
    desiredLocalX,
    desiredLocalZ,
    objectHalfExtentsM,
    existingFootprints,
    viceJawOpeningMm = 35,
  } = params;

  const zones = getStationSupportZones(stationId);
  const benchZone = zones.find((z) => z.id === `${stationId}_top`);
  if (!benchZone) {
    return {
      valid: false,
      localPos: { x: desiredLocalX, y: 0.88, z: desiredLocalZ },
      surfaceY: 0.88,
      clampedInVice: false,
      reason: 'Unknown workbench station.',
    };
  }

  // Dedicated Bench Vice clamping check
  if (targetId === 'wb01_bench_vice') {
    if (!isWorkpiece) {
      return {
        valid: false,
        localPos: { x: -0.72, y: benchZone.surfaceY, z: 0.35 },
        surfaceY: benchZone.surfaceY,
        clampedInVice: false,
        reason: 'Only the steel workpiece can be clamped inside the bench vice.',
      };
    }
    if (viceJawOpeningMm < VICE_CLAMP_CLEARANCE_MM) {
      return {
        valid: false,
        localPos: { x: -0.72, y: benchZone.surfaceY + 0.145, z: 0.355 },
        surfaceY: benchZone.surfaceY + 0.145,
        clampedInVice: false,
        reason: `Open Bench Vice jaws to at least ${VICE_CLAMP_CLEARANCE_MM} mm first (currently ${Math.round(viceJawOpeningMm)} mm).`,
      };
    }
    // Seat flush & clearly visible between the fixed jaw face (0.28 + 0.053 = 0.333)
    // and movable jaw at exact 60 mm center (0.363), perched cleanly near top of jaw plates (h + 0.228).
    const viceJawCenterZ = 0.28 + 0.053 + WORKPIECE_WIDTH_MM * 0.0005;
    return {
      valid: true,
      localPos: { x: -0.72, y: benchZone.surfaceY + 0.228, z: viceJawCenterZ },
      surfaceY: benchZone.surfaceY + 0.228,
      clampedInVice: true,
    };
  }

  // Check if targeting a raised fixture pad (surface plate, workpiece support, inspection table)
  let activeZone = benchZone;
  if (targetId !== stationId) {
    const matched = zones.find((z) => z.id === targetId && !z.isViceClampZone);
    if (matched) activeZone = matched;
  } else {
    // Auto-elevate if dropping directly over a raised surface plate/pad
    const raised = zones.find(
      (z) =>
        !z.isViceClampZone &&
        z.id !== benchZone.id &&
        desiredLocalX >= z.minX &&
        desiredLocalX <= z.maxX &&
        desiredLocalZ >= z.minZ &&
        desiredLocalZ <= z.maxZ,
    );
    if (raised) activeZone = raised;
  }

  // Clamp X/Z within active surface perimeter so object never hangs off edge
  const padX = Math.min(objectHalfExtentsM.x, (activeZone.maxX - activeZone.minX) * 0.42);
  const padZ = Math.min(objectHalfExtentsM.z, (activeZone.maxZ - activeZone.minZ) * 0.42);

  let x = Math.max(activeZone.minX + padX, Math.min(activeZone.maxX - padX, desiredLocalX));
  let z = Math.max(activeZone.minZ + padZ, Math.min(activeZone.maxZ - padZ, desiredLocalZ));

  // Resolve horizontal overlap with other solid objects on the same surface level
  const myRadius = Math.max(0.03, Math.hypot(objectHalfExtentsM.x, objectHalfExtentsM.z) * 0.62);
  const obstacles = existingFootprints.filter(
    (fp) => fp.id !== objectId && Math.abs(fp.surfaceY - activeZone.surfaceY) < 0.035,
  );

  for (let pass = 0; pass < 10; pass++) {
    let shifted = false;
    for (const obs of obstacles) {
      const dx = x - obs.localX;
      const dz = z - obs.localZ;
      const dist = Math.hypot(dx, dz);
      const minDist = myRadius + obs.radiusM + 0.012;
      if (dist < minDist) {
        const nx = dist > 0.0001 ? dx / dist : Math.cos(pass * 1.1);
        const nz = dist > 0.0001 ? dz / dist : Math.sin(pass * 1.1);
        const push = minDist - dist;
        x = Math.max(activeZone.minX + padX, Math.min(activeZone.maxX - padX, x + nx * push));
        z = Math.max(activeZone.minZ + padZ, Math.min(activeZone.maxZ - padZ, z + nz * push));
        shifted = true;
      }
    }
    if (!shifted) break;
  }

  return {
    valid: true,
    localPos: { x, y: activeZone.surfaceY, z },
    surfaceY: activeZone.surfaceY,
    clampedInVice: false,
  };
}
