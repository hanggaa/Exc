import { useCallback, useEffect, useMemo, useState } from "react";
import type { DocumentRecord } from "../documents/documentModel";
import type { DocumentRepository } from "../documents/documentRepository";

interface DashboardPageProps {
  repository: DocumentRepository;
  onOpen: (id: string) => void;
  onImport?: () => void;
  onExportBackup?: () => void;
  onRestoreBackup?: () => void;
  storagePersistent?: boolean;
  onEnablePersistentStorage?: () => void;
}

function formatUpdatedAt(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(timestamp);
}

export function DashboardPage({
  repository,
  onOpen,
  onImport,
  onExportBackup,
  onRestoreBackup,
  storagePersistent = false,
  onEnablePersistentStorage,
}: DashboardPageProps) {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<DocumentRecord | null>(null);
  const [deleting, setDeleting] = useState<DocumentRecord | null>(null);
  const [renameTitle, setRenameTitle] = useState("");

  const refresh = useCallback(async () => {
    try {
      setDocuments(await repository.list());
      setError(null);
    } catch {
      setError("Your local drawings could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [repository]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const visibleDocuments = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return query
      ? documents.filter((document) =>
          document.title.toLocaleLowerCase().includes(query),
        )
      : documents;
  }, [documents, search]);

  async function createDrawing() {
    setBusy(true);
    try {
      const document = await repository.create();
      onOpen(document.id);
    } catch {
      setError("The drawing could not be created. Check browser storage access.");
    } finally {
      setBusy(false);
    }
  }

  async function submitRename(event: React.FormEvent) {
    event.preventDefault();
    if (!renaming) return;
    setBusy(true);
    try {
      await repository.rename(renaming.id, renameTitle);
      setRenaming(null);
      await refresh();
    } catch {
      setError("The drawing could not be renamed.");
    } finally {
      setBusy(false);
    }
  }

  async function duplicate(id: string) {
    setMenuId(null);
    setBusy(true);
    try {
      await repository.duplicate(id);
      await refresh();
    } catch {
      setError("The drawing could not be duplicated.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await repository.delete(deleting.id);
      setDeleting(null);
      await refresh();
    } catch {
      setError("The drawing could not be deleted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <div>
          <a className="brand" href="#/" aria-label="Exc home">
            <span className="brand-mark" aria-hidden="true">E</span>
            <span>Exc</span>
          </a>
          <p className="eyebrow">Local drawing workspace</p>
        </div>
        <button
          className="primary-button"
          type="button"
          disabled={busy}
          onClick={() => void createDrawing()}
        >
          <span aria-hidden="true">＋</span> New drawing
        </button>
      </header>

      <section className="privacy-note" aria-label="Storage notice">
        <span aria-hidden="true">◉</span>
        <div>
          <strong>Private by default</strong>
          <p>Your drawings stay in this browser. Export a backup for safekeeping.</p>
        </div>
        {storagePersistent ? (
          <span className="storage-badge">Persistent storage enabled</span>
        ) : onEnablePersistentStorage ? (
          <button className="quiet-button" type="button" onClick={onEnablePersistentStorage}>
            Enable safer storage
          </button>
        ) : null}
      </section>

      {error && (
        <div className="error-banner" role="alert">
          {error}
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss error">
            ×
          </button>
        </div>
      )}

      <section className="workspace-panel" aria-labelledby="drawings-heading">
        <div className="workspace-toolbar">
          <div>
            <p className="section-kicker">Your workspace</p>
            <h1 id="drawings-heading">Drawings</h1>
          </div>
          <div className="toolbar-actions">
            <button type="button" className="quiet-button" onClick={onImport} disabled={!onImport}>
              Import drawing
            </button>
            <button type="button" className="quiet-button" onClick={onExportBackup} disabled={!onExportBackup}>
              Export backup
            </button>
            <button type="button" className="quiet-button" onClick={onRestoreBackup} disabled={!onRestoreBackup}>
              Restore
            </button>
          </div>
        </div>

        <label className="search-field">
          <span aria-hidden="true">⌕</span>
          <span className="sr-only">Search drawings</span>
          <input
            type="search"
            value={search}
            placeholder="Search drawings"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>

        {loading ? (
          <p className="empty-state">Loading your local drawings…</p>
        ) : visibleDocuments.length === 0 ? (
          <div className="empty-state">
            <div className="empty-illustration" aria-hidden="true">◇</div>
            <h2>{search ? "No matching drawings" : "A clear canvas is waiting"}</h2>
            <p>
              {search
                ? "Try a different search term."
                : "Create your first diagram. It will autosave to this browser."}
            </p>
          </div>
        ) : (
          <ul className="document-grid" aria-label="Local drawings">
            {visibleDocuments.map((document) => (
              <li className="document-card" key={document.id}>
                <button
                  className="document-preview"
                  type="button"
                  onClick={() => onOpen(document.id)}
                  aria-label={`Open ${document.title}`}
                >
                  <span aria-hidden="true" className="preview-shape preview-a" />
                  <span aria-hidden="true" className="preview-line" />
                  <span aria-hidden="true" className="preview-shape preview-b" />
                </button>
                <div className="document-meta">
                  <button className="document-name" type="button" onClick={() => onOpen(document.id)}>
                    {document.title}
                  </button>
                  <span>Updated {formatUpdatedAt(document.updatedAt)}</span>
                </div>
                <div className="card-menu-wrap">
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={`Actions for ${document.title}`}
                    aria-expanded={menuId === document.id}
                    onClick={() => setMenuId(menuId === document.id ? null : document.id)}
                  >
                    •••
                  </button>
                  {menuId === document.id && (
                    <div className="card-menu" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setRenaming(document);
                          setRenameTitle(document.title);
                          setMenuId(null);
                        }}
                      >
                        Rename
                      </button>
                      <button type="button" role="menuitem" onClick={() => void duplicate(document.id)}>
                        Duplicate
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="danger-action"
                        onClick={() => {
                          setDeleting(document);
                          setMenuId(null);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {renaming && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="rename-heading">
            <h2 id="rename-heading">Rename drawing</h2>
            <form onSubmit={(event) => void submitRename(event)}>
              <label>
                Drawing title
                <input
                  autoFocus
                  maxLength={120}
                  value={renameTitle}
                  onChange={(event) => setRenameTitle(event.target.value)}
                />
              </label>
              <div className="modal-actions">
                <button type="button" className="quiet-button" onClick={() => setRenaming(null)}>
                  Cancel
                </button>
                <button type="submit" className="primary-button" disabled={busy}>Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleting && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-heading">
            <h2 id="delete-heading">Delete drawing?</h2>
            <p>“{deleting.title}” will be removed from this browser. This cannot be undone.</p>
            <div className="modal-actions">
              <button type="button" className="quiet-button" onClick={() => setDeleting(null)}>
                Cancel
              </button>
              <button type="button" className="danger-button" disabled={busy} onClick={() => void confirmDelete()}>
                Delete drawing
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
