import { test, expect, chromium, firefox, webkit } from "@playwright/test";
import path from "path";
import { fileURLToPath } from "url";

const FIXTURE = "file://" + path.join(path.dirname(fileURLToPath(import.meta.url)), "width.html");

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
}
