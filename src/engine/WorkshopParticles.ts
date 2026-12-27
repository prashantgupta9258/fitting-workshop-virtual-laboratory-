import * as THREE from 'three';

export type WorkshopParticleKind =
  | 'filing_chip'
  | 'rust_dust'
  | 'cloth_wisp'
  | 'dye_drop'
  | 'scribe_glint'
  | 'punch_spark';

interface ParticleSlot {
  active: boolean;
  age: number;
  life: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  gravity: number;
  baseSize: number;
  color: THREE.Color;
}

const MAX_PARTICLES = 180;

/**
 * Zero-GC pooled 3D particle system for tactile workshop feedback:
 * metal filing chips, rust dust puffs, cloth wisps, Prussian blue droplets,
 * bright scriber glints, and centre-punch hammer impact sparks.
 */
export class WorkshopParticles {
  public readonly object: THREE.Points;
  private geometry: THREE.BufferGeometry;
  private material: THREE.PointsMaterial;
  private positions: Float32Array;
  private colors: Float32Array;
  private slots: ParticleSlot[] = [];
  private cursor = 0;

  private readonly cChip = new THREE.Color(0x88929c);
  private readonly cRust = new THREE.Color(0x8c5634);
  private readonly cDust = new THREE.Color(0xdad4c8);
  private readonly cDye = new THREE.Color(0x2856cc);
  private readonly cGlint = new THREE.Color(0xeef6ff);
  private readonly cSparkHot = new THREE.Color(0xfff0b3);
  private readonly cSparkWarm = new THREE.Color(0xff9b28);

  constructor(softTexture: THREE.Texture) {
    this.positions = new Float32Array(MAX_PARTICLES * 3);
    this.colors = new Float32Array(MAX_PARTICLES * 3);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.positions[i * 3 + 1] = -999;
      this.slots.push({
        active: false,
        age: 0,
        life: 0.5,
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        gravity: 0,
        baseSize: 0.015,
        color: new THREE.Color(1, 1, 1),
      });
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    this.material = new THREE.PointsMaterial({
      size: 0.024,
      map: softTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.NormalBlending,
      sizeAttenuation: true,
    });

    this.object = new THREE.Points(this.geometry, this.material);
    this.object.name = 'WorkshopParticles';
    this.object.frustumCulled = false;
    this.object.renderOrder = 14;
  }

  private spawn(
    worldPos: THREE.Vector3,
    vx: number,
    vy: number,
    vz: number,
    gravity: number,
    life: number,
    color: THREE.Color,
  ): void {
    const slot = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;

    slot.active = true;
    slot.age = 0;
    slot.life = life;
    slot.pos.copy(worldPos);
    slot.vel.set(vx, vy, vz);
    slot.gravity = gravity;
    slot.color.copy(color);
  }

  public emit(kind: WorkshopParticleKind, worldPos: THREE.Vector3, count = 4): void {
    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 2;
      const ry = Math.random();
      const rz = (Math.random() - 0.5) * 2;

      switch (kind) {
        case 'filing_chip':
          this.spawn(
            worldPos,
            rx * 0.28,
            0.12 + ry * 0.34,
            rz * 0.28,
            -3.6,
            0.35 + Math.random() * 0.3,
            this.cChip,
          );
          break;
        case 'rust_dust':
          this.spawn(
            worldPos,
            rx * 0.14,
            0.08 + ry * 0.22,
            rz * 0.14,
            -0.25,
            0.48 + Math.random() * 0.38,
            this.cRust,
          );
          break;
        case 'cloth_wisp':
          this.spawn(
            worldPos,
            rx * 0.11,
            0.06 + ry * 0.15,
            rz * 0.11,
            -0.08,
            0.42 + Math.random() * 0.32,
            this.cDust,
          );
          break;
        case 'dye_drop':
          this.spawn(
            worldPos,
            rx * 0.09,
            0.04 + ry * 0.14,
            rz * 0.09,
            -1.4,
            0.26 + Math.random() * 0.18,
            this.cDye,
          );
          break;
        case 'scribe_glint':
          this.spawn(
            worldPos,
            rx * 0.2,
            0.12 + ry * 0.26,
            rz * 0.2,
            -1.9,
            0.2 + Math.random() * 0.16,
            this.cGlint,
          );
          break;
        case 'punch_spark': {
          const isHot = i % 2 === 0;
          this.spawn(
            worldPos,
            rx * 0.72,
            0.28 + ry * 0.65,
            rz * 0.72,
            -4.2,
            0.22 + Math.random() * 0.24,
            isHot ? this.cSparkHot : this.cSparkWarm,
          );
          break;
        }
      }
    }
  }

  public update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      dirty = true;

      slot.age += dt;
      if (slot.age >= slot.life) {
        slot.active = false;
        this.positions[i * 3 + 1] = -999;
        continue;
      }

      slot.vel.y += slot.gravity * dt;
      slot.vel.x *= Math.max(0, 1 - dt * 1.4);
      slot.vel.z *= Math.max(0, 1 - dt * 1.4);
      slot.pos.addScaledVector(slot.vel, dt);

      const fade = 1 - slot.age / slot.life;
      this.positions[i * 3] = slot.pos.x;
      this.positions[i * 3 + 1] = slot.pos.y;
      this.positions[i * 3 + 2] = slot.pos.z;

      this.colors[i * 3] = slot.color.r * fade;
      this.colors[i * 3 + 1] = slot.color.g * fade;
      this.colors[i * 3 + 2] = slot.color.b * fade;
    }

    if (dirty) {
      (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
