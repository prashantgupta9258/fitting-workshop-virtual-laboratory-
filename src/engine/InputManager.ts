import { ControlPlatform } from '../types/workshop';

export interface MovementIntent {
  forward: number; // -1 to +1
  right: number;   // -1 to +1
  sprint: boolean;
}

export class InputManager {
  private heldKeys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private lookDeltaX = 0;
  private lookDeltaY = 0;
  private wheelDeltaY = 0;
  private pendingAdjustDir = 0;
  private primaryTriggered = false;
  private secondaryTriggered = false;
  private isDraggingLook = false;
  private primaryHeld = false;
  private mobilePrimaryHold = false;
  private pointerLocked = false;
  private skipNextLockDelta = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private clickStartX = 0;
  private clickStartY = 0;
  private pendingClickPoint: { x: number; y: number } | null = null;

  // Mobile virtual controls state
  private mobileMoveX = 0;
  private mobileMoveY = 0;

  private canvas: HTMLCanvasElement;
  private onPointerLockChange?: (locked: boolean) => void;
  private onPlatformDetected?: (platform: ControlPlatform) => void;
  private isPlayingCheck: () => boolean;

  private cleanupFns: Array<() => void> = [];

  constructor(
    canvas: HTMLCanvasElement,
    isPlayingCheck: () => boolean,
    onPointerLockChange?: (locked: boolean) => void,
    onPlatformDetected?: (platform: ControlPlatform) => void,
  ) {
    this.canvas = canvas;
    this.isPlayingCheck = isPlayingCheck;
    this.onPointerLockChange = onPointerLockChange;
    this.onPlatformDetected = onPlatformDetected;
    this.bindEvents();
  }

  public static detectInitialPlatform(): ControlPlatform {
    if (typeof window === 'undefined') return 'desktop';
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const minDim = Math.min(window.innerWidth, window.innerHeight);
    const maxDim = Math.max(window.innerWidth, window.innerHeight);
    const isPhoneOrTablet =
      (hasTouch && maxDim <= 1366) || minDim <= 540 || window.innerWidth <= 900;
    return isPhoneOrTablet ? 'mobile' : 'desktop';
  }

  public static isPortraitMobileOrTablet(): boolean {
    if (typeof window === 'undefined') return false;
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const isPortrait = window.innerHeight > window.innerWidth;
    const isMobileOrTabletSize =
      window.innerWidth <= 1024 ||
      (hasTouch && Math.max(window.innerWidth, window.innerHeight) <= 1366);
    return isPortrait && isMobileOrTabletSize;
  }

