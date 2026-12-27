import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampToWorkshopFloor,
  detectNearbyStation,
  resolveCircleAABBCollisions,
} from './collision';
import {
  PLAYER_CONFIG,
  WORKBENCH_STATIONS,
  WORKSHOP_DIMENSIONS,
  buildStaticColliders,
} from '../config/workshopConfig';

test('buildStaticColliders creates colliders for all 5 workbenches and walls', () => {
  const colliders = buildStaticColliders();
  for (const station of WORKBENCH_STATIONS) {
    const found = colliders.find((c) => c.id === `collider_${station.id}`);
    assert.ok(found, `Missing collider for ${station.id}`);
  }
  assert.ok(colliders.some((c) => c.id === 'wall_west'));
  assert.ok(colliders.some((c) => c.id === 'wall_east'));
});

test('player cannot walk through Workbench 01 collider and slides smoothly', () => {
  const colliders = buildStaticColliders();
  const wb1 = WORKBENCH_STATIONS[0];
  // Attempt to step directly inside Workbench 01 center
  const attempted = { x: wb1.center.x + 0.3, y: 0, z: wb1.center.z };
  const resolved = resolveCircleAABBCollisions(attempted, PLAYER_CONFIG.radius, colliders);

  // Player must be pushed out of the bench X footprint
  const benchCol = colliders.find((c) => c.id === 'collider_workbench_01')!;
  const insideX = resolved.x > benchCol.minX - PLAYER_CONFIG.radius + 0.01 &&
                  resolved.x < benchCol.maxX + PLAYER_CONFIG.radius - 0.01;
  const insideZ = resolved.z > benchCol.minZ - PLAYER_CONFIG.radius + 0.01 &&
                  resolved.z < benchCol.maxZ + PLAYER_CONFIG.radius - 0.01;
  assert.equal(insideX && insideZ, false, 'Player penetrated workbench collider');
});

test('player spawn position is in clear central aisle with no nearby station overlap', () => {
  const colliders = buildStaticColliders();
  const resolved = resolveCircleAABBCollisions(
    PLAYER_CONFIG.spawnPosition,
    PLAYER_CONFIG.radius,
    colliders,
  );
  assert.ok(Math.abs(resolved.x - PLAYER_CONFIG.spawnPosition.x) < 1e-5);
  assert.ok(Math.abs(resolved.z - PLAYER_CONFIG.spawnPosition.z) < 1e-5);
});

test('detectNearbyStation detects each of the 5 workbenches when approached from aisle', () => {
  for (const station of WORKBENCH_STATIONS) {
    // Stand in the aisle just in front of the workbench
    const aisleOffset = station.center.x < 0 ? 1.35 : -1.35;
    const pos = { x: station.center.x + aisleOffset, y: 0, z: station.center.z };
    const detected = detectNearbyStation(pos, WORKBENCH_STATIONS);
    assert.equal(detected?.id, station.id, `Expected ${station.id} to be detected`);
  }
});

test('player walkSpeed is 2X (7.6 m/s) and fixture colliders exist', () => {
  assert.equal(PLAYER_CONFIG.walkSpeed, 7.6);
  const colliders = buildStaticColliders();
  assert.ok(colliders.some((c) => c.id === 'pillar_drill_north_east'));
  assert.ok(colliders.some((c) => c.id === 'grinder_stand_east'));
});

test('clampToWorkshopFloor enforces room perimeter bounds', () => {
  const clamped = clampToWorkshopFloor(
    { x: 99, y: -2, z: -99 },
    PLAYER_CONFIG.radius,
    WORKSHOP_DIMENSIONS.width / 2,
    WORKSHOP_DIMENSIONS.length / 2,
  );
  assert.ok(clamped.x < WORKSHOP_DIMENSIONS.width / 2);
  assert.ok(clamped.z > -WORKSHOP_DIMENSIONS.length / 2);
  assert.equal(clamped.y, 0);
});
