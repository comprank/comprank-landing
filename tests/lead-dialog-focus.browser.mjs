// Focus return and CTA wording for the lead-capture dialog.
// Run with PLAYWRIGHT_MODULE pointing to an existing playwright installation,
// against a running server (default http://localhost:3123). Never submits the
// form: it only opens and closes the dialog.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox"] });
const base = process.env.TEST_BASE_URL || "http://localhost:3123";
const errors = [];

// Every page-level trigger that opens the lead dialog through LeadButton.
const triggers = [
  { path: "/competition-crossfit", name: "Parler de mes inscriptions", title: "Parlons de votre compétition" },
  { path: "/competition-hyrox", name: "Parler de mes inscriptions", title: "Parlons de votre compétition" },
  { path: "/competition-backyard", name: "Préparer ma Backyard", title: "Parlons de votre Backyard" },
  { path: "/", name: "Préparer mes inscriptions", title: "Parlons de votre compétition" },
  { path: "/", name: "Parler de votre jour J", title: "Parlons de votre compétition" },
  { path: "/tarifs", name: "Préparer mes inscriptions", title: "Parlons de votre compétition" },
  { path: "/guides/planning-heats-competition-crossfit", name: "Préparer ma compétition", title: "Parlons de votre compétition" },
];

const newPage = async (width) => {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  await context.route(/facebook\.com|facebook\.net/, (route) => route.abort());
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  return { context, page };
};

// Radix restores focus in a setTimeout after unmounting: poll for up to 2 s
// rather than sampling activeElement once.
const isTriggerFocused = (button) =>
  button.evaluate((el) => new Promise((resolve) => {
    const started = performance.now();
    const check = () => {
      if (el === document.activeElement) return resolve(true);
      if (performance.now() - started > 2000) return resolve(false);
      requestAnimationFrame(check);
    };
    check();
  }));

const waitClosed = async (page) => {
  await page.getByRole("dialog").waitFor({ state: "detached" });
};

try {
  // The two CrossFit/HYROX hero CTAs announce a contact about registrations,
  // not an immediate creation; the other pages keep their wording.
  for (const path of ["/competition-crossfit", "/competition-hyrox"]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, `${path} responds`);
    const html = await response.text();
    assert.ok(html.includes("Parler de mes inscriptions"), `${path} shows the new CTA`);
    assert.ok(!html.includes("Créer ma compétition") && !html.includes("Créer mon événement"), `${path} no longer promises an immediate creation`);
  }

  for (const width of [320, 390, 1366]) {
    for (const { path, name, title } of triggers) {
      const label = `${path} « ${name} » at ${width}px`;
      const { context, page } = await newPage(width);
      await page.goto(base + path);
      const button = page.locator("main").getByRole("button", { name, exact: true }).first();
      await button.scrollIntoViewIfNeeded();
      const handle = await button.elementHandle();

      // Readable without overflow: the button fits within the viewport.
      const box = await button.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 0.5, `${label}: button fits within the viewport`);
      const overflow = await button.evaluate((el) => el.scrollWidth - el.clientWidth);
      assert.ok(overflow <= 1, `${label}: label does not overflow its button`);

      // Keyboard: Enter opens the dialog, Escape closes it and focus returns.
      await button.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("heading", { name: title }).waitFor();
      // The page is aria-hidden behind the modal: read the trigger through a
      // handle taken before opening rather than a role query.
      assert.equal(await handle.getAttribute("aria-expanded"), "true", `${label}: aria-expanded while open`);
      await page.keyboard.press("Escape");
      await waitClosed(page);
      assert.equal(await button.getAttribute("aria-expanded"), "false", `${label}: aria-expanded after Escape`);
      assert.ok(await isTriggerFocused(button), `${label}: focus returns to the trigger after Escape`);

      // Pointer: click opens, the close button closes and focus returns.
      await button.click();
      await dialog.getByRole("heading", { name: title }).waitFor();
      await dialog.getByRole("button", { name: "Fermer" }).click();
      await waitClosed(page);
      assert.ok(await isTriggerFocused(button), `${label}: focus returns to the trigger after Fermer`);

      // Overlay: a click outside the dialog closes it and focus returns.
      await button.click();
      await dialog.getByRole("heading", { name: title }).waitFor();
      await page.waitForTimeout(400); // open animation
      await page.mouse.click(5, 5);
      await waitClosed(page);
      assert.ok(await isTriggerFocused(button), `${label}: focus returns to the trigger after an overlay click`);

      await context.close();
    }
  }

  // Header desktop CTA keeps working and also gets focus back.
  {
    const { context, page } = await newPage(1366);
    await page.goto(base + "/competition-crossfit");
    const header = page.getByRole("banner").getByRole("button", { name: "Démarrer", exact: true });
    await header.focus();
    await page.keyboard.press("Enter");
    await page.getByRole("dialog").getByRole("heading", { name: "Parlons de votre compétition" }).waitFor();
    await page.keyboard.press("Escape");
    await waitClosed(page);
    assert.ok(await isTriggerFocused(header), "header « Démarrer »: focus returns after Escape");
    await context.close();
  }

  // Touch screen (pointer: coarse): the sheet itself is focused on open (no
  // keyboard pop-up) and focus still returns to the trigger on close.
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await context.route(/facebook\.com|facebook\.net/, (route) => route.abort());
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base + "/competition-hyrox");
    assert.ok(await page.evaluate(() => matchMedia("(pointer: coarse)").matches), "touch context reports a coarse pointer");
    const button = page.locator("main").getByRole("button", { name: "Parler de mes inscriptions", exact: true }).first();
    await button.tap();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("heading", { name: "Parlons de votre compétition" }).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("role")), "dialog", "touch: the sheet is focused, not the first field");
    await dialog.getByRole("button", { name: "Fermer" }).tap();
    await waitClosed(page);
    assert.ok(await isTriggerFocused(button), "touch: focus returns to the trigger after Fermer");
    await context.close();
  }

  assert.deepEqual(errors, [], "no page errors");
  console.log("lead dialog focus checks passed");
} finally {
  await browser.close();
}
