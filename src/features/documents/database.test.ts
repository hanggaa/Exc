import { describe, expect, it } from "vitest";
import { createDatabaseName } from "./database";

describe("createDatabaseName", () => {
  it("isolates local data for each deployment base path", () => {
    expect(createDatabaseName("/")).not.toBe(createDatabaseName("/Exc/"));
    expect(createDatabaseName("/Exc/")).toContain("%2FExc%2F");
  });
});
