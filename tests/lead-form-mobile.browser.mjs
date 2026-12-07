// Mobile layout checks for the lead-capture dialog.
// Run with PLAYWRIGHT_MODULE pointing to an existing playwright installation,
// against a running server (default http://localhost:3123). Never sends an
// email: the only submission fills the honeypot, which the server answers with
// a fake success before reaching Resend (and the client skips the Lead pixel).
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const screenshotDir = process.env.LEAD_SCREENSHOT_DIR || tmpdir();
const require = createRequire(import.meta.url);
const { chromium, devices } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox"] });
const base = process.env.TEST_BASE_URL || "http://localhost:3123";
const errors = [];

const openDialog = async (page, path = "/", cta = "Préparer mes inscriptions") => {
  await page.goto(base + path);
  await page.locator("main").getByRole("button", { name: cta }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  await page.waitForTimeout(400); // open animation
  return dialog;
};

try {
  // Mobile: bottom sheet, touch-sized controls, submit visible without scrolling.
  const mobile = await browser.newContext({ ...devices["iPhone 13"] });
  await mobile.route(/facebook\.com|facebook\.net/, (route) => route.abort());
  const page = await mobile.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  const dialog = await openDialog(page);
  const viewport = page.viewportSize();

  const box = await dialog.boundingBox();
  assert.ok(Math.abs(box.y + box.height - viewport.height) <= 1, "sheet is pinned to the bottom edge");
  assert.ok(box.height <= viewport.height * 0.92 + 1, "sheet leaves the page visible above it");
  assert.equal(Math.round(box.width), viewport.width, "sheet spans the full width");

  const submit = dialog.getByRole("button", { name: "Être recontacté" });
  const submitBox = await submit.boundingBox();
  assert.ok(submitBox.y + submitBox.height <= viewport.height, "submit is visible without scrolling");
  assert.ok(submitBox.height >= 44, "submit is at least 44px tall");

  const close = dialog.getByRole("button", { name: "Fermer" });
  const closeBox = await close.boundingBox();
  assert.ok(closeBox.width >= 44 && closeBox.height >= 44, "close button is a 44px target");

  for (const name of ["Prénom", "Nom", "Email"]) {
    const input = dialog.getByLabel(name, { exact: true });
    assert.ok((await input.boundingBox()).height >= 44, `${name} input is at least 44px tall`);
    const fontSize = await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    assert.ok(fontSize >= 16, `${name} font size avoids iOS zoom on focus`);
  }
  const pill = dialog.getByRole("radio", { name: "Coach" });
  assert.ok((await pill.boundingBox()).height >= 44, "pills are at least 44px tall");

  const email = dialog.getByLabel("Email", { exact: true });
  assert.equal(await email.getAttribute("inputmode"), "email");
  assert.equal(await email.getAttribute("autocapitalize"), "none");
  assert.equal(await dialog.getByLabel(/Téléphone/).getAttribute("inputmode"), "tel");

  // Touch screens do not focus the first field on open (no keyboard pop-up).
  assert.notEqual(await page.evaluate(() => document.activeElement?.id), "lead-firstName");

  // "Suivant" on the keyboard moves through fields instead of submitting.
  await dialog.getByLabel("Prénom", { exact: true }).fill("Ada");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "lead-lastName");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "lead-email");
  assert.equal(await dialog.getByRole("alert").count(), 0, "Enter did not submit the form");

  await page.screenshot({ path: join(screenshotDir, "lead-form-mobile.png") });

  // Submitting an incomplete form brings the first error into view and focus.
  await dialog.getByLabel("Prénom", { exact: true }).fill("");
  await submit.click();
  assert.equal(await page.evaluate(() => document.activeElement?.id), "lead-firstName");
  await page.screenshot({ path: join(screenshotDir, "lead-form-mobile-errors.png") });

  // The general form does not offer the race organizer profile.
  assert.equal(await dialog.getByRole("radio", { name: "Organisateur de course / association" }).count(), 0);
  await mobile.close();

  // Backyard: race organizers get their own profile, on the smallest phone too.
  for (const device of ["iPhone 13", "iPhone SE"]) {
    const context = await browser.newContext({ ...devices[device] });
    await context.route(/facebook\.com|facebook\.net/, (route) => route.abort());
    const backyardPage = await context.newPage();
    backyardPage.on("pageerror", (error) => errors.push(error.message));
    const backyard = await openDialog(backyardPage, "/competition-backyard", "Préparer ma Backyard");

    await backyard.getByRole("heading", { name: "Parlons de votre Backyard" }).waitFor();
    assert.equal(await backyard.getByText("Vous organisez une Backyard ?").count(), 1);
    assert.equal(await backyard.getByRole("radio", { name: "Coach" }).count(), 0, "fitness profiles are not offered");

    const organizer = backyard.getByRole("radio", { name: "Organisateur de course / association" });
    await organizer.scrollIntoViewIfNeeded();
    const sheetBox = await backyard.boundingBox();
    const organizerBox = await organizer.boundingBox();
    assert.ok(organizerBox.height >= 44, `${device}: race organizer pill is at least 44px tall`);
    assert.ok(
      organizerBox.x >= sheetBox.x && organizerBox.x + organizerBox.width <= sheetBox.x + sheetBox.width,
      `${device}: race organizer pill fits within the sheet`,
    );
    await organizer.click();
    assert.equal(await organizer.getAttribute("aria-checked"), "true");
    await backyardPage.screenshot({ path: join(screenshotDir, `lead-form-backyard-${device.replace(/\s/g, "-")}.png`) });
    await context.close();
  }

  // Backyard round trip through the server action. The honeypot keeps it from
  // sending an email; reaching "Merci !" proves the server accepted the new
  // profile and context.
  const submitContext = await browser.newContext({ ...devices["iPhone 13"] });
  await submitContext.route(/facebook\.com|facebook\.net/, (route) => route.abort());
  const submitPage = await submitContext.newPage();
  submitPage.on("pageerror", (error) => errors.push(error.message));
  const submitDialog = await openDialog(submitPage, "/competition-backyard", "Préparer ma Backyard");
  await submitDialog.getByLabel("Prénom", { exact: true }).fill("Test");
  await submitDialog.getByLabel("Nom", { exact: true }).fill("Honeypot");
  await submitDialog.getByLabel("Email", { exact: true }).fill("honeypot@example.com");
  await submitDialog.getByRole("radio", { name: "Organisateur de course / association" }).click();
  await submitDialog.getByRole("radio", { name: "Horizon 3 mois" }).click();
  await submitPage.locator("#lead-website").fill("https://bot.example", { force: true });
  await submitDialog.getByRole("button", { name: "Être recontacté" }).click();
  await submitDialog.getByRole("heading", { name: "Merci !" }).waitFor({ timeout: 10_000 });
  await submitContext.close();

  // On the Backyard page the header CTA opens the Backyard form as well.
  const headerContext = await browser.newContext({ ...devices["iPhone 13"] });
  await headerContext.route(/facebook\.com|facebook\.net/, (route) => route.abort());
  const headerPage = await headerContext.newPage();
  headerPage.on("pageerror", (error) => errors.push(error.message));
  await headerPage.goto(`${base}/competition-backyard`);
  await headerPage.getByRole("button", { name: "Ouvrir le menu" }).click();
  await headerPage.getByRole("navigation", { name: "Navigation mobile" }).getByRole("button", { name: "Préparer mes inscriptions" }).click();
  const headerDialog = headerPage.getByRole("dialog");
  await headerDialog.getByRole("heading", { name: "Parlons de votre Backyard" }).waitFor();
  assert.equal(await headerDialog.getByRole("radio", { name: "Organisateur de course / association" }).count(), 1);
  await headerContext.close();

  // Desktop: still a centred modal with the first field focused.
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await desktop.route(/facebook\.com|facebook\.net/, (route) => route.abort());
  const desktopPage = await desktop.newPage();
  desktopPage.on("pageerror", (error) => errors.push(error.message));
  const desktopDialog = await openDialog(desktopPage);
  const desktopBox = await desktopDialog.boundingBox();
  assert.ok(Math.abs(desktopBox.x + desktopBox.width / 2 - 720) <= 2, "desktop dialog is horizontally centred");
  assert.ok(desktopBox.y > 0 && desktopBox.y + desktopBox.height < 900, "desktop dialog is not pinned to an edge");
  assert.equal(await desktopPage.evaluate(() => document.activeElement?.id), "lead-firstName");
  await desktopPage.screenshot({ path: join(screenshotDir, "lead-form-desktop.png") });
  await desktop.close();

  assert.deepEqual(errors, [], "no page errors");
  console.log(`lead form mobile checks passed (screenshots in ${screenshotDir})`);
} finally {
  await browser.close();
}
