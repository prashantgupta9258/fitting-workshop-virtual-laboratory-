import * as THREE from 'three';
import { getToolHandlingProfile } from '../config/toolHandlingConfig';
import { PlacedFootprint } from '../physics/placementConstraints';
import { SimulationState } from '../simulation/SimulationState';
import { InteractableMetadata, StationId, Vec3 } from '../types/workshop';

export interface RegisteredInteractable {
  metadata: InteractableMetadata;
  rootObject: THREE.Object3D;
  raycastTarget: THREE.Object3D;
  highlightMeshes: THREE.Mesh[];
  homePosition: THREE.Vector3;
  homeRotation: THREE.Euler;
  homeParent: THREE.Object3D;
  currentStationId: StationId | null;
  currentSurfaceLevel: number;
  halfExtentsM: Vec3;
}

interface ActiveTransition {
  id: string;
  targetParent: THREE.Object3D;
  startWorldPos: THREE.Vector3;
  startWorldQuat: THREE.Quaternion;
  localEndPos: THREE.Vector3;
  localEndQuat: THREE.Quaternion;
  elapsed: number;
  duration: number;
  onComplete?: () => void;
}

const _endWorldPos = new THREE.Vector3();
const _endWorldQuat = new THREE.Quaternion();
const _parentQuat = new THREE.Quaternion();
const _invParentQuat = new THREE.Quaternion();

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Centralized registry, highlight shader/emissive manager, footprint tracker,
 * and smooth animated pickup/placement transition driver (zero teleporting!).
 */
export class ObjectManager {
  private items = new Map<string, RegisteredInteractable>();
  private stationGroups = new Map<StationId, THREE.Group>();
  private raycastTargets: THREE.Object3D[] = [];
  private currentHighlightedId: string | null = null;
  private transitions = new Map<string, ActiveTransition>();
  private simState: SimulationState;

  constructor(simState: SimulationState) {
    this.simState = simState;
  }

  public registerStationGroup(stationId: StationId, group: THREE.Group): void {
    this.stationGroups.set(stationId, group);
  }

  public getStationGroup(stationId: StationId): THREE.Group | undefined {
    return this.stationGroups.get(stationId);
  }

