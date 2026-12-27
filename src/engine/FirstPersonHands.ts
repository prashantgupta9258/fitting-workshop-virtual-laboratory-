import * as THREE from 'three';
import { GripPoseType, HandAnimationState, HandHoldingMode } from '../types/workshop';
import { WorkshopMaterials } from './MaterialLibrary';

interface FingerRig {
  base: THREE.Group;
  mid: THREE.Group;
  tip: THREE.Group;
}

interface HandRig {
  root: THREE.Group;
  wrist: THREE.Group;
  palm: THREE.Group;
  fingers: FingerRig[]; // [index, middle, ring, pinky]
  thumb: FingerRig;
  toolSocket: THREE.Group;
}

interface PoseTarget {
  pos: THREE.Vector3;
  rot: THREE.Euler;
  fingerCurl: [number, number, number, number];
  thumbCurl: number;
  thumbSpread: number;
  fingerSpread: number;
}

export interface HandPoseOverride {
  pos: { x: number; y: number; z: number };
  rot: { x: number; y: number; z: number };
  fingerCurl: [number, number, number, number];
  thumbCurl: number;
  thumbSpread?: number;
  fingerSpread?: number;
  lambda?: number;
}

export type ActiveWorkAction = 'none' | 'brush' | 'cloth' | 'file' | 'dye' | 'scribe' | 'hammer';

const GRIP_CURLS: Record<
  GripPoseType,
  { fingers: [number, number, number, number]; thumb: number; thumbSpread: number; spread: number }
> = {
  relaxed: { fingers: [0.34, 0.4, 0.46, 0.52], thumb: 0.28, thumbSpread: 0.35, spread: 0.08 },
  power: { fingers: [1.18, 1.24, 1.28, 1.32], thumb: 0.85, thumbSpread: 0.15, spread: 0.03 },
  pinch: { fingers: [0.78, 0.65, 0.52, 0.46], thumb: 0.62, thumbSpread: 0.28, spread: 0.05 },
  caliper: { fingers: [0.68, 0.86, 0.96, 1.05], thumb: 0.45, thumbSpread: 0.42, spread: 0.04 },
  micrometer: { fingers: [0.85, 0.95, 1.02, 1.08], thumb: 0.58, thumbSpread: 0.38, spread: 0.04 },
  pencil: { fingers: [0.82, 0.72, 0.95, 1.05], thumb: 0.64, thumbSpread: 0.24, spread: 0.04 },
  flat: { fingers: [0.36, 0.38, 0.4, 0.42], thumb: 0.42, thumbSpread: 0.32, spread: 0.05 },
  punch_vertical: { fingers: [1.05, 1.12, 1.16, 1.2], thumb: 0.72, thumbSpread: 0.22, spread: 0.03 },
  hammer: { fingers: [1.26, 1.3, 1.34, 1.38], thumb: 0.92, thumbSpread: 0.12, spread: 0.02 },
  workpiece: { fingers: [0.62, 0.68, 0.72, 0.76], thumb: 0.48, thumbSpread: 0.45, spread: 0.06 },
};

/**
 * Dual anatomically sculpted, 5-finger articulated first-person human hands
 * dressed in textured woven rolled workshop sleeves, with tool inertia sway,
 * detailed wristwatch, and biomechanic manual/auto task stroke animations.
 */
export class FirstPersonHands {
  public readonly group = new THREE.Group();
  public readonly rightToolSocket: THREE.Group;
  public readonly leftToolSocket: THREE.Group;

  private rightHand: HandRig;
  private leftHand: HandRig;

  private animState: HandAnimationState = 'idle';
  private holdingMode: HandHoldingMode = 'one_handed';
  private gripPose: GripPoseType = 'relaxed';

  private workAction: ActiveWorkAction = 'none';
  private workActionTimer = 0;
  private workPhase = 0;

  private geos: THREE.BufferGeometry[] = [];
  private ownMats: THREE.Material[] = [];

  private idleTime = 0;
  private bobPhase = 0;
  private pulseTimer = 0;
  private rotateTimer = 0;
  private swayX = 0;
  private swayY = 0;
  private swayTargetX = 0;
  private swayTargetY = 0;

  private inspectOrbitYaw = 0;
  private inspectOrbitPitch = 0;
  private inspectZoomOffset = 0;
  private currentInspectYaw = 0;
  private currentInspectPitch = 0;
  private currentInspectZoom = 0;

  private _handWorldRight = new THREE.Vector3();
  private _handWorldLeft = new THREE.Vector3();
  private isTranslucent = false;
  private handMeshesHidden = false;
  private handMaterialList: THREE.Material[] = [];

  private leftTarget: PoseTarget = {
    pos: new THREE.Vector3(),
    rot: new THREE.Euler(),
    fingerCurl: [0.3, 0.35, 0.4, 0.45],
    thumbCurl: 0.25,
    thumbSpread: 0.35,
    fingerSpread: 0.08,
  };
  private rightTarget: PoseTarget = {
    pos: new THREE.Vector3(),
    rot: new THREE.Euler(),
    fingerCurl: [0.3, 0.35, 0.4, 0.45],
    thumbCurl: 0.25,
    thumbSpread: 0.35,
    fingerSpread: 0.08,
  };
  private externalLeft: HandPoseOverride | null = null;
  private externalRight: HandPoseOverride | null = null;

