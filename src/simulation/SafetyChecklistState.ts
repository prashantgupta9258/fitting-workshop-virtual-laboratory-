import {
  getPrecautionById,
  MANDATORY_SAFETY_PRECAUTIONS,
} from '../config/safetyPrecautionsConfig';

export const SAFETY_STORAGE_KEY = 'fwvl_pregame_safety_v1';

export interface SafetyChecklistSnapshot {
  completedIds: string[];
  completedCount: number;
  totalCount: number;
  progressPct: number;
  allCompleted: boolean;
  statusHeadline: string;
  instructorMessage: string;
  lastWarning: string | null;
  activeItemId: string | null;
}

/**
 * Pure deterministic state machine for the mandatory pre-game Workshop Safety Checklist.
 * Never auto-completes items; persists strictly to localStorage under SAFETY_STORAGE_KEY.
 */
export class SafetyChecklistState {
  private completed = new Set<string>();
  private lastWarning: string | null = null;
  private activeItemId: string | null = null;
  private instructorMessage =
    'Welcome! I am your Virtual Instructor. Please inspect and acknowledge every safety precaution before entering the fitting workshop.';
  private listeners = new Set<() => void>();

  constructor(private enablePersistence = true) {
    if (this.enablePersistence) {
      this.loadFromStorage();
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(persist = true): void {
    if (persist && this.enablePersistence) {
      this.saveToStorage();
    }
    this.listeners.forEach((l) => l());
  }

  public isItemCompleted(id: string): boolean {
    return this.completed.has(id);
  }

  public isAllCompleted(): boolean {
    return MANDATORY_SAFETY_PRECAUTIONS.every((item) => this.completed.has(item.id));
  }

  public setItemCompleted(id: string, done: boolean): boolean {
    const spec = getPrecautionById(id);
    if (!spec) return false;
    const had = this.completed.has(id);
    if (done) {
      this.completed.add(id);
      this.activeItemId = id;
      this.lastWarning = null;
      this.instructorMessage = this.isAllCompleted()
        ? 'All 13 mandatory precautions verified! Click START WORKSHOP to enter the fitting laboratory.'
        : `Verified: ${spec.title} — ${spec.instructorWhy}`;
    } else {
      this.completed.delete(id);
      this.activeItemId = id;
      this.instructorMessage = `Pending again: ${spec.title} — ${spec.instructorWhy}`;
    }
    if (had !== done || done) {
      this.emit(true);
    }
    return true;
  }

  public toggleItem(id: string): boolean {
    return this.setItemCompleted(id, !this.completed.has(id));
  }

  public markCompleted(id: string): boolean {
    return this.setItemCompleted(id, true);
  }

  public focusItem(id: string): void {
    const spec = getPrecautionById(id);
    if (!spec) return;
    this.activeItemId = id;
    this.instructorMessage = `Why it matters: ${spec.instructorWhy}`;
    this.emit(false);
  }

  public canEnterWorkshop(): { allowed: boolean; message: string } {
    if (this.isAllCompleted()) {
      return {
        allowed: true,
        message: 'SAFETY CHECKLIST COMPLETED — Workshop access unlocked.',
      };
    }
    const remaining = MANDATORY_SAFETY_PRECAUTIONS.length - this.completed.size;
    return {
      allowed: false,
      message: `Complete all safety precautions to unlock the workshop (${remaining} remaining).`,
    };
  }

  public notifyBlockedStartAttempt(): string {
    const check = this.canEnterWorkshop();
    if (!check.allowed) {
      this.lastWarning = `Instructor Warning: ${check.message}`;
      this.instructorMessage = this.lastWarning;
      this.emit(false);
    }
    return check.message;
  }

  public resetChecklist(): void {
    this.completed.clear();
    this.activeItemId = null;
    this.lastWarning = null;
    this.instructorMessage =
      'Safety checklist reset. Complete all 13 mandatory precautions before entering the workshop.';
    this.emit(true);
  }

  public getSnapshot(): SafetyChecklistSnapshot {
    const totalCount = MANDATORY_SAFETY_PRECAUTIONS.length;
    const completedIds = MANDATORY_SAFETY_PRECAUTIONS.filter((i) => this.completed.has(i.id)).map(
      (i) => i.id,
    );
    const completedCount = completedIds.length;
    const allCompleted = completedCount === totalCount;
    const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    return {
      completedIds,
      completedCount,
      totalCount,
      progressPct,
      allCompleted,
      statusHeadline: allCompleted
        ? 'SAFETY CHECKLIST COMPLETED'
        : 'Complete all safety precautions to unlock the workshop.',
      instructorMessage: this.instructorMessage,
      lastWarning: this.lastWarning,
      activeItemId: this.activeItemId,
    };
  }

  public saveToStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(
        SAFETY_STORAGE_KEY,
        JSON.stringify({
          completedIds: Array.from(this.completed),
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  public loadFromStorage(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(SAFETY_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.completedIds)) {
        const validIds = new Set(MANDATORY_SAFETY_PRECAUTIONS.map((i) => i.id));
        this.completed.clear();
        for (const id of parsed.completedIds) {
          if (typeof id === 'string' && validIds.has(id)) {
            this.completed.add(id);
          }
        }
        if (this.isAllCompleted()) {
          this.instructorMessage =
            'All 13 mandatory precautions verified! Click START WORKSHOP to enter the fitting laboratory.';
        }
      }
    } catch {
      // Ignore malformed storage
    }
  }
}