  public register(
    metadata: InteractableMetadata,
    rootObject: THREE.Object3D,
    raycastProxy?: THREE.Object3D,
  ): void {
    const profile = getToolHandlingProfile(metadata.id);
    const enrichedMeta: InteractableMetadata = {
      ...metadata,
      holdingMode: metadata.holdingMode ?? profile.holdingMode,
      weightCategory: metadata.weightCategory ?? profile.weightCategory,
      gripPose: metadata.gripPose ?? profile.gripPose,
      hasMechanism: metadata.hasMechanism ?? Boolean(profile.mechanicalKind),
      hasLockMechanism: metadata.hasLockMechanism ?? Boolean(profile.hasLockMechanism),
      halfExtentsM: metadata.halfExtentsM ?? profile.halfExtentsM,
    };

    this.simState.registerInteractable(enrichedMeta);

    const highlightMeshes: THREE.Mesh[] = [];
    rootObject.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && !child.userData.isRaycastProxy) {
        highlightMeshes.push(child as THREE.Mesh);
      }
    });

    const target = raycastProxy ?? rootObject;
    target.userData.interactableId = enrichedMeta.id;
    target.traverse((c) => {
      c.userData.interactableId = enrichedMeta.id;
    });

    this.items.set(enrichedMeta.id, {
      metadata: enrichedMeta,
      rootObject,
      raycastTarget: target,
      highlightMeshes,
      homePosition: rootObject.position.clone(),
      homeRotation: rootObject.rotation.clone(),
      homeParent: rootObject.parent ?? rootObject,
      currentStationId:
        enrichedMeta.stationId === 'workshop_general' ? null : enrichedMeta.stationId,
      currentSurfaceLevel: metadata.surfaceLevel ?? rootObject.position.y,
      halfExtentsM: enrichedMeta.halfExtentsM ?? { x: 0.06, y: 0.02, z: 0.06 },
    });

    this.raycastTargets.push(target);
  }

  public getRaycastTargets(): THREE.Object3D[] {
    return this.raycastTargets;
  }

  public getItem(id: string): RegisteredInteractable | undefined {
    return this.items.get(id);
  }

  public getStationFootprints(stationId: StationId): PlacedFootprint[] {
    const out: PlacedFootprint[] = [];
    this.items.forEach((item) => {
      if (item.metadata.isBenchZone) return;
      if (item.metadata.category === 'document') return;
      if (item.metadata.id.startsWith('bench_drawer_')) return;
      if (item.currentStationId !== stationId) return;
      if (item.metadata.id === 'wb01_bench_vice') return;
      if (item.metadata.id === 'wb01_workpiece_support') return;
      if (item.metadata.id === 'wb02_workpiece_support') return;
      if (item.metadata.id === 'wb03_surface_plate') return;
      if (item.metadata.id === 'wb04_workpiece_support') return;
      if (item.metadata.id === 'wb05_inspection_table') return;

      const st = this.simState.getInteractableState(item.metadata.id);
      if (st?.pickedUp) return;

      out.push({
        id: item.metadata.id,
        localX: item.rootObject.position.x,
        localZ: item.rootObject.position.z,
        radiusM: Math.max(
          0.03,
          Math.hypot(item.halfExtentsM.x, item.halfExtentsM.z) * 0.62,
        ),
        surfaceY: item.currentSurfaceLevel,
      });
    });
    return out;
  }

  public setHighlighted(id: string | null): void {
    if (this.currentHighlightedId === id) return;

    if (this.currentHighlightedId) {
      const prev = this.items.get(this.currentHighlightedId);
      if (prev) {
        for (const mesh of prev.highlightMeshes) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat && mat.emissive && mesh.userData.origEmissiveHex !== undefined) {
            mat.emissive.setHex(mesh.userData.origEmissiveHex);
            mat.emissiveIntensity = mesh.userData.origEmissiveIntensity ?? 1;
          }
        }
      }
    }

    this.currentHighlightedId = id;
    this.simState.setHighlightedObject(id);

    if (id) {
      const item = this.items.get(id);
      if (item && !item.metadata.isBenchZone) {
        for (const mesh of item.highlightMeshes) {
          if (!mesh.userData.clonedForHighlight) {
            const origMat = mesh.material as THREE.Material;
            mesh.material = origMat.clone();
            mesh.userData.clonedForHighlight = true;
          }
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat && mat.emissive) {
            if (mesh.userData.origEmissiveHex === undefined) {
              mesh.userData.origEmissiveHex = mat.emissive.getHex();
              mesh.userData.origEmissiveIntensity = mat.emissiveIntensity;
            }
            mat.emissive.setHex(0xe5a918);
            mat.emissiveIntensity = 0.28;
          }
        }
      }
    }
  }

  public computeHeldLocalTransform(
    id: string,
    rotationStepYDeg = 0,
  ): { pos: THREE.Vector3; quat: THREE.Quaternion } {
    const profile = getToolHandlingProfile(id);
    const pos = new THREE.Vector3(
      profile.rightHandOffset.x,
      profile.rightHandOffset.y,
      profile.rightHandOffset.z,
    );
    const euler = new THREE.Euler(
      profile.rightHandRot.x,
      profile.rightHandRot.y + THREE.MathUtils.degToRad(rotationStepYDeg),
      profile.rightHandRot.z,
      'YXZ',
    );
    return { pos, quat: new THREE.Quaternion().setFromEuler(euler) };
  }

  public applyHeldTransform(id: string, rotationStepYDeg: number): void {
    const item = this.items.get(id);
    if (!item || this.transitions.has(id)) return;
    const { pos, quat } = this.computeHeldLocalTransform(id, rotationStepYDeg);
    item.rootObject.position.copy(pos);
    item.rootObject.quaternion.copy(quat);
  }

  public animatePickupToHand(
    id: string,
    handSocket: THREE.Object3D,
    durationSec: number,
    onComplete?: () => void,
  ): void {
    const item = this.items.get(id);
    if (!item) return;

    item.rootObject.updateWorldMatrix(true, false);
    const startWorldPos = new THREE.Vector3();
    const startWorldQuat = new THREE.Quaternion();
    item.rootObject.getWorldPosition(startWorldPos);
    item.rootObject.getWorldQuaternion(startWorldQuat);

    const { pos: localEndPos, quat: localEndQuat } = this.computeHeldLocalTransform(id, 0);

    // Reparent immediately while preserving exact world transform so zero visual jump/teleport
    handSocket.parent?.updateWorldMatrix(true, false);
    handSocket.add(item.rootObject);
    item.rootObject.updateWorldMatrix(true, false);
    handSocket.worldToLocal(item.rootObject.position.copy(startWorldPos));
    handSocket.getWorldQuaternion(_parentQuat);
    _invParentQuat.copy(_parentQuat).invert();
    item.rootObject.quaternion.copy(_invParentQuat).multiply(startWorldQuat);

    item.currentStationId = null;

    this.transitions.set(id, {
      id,
      targetParent: handSocket,
      startWorldPos,
      startWorldQuat,
      localEndPos,
      localEndQuat,
      elapsed: 0,
      duration: Math.max(0.12, durationSec),
      onComplete,
    });
  }

  public animatePlaceOnStation(
    id: string,
    targetStationId: StationId | null,
    localPos: Vec3 | null,
    localRotY: number | null,
    durationSec: number,
    onComplete?: () => void,
  ): void {
    const item = this.items.get(id);
    if (!item) return;

    item.rootObject.updateWorldMatrix(true, false);
    const startWorldPos = new THREE.Vector3();
    const startWorldQuat = new THREE.Quaternion();
    item.rootObject.getWorldPosition(startWorldPos);
    item.rootObject.getWorldQuaternion(startWorldQuat);

    const targetParent =
      (targetStationId && this.stationGroups.get(targetStationId)) || item.homeParent;
    const endLocalPos = localPos
      ? new THREE.Vector3(localPos.x, localPos.y, localPos.z)
      : item.homePosition.clone();
    const endEuler =
      localRotY !== null
        ? new THREE.Euler(0, localRotY, 0)
        : item.homeRotation.clone();
    const endLocalQuat = new THREE.Quaternion().setFromEuler(endEuler);

    targetParent.add(item.rootObject);
    targetParent.updateWorldMatrix(true, false);
    targetParent.worldToLocal(item.rootObject.position.copy(startWorldPos));
    targetParent.getWorldQuaternion(_parentQuat);
    _invParentQuat.copy(_parentQuat).invert();
    item.rootObject.quaternion.copy(_invParentQuat).multiply(startWorldQuat);

    item.currentStationId =
      targetStationId ??
      (item.metadata.stationId === 'workshop_general' ? null : item.metadata.stationId);
    item.currentSurfaceLevel = endLocalPos.y;

    this.transitions.set(id, {
      id,
      targetParent,
      startWorldPos,
      startWorldQuat,
      localEndPos: endLocalPos,
      localEndQuat: endLocalQuat,
      elapsed: 0,
      duration: Math.max(0.12, durationSec),
      onComplete,
    });
  }

  public isTransitioning(id?: string): boolean {
    if (id) return this.transitions.has(id);
    return this.transitions.size > 0;
  }

  public updateTransitions(dt: number): void {
    if (this.transitions.size === 0) return;

    const done: ActiveTransition[] = [];
    this.transitions.forEach((tr) => {
      const item = this.items.get(tr.id);
      if (!item) {
        done.push(tr);
        return;
      }
      tr.elapsed += dt;
      const rawT = Math.min(1, tr.elapsed / tr.duration);
      const t = easeInOutCubic(rawT);

      tr.targetParent.updateWorldMatrix(true, false);
      _endWorldPos.copy(tr.localEndPos).applyMatrix4(tr.targetParent.matrixWorld);
      tr.targetParent.getWorldQuaternion(_parentQuat);
      _endWorldQuat.copy(_parentQuat).multiply(tr.localEndQuat);

      // Slight natural lifting arc during pickup/placement
      const arcLift = Math.sin(rawT * Math.PI) * 0.06;
      const currWorldPos = tr.startWorldPos.clone().lerp(_endWorldPos, t);
      currWorldPos.y += arcLift;

      tr.targetParent.worldToLocal(item.rootObject.position.copy(currWorldPos));
      const currWorldQuat = tr.startWorldQuat.clone().slerp(_endWorldQuat, t);
      _invParentQuat.copy(_parentQuat).invert();
      item.rootObject.quaternion.copy(_invParentQuat).multiply(currWorldQuat);

      if (rawT >= 1) {
        item.rootObject.position.copy(tr.localEndPos);
        item.rootObject.quaternion.copy(tr.localEndQuat);
        done.push(tr);
      }
    });

    for (const tr of done) {
      this.transitions.delete(tr.id);
      tr.onComplete?.();
    }
  }

  public resetAllTransforms(): void {
    this.transitions.clear();
    this.setHighlighted(null);
    this.items.forEach((item) => {
      if (item.homeParent && item.homeParent !== item.rootObject) {
        item.homeParent.add(item.rootObject);
      }
      item.rootObject.position.copy(item.homePosition);
      item.rootObject.rotation.copy(item.homeRotation);
      item.currentStationId =
        item.metadata.stationId === 'workshop_general' ? null : item.metadata.stationId;
      item.currentSurfaceLevel = item.metadata.surfaceLevel ?? item.homePosition.y;
    });
  }
}
