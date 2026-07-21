import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ExcDatabase } from "../documents/database";
import { DocumentRepository } from "../documents/documentRepository";
import {
  BackupValidationError,
  createLibraryBackup,
  parseLibraryBackup,
  restoreLibraryBackup,
} from "./backupService";

describe("library backups", () => {
  let database: ExcDatabase;
  let repository: DocumentRepository;
  let id = 0;

  beforeEach(() => {
    database = new ExcDatabase(`backup-${crypto.randomUUID()}`);
    repository = new DocumentRepository(database, {
      createId: () => `generated-${++id}`,
      now: () => 5_000 + id,
    });
  });

  afterEach(async () => {
    database.close();
    await database.delete();
  });

  it("round-trips a versioned backup", async () => {
    await repository.create("Roadmap");
    const documents = await repository.list();

    const serialized = createLibraryBackup(documents, "2026-07-21T07:00:00.000Z");
    const parsed = parseLibraryBackup(serialized);

    expect(parsed).toMatchObject({
      type: "exc-local-library",
      version: 1,
      exportedAt: "2026-07-21T07:00:00.000Z",
    });
    expect(parsed.documents).toEqual(documents);
  });

  it("rejects an invalid backup without changing data", async () => {
    await repository.create("Keep me");

    expect(() => parseLibraryBackup('{"type":"wrong"}')).toThrow(
      BackupValidationError,
    );
    await expect(repository.list()).resolves.toHaveLength(1);
  });

  it("merges safely by replacing colliding ids and titles", async () => {
    const original = await repository.create("Roadmap");
    const backup = parseLibraryBackup(
      createLibraryBackup([original], "2026-07-21T07:00:00.000Z"),
    );

    const restored = await restoreLibraryBackup(repository, backup, "merge");

    expect(restored).toBe(1);
    const documents = await repository.list();
    expect(documents).toHaveLength(2);
    expect(new Set(documents.map((document) => document.id)).size).toBe(2);
    expect(documents.map((document) => document.title).sort()).toEqual([
      "Roadmap",
      "Roadmap 2",
    ]);
  });

  it("replaces the entire library in one operation", async () => {
    await repository.create("Remove me");
    const replacementRepository = new DocumentRepository(
      new ExcDatabase(`backup-source-${crypto.randomUUID()}`),
      { createId: () => "replacement", now: () => 42 },
    );
    const replacement = await replacementRepository.create("Restored");
    const backup = parseLibraryBackup(
      createLibraryBackup([replacement], "2026-07-21T07:00:00.000Z"),
    );

    await restoreLibraryBackup(repository, backup, "replace");

    await expect(repository.list()).resolves.toEqual([replacement]);
  });
});
