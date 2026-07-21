import { describe, expect, it } from "vitest";
import {
  createDocument,
  duplicateDocument,
  normalizeTitle,
  toPersistedScene,
} from "./documentModel";

describe("document model", () => {
  it("normalizes blank and overly long titles", () => {
    expect(normalizeTitle("   ")).toBe("Untitled drawing");
    expect(normalizeTitle(`  ${"a".repeat(130)}  `)).toHaveLength(120);
  });

  it("creates a versioned empty document", () => {
    const document = createDocument({
      id: "doc-1",
      now: 1_700_000_000_000,
    });

    expect(document).toMatchObject({
      schemaVersion: 1,
      id: "doc-1",
      title: "Untitled drawing",
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
      scene: { elements: [], files: {} },
    });
  });

  it("duplicates a document without sharing scene references", () => {
    const original = createDocument({ id: "doc-1", now: 100 });
    const duplicate = duplicateDocument(original, {
      id: "doc-2",
      now: 200,
    });

    expect(duplicate.id).toBe("doc-2");
    expect(duplicate.title).toBe("Untitled drawing copy");
    expect(duplicate.createdAt).toBe(200);
    expect(duplicate.scene).not.toBe(original.scene);
  });

  it("keeps durable canvas preferences and drops transient editor state", () => {
    const scene = toPersistedScene(
      [],
      {
        theme: "dark",
        viewBackgroundColor: "#ffffff",
        scrollX: 12,
        scrollY: 18,
        collaborators: new Map([["remote", { username: "Remote" }]]) as never,
        errorMessage: "temporary",
      },
      {},
    );

    expect(scene.appState).toEqual({
      theme: "dark",
      viewBackgroundColor: "#ffffff",
      scrollX: 12,
      scrollY: 18,
    });
    expect(scene.appState).not.toHaveProperty("collaborators");
    expect(scene.appState).not.toHaveProperty("errorMessage");
  });
});
