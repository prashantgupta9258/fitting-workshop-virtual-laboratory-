import * as THREE from 'three';
import { DemoMotionKind } from '../config/instructorStagesConfig';

export interface VisualGuidanceOptions {
  activeToolObj: THREE.Object3D | null;
  targetObj: THREE.Object3D | null;
  demoMotion: DemoMotionKind;
  demoActive: boolean;
  errorFlashActive: boolean;
  visible: boolean;
  toolId: string | null;
}

const COLOR_TOOL_GOLD = 0xf59e0b;
const COLOR_TARGET_CYAN = 0x22d3ee;
const COLOR_ERROR_RED = 0xef4444;
const COLOR_GHOST_DEMO = 0x38bdf8;

/**
 * Lightweight world-space 3D visual guidance rig attached directly to the Workshop scene.
 * Renders non-invasive highlights around the next required 3D tool, cyan contact-point rings
 * on the target workpiece/station, an alignment guide rail, and a translucent animated ghost
 * tool demonstration cloned from the real 3D tool geometry. Never mutates actual workpieces.
 */
export class VisualGuidance3D {
  public readonly group = new THREE.Group();

  private toolRing: THREE.Mesh;
  private toolBeacon: THREE.Mesh;
  private targetRing: THREE.Mesh;
  private targetOuterRing: THREE.Mesh;
  private guideRail: THREE.Mesh;
  private guideCircle: THREE.Mesh;
  private ghostRoot = new THREE.Group();

  private toolMat: THREE.MeshBasicMaterial;
  private beaconMat: THREE.MeshBasicMaterial;
  private targetMat: THREE.MeshBasicMaterial;
  private railMat: THREE.MeshBasicMaterial;
  private ghostMat: THREE.MeshBasicMaterial;

  private cachedGhostToolId: string | null = null;
  private ghostBaseScale = new THREE.Vector3(1, 1, 1);

  // Reusable math scratch objects (zero per-frame allocations)
  private _box = new THREE.Box3();
  private _center = new THREE.Vector3();
  private _size = new THREE.Vector3();
  private _targetCenter = new THREE.Vector3();
  private _targetTopY = 0;

