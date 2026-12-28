import * as THREE from 'three';

/**
 * Simple lightweight low-poly workshop technician standing beside Workbench 01.
 * Built from standard Three.js primitives with minimal draw overhead.
 */
export class WorkshopMan {
  public readonly group = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly anchorLocal = new THREE.Vector3(0, 2.02, 0);
  private readonly tmpWorld = new THREE.Vector3();
  private idleTime = 0;

  constructor(position: { x: number; y: number; z: number }, rotationY: number) {
    this.group.name = 'workshop_man';
    this.group.position.set(position.x, position.y, position.z);
    this.group.rotation.y = rotationY;

    const trouserMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.9,
      metalness: 0.05,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.85,
      metalness: 0.05,
    });
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.92,
      metalness: 0.08,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xd9a077,
      roughness: 0.72,
      metalness: 0.0,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x1f1916,
      roughness: 0.85,
      metalness: 0.1,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.95,
      metalness: 0.0,
    });
    const helmetMat = new THREE.MeshStandardMaterial({
      color: 0xe5a918,
      roughness: 0.45,
      metalness: 0.1,
    });

    // Boots
    const bootGeo = new THREE.BoxGeometry(0.11, 0.09, 0.22);
    const leftBoot = new THREE.Mesh(bootGeo, bootMat);
    leftBoot.position.set(-0.11, 0.045, 0.04);
    const rightBoot = new THREE.Mesh(bootGeo, bootMat);
    rightBoot.position.set(0.11, 0.045, 0.04);
    this.group.add(leftBoot, rightBoot);

    // Legs
    const legGeo = new THREE.CylinderGeometry(0.075, 0.065, 0.78, 10);
    const leftLeg = new THREE.Mesh(legGeo, trouserMat);
    leftLeg.position.set(-0.11, 0.48, 0);
    const rightLeg = new THREE.Mesh(legGeo, trouserMat);
    rightLeg.position.set(0.11, 0.48, 0);
    this.group.add(leftLeg, rightLeg);

    // Torso (workshop shirt)
    const torsoGeo = new THREE.BoxGeometry(0.42, 0.56, 0.24);
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.set(0, 1.15, 0);
    this.group.add(torso);

    // Protective workshop apron front
    const apronGeo = new THREE.BoxGeometry(0.36, 0.62, 0.03);
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.position.set(0, 1.0, 0.13);
    this.group.add(apron);

    // Shoulders / Arms
    const armGeo = new THREE.CylinderGeometry(0.055, 0.048, 0.52, 8);
    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.27, 1.13, 0.04);
    leftArm.rotation.x = -0.2;
    leftArm.rotation.z = 0.08;
    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.27, 1.13, 0.04);
    rightArm.rotation.x = -0.2;
    rightArm.rotation.z = -0.08;
    this.group.add(leftArm, rightArm);

    // Hands
    const handGeo = new THREE.SphereGeometry(0.048, 8, 8);
    const leftHand = new THREE.Mesh(handGeo, skinMat);
    leftHand.position.set(-0.29, 0.87, 0.09);
    const rightHand = new THREE.Mesh(handGeo, skinMat);
    rightHand.position.set(0.29, 0.87, 0.09);
    this.group.add(leftHand, rightHand);

    // Neck + Head group (subtle idle nod/look)
    this.headGroup.position.set(0, 1.46, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 8), skinMat);
    neck.position.set(0, 0.03, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skinMat);
    head.position.set(0, 0.18, 0);
    head.scale.set(0.95, 1.06, 0.98);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.138, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairMat,
    );
    hair.position.set(0, 0.19, -0.01);
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
      helmetMat,
    );
    helmet.position.set(0, 0.22, 0);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 0.018, 14), helmetMat);
    brim.position.set(0, 0.22, 0.02);

    this.headGroup.add(neck, head, hair, helmet, brim);
    this.group.add(this.headGroup);

    // Subtle ground shadow disc (cheap, works even with baked static shadows)
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.36, 16),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.004;
    this.group.add(shadowDisc);
  }

  public update(dt: number): void {
    this.idleTime += dt;
    this.headGroup.rotation.y = Math.sin(this.idleTime * 0.9) * 0.14;
    this.headGroup.rotation.x = Math.sin(this.idleTime * 0.55) * 0.04;
  }

  /** Writes the world-space position directly above the man's head into `out`. */
  public getPromptWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.group.updateWorldMatrix(true, false);
    out.copy(this.anchorLocal).applyMatrix4(this.group.matrixWorld);
    return out;
  }

  public getBaseWorldPosition(out: THREE.Vector3 = this.tmpWorld): THREE.Vector3 {
    return out.copy(this.group.position);
  }
}
