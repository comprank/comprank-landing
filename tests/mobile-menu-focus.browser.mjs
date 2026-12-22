// Same Playwright setup as lead-dialog-focus.browser.mjs. No form submissions.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.TEST_BASE_URL || "http://localhost:3123";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const failures = [];
try {
  for (const width of [320, 390]) {
    for (const path of ["/", "/competition-crossfit"]) {
      const page = await browser.newPage({ viewport: { width, height: 844 } });
      page.on("pageerror", (error) => failures.push(error.message));
      await page.route("**/*", (route) => {
        const request = route.request();
        if (request.method() !== "GET") failures.push(request.method());
        return request.method() === "GET" && new URL(request.url()).origin === new URL(base).origin
          ? route.continue() : route.abort();
      });
      await page.goto(base + path);
      const menu = page.getByRole("button", { name: "Ouvrir le menu" });
      const panel = page.getByRole("navigation", { name: "Navigation mobile" });
      const dialog = page.getByRole("dialog");
      for (const close of ["Escape", "Fermer", "overlay"]) {
        const label = `${path} ${width}px ${close}`;
        await menu.press("Enter");
        await panel.getByRole("button", { name: "Préparer mes inscriptions" }).press("Enter");
        await dialog.waitFor();
        await page.waitForFunction(() => document.querySelector('[role="dialog"]')?.contains(document.activeElement));
        if (close === "Escape") await page.keyboard.press("Escape");
        else if (close === "Fermer") await dialog.getByRole("button", { name: "Fermer" }).click();
        else await page.mouse.click(5, 5);
        await dialog.waitFor({ state: "detached" });
        await menu.waitFor();
        assert.equal(await menu.getAttribute("aria-expanded"), "false", label);
        assert.equal(await panel.isVisible(), false, label);
        await page.waitForFunction(() => document.activeElement !== document.body, null, { timeout: 1500 })
          .catch((error) => { if (error.name !== "TimeoutError") throw error; });
        if (!await menu.evaluate((button) => button === document.activeElement)) {
          failures.push(`${label}: focus on ${await page.evaluate(() => document.activeElement.tagName)}`);
          continue;
        }
        await page.keyboard.press("Tab");
        assert.ok(await page.evaluate(() => document.querySelector("main")?.contains(document.activeElement)), label);
        assert.equal(await dialog.count(), 0, label);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label);
      }
      await page.close();
    }
  }
  assert.deepEqual(failures, []);
  console.log("Mobile menu focus checks passed");
} finally {
  await browser.close();
}
