import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ExcDatabase } from "./database";
import { DocumentRepository } from "./documentRepository";

describe("DocumentRepository", () => {
  let database: ExcDatabase;
  let repository: DocumentRepository;
  let now = 1_000;
  let id = 0;

  beforeEach(() => {
    database = new ExcDatabase(`exc-test-${crypto.randomUUID()}`);
    repository = new DocumentRepository(database, {
      createId: () => `doc-${++id}`,
      now: () => ++now,
    });
  });

  afterEach(async () => {
    database.close();
    await database.delete();
  });

  it("creates collision-free titles and lists newest first", async () => {
    const first = await repository.create();
    const second = await repository.create();

    expect(first.title).toBe("Untitled drawing");
    expect(second.title).toBe("Untitled drawing 2");
    await expect(repository.list()).resolves.toEqual([second, first]);
  });

  it("renames and saves a scene while preserving creation time", async () => {
    const document = await repository.create();
    await repository.rename(document.id, "  Architecture map  ");
    await repository.saveScene(document.id, {
      elements: [],
      appState: { theme: "dark" },
      files: {},
    });

    const saved = await repository.get(document.id);
    expect(saved).toMatchObject({
      title: "Architecture map",
      createdAt: document.createdAt,
      scene: { appState: { theme: "dark" } },
    });
    expect(saved?.updatedAt).toBeGreaterThan(document.updatedAt);
  });

  it("duplicates and deletes documents", async () => {
    const document = await repository.create("Roadmap");
    const duplicate = await repository.duplicate(document.id);

    expect(duplicate).toMatchObject({ title: "Roadmap copy" });
    expect(duplicate.id).not.toBe(document.id);

    await repository.delete(document.id);
    await expect(repository.get(document.id)).resolves.toBeUndefined();
    await expect(repository.list()).resolves.toEqual([duplicate]);
  });

  it("throws a typed error when a document does not exist", async () => {
    await expect(repository.rename("missing", "Name")).rejects.toThrow(
      "Document missing was not found",
    );
  });

  it("imports a scene as a new collision-free document", async () => {
    await repository.create("Imported map");
    const imported = await repository.importScene("Imported map", {
      elements: [],
      appState: { theme: "dark" },
      files: {},
    });

    expect(imported).toMatchObject({
      title: "Imported map 2",
      scene: { appState: { theme: "dark" } },
    });
    await expect(repository.list()).resolves.toHaveLength(2);
  });

  it("preserves a numeric suffix when a maximum-length title collides", async () => {
    const longTitle = "a".repeat(120);
    const first = await repository.create(longTitle);
    const second = await repository.create(longTitle);

    expect(second.title).not.toBe(first.title);
    expect(second.title).toHaveLength(120);
    expect(second.title.endsWith(" 2")).toBe(true);
  });
});
