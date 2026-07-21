import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect } from "react";
import { ExcDatabase } from "../documents/database";
import { DocumentRepository } from "../documents/documentRepository";
import { EditorPage, type CanvasAdapterProps } from "./EditorPage";

function FakeCanvas({ onChange }: CanvasAdapterProps) {
  return (
    <button
      type="button"
      onClick={() =>
        onChange(
          [],
          { theme: "dark", viewBackgroundColor: "#121212" } as Parameters<
            CanvasAdapterProps["onChange"]
          >[1],
          {},
        )
      }
    >
      Change canvas
    </button>
  );
}

function RepeatingCanvas({ onChange }: CanvasAdapterProps) {
  useEffect(() => {
    onChange(
      [],
      { theme: "light", viewBackgroundColor: "#ffffff" } as Parameters<
        CanvasAdapterProps["onChange"]
      >[1],
      {},
    );
  }, [onChange]);
  return <div>Repeating canvas</div>;
}

function PrivacyCheckingCanvas({ aiEnabled }: CanvasAdapterProps) {
  return <div>{aiEnabled === false ? "AI disabled" : "AI not disabled"}</div>;
}

describe("EditorPage", () => {
  let database: ExcDatabase;
  let repository: DocumentRepository;

  beforeEach(() => {
    database = new ExcDatabase(`editor-${crypto.randomUUID()}`);
    repository = new DocumentRepository(database);
  });

  afterEach(async () => {
    vi.useRealTimers();
    database.close();
    await database.delete();
  });

  it("loads a drawing and autosaves canvas changes", async () => {
    const document = await repository.create("System map");
    render(
      <EditorPage
        documentId={document.id}
        repository={repository}
        onBack={vi.fn()}
        Canvas={FakeCanvas}
        autosaveDelayMs={20}
      />,
    );

    expect(await screen.findByText("System map")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Change canvas" }));

    expect(screen.getByText("Saving…")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Saved locally")).toBeInTheDocument());
    await expect(repository.get(document.id)).resolves.toMatchObject({
      scene: {
        appState: { theme: "dark", viewBackgroundColor: "#121212" },
      },
    });
  });

  it("keeps the editor open and offers emergency export after save failure", async () => {
    const document = await repository.create("Unsaved idea");
    vi.spyOn(repository, "saveScene").mockRejectedValue(new Error("quota"));
    const onDownload = vi.fn();
    render(
      <EditorPage
        documentId={document.id}
        repository={repository}
        onBack={vi.fn()}
        Canvas={FakeCanvas}
        autosaveDelayMs={0}
        onDownload={onDownload}
      />,
    );

    await screen.findByText("Unsaved idea");
    await userEvent.click(screen.getByRole("button", { name: "Change canvas" }));

    expect(await screen.findByText("Save failed")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: /download emergency file/i }),
    );
    expect(onDownload).toHaveBeenCalledWith(
      expect.any(Blob),
      "Unsaved idea-emergency.excalidraw",
    );
  });

  it("shows a recoverable not-found state", async () => {
    const onBack = vi.fn();
    render(
      <EditorPage
        documentId="missing"
        repository={repository}
        onBack={onBack}
        Canvas={FakeCanvas}
      />,
    );

    expect(await screen.findByText("Drawing not found")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /back to drawings/i }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("ignores repeated unchanged canvas snapshots", async () => {
    const document = await repository.create("Stable scene");
    render(
      <EditorPage
        documentId={document.id}
        repository={repository}
        onBack={vi.fn()}
        Canvas={RepeatingCanvas}
        autosaveDelayMs={10}
      />,
    );

    expect(await screen.findByText("Repeating canvas")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Saved locally")).toBeInTheDocument(), {
      timeout: 250,
    });
    const saved = await repository.get(document.id);
    expect(saved?.scene.appState).toMatchObject({
      theme: "light",
      viewBackgroundColor: "#ffffff",
    });
  });

  it("flushes a pending canvas change when the editor unmounts", async () => {
    const document = await repository.create("Fast navigation");
    const view = render(
      <EditorPage
        documentId={document.id}
        repository={repository}
        onBack={vi.fn()}
        Canvas={FakeCanvas}
        autosaveDelayMs={60_000}
      />,
    );

    await screen.findByText("Fast navigation");
    await userEvent.click(screen.getByRole("button", { name: "Change canvas" }));
    view.unmount();

    await waitFor(async () => {
      await expect(repository.get(document.id)).resolves.toMatchObject({
        scene: { appState: { theme: "dark" } },
      });
    });
  });

  it("explicitly disables Excalidraw AI features", async () => {
    const document = await repository.create("Private canvas");
    render(
      <EditorPage
        documentId={document.id}
        repository={repository}
        onBack={vi.fn()}
        Canvas={PrivacyCheckingCanvas}
      />,
    );

    expect(await screen.findByText("AI disabled")).toBeInTheDocument();
  });
});
