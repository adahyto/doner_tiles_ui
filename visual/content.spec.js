import { test, expect } from "@playwright/test";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { contrastRatio } from "../app/doner.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = "file://" + path.join(DIR, "content.html");
const themes = fs.readdirSync(path.join(DIR, "../styles/themes")).map((file) => file.slice(0, -4)).sort();
const setTheme = (page, theme) => page.evaluate((t) => (document.documentElement.dataset.dnrTheme = t), theme);

for (const theme of themes) {
  for (const scheme of ["light", "dark"]) {
    test(`content ${theme} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: 700, height: 620 });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.goto(FIXTURE);
      await setTheme(page, theme);
      await expect(page).toHaveScreenshot(`content-${theme}-${scheme}.png`);

      // the colors as the browser paints them, on a canvas: what is under a text is the nearest opaque background
      const pairs = await page.evaluate(() => {
        const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        const paint = (...colors) => {
          context.clearRect(0, 0, 1, 1);
          for (const color of colors) {
            context.fillStyle = color;
            context.fillRect(0, 0, 1, 1);
          }
          return [...context.getImageData(0, 0, 1, 1).data];
        };
        const hex = (channels) => "#" + channels.slice(0, 3).map((c) => c.toString(16).padStart(2, "0")).join("");
        const under = (element) => {
          for (let e = element; e; e = e.parentElement) {
            const color = getComputedStyle(e).backgroundColor;
            if (paint(color)[3] === 255) return color;
          }
          return null; // a translucent tile on a gradient has no single color
        };
        const pair = (label, needed, selector, property = "color") => {
          const element = document.querySelector(selector);
          const background = under(element);
          return background && [label, needed, hex(paint(background, getComputedStyle(element)[property])), hex(paint(background))];
        };
        document.querySelector("dialog").show();
        return [
          pair("chip", 4.5, "label.dnr-chip:nth-of-type(2)"),
          pair("chip edge", 3, "label.dnr-chip:nth-of-type(2)", "borderTopColor"),
          pair("checked chip", 4.5, "label.dnr-chip:nth-of-type(1)"),
          pair("pressed chip", 4.5, '[aria-pressed="true"]'),
          pair("current chip", 4.5, "a.dnr-chip"),
          pair("table head", 4.5, "thead th"),
          pair("caption", 4.5, "caption"),
          pair("cell", 4.5, "td"),
          pair("summary", 4.5, "summary"),
          pair("dialog", 4.5, "dialog p"),
        ].filter(Boolean);
      });
      expect(pairs.length).toBeGreaterThanOrEqual(theme === "glassmorphism" ? 6 : 10);
      for (const [label, needed, color, background] of pairs) {
        expect.soft(contrastRatio(color, background), `${label}: ${color} on ${background}`).toBeGreaterThanOrEqual(needed);
      }
    });

    test(`dialog ${theme} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: 700, height: 420 });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.goto(FIXTURE);
      await setTheme(page, theme);
      await page.evaluate(() => document.querySelector("dialog").showModal());
      await expect(page).toHaveScreenshot(`dialog-${theme}-${scheme}.png`);
    });
  }
}

test("in high contrast mode a chosen chip still differs", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto(FIXTURE);
  const outlined = (selector) =>
    page.locator(selector).evaluate((chip) => {
      const { outlineStyle, outlineColor } = getComputedStyle(chip);
      return outlineStyle === "solid" && !/, 0\)$/.test(outlineColor);
    });
  expect(await outlined("label:has(#sun)")).toBe(true);
  expect(await outlined("label:has(#shade)")).toBe(false);
});

test("on a phone the table scrolls inside its frame, the page does not", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const theme of themes) {
    await page.goto(FIXTURE);
    await setTheme(page, theme);
    const [pageWidth, frame] = await page.evaluate(() => {
      const element = document.querySelector(".dnr-table-scroll");
      return [document.documentElement.scrollWidth, element.scrollWidth - element.clientWidth];
    });
    expect(pageWidth, theme).toBe(320);
    expect(frame, theme).toBeGreaterThan(0);
    await page.evaluate(() => document.querySelector("dialog").showModal());
    const box = await page.locator("dialog").boundingBox();
    expect(box.x, theme).toBeGreaterThanOrEqual(16);
    expect(box.x + box.width, theme).toBeLessThanOrEqual(304);
  }
});

test("chips, details and the dialog work with a keyboard and without scripts of the page", async ({ page }) => {
  await page.goto(FIXTURE);
  await page.locator("#shade").focus();
  await page.keyboard.press("Space");
  await expect(page.locator("#shade")).toBeChecked();
  const outline = (id) => page.locator(`label:has(#${id})`).evaluate((label) => getComputedStyle(label).outlineStyle);
  expect(await outline("shade")).toBe("solid");
  await page.getByText("Sunny").click();
  await expect(page.locator("#sun")).not.toBeChecked();

  await page.locator("#second summary").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#second")).toHaveAttribute("open", "");
  await expect(page.locator("#first")).not.toHaveAttribute("open", "");

  await expect(page.locator("dialog")).toBeHidden();
  await page.locator("#open").click();
  await expect(page.locator("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).toBeHidden();
  await page.locator("#open").click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.locator("dialog")).toBeHidden();
  expect(await page.evaluate(() => document.querySelector("dialog").returnValue)).toBe("yes");
});
