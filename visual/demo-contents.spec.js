// "On this page" of the demo has every section, in the order of the page, and leads to a heading that shows.
import { test, expect } from "@playwright/test";
import { openDemo } from "./demo.js";

for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test(`the contents lead to every section: ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const problems = await openDemo(page);
    const links = page.getByRole("navigation", { name: "On this page" }).getByRole("link");
    const targets = await links.evaluateAll((all) => all.map((link) => link.getAttribute("href").slice(1)));
    const sections = await page.locator("main section[aria-labelledby]").evaluateAll((all) => all.map((section) => section.getAttribute("aria-labelledby")));
    expect(targets).toEqual(sections.filter((name) => name !== "about"));

    for (const [at, name] of targets.entries()) {
      await links.nth(at).click();
      await expect(page).toHaveURL(new RegExp(`#${name}$`));
      const { top, bottom, under } = await page.evaluate(async (id) => {
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const header = document.querySelector(".nav");
        const { top, bottom } = document.getElementById(id).getBoundingClientRect();
        return { top, bottom, under: getComputedStyle(header).position === "sticky" ? header.getBoundingClientRect().bottom : 0 };
      }, name);
      expect.soft(top, `${name}: not under the header`).toBeGreaterThanOrEqual(under - 0.5);
      expect.soft(bottom, `${name}: in the window`).toBeLessThanOrEqual(viewport.height);
    }
    expect(problems).toEqual([]);
  });
}
