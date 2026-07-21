import {
  exportToBlob,
  exportToSvg,
  getNonDeletedElements,
  loadFromBlob,
  serializeAsJSON,
} from "@excalidraw/excalidraw";
import type { PersistedExcalidrawScene } from "../documents/documentModel";

export class SceneFileValidationError extends Error {
  constructor() {
    super("This file is not a valid Excalidraw drawing.");
    this.name = "SceneFileValidationError";
  }
}

export function deriveDocumentTitle(filename: string): string {
  const title = filename.replace(/\.excalidraw$/i, "").trim();
  return title || "Imported drawing";
}

export function safeDownloadName(title: string): string {
  return (
    title
      .trim()
      .replace(/[\\/:*?"<>|]+/g, "-")
      .replace(/\s+/g, " ")
      .slice(0, 100) || "Untitled drawing"
  );
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function createEditableSceneBlob(
  scene: PersistedExcalidrawScene,
): Blob {
  const serialized = serializeAsJSON(
    scene.elements,
    scene.appState,
    scene.files,
    "local",
  );
  return new Blob([serialized], { type: "application/json" });
}

export async function loadEditableScene(
  blob: Blob,
): Promise<PersistedExcalidrawScene> {
  try {
    const restored = await loadFromBlob(blob, null, null);
    return {
      elements: restored.elements,
      appState: restored.appState,
      files: restored.files,
    };
  } catch {
    throw new SceneFileValidationError();
  }
}

export function createPngSceneBlob(
  scene: PersistedExcalidrawScene,
): Promise<Blob> {
  return exportToBlob({
    elements: getNonDeletedElements(scene.elements),
    appState: {
      ...scene.appState,
      exportBackground: scene.appState.exportBackground ?? true,
      exportScale: scene.appState.exportScale ?? 1,
    },
    files: scene.files,
    mimeType: "image/png",
    exportPadding: 24,
  });
}

export async function createSvgSceneBlob(
  scene: PersistedExcalidrawScene,
): Promise<Blob> {
  const svg = await exportToSvg({
    elements: getNonDeletedElements(scene.elements),
    appState: {
      ...scene.appState,
      exportBackground: scene.appState.exportBackground ?? true,
    },
    files: scene.files,
    exportPadding: 24,
  });
  return new Blob([new XMLSerializer().serializeToString(svg)], {
    type: "image/svg+xml",
  });
}
