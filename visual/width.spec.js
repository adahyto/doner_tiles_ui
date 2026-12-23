import { test, expect, chromium, firefox, webkit } from "@playwright/test";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = "file://" + path.join(DIR, "width.html");
const DEMO = "file://" + path.join(DIR, "../index.html");

// every engine lays out native fields in its own way, so this one is not only for Chromium
for (const engine of [chromium, firefox, webkit]) {
  test(`fields stay in their place: ${engine.name()}`, async () => {
    const browser = await engine.launch();
    const page = await browser.newPage({ viewport: { width: 320, height: 900 } });
    await page.goto(FIXTURE);
    const wide = await page.evaluate(() =>
      [...document.querySelectorAll(".place")].flatMap((place) => {
        const right = place.getBoundingClientRect().right;
        const over = Math.max(
          place.scrollWidth - place.clientWidth,
          ...[...place.querySelectorAll("*")].filter((e) => e.localName !== "option").map((e) => e.getBoundingClientRect().right - right),
        );
        return over > 0.5 ? [`${place.id}: ${Math.round(over)}px`] : [];
      }),
    );
    expect(wide).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await browser.close();
  });

  test(`demo header stays on the screen: ${engine.name()}`, async () => {
    const browser = await engine.launch();
    const page = await browser.newPage({ viewport: { width: 320, height: 900 } });
    await page.goto(DEMO);
    const wide = [];
    for (const zoom of [1, 1.5]) {
      // only the text gets bigger, as with the text size of a phone
      await page.evaluate((z) => {
        const sizes = [...document.querySelectorAll("header, header *")].map((e) => [e, parseFloat(getComputedStyle(e).fontSize)]);
        for (const [e, size] of sizes) e.style.fontSize = `${size * z}px`;
      }, zoom);
      for (const width of [320, 360, 390, 430, 600, 620, 768, 1024, 1280, 1366, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        const gap = await page.evaluate(() => {
          const boxes = [...document.querySelectorAll("header *")].filter((e) => e.localName !== "option").map((e) => e.getBoundingClientRect().right);
          return document.documentElement.clientWidth - Math.max(...boxes);
        });
        if (gap < 15) wide.push(`${width}px, text ${zoom}: ${Math.round(gap)}px left`);
      }
    }
    expect(wide).toEqual([]);
    // the browser opens the color picker (about 230px wide) under its field: it needs that much room on the right
    await page.reload();
    for (const width of [1280, 1366, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      for (const id of ["colorChange", "colorContrastChange"]) {
        const left = await page.evaluate((i) => document.getElementById(i).getBoundingClientRect().left, id);
        expect(width - left, `${id} at ${width}px`).toBeGreaterThan(260);
      }
    }
    await browser.close();
  });
}
