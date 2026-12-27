import { DEFAULT_SETTINGS, WORKBENCH_STATIONS } from '../config/workshopConfig';
import {
  ActivePrompt,
  ControlPlatform,
  GameModeState,
  HandAnimationState,
  InspectedDetail,
  InteractableMetadata,
  InteractableState,
  ObjectInteractionState,
  SimulationSnapshot,
  StationId,
  WorkshopSettings,
} from '../types/workshop';

export class SimulationState {
  private mode: GameModeState = 'title';
  private platform: ControlPlatform = 'desktop';
  private activeStationId: StationId | null = null;
  private visitedStations = new Set<StationId>();
  private interactableRegistry = new Map<string, InteractableMetadata>();
  private interactableStates = new Map<string, InteractableState>();
  private heldObjectId: string | null = null;
  private highlightedObjectId: string | null = null;
  private handState: HandAnimationState = 'idle';
  private isCloseInspecting = false;
  private inspectingObjectId: string | null = null;
  private clampedInViceId: string | null = null;
  private activePrompt: ActivePrompt | null = null;
  private inspectedDetail: InspectedDetail | null = null;
  private pointerLocked = false;
  private settings: WorkshopSettings = { ...DEFAULT_SETTINGS };
  private statusMessage: string | null = null;
  private listeners = new Set<(snapshot: SimulationSnapshot) => void>();

  constructor(initialPlatform: ControlPlatform = 'desktop') {
    this.platform = initialPlatform;
  }

