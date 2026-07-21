import { describe, expect, it } from "vitest";
import { resolveDeploymentBase } from "./deploymentBase";

describe("resolveDeploymentBase", () => {
  it("uses the domain root when a custom domain is configured", () => {
    expect(
      resolveDeploymentBase({
        customDomain: "drawing.hanggaa.xyz",
        githubActions: true,
        repositoryName: "Exc",
      }),
    ).toBe("/");
  });

  it("uses the repository path for an ordinary project Pages site", () => {
    expect(
      resolveDeploymentBase({
        customDomain: null,
        githubActions: true,
        repositoryName: "Exc",
      }),
    ).toBe("/Exc/");
  });

  it("uses the root for local development and user Pages sites", () => {
    expect(
      resolveDeploymentBase({
        customDomain: null,
        githubActions: false,
        repositoryName: "Exc",
      }),
    ).toBe("/");
    expect(
      resolveDeploymentBase({
        customDomain: null,
        githubActions: true,
        repositoryName: "hanggaa.github.io",
      }),
    ).toBe("/");
  });
});