  public static lockLandscapeOrientation(): void {
    if (typeof window === 'undefined') return;
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (type: string) => Promise<void> })
      | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      orientation.lock('landscape').catch(() => {
        // Orientation lock requires fullscreen on some browsers; handled by rotate overlay
      });
    }
  }

  private bindEvents(): void {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!this.heldKeys.has(e.code)) {
        this.justPressedKeys.add(e.code);
      }
      this.heldKeys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.heldKeys.delete(e.code);
    };

    const onBlur = () => {
      this.clearAll();
    };

    const onVisibilityChange = () => {
      if (document.hidden) this.clearAll();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (!this.isPlayingCheck()) return;
      if (e.target !== this.canvas) return;

      if (e.button === 0) {
        this.isDraggingLook = true;
        this.primaryHeld = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.clickStartX = e.clientX;
        this.clickStartY = e.clientY;
        this.primaryTriggered = true;

        if (
          document.pointerLockElement !== this.canvas &&
          typeof this.canvas.requestPointerLock === 'function'
        ) {
          try {
            const res = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
            if (res && typeof res.catch === 'function') {
              res.catch(() => {
                // Fallback drag-look stays active
              });
            }
          } catch {
            // Pointer lock blocked in iframe/headless; drag-look remains active
          }
        }
      } else if (e.button === 2) {
        this.secondaryTriggered = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        const moved = Math.hypot(e.clientX - this.clickStartX, e.clientY - this.clickStartY);
        if (
          this.isPlayingCheck() &&
          moved < 7 &&
          document.pointerLockElement !== this.canvas &&
          e.target === this.canvas
        ) {
          this.pendingClickPoint = { x: e.clientX, y: e.clientY };
        }
        this.isDraggingLook = false;
        this.primaryHeld = false;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!this.isPlayingCheck()) return;
      if (document.pointerLockElement === this.canvas) {
        if (this.skipNextLockDelta) {
          this.skipNextLockDelta = false;
          return;
        }
        const dx = Math.max(-65, Math.min(65, e.movementX));
        const dy = Math.max(-65, Math.min(65, e.movementY));
        this.lookDeltaX += dx;
        this.lookDeltaY += dy;
      } else if (this.isDraggingLook) {
        const dx = Math.max(-65, Math.min(65, e.clientX - this.lastDragX));
        const dy = Math.max(-65, Math.min(65, e.clientY - this.lastDragY));
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.lookDeltaX += dx * 1.35;
        this.lookDeltaY += dy * 1.35;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!this.isPlayingCheck()) return;
      if (e.target === this.canvas) {
        e.preventDefault();
        this.wheelDeltaY += e.deltaY;
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (e.target === this.canvas && this.isPlayingCheck()) {
        e.preventDefault();
      }
    };

    const onPointerLock = () => {
      const locked = document.pointerLockElement === this.canvas;
      this.pointerLocked = locked;
      if (locked) {
        this.skipNextLockDelta = true;
      }
      this.onPointerLockChange?.(locked);
    };

    const onTouchStart = () => {
      this.onPlatformDetected?.('mobile');
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('pointerlockchange', onPointerLock);
    window.addEventListener('touchstart', onTouchStart, { passive: true, once: true });

    this.cleanupFns.push(() => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onPointerLock);
      window.removeEventListener('touchstart', onTouchStart);
    });
  }

  public setMobileMove(x: number, y: number): void {
    this.mobileMoveX = x;
    this.mobileMoveY = y;
  }

  public addMobileLookDelta(dx: number, dy: number): void {
    this.lookDeltaX += dx;
    this.lookDeltaY += dy;
  }

  public triggerInteract(): void {
    this.justPressedKeys.add('KeyE');
  }

  public triggerPrimary(): void {
    this.primaryTriggered = true;
  }

  public triggerSecondary(): void {
    this.secondaryTriggered = true;
  }

  public triggerCloseInspect(): void {
    this.justPressedKeys.add('KeyI');
  }

  public triggerLockToggle(): void {
    this.justPressedKeys.add('KeyL');
  }

  public triggerRotate(): void {
    this.justPressedKeys.add('KeyR');
  }

  public triggerAdjust(dir: number): void {
    this.pendingAdjustDir = dir > 0 ? 1 : -1;
  }

  public triggerMeasure(): void {
    this.justPressedKeys.add('KeyM');
  }

  public triggerMark(): void {
    this.justPressedKeys.add('KeyK');
  }

  public triggerLayout(): void {
    this.justPressedKeys.add('KeyG');
  }

  public triggerInspectWorkbench(): void {
    this.justPressedKeys.add('KeyV');
  }

  public triggerInspectionCamera(): void {
    this.justPressedKeys.add('KeyZ');
  }

  public setMobilePrimaryHold(active: boolean): void {
    this.mobilePrimaryHold = active;
  }

  public isPrimaryHeld(): boolean {
    return this.primaryHeld || this.mobilePrimaryHold;
  }

  public getMovementIntent(): MovementIntent {
    let forward = 0;
    let right = 0;

    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) forward += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) forward -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) right += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) right -= 1;

    forward += this.mobileMoveY;
    right += this.mobileMoveX;

    const mag = Math.hypot(forward, right);
    if (mag > 1) {
      forward /= mag;
      right /= mag;
    }

    return {
      forward,
      right,
      sprint: this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight'),
    };
  }

  public consumeJustPressed(code: string): boolean {
    if (this.justPressedKeys.has(code)) {
      this.justPressedKeys.delete(code);
      return true;
    }
    return false;
  }

  public consumeLookDelta(): { dx: number; dy: number } {
    const dx = this.lookDeltaX;
    const dy = this.lookDeltaY;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return { dx, dy };
  }

  public consumeWheelDelta(): number {
    const v = this.wheelDeltaY;
    this.wheelDeltaY = 0;
    return v;
  }

  public consumeAdjustDir(): number {
    const v = this.pendingAdjustDir;
    this.pendingAdjustDir = 0;
    return v;
  }

  public consumePrimary(): boolean {
    const v = this.primaryTriggered;
    this.primaryTriggered = false;
    return v;
  }

  public consumeSecondary(): boolean {
    const v = this.secondaryTriggered;
    this.secondaryTriggered = false;
    return v;
  }

  public consumeClickPoint(): { x: number; y: number } | null {
    const pt = this.pendingClickPoint;
    this.pendingClickPoint = null;
    return pt;
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public clearAll(): void {
    this.heldKeys.clear();
    this.justPressedKeys.clear();
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.wheelDeltaY = 0;
    this.pendingAdjustDir = 0;
    this.primaryTriggered = false;
    this.secondaryTriggered = false;
    this.isDraggingLook = false;
    this.primaryHeld = false;
    this.mobilePrimaryHold = false;
    this.mobileMoveX = 0;
    this.mobileMoveY = 0;
  }

  public dispose(): void {
    this.cleanupFns.forEach((fn) => fn());
    this.cleanupFns = [];
  }
}
