import { describe, expect, it } from "vitest";
import { createEmptyScene } from "../documents/documentModel";
import {
  createEditableSceneBlob,
  deriveDocumentTitle,
  loadEditableScene,
} from "./sceneFileService";

describe("scene file service", () => {
  it("derives a safe document title from an imported filename", () => {
    expect(deriveDocumentTitle("Architecture.excalidraw")).toBe("Architecture");
    expect(deriveDocumentTitle(".excalidraw")).toBe("Imported drawing");
  });

  it("round-trips an editable Excalidraw scene", async () => {
    const scene = {
      ...createEmptyScene(),
      appState: { theme: "dark" as const },
    };

    const blob = createEditableSceneBlob(scene);
    const restored = await loadEditableScene(blob);

    expect(blob.type).toBe("application/json");
    expect(restored.elements).toEqual([]);
    expect(restored.files).toEqual({});
    expect(restored.appState).toBeDefined();
  });

  it("rejects non-Excalidraw data", async () => {
    await expect(
      loadEditableScene(new Blob(["not-json"], { type: "application/json" })),
    ).rejects.toThrow("valid Excalidraw drawing");
  });
});
