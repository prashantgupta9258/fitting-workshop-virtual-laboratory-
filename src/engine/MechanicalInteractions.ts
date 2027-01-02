import * as THREE from 'three';
import { getToolHandlingProfile, MechanicalKind } from '../config/toolHandlingConfig';
import { WORKPIECE_WIDTH_MM } from '../physics/placementConstraints';

export interface MechanicalJointState {
  id: string;
  kind: MechanicalKind;
  value: number;
  min: number;
  max: number;
  step: number;
  locked: boolean;
  clampedWorkpieceId: string | null;
}

const DEFAULT_CONFIGS: Record<
  MechanicalKind,
  { value: number; min: number; max: number; step: number }
> = {
  bench_vice: { value: 35, min: 0, max: 150, step: 15 },
  vernier_caliper: { value: 50, min: 0, max: 150, step: 10 },
  outside_micrometer: { value: 12.5, min: 0, max: 25, step: 2.5 },
  depth_micrometer: { value: 8.0, min: 0, max: 25, step: 2.0 },
  inside_gauge: { value: 26, min: 12, max: 50, step: 4 },
  spring_divider: { value: 45, min: 5, max: 110, step: 10 },
  bevel_protractor: { value: 20, min: 0, max: 360, step: 15 },
  surface_gauge: { value: 45, min: 0, max: 230, step: 5 },
  vernier_height_gauge: { value: 25, min: 0, max: 300, step: 5 },
  marking_medium: { value: 0, min: 0, max: 1, step: 1 },
  bench_drawer: { value: 0, min: 0, max: 1, step: 1 },
};

/**
 * Pure + Three.js kinematic controller for all articulated workshop fixtures,
 * measuring instruments, marking tools, and storage drawers.
 */
export class MechanicalInteractions {
  private states = new Map<string, MechanicalJointState>();
  private viceDirection = new Map<string, number>();

  private ensureState(id: string): MechanicalJointState | null {
    const existing = this.states.get(id);
    if (existing) return existing;
    const profile = getToolHandlingProfile(id);
    if (!profile.mechanicalKind) return null;
    const cfg = DEFAULT_CONFIGS[profile.mechanicalKind];
    const st: MechanicalJointState = {
      id,
      kind: profile.mechanicalKind,
      value: cfg.value,
      min: cfg.min,
      max: cfg.max,
      step: cfg.step,
      locked: false,
      clampedWorkpieceId: null,
    };
    this.states.set(id, st);
    return st;
  }

  public getState(id: string): MechanicalJointState | null {
    const st = this.ensureState(id);
    return st ? { ...st } : null;
  }

  public getValue(id: string): number {
    return this.ensureState(id)?.value ?? 0;
  }

  public isLocked(id: string): boolean {
    return this.ensureState(id)?.locked ?? false;
  }

  public isWorkpieceClamped(viceId: string, workpieceId: string): boolean {
    const st = this.ensureState(viceId);
    if (!st || st.kind !== 'bench_vice') return false;
    return st.clampedWorkpieceId === workpieceId && st.value <= WORKPIECE_WIDTH_MM + 1;
  }

  public setViceWorkpiece(viceId: string, workpieceId: string | null): void {
    const st = this.ensureState(viceId);
    if (!st || st.kind !== 'bench_vice') return;
    st.clampedWorkpieceId = workpieceId;
  }

  public toggleLock(id: string, rootObject?: THREE.Object3D | null): { changed: boolean; locked: boolean } {
    const st = this.ensureState(id);
    if (!st) return { changed: false, locked: false };
    const profile = getToolHandlingProfile(id);
    if (!profile.hasLockMechanism) return { changed: false, locked: false };

    st.locked = !st.locked;
    if (rootObject) this.applyToObject(id, rootObject);
    return { changed: true, locked: st.locked };
  }

  public setLocked(id: string, locked: boolean, rootObject?: THREE.Object3D | null): boolean {
    const st = this.ensureState(id);
    if (!st) return false;
    const profile = getToolHandlingProfile(id);
    if (!profile.hasLockMechanism) return false;
    st.locked = locked;
    if (rootObject) this.applyToObject(id, rootObject);
    return true;
  }

  /**
   * Sets exact mechanical displacement (used for 0.02 mm vernier / 0.01 mm micrometer fine adjustments).
   * Blocked when the instrument lock screw is engaged.
   */
  public setValue(
    id: string,
    targetValue: number,
    rootObject?: THREE.Object3D | null,
  ): { changed: boolean; blockedReason?: string; state?: MechanicalJointState } {
    const st = this.ensureState(id);
    if (!st) return { changed: false };
    if (st.locked) {
      return {
        changed: false,
        blockedReason: 'Instrument is locked. Unlock (L) before moving the slider/thimble.',
        state: { ...st },
      };
    }
    const minLimit =
      st.kind === 'bench_vice' && st.clampedWorkpieceId ? WORKPIECE_WIDTH_MM : st.min;
    const clamped =
      st.kind === 'bevel_protractor'
        ? ((targetValue % 360) + 360) % 360
        : Math.max(minLimit, Math.min(st.max, targetValue));
    const rounded = Number(clamped.toFixed(3));
    const changed = Math.abs(rounded - st.value) > 0.0001;
    st.value = rounded;
    if (rootObject && changed) {
      this.applyToObject(id, rootObject);
    }
    return { changed, state: { ...st } };
  }