  constructor() {
    this.group.name = 'VisualGuidance3D';
    this.group.visible = false;

    this.toolMat = new THREE.MeshBasicMaterial({
      color: COLOR_TOOL_GOLD,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.beaconMat = new THREE.MeshBasicMaterial({
      color: COLOR_TOOL_GOLD,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.targetMat = new THREE.MeshBasicMaterial({
      color: COLOR_TARGET_CYAN,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.railMat = new THREE.MeshBasicMaterial({
      color: COLOR_TARGET_CYAN,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.ghostMat = new THREE.MeshBasicMaterial({
      color: COLOR_GHOST_DEMO,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });

    // Gold/amber halo ring sitting neatly around required tool on workbench
    const toolRingGeo = new THREE.RingGeometry(0.08, 0.105, 32);
    toolRingGeo.rotateX(-Math.PI / 2);
    this.toolRing = new THREE.Mesh(toolRingGeo, this.toolMat);
    this.toolRing.renderOrder = 10;
    this.group.add(this.toolRing);

    // Subtle floating beacon ring rising gently above required tool
    const beaconGeo = new THREE.TorusGeometry(0.072, 0.0075, 8, 28);
    beaconGeo.rotateX(Math.PI / 2);
    this.toolBeacon = new THREE.Mesh(beaconGeo, this.beaconMat);
    this.toolBeacon.renderOrder = 10;
    this.group.add(this.toolBeacon);

    // Cyan contact-point ring on target workpiece/fixture
    const targetRingGeo = new THREE.RingGeometry(0.06, 0.078, 32);
    targetRingGeo.rotateX(-Math.PI / 2);
    this.targetRing = new THREE.Mesh(targetRingGeo, this.targetMat);
    this.targetRing.renderOrder = 11;
    this.group.add(this.targetRing);

    const targetOuterGeo = new THREE.RingGeometry(0.095, 0.106, 32);
    targetOuterGeo.rotateX(-Math.PI / 2);
    this.targetOuterRing = new THREE.Mesh(targetOuterGeo, this.beaconMat.clone());
    this.targetOuterRing.renderOrder = 10;
    this.group.add(this.targetOuterRing);

    // Thin alignment guide rail hovering above target workpiece
    const railGeo = new THREE.BoxGeometry(0.18, 0.004, 0.008);
    this.guideRail = new THREE.Mesh(railGeo, this.railMat);
    this.guideRail.renderOrder = 11;
    this.group.add(this.guideRail);

    // Circular sweep path ring for divider / circular operations
    const circleGeo = new THREE.RingGeometry(0.048, 0.056, 36);
    circleGeo.rotateX(-Math.PI / 2);
    this.guideCircle = new THREE.Mesh(circleGeo, this.railMat);
    this.guideCircle.renderOrder = 11;
    this.group.add(this.guideCircle);

    // Translucent animated ghost tool demonstration
    this.ghostRoot.visible = false;
    this.ghostRoot.renderOrder = 12;
    this.group.add(this.ghostRoot);
  }

  private clearGhost(): void {
    while (this.ghostRoot.children.length > 0) {
      const child = this.ghostRoot.children.pop()!;
      this.ghostRoot.remove(child);
    }
    this.cachedGhostToolId = null;
  }

  private buildGhostFromTool(toolId: string, sourceObj: THREE.Object3D): void {
    this.clearGhost();
    const clone = sourceObj.clone(true);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.set(1, 1, 1);

    // Strip interactable metadata and swap materials to shared translucent ghost material
    clone.traverse((node) => {
      if (node.userData) {
        delete node.userData.interactableId;
      }
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh;
        mesh.material = this.ghostMat;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.renderOrder = 12;
        mesh.raycast = () => undefined;
      }
    });

    // Normalize pivot cleanly around cloned object's center
    this._box.setFromObject(clone);
    if (!this._box.isEmpty()) {
      this._box.getCenter(this._center);
      this._box.getSize(this._size);
      clone.position.sub(this._center);
      const maxDim = Math.max(this._size.x, this._size.y, this._size.z, 0.001);
      const scaleFactor = maxDim > 0.34 ? 0.32 / maxDim : 1.0;
      this.ghostBaseScale.setScalar(scaleFactor);
      clone.scale.setScalar(scaleFactor);
    } else {
      this.ghostBaseScale.setScalar(1);
    }

    this.ghostRoot.add(clone);
    this.cachedGhostToolId = toolId;
  }

  public update(nowSec: number, opts: VisualGuidanceOptions): void {
    this.group.visible = opts.visible;
    if (!opts.visible) return;

    const pulse = 0.5 + 0.5 * Math.sin(nowSec * 5.2);
    const fastPulse = 0.5 + 0.5 * Math.sin(nowSec * 12.0);
    const errFlash = opts.errorFlashActive;

    // Color state (Mistake Correction flashes red)
    const toolColor = errFlash ? COLOR_ERROR_RED : COLOR_TOOL_GOLD;
    const targetColor = errFlash ? COLOR_ERROR_RED : COLOR_TARGET_CYAN;
    this.toolMat.color.setHex(toolColor);
    this.beaconMat.color.setHex(toolColor);
    this.targetMat.color.setHex(targetColor);
    (this.targetOuterRing.material as THREE.MeshBasicMaterial).color.setHex(targetColor);
    this.railMat.color.setHex(targetColor);
    this.ghostMat.color.setHex(errFlash ? COLOR_ERROR_RED : COLOR_GHOST_DEMO);

    // 1. Highlight required 3D tool on the workbench
    if (opts.activeToolObj && opts.activeToolObj.visible) {
      this._box.setFromObject(opts.activeToolObj);
      if (!this._box.isEmpty()) {
        this._box.getCenter(this._center);
        this._box.getSize(this._size);
        const radius = Math.max(0.08, Math.min(0.28, Math.hypot(this._size.x, this._size.z) * 0.58));
        const ringScale = (radius / 0.095) * (0.96 + pulse * 0.12);
        this.toolRing.visible = true;
        this.toolRing.position.set(this._center.x, this._box.min.y + 0.008, this._center.z);
        this.toolRing.scale.setScalar(ringScale);
        this.toolMat.opacity = errFlash ? 0.55 + fastPulse * 0.4 : 0.65 + pulse * 0.3;

        this.toolBeacon.visible = true;
        this.toolBeacon.position.set(
          this._center.x,
          this._box.max.y + 0.07 + Math.sin(nowSec * 3.5) * 0.025,
          this._center.z,
        );
        this.toolBeacon.scale.setScalar(0.85 + pulse * 0.28);
        this.beaconMat.opacity = errFlash ? 0.4 + fastPulse * 0.4 : 0.28 + pulse * 0.32;
      } else {
        this.toolRing.visible = false;
        this.toolBeacon.visible = false;
      }
    } else {
      this.toolRing.visible = false;
      this.toolBeacon.visible = false;
    }

    // 2. Highlight target contact point ring + alignment guide rail
    let hasTarget = false;
    if (opts.targetObj && opts.targetObj.visible) {
      this._box.setFromObject(opts.targetObj);
      if (!this._box.isEmpty()) {
        hasTarget = true;
        this._box.getCenter(this._targetCenter);
        this._targetTopY = this._box.max.y;
        this._box.getSize(this._size);
        const sizeXZ = Math.max(0.09, Math.min(0.32, Math.hypot(this._size.x, this._size.z) * 0.45));
        const targetRadius = Math.max(
          0.07,
          Math.min(0.24, Math.max(this._size.x, this._size.z) * 0.52),
        );

        this.targetRing.visible = true;
        this.targetRing.position.set(this._targetCenter.x, this._targetTopY + 0.012, this._targetCenter.z);
        this.targetRing.scale.setScalar((targetRadius / 0.07) * (0.94 + pulse * 0.1));
        this.targetMat.opacity = errFlash ? 0.6 + fastPulse * 0.35 : 0.58 + pulse * 0.3;

        this.targetOuterRing.visible = true;
        this.targetOuterRing.position.set(this._targetCenter.x, this._targetTopY + 0.011, this._targetCenter.z);
        this.targetOuterRing.scale.setScalar((targetRadius / 0.07) * (1.05 + pulse * 0.22));
        (this.targetOuterRing.material as THREE.MeshBasicMaterial).opacity = errFlash
          ? 0.35 + fastPulse * 0.3
          : 0.22 + (1 - pulse) * 0.28;

        // Show alignment guide rail or circular sweep guide based on motion kind
        const isCircular = opts.demoMotion === 'sweep';
        const showRail = !isCircular && (opts.demoActive || opts.demoMotion === 'file' || opts.demoMotion === 'scribe' || opts.demoMotion === 'brush' || opts.demoMotion === 'wipe');
        this.guideCircle.visible = isCircular;
        if (isCircular) {
          this.guideCircle.position.set(this._targetCenter.x, this._targetTopY + 0.018, this._targetCenter.z);
          this.guideCircle.scale.setScalar(Math.max(0.8, sizeXZ / 0.11));
        }

        this.guideRail.visible = showRail;
        if (showRail) {
          this.guideRail.position.set(this._targetCenter.x, this._targetTopY + 0.022, this._targetCenter.z);
          const railLen = Math.max(0.14, Math.min(0.32, Math.max(this._size.x, this._size.z) * 1.15));
          this.guideRail.scale.set(railLen / 0.18, 1, 1);
          this.guideRail.rotation.y = this._size.z > this._size.x ? Math.PI / 2 : 0;
        }
        this.railMat.opacity = 0.42 + pulse * 0.32;
      }
    }

    if (!hasTarget) {
      this.targetRing.visible = false;
      this.targetOuterRing.visible = false;
      this.guideRail.visible = false;
      this.guideCircle.visible = false;
    }

    // 3. Translucent Animated Ghost Tool Demonstration (never modifies actual workpiece)
    const shouldShowGhost = opts.demoActive && hasTarget && Boolean(opts.activeToolObj) && Boolean(opts.toolId);
    if (shouldShowGhost && opts.activeToolObj && opts.toolId) {
      if (this.cachedGhostToolId !== opts.toolId) {
        this.buildGhostFromTool(opts.toolId, opts.activeToolObj);
      }
      this.ghostRoot.visible = true;
      this.ghostMat.opacity = 0.38 + pulse * 0.18;

      const t = nowSec * 1.9;
      let ox = 0;
      let oy = 0.11;
      let oz = 0;
      let rx = 0;
      let ry = 0;
      let rz = 0;

      switch (opts.demoMotion) {
        case 'brush':
        case 'wipe':
          ox = Math.sin(t * 2.2) * 0.075;
          oz = Math.cos(t * 1.1) * 0.03;
          oy = 0.075 + Math.abs(Math.sin(t * 2.2)) * 0.015;
          rz = Math.sin(t * 2.2) * 0.12;
          break;
        case 'file':
          oz = Math.sin(t * 2.0) * 0.095;
          oy = 0.08 + (Math.sin(t * 2.0) > 0 ? 0.0 : 0.022);
          rx = -0.06;
          break;
        case 'scribe':
          oz = Math.sin(t * 1.35) * 0.085;
          oy = 0.088;
          rx = 0.24;
          rz = -0.18;
          break;
        case 'sweep': {
          const ang = t * 1.2;
          ox = Math.cos(ang) * 0.045;
          oz = Math.sin(ang) * 0.045;
          oy = 0.095;
          ry = -ang;
          break;
        }
        case 'punch': {
          const phase = (t * 0.9) % 1;
          const strike = phase < 0.72 ? 0.04 + phase * 0.08 : 0.1 - (phase - 0.72) * 0.32;
          oy = 0.08 + strike;
          break;
        }
        case 'clamp':
          oy = 0.095 + Math.sin(t * 1.4) * 0.035;
          ry = Math.sin(t * 0.7) * 0.25;
          break;
        case 'measure':
          ox = Math.sin(t * 1.1) * 0.04;
          oy = 0.092 + Math.sin(t * 1.6) * 0.012;
          ry = 0.35;
          break;
        case 'inspect':
        default:
          oy = 0.14 + Math.sin(t * 1.2) * 0.025;
          ry = t * 0.85;
          rx = 0.18 * Math.sin(t * 0.8);
          break;
      }

      this.ghostRoot.position.set(
        this._targetCenter.x + ox,
        this._targetTopY + oy,
        this._targetCenter.z + oz,
      );
      this.ghostRoot.rotation.set(rx, ry, rz);
    } else {
      this.ghostRoot.visible = false;
    }
  }

  public dispose(): void {
    this.clearGhost();
    this.toolRing.geometry.dispose();
    this.toolBeacon.geometry.dispose();
    this.targetRing.geometry.dispose();
    this.targetOuterRing.geometry.dispose();
    this.guideRail.geometry.dispose();
    this.guideCircle.geometry.dispose();
    this.toolMat.dispose();
    this.beaconMat.dispose();
    this.targetMat.dispose();
    this.railMat.dispose();
    this.ghostMat.dispose();
    (this.targetOuterRing.material as THREE.Material).dispose();
  }
}
