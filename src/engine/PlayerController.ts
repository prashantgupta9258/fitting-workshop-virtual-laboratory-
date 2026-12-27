import {
  PLAYER_CONFIG,
  WORKBENCH_STATIONS,
  WORKSHOP_DIMENSIONS,
  buildStaticColliders,
} from '../config/workshopConfig';
import {
  clampToWorkshopFloor,
  detectNearbyStation,
  resolveCircleAABBCollisions,
} from '../physics/collision';
import { AABB2D, StationZone, Vec3 } from '../types/workshop';
import { MovementIntent } from './InputManager';

export class PlayerController {
  private position: Vec3 = { ...PLAYER_CONFIG.spawnPosition };
  private verticalVelocity = 0;
  private colliders: AABB2D[];
  private strideAccumulator = 0;

  constructor() {
    this.colliders = buildStaticColliders();
  }

  public reset(): void {
    this.position = { ...PLAYER_CONFIG.spawnPosition };
    this.verticalVelocity = 0;
    this.strideAccumulator = 0;
  }

  public getPosition(): Readonly<Vec3> {
    return this.position;
  }

  public setPosition(pos: Vec3): void {
    this.position = clampToWorkshopFloor(
      { x: pos.x, y: PLAYER_CONFIG.floorY, z: pos.z },
      PLAYER_CONFIG.radius,
      WORKSHOP_DIMENSIONS.width / 2,
      WORKSHOP_DIMENSIONS.length / 2,
    );
    this.verticalVelocity = 0;
  }

  public update(
    intent: MovementIntent,
    cameraYaw: number,
    dt: number,
  ): {
    distanceMoved: number;
    footstepTriggered: boolean;
    nearbyStation: StationZone | null;
  } {
    const prevX = this.position.x;
    const prevZ = this.position.z;

    // Forward & right vectors in XZ plane from camera yaw
    const sinY = Math.sin(cameraYaw);
    const cosY = Math.cos(cameraYaw);
    const forwardX = -sinY;
    const forwardZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    const speed =
      PLAYER_CONFIG.walkSpeed * (intent.sprint ? PLAYER_CONFIG.sprintMultiplier : 1);

    const moveX = (forwardX * intent.forward + rightX * intent.right) * speed * dt;
    const moveZ = (forwardZ * intent.forward + rightZ * intent.right) * speed * dt;

    // Gravity & floor detection
    this.verticalVelocity -= PLAYER_CONFIG.gravity * dt;
    let nextY = this.position.y + this.verticalVelocity * dt;
    if (nextY <= PLAYER_CONFIG.floorY) {
      nextY = PLAYER_CONFIG.floorY;
      this.verticalVelocity = 0;
    }

    const candidate: Vec3 = {
      x: this.position.x + moveX,
      y: nextY,
      z: this.position.z + moveZ,
    };

    const collided = resolveCircleAABBCollisions(
      candidate,
      PLAYER_CONFIG.radius,
      this.colliders,
    );

    const clamped = clampToWorkshopFloor(
      collided,
      PLAYER_CONFIG.radius,
      WORKSHOP_DIMENSIONS.width / 2,
      WORKSHOP_DIMENSIONS.length / 2,
    );

    this.position = clamped;

    const dx = this.position.x - prevX;
    const dz = this.position.z - prevZ;
    const distanceMoved = Math.hypot(dx, dz);

    let footstepTriggered = false;
    if (distanceMoved > 0.001) {
      this.strideAccumulator += distanceMoved;
      if (this.strideAccumulator >= 0.95) {
        this.strideAccumulator -= 0.95;
        footstepTriggered = true;
      }
    }

    const nearbyStation = detectNearbyStation(this.position, WORKBENCH_STATIONS);

    return { distanceMoved, footstepTriggered, nearbyStation };
  }
}
