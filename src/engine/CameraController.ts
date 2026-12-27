import * as THREE from 'three';
import { PLAYER_CONFIG } from '../config/workshopConfig';
import { FirstPersonHands } from './FirstPersonHands';
import { WorkshopMaterials } from './MaterialLibrary';

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly hands: FirstPersonHands;
  public readonly handAnchor: THREE.Group;

  private yaw = PLAYER_CONFIG.spawnYaw;
  private pitch = PLAYER_CONFIG.spawnPitch;
  private targetYaw = PLAYER_CONFIG.spawnYaw;
  private targetPitch = PLAYER_CONFIG.spawnPitch;
  private eyeHeight = PLAYER_CONFIG.defaultEyeHeight;
  private baseFov = 68;
  private targetInspectionZoom = 1.0;
  private currentInspectionZoom = 1.0;
  private bobPhase = 0;
  private tourTime = 0;
  private shakeIntensity = 0;
  private shakeTime = 0;

  constructor(aspect: number, fov: number, materials?: WorkshopMaterials) {
    this.baseFov = fov;
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.05, 90);
    this.camera.position.set(
      PLAYER_CONFIG.spawnPosition.x,
      this.eyeHeight,
      PLAYER_CONFIG.spawnPosition.z,
    );

    // Articulated dual 5-finger realistic first-person human hands attached to camera
    this.hands = new FirstPersonHands(materials);
    this.hands.setHandMeshesVisible(true);
    this.hands.setVisible(false); // Hidden on title screen tour
    this.camera.add(this.hands.group);
    this.handAnchor = this.hands.rightToolSocket;

    this.applyOrientation();
  }

  public setEyeHeight(height: number): void {
    this.eyeHeight = THREE.MathUtils.clamp(
      height,
      PLAYER_CONFIG.minEyeHeight,
      PLAYER_CONFIG.maxEyeHeight,
    );
  }

  public setFov(fov: number): void {
    this.baseFov = fov;
    const desired = this.baseFov / this.currentInspectionZoom;
    if (Math.abs(this.camera.fov - desired) > 0.1) {
      this.camera.fov = desired;
      this.camera.updateProjectionMatrix();
    }
  }

  public setInspectionZoom(zoom: number): void {
    this.targetInspectionZoom = THREE.MathUtils.clamp(zoom, 1.0, 2.8);
  }

  public getInspectionZoom(): number {
    return this.targetInspectionZoom;
  }

  public setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** Brief damped camera micro-recoil for hammer strikes and heavy tool impacts. */
  public triggerShake(amount = 0.012): void {
    this.shakeIntensity = Math.min(0.035, Math.max(this.shakeIntensity, amount));
  }

  public resetToSpawn(): void {
    this.yaw = PLAYER_CONFIG.spawnYaw;
    this.pitch = PLAYER_CONFIG.spawnPitch;
    this.targetYaw = PLAYER_CONFIG.spawnYaw;
    this.targetPitch = PLAYER_CONFIG.spawnPitch;
    this.bobPhase = 0;
    this.shakeIntensity = 0;
    this.hands.resetInspectOrbit();
    this.camera.position.set(
      PLAYER_CONFIG.spawnPosition.x,
      this.eyeHeight,
      PLAYER_CONFIG.spawnPosition.z,
    );
    this.applyOrientation();
  }

  public addLookInput(dx: number, dy: number, sensitivity: number): void {
    const sens = 0.0022 * sensitivity;
    this.targetYaw -= dx * sens;
    this.targetPitch = THREE.MathUtils.clamp(
      this.targetPitch - dy * sens,
      PLAYER_CONFIG.minPitch,
      PLAYER_CONFIG.maxPitch,
    );
    this.hands.addLookSway(dx * sensitivity, dy * sensitivity);
  }

  public getYaw(): number {
    return this.yaw;
  }

  public getPitch(): number {
    return this.pitch;
  }

  public setOrientation(yaw: number, pitch: number): void {
    const clampedPitch = THREE.MathUtils.clamp(
      pitch,
      PLAYER_CONFIG.minPitch,
      PLAYER_CONFIG.maxPitch,
    );
    this.yaw = yaw;
    this.pitch = clampedPitch;
    this.targetYaw = yaw;
    this.targetPitch = clampedPitch;
    this.applyOrientation();
  }

  /** Smoothly rotates camera orientation towards target yaw/pitch (used by smooth bench focus). */
  public setTargetOrientation(yaw: number, pitch: number): void {
    // Shortest-angle wrap for yaw so camera never spins the long way around
    let diff = yaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.targetYaw = this.yaw + diff;
    this.targetPitch = THREE.MathUtils.clamp(
      pitch,
      PLAYER_CONFIG.minPitch,
      PLAYER_CONFIG.maxPitch,
    );
  }

  /**
   * Smooth live-world camera pan down the central workshop aisle while on Title Screen.
   */
  public updateTitleTour(dt: number): void {
    this.hands.setVisible(false);
    this.tourTime += dt;
    const zPos = 11.4 - Math.sin(this.tourTime * 0.14) * 3.0 - 1.1;
    const xSway = 0.4 + Math.sin(this.tourTime * 0.22) * 0.35;
    this.camera.position.set(xSway, 2.1, zPos);
    this.camera.lookAt(-0.15 + Math.sin(this.tourTime * 0.16) * 0.55, 1.12, zPos - 7.5);
  }

  /**
   * Smoothly syncs camera position, rotation, stride bob, micro-shake, and first-person hands.
   */
  public updateFirstPerson(
    playerPos: { x: number; y: number; z: number },
    distanceMoved: number,
    dt: number,
    isInspecting = false,
    wallPullbackM = 0,
    hideHandMeshes = false,
  ): void {
    // Show realistic first-person hands during gameplay, but ALWAYS hide hand meshes during inspection
    // so ONLY the 3D tool inside the socket is visible.
    this.hands.setHandMeshesVisible(!(isInspecting || hideHandMeshes));
    this.hands.setVisible(true);
    this.yaw = THREE.MathUtils.damp(this.yaw, this.targetYaw, 18, dt);
    this.pitch = THREE.MathUtils.damp(this.pitch, this.targetPitch, 18, dt);

    this.currentInspectionZoom = THREE.MathUtils.damp(
      this.currentInspectionZoom,
      this.targetInspectionZoom,
      10,
      dt,
    );
    const targetFov = this.baseFov / this.currentInspectionZoom;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    if (distanceMoved > 0.001) {
      this.bobPhase += distanceMoved * 2.9;
    }
    const bobOffset =
      distanceMoved > 0.001 ? (Math.sin(this.bobPhase) * 0.018) / this.currentInspectionZoom : 0;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.0002) {
      this.shakeTime += dt * 58;
      shakeX = Math.sin(this.shakeTime * 1.7) * this.shakeIntensity;
      shakeY = Math.cos(this.shakeTime * 2.3) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 14, dt);
    }

    this.camera.position.set(
      playerPos.x + shakeX,
      playerPos.y + this.eyeHeight + bobOffset + shakeY,
      playerPos.z,
    );
    this.applyOrientation();
    this.camera.updateMatrixWorld(true);
    this.hands.update(dt, distanceMoved, isInspecting, wallPullbackM);
  }

  private applyOrientation(): void {
    _euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);
  }

  public dispose(): void {
    this.hands.dispose();
  }
}
