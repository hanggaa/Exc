import { describe, expect, it, vi } from "vitest";
import {
  getStorageHealth,
  requestPersistentStorage,
} from "./storageService";

describe("storage service", () => {
  it("reports browser-managed usage and persistence", async () => {
    const storage = {
      estimate: vi.fn().mockResolvedValue({ usage: 2_000, quota: 10_000 }),
      persisted: vi.fn().mockResolvedValue(true),
    };

    await expect(getStorageHealth(storage)).resolves.toEqual({
      supported: true,
      persisted: true,
      usage: 2_000,
      quota: 10_000,
    });
  });

  it("reports unsupported storage APIs without throwing", async () => {
    await expect(getStorageHealth(undefined)).resolves.toEqual({
      supported: false,
      persisted: false,
    });
  });

  it("returns false when persistence is unavailable or denied", async () => {
    await expect(requestPersistentStorage(undefined)).resolves.toBe(false);
    await expect(
      requestPersistentStorage({ persist: vi.fn().mockResolvedValue(false) }),
    ).resolves.toBe(false);
  });
});
