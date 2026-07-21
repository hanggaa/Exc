import { describe, expect, it, vi } from "vitest";
import { createEmptyScene } from "../documents/documentModel";
import { AutosaveController } from "./autosaveController";

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe("AutosaveController", () => {
  it("debounces rapid changes and saves only the latest scene", async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    const statuses: string[] = [];
    const controller = new AutosaveController({
      delayMs: 600,
      save,
      onStatus: (status) => statuses.push(status),
    });
    const first = createEmptyScene();
    const latest = { ...createEmptyScene(), appState: { theme: "dark" as const } };

    controller.schedule(first);
    await vi.advanceTimersByTimeAsync(300);
    controller.schedule(latest);
    await vi.advanceTimersByTimeAsync(599);
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(save).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledWith(latest);
    expect(statuses).toEqual(["saving", "saving", "saved"]);
    vi.useRealTimers();
  });

  it("flushes pending work immediately", async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    const controller = new AutosaveController({ save, delayMs: 600 });
    const scene = createEmptyScene();

    controller.schedule(scene);
    await controller.flush();

    expect(save).toHaveBeenCalledWith(scene);
    vi.useRealTimers();
  });

  it("retains the latest scene for emergency export after failure", async () => {
    vi.useFakeTimers();
    const error = new Error("quota exceeded");
    const controller = new AutosaveController({
      save: vi.fn().mockRejectedValue(error),
      delayMs: 600,
    });
    const scene = createEmptyScene();

    controller.schedule(scene);
    await expect(controller.flush()).rejects.toThrow("quota exceeded");

    expect(controller.status).toBe("failed");
    expect(controller.emergencyScene).toEqual(scene);
    await expect(controller.flush()).rejects.toThrow("quota exceeded");
    vi.useRealTimers();
  });

  it("serializes saves so an older scene cannot finish after a newer scene", async () => {
    vi.useFakeTimers();
    const firstSave = deferred();
    const secondSave = deferred();
    const save = vi
      .fn()
      .mockReturnValueOnce(firstSave.promise)
      .mockReturnValueOnce(secondSave.promise);
    const controller = new AutosaveController({ save, delayMs: 10 });
    const first = { ...createEmptyScene(), appState: { viewBackgroundColor: "#111111" } };
    const latest = { ...createEmptyScene(), appState: { viewBackgroundColor: "#222222" } };

    controller.schedule(first);
    await vi.advanceTimersByTimeAsync(10);
    controller.schedule(latest);
    await vi.advanceTimersByTimeAsync(10);

    expect(save).toHaveBeenCalledTimes(1);
    firstSave.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(latest);

    secondSave.resolve();
    await controller.flush();
    expect(controller.status).toBe("saved");
    vi.useRealTimers();
  });
});
