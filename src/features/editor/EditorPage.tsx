import { Excalidraw, getSceneVersion } from "@excalidraw/excalidraw";
import type {
  ExcalidrawInitialDataState,
  ExcalidrawProps,
} from "@excalidraw/excalidraw/types";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
} from "react";
import type { DocumentRecord } from "../documents/documentModel";
import { toPersistedScene } from "../documents/documentModel";
import type { DocumentRepository } from "../documents/documentRepository";
import {
  createEditableSceneBlob,
  createPngSceneBlob,
  createSvgSceneBlob,
  deriveDocumentTitle,
  downloadBlob,
  loadEditableScene,
  safeDownloadName,
} from "../files/sceneFileService";
import { AutosaveController, type SaveStatus } from "./autosaveController";

export interface CanvasAdapterProps {
  initialData: ExcalidrawInitialDataState;
  onChange: NonNullable<ExcalidrawProps["onChange"]>;
  aiEnabled: false;
}

function ExcalidrawCanvas(props: CanvasAdapterProps) {
  return (
    <Excalidraw
      {...props}
      validateEmbeddable={() => false}
      UIOptions={{
        canvasActions: {
          loadScene: false,
          saveToActiveFile: false,
        },
      }}
    />
  );
}

interface EditorPageProps {
  documentId: string;
  repository: DocumentRepository;
  onBack: () => void;
  Canvas?: ComponentType<CanvasAdapterProps>;
  autosaveDelayMs?: number;
  onDownload?: (blob: Blob, filename: string) => void;
  onOpenDocument?: (id: string) => void;
  onSaveStatusChange?: (status: SaveStatus) => void;
  onFlushReady?: (flush: (() => Promise<void>) | null) => void;
}

function sceneFingerprint(scene: DocumentRecord["scene"]): string {
  const files = Object.entries(scene.files)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([id, file]) => [id, file.version ?? 1, file.created, file.dataURL.length]);
  return `${getSceneVersion(scene.elements)}:${JSON.stringify(scene.appState)}:${JSON.stringify(files)}`;
}

