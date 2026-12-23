import { test, expect } from "@playwright/test";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const page_ = (file) => "file://" + path.join(DIR, file);
const themes = fs.readdirSync(path.join(DIR, "../styles/themes")).map((file) => file.slice(0, -4)).sort();
const setTheme = (page, theme) => page.evaluate((t) => (document.documentElement.dataset.dnrTheme = t), theme);

for (const theme of themes) {
  test(`controls ${theme}`, async ({ page }) => {
    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(page_("controls.html"));
      await setTheme(page, theme);
      await expect(page).toHaveScreenshot(`controls-${theme}-${scheme}.png`, { clip: { x: 0, y: 0, width: 640, height: 200 } });
    }
  });

  // what a tile, its buttons and its colors look like, without the page behind them
  test(`scheme of a part of the page ${theme}`, async ({ page }) => {
    const look = () =>
      page.evaluate(() =>
        ["#tile", "#plain", "#accent"].map((selector) => {
          const { color, backgroundColor, borderTopColor, boxShadow } = getComputedStyle(document.querySelector(selector));
          return { color, backgroundColor, borderTopColor, boxShadow };
        }),
      );
    // reduced motion: the buttons have no transitions, so the colors are the final ones
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    await page.goto(page_("fixture.html"));
    await setTheme(page, theme);
    const light = await look();
    await page.evaluate(() => (document.documentElement.dataset.dnrScheme = "dark"));
    const dark = await look();
    expect(dark).not.toEqual(light);

    // data-dnr-scheme on the tile alone
    await page.evaluate(() => {
      delete document.documentElement.dataset.dnrScheme;
      document.querySelector("#tile").dataset.dnrScheme = "dark";
    });
    expect(await look()).toEqual(dark);

    // color-scheme of the page alone, the way a switch without JavaScript sets it
    await page.evaluate(() => delete document.querySelector("#tile").dataset.dnrScheme);
    await page.addStyleTag({ content: ":root { color-scheme: dark; }" });
    expect(await look()).toEqual(dark);
  });
}

test("the segment works with a mouse and a keyboard", async ({ page }) => {
  await page.goto(page_("controls.html"));
  await page.getByText("Map").click();
  await expect(page.locator("#map")).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#plan")).toBeChecked();
  const outline = (id) => page.locator(`label:has(#${id})`).evaluate((label) => getComputedStyle(label).outlineStyle);
  expect(await outline("plan")).toBe("solid");
  expect(await outline("map")).toBe("none");
});