  public subscribe(listener: (snapshot: SimulationSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((listener) => listener(snap));
  }

  public registerInteractable(metadata: InteractableMetadata): void {
    this.interactableRegistry.set(metadata.id, metadata);
    if (!this.interactableStates.has(metadata.id)) {
      this.interactableStates.set(metadata.id, {
        id: metadata.id,
        inspectedCount: 0,
        pickedUp: false,
        placedOnStationId: metadata.stationId === 'workshop_general' ? null : metadata.stationId,
        lastActionTimestamp: 0,
        interactionState: 'Idle',
        isLocked: false,
        mechanicalReadout: null,
        rotationStepY: 0,
      });
    }
  }

  public getInteractableMetadata(id: string): InteractableMetadata | undefined {
    return this.interactableRegistry.get(id);
  }

  public getInteractableState(id: string): InteractableState | undefined {
    return this.interactableStates.get(id);
  }

  public setMode(mode: GameModeState): void {
    if (this.mode === mode) return;
    this.mode = mode;
    if (mode !== 'playing') {
      this.pointerLocked = false;
      if (mode === 'title' || mode === 'exited') {
        this.isCloseInspecting = false;
        this.inspectingObjectId = null;
      }
    }
    this.emit();
  }

  public getMode(): GameModeState {
    return this.mode;
  }

  public setPlatform(platform: ControlPlatform): void {
    if (this.platform === platform) return;
    this.platform = platform;
    this.emit();
  }

  public setPointerLocked(locked: boolean): void {
    if (this.pointerLocked === locked) return;
    this.pointerLocked = locked;
    this.emit();
  }

  public setActiveStation(stationId: StationId | null): void {
    let changed = false;
    if (this.activeStationId !== stationId) {
      this.activeStationId = stationId;
      changed = true;
    }
    if (stationId && !this.visitedStations.has(stationId)) {
      this.visitedStations.add(stationId);
      changed = true;
    }
    if (changed) {
      this.emit();
    }
  }

  public setHighlightedObject(id: string | null): void {
    if (this.highlightedObjectId === id) return;
    if (this.highlightedObjectId) {
      const prev = this.interactableStates.get(this.highlightedObjectId);
      if (prev && prev.interactionState === 'Highlighted') {
        prev.interactionState = prev.placedOnStationId ? 'Placed' : 'Idle';
      }
    }
    this.highlightedObjectId = id;
    if (id) {
      const next = this.interactableStates.get(id);
      if (next && (next.interactionState === 'Idle' || next.interactionState === 'Placed')) {
        next.interactionState = 'Highlighted';
      }
    }
  }

  public setHandState(state: HandAnimationState): void {
    if (this.handState === state) return;
    this.handState = state;
    this.emit();
  }

  public setObjectInteractionState(id: string, state: ObjectInteractionState): void {
    const st = this.interactableStates.get(id);
    if (!st || st.interactionState === state) return;
    st.interactionState = state;
    this.emit();
  }

  public setMechanicalState(id: string, readout: string | null, isLocked?: boolean): void {
    const st = this.interactableStates.get(id);
    if (!st) return;
    let changed = false;
    if (st.mechanicalReadout !== readout) {
      st.mechanicalReadout = readout;
      changed = true;
    }
    if (isLocked !== undefined && st.isLocked !== isLocked) {
      st.isLocked = isLocked;
      if (isLocked && st.interactionState !== 'Held' && st.interactionState !== 'Inspecting') {
        st.interactionState = 'Locked';
      } else if (!isLocked && st.interactionState === 'Locked') {
        st.interactionState = st.pickedUp ? 'Held' : 'Idle';
      }
      changed = true;
    }
    if (changed) this.emit();
  }

  public setClampedInVice(workpieceId: string | null): void {
    if (this.clampedInViceId === workpieceId) return;
    if (this.clampedInViceId) {
      const prev = this.interactableStates.get(this.clampedInViceId);
      if (prev && prev.interactionState === 'Locked') {
        prev.interactionState = 'Placed';
      }
    }
    this.clampedInViceId = workpieceId;
    if (workpieceId) {
      const next = this.interactableStates.get(workpieceId);
      if (next) next.interactionState = 'Locked';
    }
    this.emit();
  }

  public setStatusMessage(message: string | null): void {
    if (this.statusMessage === message) return;
    this.statusMessage = message;
    this.emit();
  }

  public setActivePrompt(prompt: ActivePrompt | null): void {
    const prev = this.activePrompt;
    const same =
      prev === prompt ||
      (prev !== null &&
        prompt !== null &&
        prev.targetId === prompt.targetId &&
        prev.primaryPrompt === prompt.primaryPrompt &&
        prev.secondaryPrompt === prompt.secondaryPrompt &&
        prev.mechanicalReadout === prompt.mechanicalReadout &&
        prev.isLocked === prompt.isLocked);
    if (same) return;
    this.activePrompt = prompt;
    this.emit();
  }

  public beginReachPickup(targetId: string, now = Date.now()): boolean {
    const meta = this.interactableRegistry.get(targetId);
    const state = this.interactableStates.get(targetId);
    if (!meta || !state || !meta.available || !meta.pickupEligible) return false;
    if (this.heldObjectId) return false;
    if (this.clampedInViceId === targetId) {
      this.statusMessage = 'Workpiece is clamped in the Bench Vice. Open the jaws first.';
      this.emit();
      return false;
    }

    state.interactionState = 'Reaching';
    state.lastActionTimestamp = now;
    this.handState = 'reaching';
    this.statusMessage = `Reaching for ${meta.name}...`;
    this.emit();
    return true;
  }

  public completePickup(targetId: string, now = Date.now()): boolean {
    const meta = this.interactableRegistry.get(targetId);
    const state = this.interactableStates.get(targetId);
    if (!meta || !state || !meta.available || !meta.pickupEligible) return false;

    state.pickedUp = true;
    state.placedOnStationId = null;
    state.interactionState = 'Held';
    state.lastActionTimestamp = now;
    this.heldObjectId = meta.id;
    this.handState = meta.holdingMode === 'two_handed' ? 'two_handed_holding' : 'holding';
    this.statusMessage = `Holding ${meta.name}`;
    this.emit();
    return true;
  }

  public rotateHeldObject(stepDeg = 45): number | null {
    if (!this.heldObjectId) return null;
    const st = this.interactableStates.get(this.heldObjectId);
    if (!st) return null;
    st.rotationStepY = ((st.rotationStepY + stepDeg) % 360 + 360) % 360;
    this.handState = 'rotating';
    this.emit();
    return st.rotationStepY;
  }

  public inspectTarget(
    targetId: string,
    enter3DInspect = false,
    now = Date.now(),
  ): InspectedDetail | null {
    const meta = this.interactableRegistry.get(targetId);
    const state = this.interactableStates.get(targetId);
    if (!meta || !state || !meta.available) return null;

    state.inspectedCount += 1;
    state.lastActionTimestamp = now;
    if (enter3DInspect && this.heldObjectId === targetId) {
      this.isCloseInspecting = true;
      this.inspectingObjectId = targetId;
      state.interactionState = 'Inspecting';
    }

    if (meta.stationId !== 'workshop_general') {
      this.visitedStations.add(meta.stationId);
    }

    this.inspectedDetail = {
      metadata: meta,
      state: { ...state },
    };
    this.statusMessage = `Inspecting ${meta.name}`;
    this.emit();
    return this.inspectedDetail;
  }

  public exitCloseInspection(): boolean {
    if (!this.isCloseInspecting) return false;
    const prevId = this.inspectingObjectId;
    this.isCloseInspecting = false;
    this.inspectingObjectId = null;
    if (prevId) {
      const st = this.interactableStates.get(prevId);
      if (st && st.interactionState === 'Inspecting') {
        st.interactionState = this.heldObjectId === prevId ? 'Held' : 'Idle';
      }
      const meta = this.interactableRegistry.get(prevId);
      if (meta && this.heldObjectId === prevId) {
        this.handState = meta.holdingMode === 'two_handed' ? 'two_handed_holding' : 'holding';
      }
    }
    this.statusMessage = null;
    this.emit();
    return true;
  }

  public clearInspectedDetail(): void {
    if (!this.inspectedDetail && !this.isCloseInspecting) return;
    this.inspectedDetail = null;
    if (this.isCloseInspecting) {
      this.exitCloseInspection();
      return;
    }
    this.emit();
  }

  public togglePickupOrPlace(
    targetId: string,
    targetStationId?: StationId | null,
    now = Date.now(),
  ): boolean {
    const meta = this.interactableRegistry.get(targetId);
    const state = this.interactableStates.get(targetId);
    if (!meta || !state || !meta.available) return false;

    // Case 1: Holding an object and placing it on a placement-eligible surface
    if (this.heldObjectId && meta.placementEligible) {
      const heldMeta = this.interactableRegistry.get(this.heldObjectId);
      const heldState = this.interactableStates.get(this.heldObjectId);
      if (heldMeta && heldState) {
        if (this.inspectingObjectId === this.heldObjectId) {
          this.isCloseInspecting = false;
          this.inspectingObjectId = null;
        }
        heldState.pickedUp = false;
        heldState.placedOnStationId =
          targetStationId ?? (meta.stationId !== 'workshop_general' ? meta.stationId : null);
        heldState.interactionState = 'Placed';
        heldState.lastActionTimestamp = now;
        this.statusMessage = `Placed ${heldMeta.name} at ${meta.name}`;
        this.heldObjectId = null;
        this.handState = 'idle';
        this.emit();
        return true;
      }
    }

    // Case 2: Picking up a pickup-eligible tool when hands are empty
    if (!this.heldObjectId && meta.pickupEligible) {
      if (this.clampedInViceId === targetId) {
        this.statusMessage = 'Workpiece is clamped in the Bench Vice. Open the jaws first.';
        this.emit();
        return false;
      }
      state.pickedUp = true;
      state.placedOnStationId = null;
      state.interactionState = 'Held';
      state.lastActionTimestamp = now;
      this.heldObjectId = meta.id;
      this.handState = meta.holdingMode === 'two_handed' ? 'two_handed_holding' : 'holding';
      this.statusMessage = `Picked up ${meta.name}`;
      this.emit();
      return true;
    }

    // Case 3: Dropping held object back onto its own station
    if (this.heldObjectId === targetId) {
      if (this.inspectingObjectId === targetId) {
        this.isCloseInspecting = false;
        this.inspectingObjectId = null;
      }
      state.pickedUp = false;
      state.interactionState = 'Placed';
      state.lastActionTimestamp = now;
      this.heldObjectId = null;
      this.handState = 'idle';
      this.statusMessage = `Returned ${meta.name}`;
      this.emit();
      return true;
    }

    return false;
  }

  public dropHeldObject(stationId: StationId | null = null, now = Date.now()): boolean {
    if (!this.heldObjectId) return false;
    const heldMeta = this.interactableRegistry.get(this.heldObjectId);
    const heldState = this.interactableStates.get(this.heldObjectId);
    if (!heldMeta || !heldState) return false;

    if (this.inspectingObjectId === this.heldObjectId) {
      this.isCloseInspecting = false;
      this.inspectingObjectId = null;
    }
    heldState.pickedUp = false;
    heldState.placedOnStationId =
      stationId ?? (heldMeta.stationId !== 'workshop_general' ? heldMeta.stationId : null);
    heldState.interactionState = 'Placed';
    heldState.lastActionTimestamp = now;
    this.statusMessage = `Returned ${heldMeta.name} to workbench`;
    this.heldObjectId = null;
    this.handState = 'idle';
    this.emit();
    return true;
  }

  public updateSettings(partial: Partial<WorkshopSettings>): void {
    this.settings = { ...this.settings, ...partial };
    this.emit();
  }

  public getSettings(): WorkshopSettings {
    return this.settings;
  }

  public resetSession(): void {
    this.visitedStations.clear();
    this.heldObjectId = null;
    this.highlightedObjectId = null;
    this.handState = 'idle';
    this.isCloseInspecting = false;
    this.inspectingObjectId = null;
    this.clampedInViceId = null;
    this.activeStationId = null;
    this.activePrompt = null;
    this.inspectedDetail = null;
    this.statusMessage = null;
    this.interactableStates.forEach((st, id) => {
      const meta = this.interactableRegistry.get(id);
      st.inspectedCount = 0;
      st.pickedUp = false;
      st.placedOnStationId = meta && meta.stationId !== 'workshop_general' ? meta.stationId : null;
      st.lastActionTimestamp = 0;
      st.interactionState = 'Idle';
      st.isLocked = false;
      st.mechanicalReadout = null;
      st.rotationStepY = 0;
    });
    this.emit();
  }

  public getSnapshot(): SimulationSnapshot {
    const stationObj = WORKBENCH_STATIONS.find((s) => s.id === this.activeStationId) || null;
    const heldMeta = this.heldObjectId ? this.interactableRegistry.get(this.heldObjectId) : null;
    const heldState = this.heldObjectId ? this.interactableStates.get(this.heldObjectId) : null;
    const inspectedIds: string[] = [];
    this.interactableStates.forEach((st) => {
      if (st.inspectedCount > 0) inspectedIds.push(st.id);
    });

    return {
      mode: this.mode,
      platform: this.settings.forceMobileControls ? 'mobile' : this.platform,
      activeStationId: this.activeStationId,
      activeStationLabel: stationObj ? stationObj.title : 'Central Workshop Aisle',
      visitedStations: Array.from(this.visitedStations),
      inspectedIds,
      heldObjectId: this.heldObjectId,
      heldObjectName: heldMeta ? heldMeta.name : null,
      heldHoldingMode: heldMeta?.holdingMode ?? null,
      heldMechanicalReadout: heldState?.mechanicalReadout ?? null,
      heldIsLocked: heldState?.isLocked ?? false,
      heldHasMechanism: Boolean(heldMeta?.hasMechanism),
      heldHasLock: Boolean(heldMeta?.hasLockMechanism),
      heldRotationDeg: heldState?.rotationStepY ?? 0,
      handState: this.handState,
      isCloseInspecting: this.isCloseInspecting,
      inspectingObjectId: this.inspectingObjectId,
      clampedInViceId: this.clampedInViceId,
      activePrompt: this.activePrompt,
      inspectedDetail: this.inspectedDetail,
      pointerLocked: this.pointerLocked,
      settings: { ...this.settings },
      statusMessage: this.statusMessage,
    };
  }
}
