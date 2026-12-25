import { test, expect, chromium, firefox, webkit } from "@playwright/test";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = "file://" + path.join(DIR, "print.html");
const themes = fs.readdirSync(path.join(DIR, "../styles/themes")).map((file) => file.slice(0, -4)).sort();

// the fixture is dark in every way a page can be: the system, data-dnr-scheme and a color-scheme of its own
for (const theme of themes) {
  test(`print ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 700, height: 760 });
    await page.emulateMedia({ colorScheme: "dark", media: "print", reducedMotion: "reduce" });
    await page.goto(FIXTURE);
    await page.evaluate((t) => (document.documentElement.dataset.dnrTheme = t), theme);
    await expect(page).toHaveScreenshot(`print-${theme}.png`, { fullPage: true });
  });
}

for (const engine of [chromium, firefox, webkit]) {
  test(`dark on white, without buttons and shadows: ${engine.name()}`, async () => {
    const browser = await engine.launch();
    const page = await browser.newPage({ colorScheme: "dark" });
    await page.goto(FIXTURE);
    const look = () =>
      page.evaluate(() => {
        const style = (selector) => getComputedStyle(document.querySelector(selector));
        // the brightness of a color as it is drawn, 0–255
        const bright = (color) => {
          const canvas = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d");
          canvas.fillStyle = "#fff";
          canvas.fillRect(0, 0, 1, 1);
          canvas.fillStyle = color;
          canvas.fillRect(0, 0, 1, 1);
          return Math.max(...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3));
        };
        return {
          text: bright(style("body").color),
          cell: bright(style("td").color),
          page: style("body").backgroundColor,
          tile: style(".dnr-tile").backgroundColor,
          shadow: style(".dnr-tile").boxShadow,
          whole: ["#tile", ".dnr-alert", "tbody tr", ".dnr-stats > *", ".dnr-steps > *"].map((selector) => style(selector).breakInside),
          exact: [".dnr-meter", ".dnr-progress", ".dnr-steps", ".dnr-chip"].map((selector) => style(selector).printColorAdjust),
          shown: [".dnr-btn", ".dnr-nav", ".dnr-tile-actions"].filter((selector) => style(selector).display !== "none"),
        };
      });

    const screen = await look();
    expect(screen.text).toBeGreaterThan(200);
    expect(screen.shown).toHaveLength(3);

    const white = "rgb(255, 255, 255)";
    for (const theme of themes) {
      await page.evaluate((t) => (document.documentElement.dataset.dnrTheme = t), theme);
      await page.emulateMedia({ media: "print" });
      const paper = await look();
      expect(paper.text, theme).toBeLessThan(100);
      expect(paper.cell, theme).toBeLessThan(100);
      expect(paper, theme).toMatchObject({ page: white, tile: white, shadow: "none", shown: [] });
      expect(new Set([...paper.whole, ...paper.exact]), theme).toEqual(new Set(["avoid", "exact"]));
    }
    await browser.close();
  });
}
