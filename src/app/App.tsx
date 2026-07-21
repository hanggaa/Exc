import { useCallback, useEffect, useRef, useState } from "react";
import {
  createHashRouter,
  Navigate,
  Outlet,
  RouterProvider,
  useNavigate,
  useParams,
} from "react-router-dom";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { database } from "../features/documents/database";
import { DocumentRepository } from "../features/documents/documentRepository";
import { EditorPage } from "../features/editor/EditorPage";
import type { SaveStatus } from "../features/editor/autosaveController";
import {
  createLibraryBackup,
  parseLibraryBackup,
  restoreLibraryBackup,
  type LibraryBackupV1,
} from "../features/files/backupService";
import {
  deriveDocumentTitle,
  downloadBlob,
  loadEditableScene,
} from "../features/files/sceneFileService";
import {
  getStorageHealth,
  requestPersistentStorage,
} from "../features/storage/storageService";
import { UpdatePrompt } from "./UpdatePrompt";
import { NavigationSaveGuard } from "./NavigationSaveGuard";

const repository = new DocumentRepository(database);

function DashboardRoute() {
  const navigate = useNavigate();
  const importInput = useRef<HTMLInputElement>(null);
  const restoreInput = useRef<HTMLInputElement>(null);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<LibraryBackupV1 | null>(null);
  const [storagePersistent, setStoragePersistent] = useState(false);

  useEffect(() => {
    void getStorageHealth().then((health) => setStoragePersistent(health.persisted));
  }, []);

  async function importDrawing(file: File | undefined) {
    if (!file) return;
    try {
      const scene = await loadEditableScene(file);
      const imported = await repository.importScene(
        deriveDocumentTitle(file.name),
        scene,
      );
      navigate(`/editor/${imported.id}`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The drawing could not be imported.");
    } finally {
      if (importInput.current) importInput.current.value = "";
    }
  }

  async function exportBackup() {
    try {
      const serialized = createLibraryBackup(await repository.list());
      const date = new Date().toISOString().slice(0, 10);
      downloadBlob(
        new Blob([serialized], { type: "application/json" }),
        `exc-backup-${date}.json`,
      );
      setNotice("Library backup downloaded.");
    } catch {
      setNotice("The library backup could not be created.");
    }
  }

  async function prepareRestore(file: File | undefined) {
    if (!file) return;
    try {
      setPendingRestore(parseLibraryBackup(await file.text()));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The backup could not be read.");
    } finally {
      if (restoreInput.current) restoreInput.current.value = "";
    }
  }

  async function restore(mode: "merge" | "replace") {
    if (!pendingRestore) return;
    try {
      const count = await restoreLibraryBackup(repository, pendingRestore, mode);
      setPendingRestore(null);
      setRevision((value) => value + 1);
      setNotice(`${count} drawing${count === 1 ? "" : "s"} restored.`);
    } catch {
      setNotice("Nothing changed because the backup could not be restored safely.");
    }
  }

  async function enablePersistentStorage() {
    const persistent = await requestPersistentStorage();
    setStoragePersistent(persistent);
    setNotice(
      persistent
        ? "Persistent browser storage is enabled. Keep regular backups anyway."
        : "This browser will continue to manage storage automatically.",
    );
  }

  return (
    <>
      <DashboardPage
        key={revision}
        repository={repository}
        onOpen={(id) => navigate(`/editor/${id}`)}
        onImport={() => importInput.current?.click()}
        onExportBackup={() => void exportBackup()}
        onRestoreBackup={() => restoreInput.current?.click()}
        storagePersistent={storagePersistent}
        onEnablePersistentStorage={() => void enablePersistentStorage()}
      />

      <label className="sr-only">
        Import Excalidraw file
        <input
          ref={importInput}
          type="file"
          accept=".excalidraw,application/json"
          onChange={(event) => void importDrawing(event.target.files?.[0])}
        />
      </label>
      <label className="sr-only">
        Restore Exc backup
        <input
          ref={restoreInput}
          type="file"
          accept=".json,application/json"
          onChange={(event) => void prepareRestore(event.target.files?.[0])}
        />
      </label>

      {notice && (
        <div className="toast" role="status">
          {notice}
          <button type="button" aria-label="Dismiss notification" onClick={() => setNotice(null)}>
            ×
          </button>
        </div>
      )}

      {pendingRestore && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="restore-heading">
            <p className="section-kicker">Validated backup</p>
            <h2 id="restore-heading">Restore {pendingRestore.documents.length} drawings?</h2>
            <p>
              Merge keeps your current library and safely renames conflicts. Replace permanently removes the current library first.
            </p>
            <div className="restore-actions">
              <button className="quiet-button" type="button" onClick={() => setPendingRestore(null)}>
                Cancel
              </button>
              <button className="quiet-button" type="button" onClick={() => void restore("merge")}>
                Merge with library
              </button>
              <button className="danger-button" type="button" onClick={() => void restore("replace")}>
                Replace entire library
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function EditorRoute() {
  const navigate = useNavigate();
  const { documentId } = useParams();
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const flushRef = useRef<(() => Promise<void>) | null>(null);
  const registerFlush = useCallback((flush: (() => Promise<void>) | null) => {
    flushRef.current = flush;
  }, []);
  const flush = useCallback(
    () => flushRef.current?.() ?? Promise.resolve(),
    [],
  );
  if (!documentId) return <Navigate to="/" replace />;
  return (
    <>
      <NavigationSaveGuard shouldBlock={saveStatus !== "saved"} flush={flush} />
      <EditorPage
        documentId={documentId}
        repository={repository}
        onBack={() => navigate("/")}
        onOpenDocument={(id) => navigate(`/editor/${id}`)}
        onSaveStatusChange={setSaveStatus}
        onFlushReady={registerFlush}
      />
    </>
  );
}

function RootLayout() {
  return (
    <>
      <Outlet />
      <UpdatePrompt />
    </>
  );
}

const router = createHashRouter([
  {
    element: <RootLayout />,
    children: [
      { path: "/", element: <DashboardRoute /> },
      { path: "/editor/:documentId", element: <EditorRoute /> },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
