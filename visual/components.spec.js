import { test, expect } from "@playwright/test";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { contrastRatio } from "../app/doner.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = "file://" + path.join(DIR, "components.html");
const names = (dir) => fs.readdirSync(path.join(DIR, "../styles", dir)).map((file) => file.slice(0, -4)).sort();
const themes = names("themes");

// swaps the stylesheet with everything for single files, the way a page that picks its components links them
const linkFiles = (page, files) =>
  page.evaluate(async (hrefs) => {
    const old = document.querySelector('link[rel="stylesheet"]');
    await Promise.all(
      hrefs.map(
        (href) =>
          new Promise((resolve, reject) => {
            const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href, onload: resolve, onerror: reject });
            old.before(link);
          }),
      ),
    );
    old.remove();
  }, files.map((file) => `../styles/${file}.css`));

const setTheme = (page, theme) => page.evaluate((t) => (document.documentElement.dataset.dnrTheme = t), theme);

const hex = (color) => {
  const srgb = color.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ 1)?\)$/);
  const rgb = color.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  if (!srgb && !rgb) throw new Error(`not an opaque color: ${color}`);
  const channels = srgb ? srgb.slice(1).map((c) => Math.round(c * 255)) : rgb.slice(1).map(Number);
  return "#" + channels.map((c) => c.toString(16).padStart(2, "0")).join("");
};

for (const theme of themes) {
  for (const scheme of ["light", "dark"]) {
    test(`components ${theme} ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(FIXTURE);
      await setTheme(page, theme);
      await expect(page).toHaveScreenshot(`components-${theme}-${scheme}.png`, { fullPage: true });

      // the same picture from single files, without data-dnr-theme: a lone theme file styles the whole page
      await page.goto(FIXTURE);
      await linkFiles(page, [`themes/${theme}`, ...["base", "tile", "button", "badge", "field", "alert"].map((c) => `components/${c}`)]);
      await expect(page).toHaveScreenshot(`components-${theme}-${scheme}.png`, { fullPage: true });
    });

    test(`contrast ${theme} ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(FIXTURE);
      await setTheme(page, theme);
      const pairs = await page.evaluate(() => {
        // the text color over the element's own background, translucent colors laid on it by the browser
        const pair = (label, selector, property = "color", pseudo) => {
          const element = document.querySelector(selector);
          const background = getComputedStyle(element).backgroundColor;
          const probe = document.createElement("i");
          document.body.append(probe);
          const color = getComputedStyle(element, pseudo)[property];
          const alpha = Number(color.match(/\/ ([\d.]+)\)$/)?.[1] ?? 1);
          probe.style.color = `color-mix(in srgb, ${color.replace(/\/ [\d.]+\)$/, "/ 1)")} ${alpha * 100}%, ${background})`;
          const result = [label, getComputedStyle(probe).color, background];
          probe.remove();
          return result;
        };
        return {
          text: [
            ...[...document.querySelectorAll("#badges .dnr-badge")].map((badge, i) =>
              pair(`badge ${badge.textContent}`, `#badges .dnr-badge:nth-child(${i + 1})`),
            ),
            ...[...document.querySelectorAll(".dnr-alert")].map((_, i) => pair(`alert ${i}`, `.dnr-alert:nth-of-type(${i + 2})`)),
            pair("error hint", "#mail-hint"),
            pair("input", "#name"),
            pair("placeholder", "#name", "color", "::placeholder"),
          ],
          // WCAG 1.4.11: the edge of a field
          edge: [pair("field edge", "#name", "borderTopColor"), pair("invalid edge", "#mail", "borderTopColor")],
        };
      });
      for (const [kind, needed] of [["text", 4.5], ["edge", 3]]) {
        for (const [label, color, background] of pairs[kind]) {
          expect.soft(contrastRatio(hex(color), hex(background)), `${label}: ${color} on ${background}`).toBeGreaterThanOrEqual(needed);
        }
      }
    });
  }
}

test("single theme files: data-dnr-theme decides, not the order of the files", async ({ page }) => {
  const variables = (selector) =>
    page.evaluate((s) => {
      const style = getComputedStyle(document.querySelector(s));
      return ["page", "accent", "radius", "tile-shadow", "well", "well-border", "well-shadow", "small-radius", "panel-radius", "btn-shadow-active"].map((n) => style.getPropertyValue(`--dnr-${n}`));
    }, selector);
  for (const scheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const theme of themes) {
      await page.goto(FIXTURE);
      await setTheme(page, theme);
      const expected = await variables("html");
      for (const order of [themes, [...themes].reverse()]) {
        await page.goto(FIXTURE);
        await linkFiles(page, [...order.map((t) => `themes/${t}`), "components/base"]);
        await setTheme(page, theme);
        expect(await variables("html"), `${theme} ${scheme} on <html>`).toEqual(expected);
        // the same theme on a part of a page that has another one
        await setTheme(page, themes.find((t) => t !== theme));
        await page.evaluate((t) => (document.querySelector(".grid").dataset.dnrTheme = t), theme);
        expect(await variables(".grid"), `${theme} ${scheme} inside`).toEqual(expected);
      }
    }
  }
});
