// The two columns of the demo end close to each other: a new section goes to the shorter one, not always to the same one.
import { test, expect } from "@playwright/test";
import { openDemo } from "./demo.js";

test("the columns of the demo are of similar length", async ({ page }) => {
  await openDemo(page);
  // a picture that loads late would change the height
  await page.evaluate(() =>
    Promise.all([
      ...[...document.fonts].map((font) => font.load()),
      ...[...document.images].map((image) => {
        image.loading = "eager";
        return image.decode();
      }),
    ]),
  );
  for (const width of [1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const [left, right] = await page.evaluate(() =>
      [...document.querySelectorAll(".grid__column")].map((column) => {
        const first = column.firstElementChild.getBoundingClientRect();
        return { x: first.left, height: column.lastElementChild.getBoundingClientRect().bottom - first.top };
      }),
    );
    expect(right.x, `${width}px: side by side`).toBeGreaterThan(left.x);
    const heights = `${width}px: ${Math.round(left.height)} and ${Math.round(right.height)}`;
    console.log(heights);
    expect.soft(Math.min(left.height, right.height) / Math.max(left.height, right.height), heights).toBeGreaterThan(0.85);
  }
});

test("a narrow screen has one column, how to use it first", async ({ page }) => {
  await openDemo(page);
  for (const width of [390, 860, 1023]) {
    await page.setViewportSize({ width, height: 900 });
    const sections = await page.evaluate(() =>
      [...document.querySelectorAll("main section")].map((section) => {
        const { left, top } = section.getBoundingClientRect();
        return { name: section.getAttribute("aria-labelledby"), left, top };
      }),
    );
    expect(new Set(sections.map(({ left }) => left)).size, `${width}px`).toBe(1);
    expect(sections.toSorted((a, b) => a.top - b.top).slice(0, 3).map(({ name }) => name), `${width}px`).toEqual(["about", "quick-start", "build"]);
  }
});