  /**
   * Adjusts a mechanical joint by direction (-1, +1, or 0 for smart toggle/ping-pong).
   */
  public stepMechanism(
    id: string,
    direction: number,
    rootObject?: THREE.Object3D | null,
  ): { changed: boolean; blockedReason?: string; state?: MechanicalJointState } {
    const st = this.ensureState(id);
    if (!st) return { changed: false };

    if (st.locked) {
      return {
        changed: false,
        blockedReason: 'Mechanism is locked. Press L to unlock first.',
        state: { ...st },
      };
    }

    let dir = direction;
    if (dir === 0) {
      if (st.kind === 'bench_drawer' || st.kind === 'marking_medium') {
        dir = st.value < 0.5 ? 1 : -1;
      } else {
        const lastDir = this.viceDirection.get(id) ?? 1;
        if (st.value >= st.max) dir = -1;
        else if (st.value <= st.min) dir = 1;
        else dir = lastDir;
        this.viceDirection.set(id, dir);
      }
    }

    let nextVal = st.value + dir * st.step;

    // Collision limit: Bench Vice cannot close narrower than seated steel workpiece (75 mm)
    const minLimit =
      st.kind === 'bench_vice' && st.clampedWorkpieceId
        ? WORKPIECE_WIDTH_MM
        : st.min;

    if (st.kind === 'bevel_protractor') {
      nextVal = ((nextVal % 360) + 360) % 360;
    } else {
      nextVal = Math.max(minLimit, Math.min(st.max, nextVal));
    }

    const changed = Math.abs(nextVal - st.value) > 0.0001;
    st.value = nextVal;

    // Auto-flip vice toggle direction when hitting the clamped workpiece width limit
    // so the very next click cleanly OPENS the jaws instead of getting stuck at 60 mm!
    if (!changed && st.kind === 'bench_vice' && direction === 0) {
      if (dir < 0 && nextVal <= minLimit + 0.01) {
        this.viceDirection.set(id, 1);
      } else if (dir > 0 && nextVal >= st.max - 0.01) {
        this.viceDirection.set(id, -1);
      }
    }

    // Auto-clear seated workpiece tracking if vice opened wide? Keep seated until removed.
    if (rootObject && changed) {
      this.applyToObject(id, rootObject);
    }

    return {
      changed,
      blockedReason:
        !changed && st.kind === 'bench_vice' && st.clampedWorkpieceId && dir < 0
          ? `Workpiece clamped at ${WORKPIECE_WIDTH_MM} mm — click vice again to open jaws and remove.`
          : undefined,
      state: { ...st },
    };
  }

  public getReadout(id: string): string | null {
    const st = this.ensureState(id);
    if (!st) return null;
    const lockTag = st.locked ? ' [LOCKED]' : '';

    switch (st.kind) {
      case 'bench_vice': {
        const clampTag =
          st.clampedWorkpieceId && st.value <= WORKPIECE_WIDTH_MM + 1
            ? ' · CLAMPED'
            : st.clampedWorkpieceId
              ? ' · SEATED'
              : '';
        return `Jaw: ${Math.round(st.value)} mm${clampTag}`;
      }
      case 'vernier_caliper':
        return `${st.value.toFixed(2)} mm${lockTag}`;
      case 'outside_micrometer':
        return `${st.value.toFixed(2)} mm${lockTag}`;
      case 'depth_micrometer':
        return `Depth: ${st.value.toFixed(2)} mm${lockTag}`;
      case 'inside_gauge':
        return `Span: ${st.value.toFixed(1)} mm${lockTag}`;
      case 'spring_divider':
        return `Spread: ${Math.round(st.value)} mm`;
      case 'bevel_protractor':
        return `Angle: ${Math.round(st.value)}°${lockTag}`;
      case 'surface_gauge':
        return `Height: ${Math.round(st.value)} mm${lockTag}`;
      case 'vernier_height_gauge':
        return `Height: ${Math.round(st.value)} mm${lockTag}`;
      case 'marking_medium':
        return st.value >= 0.5 ? 'Cap: Open' : 'Cap: Closed';
      case 'bench_drawer':
        return st.value >= 0.5 ? 'Drawer: Open' : 'Drawer: Closed';
    }
  }