  constructor(materials?: WorkshopMaterials) {
    this.group.name = 'FirstPersonHands';

    const skinMat =
      materials?.skinMaterial ??
      this.trackOwnMat(
        new THREE.MeshStandardMaterial({
          color: 0xcc926e,
          roughness: 0.58,
          metalness: 0.02,
        }),
      );
    const skinShadeMat =
      materials?.skinShadeMaterial ??
      this.trackOwnMat(
        new THREE.MeshStandardMaterial({
          color: 0xb07855,
          roughness: 0.66,
          metalness: 0.02,
        }),
      );
    const nailMat = this.trackOwnMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6c6b2,
        roughness: 0.32,
        metalness: 0.04,
      }),
    );
    const sleeveMat =
      materials?.sleeveFabricMaterial ??
      this.trackOwnMat(
        new THREE.MeshStandardMaterial({
          color: 0x263547,
          roughness: 0.9,
          metalness: 0.04,
        }),
      );
    const cuffMat =
      materials?.cuffFabricMaterial ??
      this.trackOwnMat(
        new THREE.MeshStandardMaterial({
          color: 0x1b2633,
          roughness: 0.92,
          metalness: 0.04,
        }),
      );
    const watchBandMat = this.trackOwnMat(
      new THREE.MeshStandardMaterial({
        color: 0x1a1512,
        roughness: 0.5,
        metalness: 0.16,
      }),
    );
    const watchBezelMat = this.trackOwnMat(
      new THREE.MeshStandardMaterial({
        color: 0xc8ced4,
        roughness: 0.24,
        metalness: 0.92,
      }),
    );
    const watchDialMat = this.trackOwnMat(
      new THREE.MeshStandardMaterial({
        color: 0x161c22,
        roughness: 0.2,
        metalness: 0.1,
      }),
    );

    this.rightHand = this.buildHand(
      1,
      skinMat,
      skinShadeMat,
      nailMat,
      sleeveMat,
      cuffMat,
      false,
      watchBandMat,
      watchBezelMat,
      watchDialMat,
    );
    this.leftHand = this.buildHand(
      -1,
      skinMat,
      skinShadeMat,
      nailMat,
      sleeveMat,
      cuffMat,
      true,
      watchBandMat,
      watchBezelMat,
      watchDialMat,
    );

    this.rightToolSocket = this.rightHand.toolSocket;
    this.leftToolSocket = this.leftHand.toolSocket;

    this.group.add(this.leftHand.root, this.rightHand.root);

    // Initialize cleanly at idle pose so no first-frame snap
    this.leftHand.root.position.set(-0.27, -0.24, -0.37);
    this.rightHand.root.position.set(0.27, -0.24, -0.37);

    // Collect hand/sleeve materials (excluding mounted tool sockets) for see-through task mode
    const collectHandMats = (obj: THREE.Object3D, set: Set<THREE.Material>) => {
      if (obj === this.rightToolSocket || obj === this.leftToolSocket) return;
      if ((obj as THREE.Mesh).isMesh) {
        const m = (obj as THREE.Mesh).material;
        if (Array.isArray(m)) m.forEach((x) => set.add(x));
        else if (m) set.add(m);
      }
      for (const child of obj.children) collectHandMats(child, set);
    };
    const matSet = new Set<THREE.Material>();
    collectHandMats(this.leftHand.root, matSet);
    collectHandMats(this.rightHand.root, matSet);
    this.handMaterialList = Array.from(matSet);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackOwnMat<T extends THREE.Material>(m: T): T {
    this.ownMats.push(m);
    return m;
  }

  private buildHand(
    side: 1 | -1,
    skinMat: THREE.Material,
    skinShadeMat: THREE.Material,
    nailMat: THREE.Material,
    sleeveMat: THREE.Material,
    cuffMat: THREE.Material,
    hasWatch: boolean,
    watchBandMat: THREE.Material,
    watchBezelMat: THREE.Material,
    watchDialMat: THREE.Material,
  ): HandRig {
    const root = new THREE.Group();
    root.name = side === 1 ? 'RightHandRoot' : 'LeftHandRoot';

    // Forearm & textured rolled workshop sleeve extending naturally off bottom corners
    const sleeve = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.045, 0.059, 0.36, 16)),
      sleeveMat,
    );
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.set(side * 0.016, -0.022, 0.28);
    root.add(sleeve);

    // Rolled denim/cotton cuff fold
    const cuff = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.048, 0.05, 0.042, 16)),
      cuffMat,
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.012, -0.017, 0.118);
    root.add(cuff);

    const cuffLip = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.0465, 0.0055, 8, 18)),
      cuffMat,
    );
    cuffLip.position.set(side * 0.011, -0.015, 0.102);
    root.add(cuffLip);

    // Tapered organic forearm skin
    const forearmSkin = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.031, 0.04, 0.125, 16)),
      skinMat,
    );
    forearmSkin.rotation.x = Math.PI / 2;
    forearmSkin.scale.set(1.06, 0.86, 1.0);
    forearmSkin.position.set(side * 0.006, -0.008, 0.064);
    root.add(forearmSkin);

    // Detailed wristwatch on left wrist (bezel, strap, dark dial, bright markers)
    if (hasWatch) {
      const band = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.0338, 0.0046, 8, 22)),
        watchBandMat,
      );
      band.scale.set(1.05, 0.88, 1.0);
      band.position.set(side * 0.007, -0.008, 0.072);
      root.add(band);

      const bezel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0155, 0.0155, 0.006, 18)),
        watchBezelMat,
      );
      bezel.position.set(side * 0.007, 0.022, 0.072);
      root.add(bezel);

      const dial = new THREE.Mesh(
        this.trackGeo(new THREE.CircleGeometry(0.013, 18)),
        watchDialMat,
      );
      dial.rotation.x = -Math.PI / 2;
      dial.position.set(side * 0.007, 0.0252, 0.072);
      root.add(dial);
    }

    // Wrist joint pivot
    const wrist = new THREE.Group();
    wrist.name = side === 1 ? 'RightWrist' : 'LeftWrist';
    root.add(wrist);

    const wristCap = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.031, 14, 12)),
      skinShadeMat,
    );
    wristCap.scale.set(1.08, 0.68, 1.02);
    wrist.add(wristCap);

    // Sculpted palm (rounded core + hypothenar heel + thenar thumb pad + knuckles)
    const palm = new THREE.Group();
    palm.name = side === 1 ? 'RightPalm' : 'LeftPalm';
    palm.position.set(0, 0, -0.052);
    wrist.add(palm);

    const palmBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.076, 0.023, 0.084)),
      skinMat,
    );
    palm.add(palmBody);

    // Rounded side edges so palm never looks like a sharp brick
    const edgeCylGeo = this.trackGeo(new THREE.CylinderGeometry(0.0115, 0.0115, 0.084, 10));
    const leftEdge = new THREE.Mesh(edgeCylGeo, skinMat);
    leftEdge.rotation.x = Math.PI / 2;
    leftEdge.position.set(-0.038, 0, 0);
    const rightEdge = new THREE.Mesh(edgeCylGeo, skinMat);
    rightEdge.rotation.x = Math.PI / 2;
    rightEdge.position.set(0.038, 0, 0);
    palm.add(leftEdge, rightEdge);

    // Subtle dorsal tendon/arch dome
    const backDome = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.04, 12, 10)),
      skinMat,
    );
    backDome.scale.set(0.95, 0.24, 1.05);
    backDome.position.set(0, 0.008, -0.002);
    palm.add(backDome);

    // Rounded metacarpal knuckle ridge
    const knuckleRidge = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0125, 0.0125, 0.076, 12)),
      skinShadeMat,
    );
    knuckleRidge.rotation.z = Math.PI / 2;
    knuckleRidge.position.set(0, 0.001, -0.043);
    palm.add(knuckleRidge);

    // Thenar (thumb muscle pad) & hypothenar (pinky heel pad)
    const thenar = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.023, 12, 10)),
      skinShadeMat,
    );
    thenar.scale.set(0.85, 0.65, 1.28);
    thenar.position.set(-side * 0.031, -0.006, 0.015);
    palm.add(thenar);

    const hypo = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.019, 10, 8)),
      skinShadeMat,
    );
    hypo.scale.set(0.82, 0.62, 1.35);
    hypo.position.set(side * 0.028, -0.006, 0.016);
    palm.add(hypo);

    // Four articulated 3-joint fingers with rounded knuckles & fingertips
    const fingerSpecs = [
      { xOff: -side * 0.028, len1: 0.041, len2: 0.026, len3: 0.019, rad: 0.0086 },
      { xOff: -side * 0.009, len1: 0.045, len2: 0.029, len3: 0.02, rad: 0.0089 },
      { xOff: side * 0.01, len1: 0.041, len2: 0.026, len3: 0.018, rad: 0.0083 },
      { xOff: side * 0.029, len1: 0.033, len2: 0.02, len3: 0.016, rad: 0.0072 },
    ];

    const fingers: FingerRig[] = fingerSpecs.map((spec) => {
      const fBase = new THREE.Group();
      fBase.position.set(spec.xOff, 0.002, -0.043);
      palm.add(fBase);

      const knuckle = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(spec.rad * 1.04, 10, 8)),
        skinShadeMat,
      );
      fBase.add(knuckle);

      const seg1 = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(spec.rad * 0.94, spec.rad, spec.len1, 12)),
        skinMat,
      );
      seg1.rotation.x = Math.PI / 2;
      seg1.position.z = -spec.len1 / 2;
      fBase.add(seg1);

      const j1 = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(spec.rad * 0.95, 8, 8)),
        skinShadeMat,
      );
      j1.position.z = -spec.len1;
      fBase.add(j1);

      const fMid = new THREE.Group();
      fMid.position.set(0, 0, -spec.len1);
      fBase.add(fMid);

      const seg2 = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(spec.rad * 0.85, spec.rad * 0.94, spec.len2, 12)),
        skinMat,
      );
      seg2.rotation.x = Math.PI / 2;
      seg2.position.z = -spec.len2 / 2;
      fMid.add(seg2);

      const j2 = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(spec.rad * 0.84, 8, 8)),
        skinShadeMat,
      );
      j2.position.z = -spec.len2;
      fMid.add(j2);

      const fTip = new THREE.Group();
      fTip.position.set(0, 0, -spec.len2);
      fMid.add(fTip);

      const seg3 = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(spec.rad * 0.68, spec.rad * 0.85, spec.len3, 12)),
        skinMat,
      );
      seg3.rotation.x = Math.PI / 2;
      seg3.position.z = -spec.len3 / 2;
      fTip.add(seg3);

      const tipCap = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(spec.rad * 0.68, 8, 8)),
        skinMat,
      );
      tipCap.position.z = -spec.len3;
      fTip.add(tipCap);

      const nail = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(spec.rad * 1.12, 0.0022, spec.len3 * 0.52)),
        nailMat,
      );
      nail.position.set(0, spec.rad * 0.66, -spec.len3 * 0.58);
      fTip.add(nail);

      return { base: fBase, mid: fMid, tip: fTip };
    });

    // Opposable articulated 3-joint thumb
    const tBase = new THREE.Group();
    tBase.position.set(-side * 0.042, -0.004, 0.01);
    palm.add(tBase);

    const tSeg1 = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0098, 0.0112, 0.036, 12)),
      skinMat,
    );
    tSeg1.rotation.x = Math.PI / 2;
    tSeg1.position.z = -0.018;
    tBase.add(tSeg1);

    const tMid = new THREE.Group();
    tMid.position.set(0, 0, -0.036);
    tBase.add(tMid);

    const tSeg2 = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.0084, 0.0098, 0.028, 12)),
      skinMat,
    );
    tSeg2.rotation.x = Math.PI / 2;
    tSeg2.position.z = -0.014;
    tMid.add(tSeg2);

    const tTip = new THREE.Group();
    tTip.position.set(0, 0, -0.028);
    tMid.add(tTip);

    const tSeg3 = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.007, 0.0084, 0.021, 12)),
      skinMat,
    );
    tSeg3.rotation.x = Math.PI / 2;
    tSeg3.position.z = -0.01;
    tTip.add(tSeg3);

    const tCap = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.007, 8, 8)),
      skinMat,
    );
    tCap.position.z = -0.021;
    tTip.add(tCap);

    const tNail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.011, 0.0024, 0.012)),
      nailMat,
    );
    tNail.position.set(0, 0.0072, -0.012);
    tTip.add(tNail);

    const thumb: FingerRig = { base: tBase, mid: tMid, tip: tTip };

    const toolSocket = new THREE.Group();
    toolSocket.name = side === 1 ? 'RightToolSocket' : 'LeftToolSocket';
    toolSocket.position.set(-side * 0.008, -0.022, -0.038);
    palm.add(toolSocket);

    return { root, wrist, palm, fingers, thumb, toolSocket };
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  /**
   * Writes the live world-space focus point of the active hand(s) (zero-GC).
   * In two-handed mode returns the midpoint between both palms so cameras frame the grip.
   */
  public getHandFocusWorldPosition(out: THREE.Vector3): boolean {
    if (!this.group.visible) return false;
    this.rightHand.palm.updateWorldMatrix(true, false);
    this.rightHand.palm.getWorldPosition(this._handWorldRight);
    if (this.holdingMode === 'two_handed') {
      this.leftHand.palm.updateWorldMatrix(true, false);
      this.leftHand.palm.getWorldPosition(this._handWorldLeft);
      out.copy(this._handWorldRight).lerp(this._handWorldLeft, 0.5);
    } else {
      out.copy(this._handWorldRight);
    }
    return true;
  }

  /**
   * Hides all hand/sleeve/finger meshes while keeping tool sockets active and visible
   * so picked-up 3D tools remain visible during hands-free gameplay and auto-tasks.
   */
  public setHandMeshesVisible(visible: boolean): void {
    if (this.handMeshesHidden === !visible) return;
    this.handMeshesHidden = !visible;
    const hideTree = (obj: THREE.Object3D) => {
      if (obj === this.rightToolSocket || obj === this.leftToolSocket) return;
      if ((obj as THREE.Mesh).isMesh) {
        obj.visible = visible;
      }
      for (const child of obj.children) {
        hideTree(child);
      }
    };
    hideTree(this.leftHand.root);
    hideTree(this.rightHand.root);
  }

  /**
   * Makes hand/sleeve meshes semi-transparent (see-through) during tasks so the user
   * can clearly see the tool tip and workpiece through the hands.
   * Never affects mounted 3D tools in tool sockets.
   */
  public setTranslucent(enabled: boolean, opacity = 0.36): void {
    if (this.isTranslucent === enabled) return;
    this.isTranslucent = enabled;
    for (const mat of this.handMaterialList) {
      mat.transparent = enabled;
      mat.opacity = enabled ? opacity : 1.0;
      mat.depthWrite = !enabled;
      mat.needsUpdate = true;
    }
  }

  public setAnimationState(
    state: HandAnimationState,
    holdingMode: HandHoldingMode = this.holdingMode,
    gripPose: GripPoseType = this.gripPose,
  ): void {
    this.animState = state;
    this.holdingMode = holdingMode;
    this.gripPose = gripPose;
  }

  /** Triggers natural weight inertia lag when player looks around. */
  public addLookSway(dx: number, dy: number): void {
    this.swayTargetX = THREE.MathUtils.clamp(this.swayTargetX - dx * 0.00042, -0.028, 0.028);
    this.swayTargetY = THREE.MathUtils.clamp(this.swayTargetY + dy * 0.00034, -0.022, 0.022);
  }

  /** Drives continuous realistic biomechanic strokes while manually working on the workpiece. */
  public setActiveWorkAction(kind: ActiveWorkAction, durationSec = 0.24): void {
    this.workAction = kind;
    this.workActionTimer = Math.max(this.workActionTimer, durationSec);
  }

  public triggerAdjustPulse(): void {
    this.pulseTimer = 0.24;
  }

  public triggerRotatePulse(): void {
    this.rotateTimer = 0.28;
  }

  public setInspectOrbit(yaw: number, pitch: number, zoomOffset: number): void {
    this.inspectOrbitYaw = THREE.MathUtils.clamp(yaw, -2.2, 2.2);
    this.inspectOrbitPitch = THREE.MathUtils.clamp(pitch, -0.95, 0.95);
    this.inspectZoomOffset = THREE.MathUtils.clamp(zoomOffset, -0.14, 0.14);
  }

  public resetInspectOrbit(): void {
    this.inspectOrbitYaw = 0;
    this.inspectOrbitPitch = 0;
    this.inspectZoomOffset = 0;
  }

  public setExternalPoseOverride(
    left: HandPoseOverride | null,
    right: HandPoseOverride | null,
  ): void {
    this.externalLeft = left;
    this.externalRight = right;
  }

  public clearExternalPoseOverride(): void {
    this.externalLeft = null;
    this.externalRight = null;
  }

  private computeTargets(isInspecting: boolean, wallPullbackM: number): void {
    if (this.externalLeft || this.externalRight) {
      const relaxed = GRIP_CURLS.relaxed;
      if (this.externalLeft) {
        this.leftTarget.pos.set(
          this.externalLeft.pos.x,
          this.externalLeft.pos.y,
          this.externalLeft.pos.z,
        );
        this.leftTarget.rot.set(
          this.externalLeft.rot.x,
          this.externalLeft.rot.y,
          this.externalLeft.rot.z,
        );
        this.leftTarget.fingerCurl = [...this.externalLeft.fingerCurl] as [number, number, number, number];
        this.leftTarget.thumbCurl = this.externalLeft.thumbCurl;
        this.leftTarget.thumbSpread = this.externalLeft.thumbSpread ?? 0.3;
        this.leftTarget.fingerSpread = this.externalLeft.fingerSpread ?? 0.04;
      } else {
        this.leftTarget.pos.set(-0.27, -0.24, -0.37);
        this.leftTarget.rot.set(0.32, 0.44, -0.34);
        this.leftTarget.fingerCurl = [...relaxed.fingers] as [number, number, number, number];
        this.leftTarget.thumbCurl = relaxed.thumb;
        this.leftTarget.thumbSpread = relaxed.thumbSpread;
        this.leftTarget.fingerSpread = relaxed.spread;
      }
      if (this.externalRight) {
        this.rightTarget.pos.set(
          this.externalRight.pos.x,
          this.externalRight.pos.y,
          this.externalRight.pos.z,
        );
        this.rightTarget.rot.set(
          this.externalRight.rot.x,
          this.externalRight.rot.y,
          this.externalRight.rot.z,
        );
        this.rightTarget.fingerCurl = [...this.externalRight.fingerCurl] as [number, number, number, number];
        this.rightTarget.thumbCurl = this.externalRight.thumbCurl;
        this.rightTarget.thumbSpread = this.externalRight.thumbSpread ?? 0.3;
        this.rightTarget.fingerSpread = this.externalRight.fingerSpread ?? 0.04;
      } else {
        this.rightTarget.pos.set(0.27, -0.24, -0.37);
        this.rightTarget.rot.set(0.32, -0.44, 0.34);
        this.rightTarget.fingerCurl = [...relaxed.fingers] as [number, number, number, number];
        this.rightTarget.thumbCurl = relaxed.thumb;
        this.rightTarget.thumbSpread = relaxed.thumbSpread;
        this.rightTarget.fingerSpread = relaxed.spread;
      }
      return;
    }

    const grip = GRIP_CURLS[this.gripPose] ?? GRIP_CURLS.relaxed;
    const relaxed = GRIP_CURLS.relaxed;

    const breatheY = Math.sin(this.idleTime * 1.9) * 0.0042;
    const breatheX = Math.cos(this.idleTime * 1.1) * 0.0028;
    const bobX = Math.sin(this.bobPhase * 0.5) * 0.011;
    const bobY = Math.abs(Math.cos(this.bobPhase * 0.5)) * -0.013;
    const pullZ = wallPullbackM * 0.18;

    const sx = this.swayX;
    const sy = this.swayY;

    const adjustPulse = this.pulseTimer > 0 ? Math.sin((this.pulseTimer / 0.24) * Math.PI) : 0;
    const rotatePulse = this.rotateTimer > 0 ? Math.sin((this.rotateTimer / 0.28) * Math.PI) : 0;

    // Default relaxed lower-corner idle positions with natural sway
    this.leftTarget.pos.set(-0.27 + bobX * 0.6 + sx, -0.24 + breatheY + bobY * 0.6 + sy, -0.37 + pullZ);
    this.leftTarget.rot.set(0.32, 0.44, -0.34);
    this.leftTarget.fingerCurl = [...relaxed.fingers] as [number, number, number, number];
    this.leftTarget.thumbCurl = relaxed.thumb;
    this.leftTarget.thumbSpread = relaxed.thumbSpread;
    this.leftTarget.fingerSpread = relaxed.spread;

    this.rightTarget.pos.set(0.27 - bobX * 0.6 + breatheX + sx, -0.24 + breatheY + bobY * 0.6 + sy, -0.37 + pullZ);
    this.rightTarget.rot.set(0.32, -0.44, 0.34);
    this.rightTarget.fingerCurl = [...relaxed.fingers] as [number, number, number, number];
    this.rightTarget.thumbCurl = relaxed.thumb;
    this.rightTarget.thumbSpread = relaxed.thumbSpread;
    this.rightTarget.fingerSpread = relaxed.spread;

    if (isInspecting) {
      this.rightTarget.pos.set(
        0.13 + sx * 0.3,
        -0.06 + breatheY * 0.4 + sy * 0.3,
        -0.31 + this.currentInspectZoom + pullZ * 0.5,
      );
      this.rightTarget.rot.set(
        -0.38 + this.currentInspectPitch,
        -0.32 + this.currentInspectYaw,
        0.48,
      );
      this.rightTarget.fingerCurl = [...grip.fingers] as [number, number, number, number];
      this.rightTarget.thumbCurl = grip.thumb;
      this.rightTarget.thumbSpread = grip.thumbSpread;
      this.rightTarget.fingerSpread = grip.spread;

      if (this.holdingMode === 'two_handed') {
        this.leftTarget.pos.set(
          -0.13 + sx * 0.3,
          -0.08 + breatheY * 0.4 + sy * 0.3,
          -0.32 + this.currentInspectZoom + pullZ * 0.5,
        );
        this.leftTarget.rot.set(
          -0.25 + this.currentInspectPitch * 0.45,
          0.52 + this.currentInspectYaw * 0.3,
          -0.42,
        );
        this.leftTarget.fingerCurl = [0.68, 0.74, 0.8, 0.86];
        this.leftTarget.thumbCurl = 0.5;
        this.leftTarget.thumbSpread = 0.42;
      } else {
        this.leftTarget.pos.set(-0.34, -0.39, -0.34);
      }
      return;
    }

    // Active manual biomechanic work stroke animation (filing, scrubbing, wiping, dyeing, hammering!)
    if (this.workActionTimer > 0 && this.workAction !== 'none') {
      const wp = this.workPhase;
      switch (this.workAction) {
        case 'file': {
          // Authentic 2-hand fitting-shop forward push stroke with slight lift on return stroke!
          const stroke = Math.sin(wp * 10.5);
          const isReturn = Math.cos(wp * 10.5) < 0;
          const lift = isReturn ? 0.026 : 0;
          this.rightTarget.pos.set(0.14 + sx * 0.35, -0.185 + lift, -0.46 + stroke * 0.085 + pullZ);
          this.rightTarget.rot.set(0.14 + (isReturn ? -0.06 : 0.04), -0.16, 0.14);
          this.rightTarget.fingerCurl = [...grip.fingers] as [number, number, number, number];
          this.rightTarget.thumbCurl = grip.thumb;
          this.leftTarget.pos.set(-0.085 + sx * 0.35, -0.195 + lift, -0.49 + stroke * 0.085 + pullZ);
          this.leftTarget.rot.set(0.22, 0.34, -0.22);
          this.leftTarget.fingerCurl = [0.68, 0.72, 0.76, 0.8];
          this.leftTarget.thumbCurl = 0.44;
          return;
        }
        case 'brush': {
          const scrub = Math.sin(wp * 18.0);
          const sway = Math.cos(wp * 7.5);
          this.rightTarget.pos.set(0.11 + scrub * 0.055, -0.19 + sway * 0.015, -0.48 + sway * 0.045 + pullZ);
          this.rightTarget.rot.set(0.28 + scrub * 0.08, -0.22 + scrub * 0.16, 0.24 + scrub * 0.1);
          this.rightTarget.fingerCurl = [...grip.fingers] as [number, number, number, number];
          this.rightTarget.thumbCurl = grip.thumb;
          return;
        }
        case 'cloth': {
          const ang = wp * 10.0;
          this.rightTarget.pos.set(0.1 + Math.cos(ang) * 0.052, -0.19 + Math.sin(ang) * 0.018, -0.47 + Math.sin(ang) * 0.04 + pullZ);
          this.rightTarget.rot.set(0.24 + Math.sin(ang) * 0.1, -0.24 + Math.cos(ang) * 0.14, 0.2);
          this.rightTarget.fingerCurl = [0.72, 0.78, 0.82, 0.86];
          this.rightTarget.thumbCurl = 0.56;
          return;
        }
        case 'dye': {
          const sweep = Math.sin(wp * 8.5);
          this.rightTarget.pos.set(0.12 + sweep * 0.058, -0.18 + Math.abs(sweep) * 0.012, -0.47 + pullZ);
          this.rightTarget.rot.set(0.26, -0.2 + sweep * 0.14, 0.18);
          this.rightTarget.fingerCurl = [...grip.fingers] as [number, number, number, number];
          this.rightTarget.thumbCurl = grip.thumb;
          return;
        }
        case 'hammer': {
          const swing = Math.sin(wp * 14.0);
          this.rightTarget.pos.set(0.13, -0.14 + swing * 0.09, -0.46 + pullZ);
          this.rightTarget.rot.set(0.18 - swing * 0.45, -0.22, 0.18);
          this.rightTarget.fingerCurl = [...GRIP_CURLS.hammer.fingers] as [number, number, number, number];
          this.rightTarget.thumbCurl = GRIP_CURLS.hammer.thumb;
          return;
        }
        default:
          break;
      }
    }

    switch (this.animState) {
      case 'pointing':
        this.rightTarget.pos.set(0.24 + sx, -0.27 + breatheY + sy, -0.42 + pullZ);
        this.rightTarget.rot.set(0.18, -0.32, 0.25);
        this.rightTarget.fingerCurl = [0.12, 0.95, 1.05, 1.1];
        this.rightTarget.thumbCurl = 0.55;
        break;

      case 'reaching':
        this.rightTarget.pos.set(0.14 + sx * 0.6, -0.17 + sy * 0.6, -0.52 + pullZ);
        this.rightTarget.rot.set(0.08, -0.18, 0.14);
        this.rightTarget.fingerCurl = [0.22, 0.24, 0.28, 0.32];
        this.rightTarget.thumbCurl = 0.2;
        if (this.holdingMode === 'two_handed') {
          this.leftTarget.pos.set(-0.14 + sx * 0.6, -0.19 + sy * 0.6, -0.5 + pullZ);
          this.leftTarget.rot.set(0.08, 0.18, -0.14);
          this.leftTarget.fingerCurl = [0.22, 0.24, 0.28, 0.32];
        }
        break;

      case 'grabbing':
        this.rightTarget.pos.set(0.18 + sx * 0.7, -0.19 + sy * 0.7, -0.47 + pullZ);
        this.rightTarget.rot.set(0.14, -0.25, 0.24);
        this.rightTarget.fingerCurl = [...grip.fingers] as [number, number, number, number];
        this.rightTarget.thumbCurl = grip.thumb;
        break;

      case 'holding':
        this.rightTarget.pos.set(0.21 + bobX * 0.5 + sx, -0.2 + breatheY + bobY * 0.5 + sy, -0.4 + pullZ);
        this.rightTarget.rot.set(
          0.16 + rotatePulse * 0.12 - sy * 1.4,
          -0.36 + rotatePulse * 0.38 + sx * 1.6,
          0.26,
        );
        this.rightTarget.fingerCurl = [...grip.fingers] as [number, number, number, number];
        this.rightTarget.thumbCurl = grip.thumb;
        this.rightTarget.thumbSpread = grip.thumbSpread;
        break;

      case 'two_handed_holding':
        this.rightTarget.pos.set(0.17 + bobX * 0.35 + sx * 0.85, -0.19 + breatheY + bobY * 0.4 + sy * 0.85, -0.41 + pullZ);
        this.rightTarget.rot.set(-0.16 - sy * 1.2, -0.26 + rotatePulse * 0.25 + sx * 1.4, 0.34);
        this.rightTarget.fingerCurl = [...grip.fingers] as [number, number, number, number];
        this.rightTarget.thumbCurl = grip.thumb;
        this.rightTarget.thumbSpread = grip.thumbSpread;

        this.leftTarget.pos.set(-0.14 + bobX * 0.35 + sx * 0.85, -0.21 + breatheY + bobY * 0.4 + sy * 0.85, -0.42 + pullZ);
        this.leftTarget.rot.set(-0.12 - sy * 1.0, 0.44 - adjustPulse * 0.15 + sx * 1.2, -0.32);
        this.leftTarget.fingerCurl = [0.68, 0.78, 0.85, 0.92];
        this.leftTarget.thumbCurl = 0.55;
        this.leftTarget.thumbSpread = 0.4;
        break;

      case 'rotating':
        this.rightTarget.pos.set(0.18 + sx * 0.5, -0.18 + breatheY + sy * 0.5, -0.38 + pullZ);
        this.rightTarget.rot.set(0.22, -0.58 + rotatePulse * 0.55, 0.38);
        this.rightTarget.fingerCurl = [...grip.fingers] as [number, number, number, number];
        this.rightTarget.thumbCurl = grip.thumb;
        if (this.holdingMode === 'two_handed') {
          this.leftTarget.pos.set(-0.15 + sx * 0.5, -0.2 + breatheY + sy * 0.5, -0.4 + pullZ);
          this.leftTarget.rot.set(-0.1, 0.48, -0.36);
        }
        break;

      case 'adjusting':
        this.rightTarget.pos.set(
          0.17 + sx * 0.4,
          -0.18 + breatheY + adjustPulse * 0.025 + sy * 0.4,
          -0.43 - adjustPulse * 0.045 + pullZ,
        );
        this.rightTarget.rot.set(
          0.12 + adjustPulse * 0.28,
          -0.32,
          0.22 + adjustPulse * 0.22,
        );
        this.rightTarget.fingerCurl = [0.85, 0.92, 0.96, 1.0];
        this.rightTarget.thumbCurl = 0.65 + adjustPulse * 0.2;
        if (this.holdingMode === 'two_handed') {
          this.leftTarget.pos.set(-0.14 + sx * 0.4, -0.2 + breatheY + sy * 0.4, -0.42 + pullZ);
          this.leftTarget.rot.set(-0.1, 0.44, -0.32);
          this.leftTarget.fingerCurl = [0.72, 0.8, 0.86, 0.92];
        }
        break;

      case 'placing':
        this.rightTarget.pos.set(0.13, -0.24, -0.51 + pullZ);
        this.rightTarget.rot.set(0.32, -0.18, 0.16);
        this.rightTarget.fingerCurl = [0.55, 0.6, 0.65, 0.7];
        this.rightTarget.thumbCurl = 0.4;
        break;

      case 'releasing':
        this.rightTarget.pos.set(0.2, -0.28, -0.44 + pullZ);
        this.rightTarget.rot.set(0.28, -0.28, 0.22);
        this.rightTarget.fingerCurl = [0.16, 0.18, 0.22, 0.26];
        this.rightTarget.thumbCurl = 0.18;
        break;

      case 'idle':
      default:
        break;
    }

    if (adjustPulse > 0 && this.animState !== 'adjusting') {
      this.rightTarget.rot.z += adjustPulse * 0.18;
      this.rightTarget.pos.y += adjustPulse * 0.015;
    }
  }

  private applyHandRig(
    rig: HandRig,
    target: PoseTarget,
    side: 1 | -1,
    dt: number,
    lambda = 13,
  ): void {
    rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, target.pos.x, lambda, dt);
    rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, target.pos.y, lambda, dt);
    rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, target.pos.z, lambda, dt);

    rig.wrist.rotation.x = THREE.MathUtils.damp(rig.wrist.rotation.x, target.rot.x, lambda, dt);
    rig.wrist.rotation.y = THREE.MathUtils.damp(rig.wrist.rotation.y, target.rot.y, lambda, dt);
    rig.wrist.rotation.z = THREE.MathUtils.damp(rig.wrist.rotation.z, target.rot.z, lambda, dt);

    for (let i = 0; i < 4; i++) {
      const f = rig.fingers[i];
      const curl = target.fingerCurl[i];
      const spreadAngle = side * (i - 1.5) * target.fingerSpread;
      f.base.rotation.x = THREE.MathUtils.damp(f.base.rotation.x, -curl * 0.65, 16, dt);
      f.base.rotation.y = THREE.MathUtils.damp(f.base.rotation.y, spreadAngle, 16, dt);
      f.mid.rotation.x = THREE.MathUtils.damp(f.mid.rotation.x, -curl * 0.85, 16, dt);
      f.tip.rotation.x = THREE.MathUtils.damp(f.tip.rotation.x, -curl * 0.55, 16, dt);
    }

    rig.thumb.base.rotation.x = THREE.MathUtils.damp(
      rig.thumb.base.rotation.x,
      -target.thumbCurl * 0.45,
      16,
      dt,
    );
    rig.thumb.base.rotation.y = THREE.MathUtils.damp(
      rig.thumb.base.rotation.y,
      side * target.thumbSpread,
      16,
      dt,
    );
    rig.thumb.base.rotation.z = THREE.MathUtils.damp(
      rig.thumb.base.rotation.z,
      -side * 0.35,
      16,
      dt,
    );
    rig.thumb.mid.rotation.x = THREE.MathUtils.damp(
      rig.thumb.mid.rotation.x,
      -target.thumbCurl * 0.62,
      16,
      dt,
    );
    rig.thumb.tip.rotation.x = THREE.MathUtils.damp(
      rig.thumb.tip.rotation.x,
      -target.thumbCurl * 0.48,
      16,
      dt,
    );
  }

  public update(
    dt: number,
    distanceMoved: number,
    isInspecting: boolean,
    wallPullbackM = 0,
  ): void {
    this.idleTime += dt;
    if (distanceMoved > 0.001) {
      this.bobPhase += distanceMoved * 2.9;
    }
    if (this.pulseTimer > 0) this.pulseTimer = Math.max(0, this.pulseTimer - dt);
    if (this.rotateTimer > 0) this.rotateTimer = Math.max(0, this.rotateTimer - dt);
    if (this.workActionTimer > 0) {
      this.workActionTimer = Math.max(0, this.workActionTimer - dt);
      this.workPhase += dt;
      if (this.workActionTimer === 0) this.workAction = 'none';
    }

    // Spring-damper tool inertia sway
    this.swayTargetX = THREE.MathUtils.damp(this.swayTargetX, 0, 9, dt);
    this.swayTargetY = THREE.MathUtils.damp(this.swayTargetY, 0, 9, dt);
    this.swayX = THREE.MathUtils.damp(this.swayX, this.swayTargetX, 11, dt);
    this.swayY = THREE.MathUtils.damp(this.swayY, this.swayTargetY, 11, dt);

    this.currentInspectYaw = THREE.MathUtils.damp(this.currentInspectYaw, this.inspectOrbitYaw, 11, dt);
    this.currentInspectPitch = THREE.MathUtils.damp(
      this.currentInspectPitch,
      this.inspectOrbitPitch,
      11,
      dt,
    );
    this.currentInspectZoom = THREE.MathUtils.damp(
      this.currentInspectZoom,
      this.inspectZoomOffset,
      11,
      dt,
    );

    this.computeTargets(isInspecting, wallPullbackM);
    const rightLambda = this.externalRight?.lambda ?? 13;
    const leftLambda = this.externalLeft?.lambda ?? 13;
    this.applyHandRig(this.rightHand, this.rightTarget, 1, dt, rightLambda);
    this.applyHandRig(this.leftHand, this.leftTarget, -1, dt, leftLambda);
  }

  public dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.ownMats.forEach((m) => m.dispose());
    this.geos = [];
    this.ownMats = [];
  }
}
