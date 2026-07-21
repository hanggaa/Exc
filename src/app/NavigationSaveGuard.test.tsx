import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NavigationSaveGuard } from "./NavigationSaveGuard";

const blocker = vi.hoisted(() => ({
  state: "blocked" as const,
  proceed: vi.fn(),
  reset: vi.fn(),
}));

vi.mock("react-router-dom", () => ({
  useBlocker: vi.fn(() => blocker),
}));

describe("NavigationSaveGuard", () => {
  beforeEach(() => {
    blocker.proceed.mockClear();
    blocker.reset.mockClear();
  });

  it("proceeds only after pending work saves successfully", async () => {
    const flush = vi.fn().mockResolvedValue(undefined);
    render(<NavigationSaveGuard shouldBlock flush={flush} />);

    await waitFor(() => expect(blocker.proceed).toHaveBeenCalledOnce());
    expect(flush).toHaveBeenCalledOnce();
    expect(blocker.reset).not.toHaveBeenCalled();
  });

  it("keeps the editor mounted when the pending save fails", async () => {
    const flush = vi.fn().mockRejectedValue(new Error("quota exceeded"));
    render(<NavigationSaveGuard shouldBlock flush={flush} />);

    await waitFor(() => expect(blocker.reset).toHaveBeenCalledOnce());
    expect(flush).toHaveBeenCalledOnce();
    expect(blocker.proceed).not.toHaveBeenCalled();
  });
});
