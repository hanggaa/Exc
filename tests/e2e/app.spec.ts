import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("creates a local drawing and reopens it after reload", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Drawings" })).toBeVisible();

  await page.getByRole("button", { name: /new drawing/i }).click();
  await expect(page.getByText("Untitled drawing", { exact: true })).toBeVisible();
  await expect(page.getByText("Saved locally")).toBeVisible();

  await page.getByRole("radio", { name: "Rectangle" }).check({ force: true });
  const canvas = page.getByRole("region", { name: /canvas$/i });
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Canvas did not have a drawable area");
  await page.mouse.move(box.x + 260, box.y + 170);
  await page.mouse.down();
  await page.mouse.move(box.x + 430, box.y + 280);
  await page.mouse.up();
  await expect(page.getByText("Saving…")).toBeVisible();
  await expect(page.getByText("Saved locally")).toBeVisible();

  await page.getByRole("button", { name: /drawings/i }).click();
  await expect(
    page.getByRole("button", { name: "Untitled drawing", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Untitled drawing", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Untitled drawing", exact: true }).click();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export editable" }).click();
  const download = await downloadPromise;
  const exported = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(exported.elements).toHaveLength(1);
  expect(exported.elements[0].type).toBe("rectangle");
});

test("imports an editable scene and downloads a library backup", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Import Excalidraw file").setInputFiles({
    name: "Architecture.excalidraw",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        type: "excalidraw",
        version: 2,
        source: "https://exc.local",
        elements: [],
        appState: {},
        files: {},
      }),
    ),
  });

  await expect(page.getByText("Architecture", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /drawings/i }).click();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /export backup/i }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^exc-backup-.*\.json$/);
});

test("exports a real canvas as editable, PNG, and SVG files", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /new drawing/i }).click();
  await page.getByRole("radio", { name: "Rectangle" }).check({ force: true });

  const canvas = page.getByRole("region", { name: /canvas$/i });
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Canvas did not have a drawable area");
  await page.mouse.move(box.x + 260, box.y + 170);
  await page.mouse.down();
  await page.mouse.move(box.x + 430, box.y + 280);
  await page.mouse.up();
  await expect(page.getByText("Saved locally")).toBeVisible();

  for (const [buttonName, extension] of [
    ["Export editable", ".excalidraw"],
    ["Export PNG", ".png"],
    ["Export SVG", ".svg"],
  ] as const) {
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: buttonName }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(`Untitled drawing${extension}`);
  }
});

test("reopens the local workspace while offline", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect(page.getByRole("heading", { name: "Drawings" })).toBeVisible();

  await context.setOffline(true);
  await page.evaluate(() => window.location.reload());

  await expect(page.getByRole("heading", { name: "Drawings" })).toBeVisible();
});

test("keeps dashboard and editor controls inside a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(
    page.getByRole("button", { name: "Restore", exact: true }),
  ).toBeInViewport({ ratio: 1 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  await page.getByRole("button", { name: /new drawing/i }).click();
  await expect(page.getByText("Saved locally")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("keeps the editor open when browser Back cannot flush a failed save", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /new drawing/i }).click();
  await expect(page.getByText("Saved locally")).toBeVisible();
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = function put() {
      throw new DOMException("Storage is unavailable", "QuotaExceededError");
    };
  });

  await page.getByRole("radio", { name: "Rectangle" }).check({ force: true });
  const canvas = page.getByRole("region", { name: /canvas$/i });
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Canvas did not have a drawable area");
  await page.mouse.move(box.x + 260, box.y + 170);
  await page.mouse.down();
  await page.mouse.move(box.x + 430, box.y + 280);
  await page.mouse.up();
  await expect(page.getByText("Save failed")).toBeVisible();

  await page.evaluate(() => history.back());

  await expect(page.getByText("Save failed")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /download emergency file/i }),
  ).toBeVisible();
  await expect(page).toHaveURL(/#\/editor\//);
});
