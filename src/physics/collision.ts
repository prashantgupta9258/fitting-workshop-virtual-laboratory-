import { AABB2D, StationZone, Vec3 } from '../types/workshop';

/**
 * Resolves circle-vs-AABB collisions in the XZ plane using iterative push-out
 * so the player slides smoothly along workbenches, walls, and cabinets without tunneling.
 */
export function resolveCircleAABBCollisions(
  pos: Vec3,
  radius: number,
  colliders: readonly AABB2D[],
): Vec3 {
  let x = pos.x;
  let z = pos.z;

  // Run 2 passes so corner intersections between adjacent boxes resolve cleanly
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      const closestX = Math.max(box.minX, Math.min(x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));

      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          x += (dx / dist) * overlap;
          z += (dz / dist) * overlap;
        } else {
          // Center is inside the box; push out along minimum penetration axis
          const leftPen = x - box.minX;
          const rightPen = box.maxX - x;
          const topPen = z - box.minZ;
          const bottomPen = box.maxZ - z;
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

          if (minPen === leftPen) x = box.minX - radius;
          else if (minPen === rightPen) x = box.maxX + radius;
          else if (minPen === topPen) z = box.minZ - radius;
          else z = box.maxZ + radius;
        }
      }
    }
  }

  return { x, y: pos.y, z };
}

/**
 * Clamps the player cleanly inside the walkable floor perimeter.
 */
export function clampToWorkshopFloor(
  pos: Vec3,
  radius: number,
  halfWidth: number,
  halfLength: number,
): Vec3 {
  const margin = radius + 0.3;
  return {
    x: Math.max(-halfWidth + margin, Math.min(halfWidth - margin, pos.x)),
    y: Math.max(0, pos.y),
    z: Math.max(-halfLength + margin, Math.min(halfLength - margin, pos.z)),
  };
}

/**
 * Detects which of the 5 workbench stations the player is currently standing near.
 * Returns the nearest station within its interactionRadius, or null if in the open walkway.
 */
export function detectNearbyStation(
  pos: Vec3,
  stations: readonly StationZone[],
): StationZone | null {
  let nearest: StationZone | null = null;
  let nearestDistSq = Infinity;

  for (let i = 0; i < stations.length; i++) {
    const station = stations[i];
    const dx = pos.x - station.center.x;
    const dz = pos.z - station.center.z;
    const distSq = dx * dx + dz * dz;
    const maxR = station.interactionRadius;
    if (distSq <= maxR * maxR && distSq < nearestDistSq) {
      nearestDistSq = distSq;
      nearest = station;
    }
  }

  return nearest;
}

/**
 * Computes planar distance between two 3D points (XZ).
 */
export function planarDistance(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
}
