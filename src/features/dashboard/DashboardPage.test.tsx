import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ExcDatabase } from "../documents/database";
import { DocumentRepository } from "../documents/documentRepository";
import { DashboardPage } from "./DashboardPage";

describe("DashboardPage", () => {
  let database: ExcDatabase;
  let repository: DocumentRepository;

  beforeEach(() => {
    database = new ExcDatabase(`dashboard-${crypto.randomUUID()}`);
    repository = new DocumentRepository(database);
  });

  afterEach(async () => {
    database.close();
    await database.delete();
  });

  it("creates and opens a new local drawing", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<DashboardPage repository={repository} onOpen={onOpen} />);

    await user.click(screen.getByRole("button", { name: /new drawing/i }));

    await waitFor(() => expect(onOpen).toHaveBeenCalledOnce());
    await expect(repository.list()).resolves.toHaveLength(1);
  });

  it("searches, renames, duplicates, and deletes drawings", async () => {
    const roadmap = await repository.create("Roadmap");
    await repository.create("Architecture");
    const user = userEvent.setup();
    render(<DashboardPage repository={repository} onOpen={vi.fn()} />);

    expect(await screen.findByText("Roadmap")).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox"), "road");
    expect(screen.getByText("Roadmap")).toBeInTheDocument();
    expect(screen.queryByText("Architecture")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /actions for roadmap/i }));
    await user.click(screen.getByRole("menuitem", { name: /rename/i }));
    const titleInput = screen.getByLabelText(/drawing title/i);
    await user.clear(titleInput);
    await user.type(titleInput, "Product roadmap");
    await user.click(screen.getByRole("button", { name: /^save$/i }));
    expect(await screen.findByText("Product roadmap")).toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox"));
    await user.click(
      screen.getByRole("button", { name: /actions for product roadmap/i }),
    );
    await user.click(screen.getByRole("menuitem", { name: /duplicate/i }));
    expect(await screen.findByText("Product roadmap copy")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /actions for product roadmap$/i }),
    );
    await user.click(screen.getByRole("menuitem", { name: /^delete$/i }));
    await user.click(screen.getByRole("button", { name: /delete drawing/i }));

    await waitFor(() =>
      expect(screen.queryByText("Product roadmap")).not.toBeInTheDocument(),
    );
    await expect(repository.get(roadmap.id)).resolves.toBeUndefined();
  });
});