export function EditorPage({
  documentId,
  repository,
  onBack,
  Canvas = ExcalidrawCanvas,
  autosaveDelayMs = 600,
  onDownload = downloadBlob,
  onOpenDocument,
  onSaveStatusChange,
  onFlushReady,
}: EditorPageProps) {
  const [drawing, setDrawing] = useState<DocumentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [exporting, setExporting] = useState<"png" | "svg" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const latestScene = useRef<DocumentRecord["scene"] | null>(null);
  const latestFingerprint = useRef<string | null>(null);
  const controllerRef = useRef<AutosaveController | null>(null);
  const importInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void repository.get(documentId).then(
      (loaded) => {
        if (!active) return;
        if (!loaded) {
          setNotFound(true);
        } else {
          setDrawing(loaded);
          latestScene.current = loaded.scene;
          latestFingerprint.current = sceneFingerprint(loaded.scene);
          setNotFound(false);
        }
        setLoading(false);
      },
      () => {
        if (!active) return;
        setNotFound(true);
        setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [documentId, repository]);

  useEffect(() => {
    const controller = new AutosaveController({
      delayMs: autosaveDelayMs,
      save: async (scene) => {
        const saved = await repository.saveScene(documentId, scene);
        setDrawing(saved);
      },
      onStatus: (nextStatus) => {
        setStatus(nextStatus);
        onSaveStatusChange?.(nextStatus);
      },
    });
    controllerRef.current = controller;
    onFlushReady?.(() => controller.flush());
    onSaveStatusChange?.("saved");

    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") {
        void controller.flush().catch(() => undefined);
      }
    };
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (controller.status === "saved") return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("pagehide", flushWhenHidden);
    window.addEventListener("beforeunload", warnBeforeUnload);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      void controller.flush().catch(() => undefined);
      controller.dispose();
      controllerRef.current = null;
      onFlushReady?.(null);
      window.removeEventListener("pagehide", flushWhenHidden);
      window.removeEventListener("beforeunload", warnBeforeUnload);
      document.removeEventListener("visibilitychange", flushWhenHidden);
    };
  }, [autosaveDelayMs, documentId, onFlushReady, onSaveStatusChange, repository]);

  async function goBack() {
    if (status === "failed") return;
    try {
      await controllerRef.current?.flush();
      onBack();
    } catch {
      // The controller updates the visible failure state and keeps the editor open.
    }
  }

  const handleCanvasChange: CanvasAdapterProps["onChange"] = useCallback(
    (elements, appState, files) => {
      const scene = toPersistedScene(elements, appState, files);
      const fingerprint = sceneFingerprint(scene);
      if (fingerprint === latestFingerprint.current) return;
      latestFingerprint.current = fingerprint;
      latestScene.current = scene;
      controllerRef.current?.schedule(scene);
    },
    [],
  );

  function exportEditable(emergency = false) {
    if (!drawing) return;
    const scene = emergency
      ? controllerRef.current?.emergencyScene ?? latestScene.current
      : latestScene.current;
    if (!scene) return;
    const suffix = emergency ? "-emergency" : "";
    onDownload(
      createEditableSceneBlob(scene),
      `${safeDownloadName(drawing.title)}${suffix}.excalidraw`,
    );
  }

  async function exportImage(format: "png" | "svg") {
    if (!drawing || !latestScene.current) return;
    setExporting(format);
    setActionError(null);
    try {
      const blob =
        format === "png"
          ? await createPngSceneBlob(latestScene.current)
          : await createSvgSceneBlob(latestScene.current);
      onDownload(blob, `${safeDownloadName(drawing.title)}.${format}`);
    } catch {
      setActionError(
        "This image could not be exported. Make sure the canvas contains a visible element.",
      );
    } finally {
      setExporting(null);
    }
  }

  async function importFromEditor(file: File | undefined) {
    if (!file) return;
    setActionError(null);
    try {
      await controllerRef.current?.flush();
      const imported = await repository.importScene(
        deriveDocumentTitle(file.name),
        await loadEditableScene(file),
      );
      onOpenDocument?.(imported.id);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "The drawing could not be imported.",
      );
    } finally {
      if (importInput.current) importInput.current.value = "";
    }
  }

  if (loading) {
    return <main className="editor-state">Opening your local drawing…</main>;
  }

  if (notFound || !drawing) {
    return (
      <main className="editor-state">
        <span className="brand-mark" aria-hidden="true">E</span>
        <h1>Drawing not found</h1>
        <p>It may have been removed from this browser.</p>
        <button className="primary-button" type="button" onClick={onBack}>
          Back to drawings
        </button>
      </main>
    );
  }

  return (
    <main className="editor-shell">
      <header className="editor-header">
        <button className="quiet-button back-button" type="button" onClick={() => void goBack()}>
          ← Drawings
        </button>
        <div className="editor-title-block">
          <strong>{drawing.title}</strong>
          <span className={`save-status save-status-${status}`} role="status">
            {status === "saving" && "Saving…"}
            {status === "saved" && "Saved locally"}
            {status === "failed" && "Save failed"}
          </span>
        </div>
        <div className="editor-actions">
          <button className="quiet-button" type="button" onClick={() => importInput.current?.click()}>
            Import
          </button>
          <button className="quiet-button" type="button" onClick={() => exportEditable()}>
            Export editable
          </button>
          <button className="quiet-button" type="button" disabled={exporting !== null} onClick={() => void exportImage("png")}>
            {exporting === "png" ? "Exporting…" : "Export PNG"}
          </button>
          <button className="quiet-button" type="button" disabled={exporting !== null} onClick={() => void exportImage("svg")}>
            {exporting === "svg" ? "Exporting…" : "Export SVG"}
          </button>
          <label className="sr-only">
            Import Excalidraw file in editor
            <input
              ref={importInput}
              type="file"
              accept=".excalidraw,application/json"
              onChange={(event) => void importFromEditor(event.target.files?.[0])}
            />
          </label>
        </div>
      </header>

      <div className="editor-workspace">
        {(actionError || status === "failed") && (
          <div className="editor-banners">
            {actionError && <div className="editor-action-error" role="alert">{actionError}</div>}
            {status === "failed" && (
              <div className="save-failure" role="alert">
                <div>
                  <strong>Your latest change is not stored.</strong>
                  <span>Browser storage may be full or unavailable.</span>
                </div>
                <button className="danger-button" type="button" onClick={() => exportEditable(true)}>
                  Download emergency file
                </button>
              </div>
            )}
          </div>
        )}

        <section className="canvas-frame" aria-label={`${drawing.title} canvas`}>
          <Canvas
            aiEnabled={false}
            initialData={{
              elements: drawing.scene.elements,
              appState: drawing.scene.appState,
              files: drawing.scene.files,
            }}
            onChange={handleCanvasChange}
          />
        </section>
      </div>
    </main>
  );
}
