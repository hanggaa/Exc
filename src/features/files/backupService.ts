import { z } from "zod";
import type { DocumentRecord } from "../documents/documentModel";
import type {
  DocumentRepository,
  RestoreMode,
} from "../documents/documentRepository";

const sceneSchema = z.object({
  elements: z.array(z.record(z.string(), z.unknown())),
  appState: z.record(z.string(), z.unknown()),
  files: z.record(z.string(), z.unknown()),
});

const documentSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  title: z.string().min(1).max(120),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  scene: sceneSchema,
});

const libraryBackupSchema = z.object({
  type: z.literal("exc-local-library"),
  version: z.literal(1),
  exportedAt: z.iso.datetime(),
  documents: z.array(documentSchema),
});

export interface LibraryBackupV1 {
  type: "exc-local-library";
  version: 1;
  exportedAt: string;
  documents: DocumentRecord[];
}

export class BackupValidationError extends Error {
  constructor() {
    super("This file is not a valid Exc library backup.");
    this.name = "BackupValidationError";
  }
}

export function createLibraryBackup(
  documents: DocumentRecord[],
  exportedAt = new Date().toISOString(),
): string {
  const backup: LibraryBackupV1 = {
    type: "exc-local-library",
    version: 1,
    exportedAt,
    documents: structuredClone(documents),
  };
  return JSON.stringify(backup, null, 2);
}

export function parseLibraryBackup(serialized: string): LibraryBackupV1 {
  try {
    const parsed = libraryBackupSchema.parse(JSON.parse(serialized));
    return parsed as unknown as LibraryBackupV1;
  } catch {
    throw new BackupValidationError();
  }
}

export function restoreLibraryBackup(
  repository: DocumentRepository,
  backup: LibraryBackupV1,
  mode: RestoreMode,
): Promise<number> {
  return repository.restore(backup.documents, mode);
}