  public applyToObject(id: string, root: THREE.Object3D): void {
    const st = this.ensureState(id);
    if (!st) return;

    const lockObj = root.getObjectByName('lock_screw') as THREE.Mesh | undefined;
    if (lockObj && st.locked !== undefined) {
      lockObj.rotation.y = st.locked ? Math.PI * 0.4 : 0;
    }

    switch (st.kind) {
      case 'bench_vice': {
        const deltaZ = (st.value - 35) * 0.001;
        const movableJawGroup = root.getObjectByName('movable_jaw_group');
        const spindleGroup = root.getObjectByName('spindle_group');
        const handlePivot = root.getObjectByName('vice_handle_pivot');
        if (movableJawGroup) {
          movableJawGroup.position.z = deltaZ;
        }
        if (spindleGroup) {
          spindleGroup.position.z = 0.18 + deltaZ;
        }
        if (handlePivot) {
          handlePivot.rotation.z = Math.PI / 5 + (st.value / 15) * Math.PI * 0.65;
        }
        break;
      }

      case 'vernier_caliper': {
        const sliderGroup = root.getObjectByName('caliper_slider_group');
        if (sliderGroup) {
          // 0 mm puts moving jaw next to fixed jaw (-0.09); 150 mm slides along beam
          sliderGroup.position.x = -0.09 + st.value * 0.00095;
        }
        break;
      }

      case 'outside_micrometer': {
        const spindle = root.getObjectByName('micrometer_spindle');
        const thimbleGroup = root.getObjectByName('micrometer_thimble_group');
        const offsetM = (st.value - 12.5) * 0.0006;
        if (spindle) {
          spindle.position.x = offsetM;
        }
        if (thimbleGroup) {
          thimbleGroup.position.x = 0.078 + offsetM;
          thimbleGroup.rotation.x = st.value * Math.PI * 2;
        }
        break;
      }

      case 'depth_micrometer': {
        const thimble = root.getObjectByName('depth_thimble');
        const rod = root.getObjectByName('depth_rod');
        const offsetM = (st.value - 8) * 0.0005;
        if (thimble) {
          thimble.position.y = 0.082 + offsetM;
          thimble.rotation.y = st.value * Math.PI * 2;
        }
        if (rod) {
          rod.position.x = 0.055 + offsetM;
        }
        break;
      }

      case 'inside_gauge': {
        const crossHead = root.getObjectByName('inside_cross_head');
        if (crossHead) {
          crossHead.scale.y = st.value / 26;
        }
        break;
      }

      case 'spring_divider': {
        const legL = root.getObjectByName('divider_leg_l_pivot');
        const legR = root.getObjectByName('divider_leg_r_pivot');
        // Half-angle derived from chord opening over 160 mm leg length
        const ratio = Math.min(0.95, Math.max(0.03, st.value / 2 / 160));
        const halfAngle = Math.asin(ratio);
        if (legL) legL.rotation.y = -halfAngle;
        if (legR) legR.rotation.y = halfAngle;
        break;
      }

      case 'bevel_protractor': {
        const bladePivot = root.getObjectByName('protractor_blade_pivot');
        if (bladePivot) {
          bladePivot.rotation.y = THREE.MathUtils.degToRad(st.value);
        }
        break;
      }

      case 'surface_gauge': {
        const armGroup = root.getObjectByName('surface_gauge_arm_group');
        if (armGroup) {
          armGroup.position.y = st.value * 0.001;
        }
        break;
      }

      case 'vernier_height_gauge': {
        const sliderGroup = root.getObjectByName('height_gauge_slider_group');
        if (sliderGroup) {
          sliderGroup.position.y = st.value * 0.001;
        }
        break;
      }

      case 'marking_medium': {
        const cap = root.getObjectByName('bottle_cap');
        if (cap) {
          cap.position.y = 0.095 + st.value * 0.038;
          cap.position.x = st.value * 0.018;
          cap.rotation.y = st.value * Math.PI * 1.5;
        }
        break;
      }

      case 'bench_drawer': {
        root.position.z = st.value * 0.34;
        break;
      }
    }
  }

  public resetAll(objectLookup: (id: string) => THREE.Object3D | undefined): void {
    this.states.forEach((_, id) => {
      const profile = getToolHandlingProfile(id);
      if (!profile.mechanicalKind) return;
      const cfg = DEFAULT_CONFIGS[profile.mechanicalKind];
      this.states.set(id, {
        id,
        kind: profile.mechanicalKind,
        value: cfg.value,
        min: cfg.min,
        max: cfg.max,
        step: cfg.step,
        locked: false,
        clampedWorkpieceId: null,
      });
      const obj = objectLookup(id);
      if (obj) this.applyToObject(id, obj);
    });
    this.viceDirection.clear();
  }
}
