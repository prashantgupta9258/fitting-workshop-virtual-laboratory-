export type GameModeState = 'title' | 'playing' | 'paused' | 'exited';

export type StationId =
  | 'workbench_01'
  | 'workbench_02'
  | 'workbench_03'
  | 'workbench_04'
  | 'workbench_05';

export type InteractableCategory = 'workbench' | 'tool' | 'workpiece' | 'document' | 'fixture';

export type ControlPlatform = 'desktop' | 'mobile';

export type ObjectInteractionState =
  | 'Idle'
  | 'Highlighted'
  | 'Selected'
  | 'Reaching'
  | 'Held'
  | 'Inspecting'
  | 'Placing'
  | 'Placed'
  | 'MechanicallyActive'
  | 'Locked';

export type HandAnimationState =
  | 'idle'
  | 'reaching'
  | 'grabbing'
  | 'holding'
  | 'rotating'
  | 'adjusting'
  | 'placing'
  | 'releasing'
  | 'pointing'
  | 'two_handed_holding';

export type HandHoldingMode = 'one_handed' | 'two_handed';

export type ToolWeightCategory = 'light' | 'medium' | 'heavy';

export type GripPoseType =
  | 'relaxed'
  | 'power'
  | 'pinch'
  | 'caliper'
  | 'micrometer'
  | 'pencil'
  | 'flat'
  | 'punch_vertical'
  | 'hammer'
  | 'workpiece';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABB2D {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  label?: string;
}

export interface StationZone {
  id: StationId;
  code: string;
  title: string;
  shortTitle: string;
  boardHeading: string;
  boardSubheading: string;
  center: Vec3;
  facingYaw: number;
  interactionRadius: number;
  benchDimensions: { width: number; depth: number; height: number };
  topSurfaceType: 'hardwood' | 'steel' | 'granite' | 'laminate';
  reservedTools: string[];
  hasPegboard: boolean;
  hasCentrePunchZone?: boolean;
}

export interface InteractableMetadata {
  id: string;
  name: string;
  stationId: StationId | 'workshop_general';
  category: InteractableCategory;
  description: string;
  specification: string;
  interactionDistance: number;
  available: boolean;
  pickupEligible: boolean;
  placementEligible: boolean;
  isBenchZone?: boolean;
  secondaryActionLabel?: string;
  holdingMode?: HandHoldingMode;
  weightCategory?: ToolWeightCategory;
  gripPose?: GripPoseType;
  hasMechanism?: boolean;
  hasLockMechanism?: boolean;
  surfaceLevel?: number;
  halfExtentsM?: Vec3;
}

export interface InteractableState {
  id: string;
  inspectedCount: number;
  pickedUp: boolean;
  placedOnStationId: StationId | null;
  lastActionTimestamp: number;
  interactionState: ObjectInteractionState;
  isLocked: boolean;
  mechanicalReadout: string | null;
  rotationStepY: number;
}

export interface WorkshopSettings {
  mouseSensitivity: number;
  eyeHeight: number;
  fov: number;
  audioMuted: boolean;
  shadowsEnabled: boolean;
  forceMobileControls: boolean;
}

export interface ActivePrompt {
  targetId: string;
  targetName: string;
  stationTitle: string | null;
  primaryPrompt: string;
  secondaryPrompt: string | null;
  category: InteractableCategory;
  pickupEligible: boolean;
  placementEligible: boolean;
  distance: number;
  hasMechanism?: boolean;
  hasLock?: boolean;
  isLocked?: boolean;
  mechanicalReadout?: string | null;
  interactionState?: ObjectInteractionState;
  holdingMode?: HandHoldingMode;
}

export interface InspectedDetail {
  metadata: InteractableMetadata;
  state: InteractableState;
}

export interface SimulationSnapshot {
  mode: GameModeState;
  platform: ControlPlatform;
  activeStationId: StationId | null;
  activeStationLabel: string;
  visitedStations: StationId[];
  inspectedIds: string[];
  heldObjectId: string | null;
  heldObjectName: string | null;
  heldHoldingMode: HandHoldingMode | null;
  heldMechanicalReadout: string | null;
  heldIsLocked: boolean;
  heldHasMechanism: boolean;
  heldHasLock: boolean;
  heldRotationDeg: number;
  handState: HandAnimationState;
  isCloseInspecting: boolean;
  inspectingObjectId: string | null;
  clampedInViceId: string | null;
  activePrompt: ActivePrompt | null;
  inspectedDetail: InspectedDetail | null;
  pointerLocked: boolean;
  settings: WorkshopSettings;
  statusMessage: string | null;
}
