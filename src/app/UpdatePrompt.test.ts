import { describe, expect, it } from "vitest";
import { isEditorRoute } from "./UpdatePrompt";

describe("isEditorRoute", () => {
  it("identifies routes where an update must wait for editor navigation", () => {
    expect(isEditorRoute("/editor/drawing-id")).toBe(true);
    expect(isEditorRoute("/")).toBe(false);
  });
});
