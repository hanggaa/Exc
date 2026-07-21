import type { PersistedExcalidrawScene } from "../documents/documentModel";

export type SaveStatus = "saved" | "saving" | "failed";

interface AutosaveControllerOptions {
  save: (scene: PersistedExcalidrawScene) => Promise<void>;
  delayMs?: number;
  onStatus?: (status: SaveStatus) => void;
}

export class AutosaveController {
  private readonly save: AutosaveControllerOptions["save"];
  private readonly delayMs: number;
  private readonly onStatus?: AutosaveControllerOptions["onStatus"];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private pendingScene: PersistedExcalidrawScene | undefined;
  private activeDrain: Promise<void> | undefined;
  private failedScene: PersistedExcalidrawScene | undefined;
  private lastError: unknown;
  private currentStatus: SaveStatus = "saved";

  constructor({ save, delayMs = 600, onStatus }: AutosaveControllerOptions) {
    this.save = save;
    this.delayMs = delayMs;
    this.onStatus = onStatus;
  }

  get status(): SaveStatus {
    return this.currentStatus;
  }

  get emergencyScene(): PersistedExcalidrawScene | undefined {
    return this.failedScene ? structuredClone(this.failedScene) : undefined;
  }

  schedule(scene: PersistedExcalidrawScene): void {
    this.pendingScene = structuredClone(scene);
    this.setStatus("saving");
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.startDrain().catch(() => undefined);
    }, this.delayMs);
  }

  async flush(): Promise<void> {
    while (this.timer || this.activeDrain || this.pendingScene) {
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = undefined;
      }
      await (this.activeDrain ?? this.startDrain());
    }
    if (this.lastError) throw this.lastError;
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
  }

  private startDrain(): Promise<void> {
    if (this.activeDrain) return this.activeDrain;
    const drain = this.drainPending();
    this.activeDrain = drain;
    drain.then(
      () => {
        if (this.activeDrain === drain) this.activeDrain = undefined;
      },
      () => {
        if (this.activeDrain === drain) this.activeDrain = undefined;
      },
    );
    return drain;
  }

  private async drainPending(): Promise<void> {
    while (this.pendingScene && !this.timer) {
      const scene = this.pendingScene;
      this.pendingScene = undefined;
      try {
        await this.save(scene);
      } catch (error) {
        this.failedScene = structuredClone(this.pendingScene ?? scene);
        this.lastError = error;
        this.setStatus("failed");
        throw error;
      }
    }

    if (!this.pendingScene && !this.timer) {
      this.failedScene = undefined;
      this.lastError = undefined;
      this.setStatus("saved");
    }
  }

  private setStatus(status: SaveStatus): void {
    this.currentStatus = status;
    this.onStatus?.(status);
  }
}
