interface StorageManagerLike {
  estimate?: () => Promise<{ usage?: number; quota?: number }>;
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
}

export interface StorageHealth {
  supported: boolean;
  persisted: boolean;
  usage?: number;
  quota?: number;
}

export async function getStorageHealth(
  storage: StorageManagerLike | undefined = navigator.storage,
): Promise<StorageHealth> {
  if (!storage) return { supported: false, persisted: false };
  try {
    const [estimate, persisted] = await Promise.all([
      storage.estimate?.() ??
        Promise.resolve({} as { usage?: number; quota?: number }),
      storage.persisted?.() ?? Promise.resolve(false),
    ]);
    return {
      supported: true,
      persisted,
      ...(estimate.usage === undefined ? {} : { usage: estimate.usage }),
      ...(estimate.quota === undefined ? {} : { quota: estimate.quota }),
    };
  } catch {
    return { supported: true, persisted: false };
  }
}

export async function requestPersistentStorage(
  storage: StorageManagerLike | undefined = navigator.storage,
): Promise<boolean> {
  if (!storage?.persist) return false;
  try {
    return await storage.persist();
  } catch {
    return false;
  }
}
