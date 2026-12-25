// The demo keeps the numbers it writes about: axe with the AAA rules, contrast on pixels, targets of 44px, and the focus never under the header.
import { test, expect, chromium, firefox, webkit } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { addPixels, texts } from "./contrast.js";
import { openDemo } from "./demo.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const themes = fs.readdirSync(path.join(DIR, "../styles/themes")).map((file) => file.slice(0, -4)).sort();

for (const theme of themes) {
  test(`demo ${theme}: axe with the AAA rules and contrast`, async ({ browser }) => {
    test.slow();
    // the test puts styles of its own on the page
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", bypassCSP: true });
    const page = await context.newPage();
    await openDemo(page);
    await addPixels(page);
    await page.locator("#themeChange").selectOption(theme);
    // the file of the theme comes later and moves what is below
    await expect(page.locator("#themeFile")).toHaveText(`${theme}-doner-tiles.css`);
    // so do the fonts, which make every line a little wider
    await page.evaluate(() => Promise.all([...document.fonts].map((font) => font.load())));
    // the first picture of the whole page makes Chromium pick another system font for the code, and lines move
    await page.screenshot({ fullPage: true });
    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag2aaa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      expect.soft(violations.map(({ id, nodes }) => `${id}: ${nodes.slice(0, 5).map((node) => node.target).join(", ")}`), scheme).toEqual([]);
      // axe scrolls, and the sticky header is part of the picture
      await page.evaluate(() => scrollTo(0, 0));
      const found = await texts(page, "body", { tile: [], button: [], opaque: [] }, 1);
      expect(found.length).toBeGreaterThan(100);
      expect.soft(found.filter(([, ratio, needed]) => ratio < needed).map(([text, ratio]) => `${text.slice(0, 40)}: ${ratio.toFixed(2)}`), scheme).toEqual([]);
    }
    await context.close();
  });
}

for (const engine of [chromium, firefox, webkit]) {
  for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
    test(`demo by keyboard, there and back: ${engine.name()} ${viewport.width}`, async () => {
      test.slow();
      const browser = await engine.launch();
      const page = await browser.newPage({ viewport, reducedMotion: "reduce" });
      await openDemo(page);
      const stop = () =>
        page.evaluate(async () => {
          // the browser scrolls to the focus before the next frame
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          let e = document.activeElement;
          while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
          if (!e || e === document.body) return null;
          const { top, bottom } = (e.closest("label") ?? e).getBoundingClientRect();
          const header = document.querySelector(".nav");
          const under = getComputedStyle(header).position === "sticky" && !header.contains(e) && !e.matches(".dnr-hidden") ? header.getBoundingClientRect().bottom : 0;
          const name = `${e.localName}.${e.className} #${e.id} ${e.textContent.trim().slice(0, 20)}`;
          // WCAG 2.4.12 is about what the page puts over it; where the window ends is up to the browser
          return { name, hidden: under && top < under - 0.5 && bottom > 0 ? `${name}: ${Math.round(top)}–${Math.round(bottom)} under ${Math.round(under)}` : "" };
        });
      for (const key of ["Tab", "Shift+Tab"]) {
        // from the first link down, then from the end up
        const hidden = [];
        let stops = 0;
        if (key === "Shift+Tab") await page.locator(".footer a").last().focus();
        for (; stops < 200; stops++) {
          await page.keyboard.press(key);
          const at = await stop();
          if (!at) break;
          if (at.hidden) hidden.push(at.hidden);
          if (key === "Tab" ? at.name.includes("npm") && at.name.startsWith("a. ") : at.name.includes("Skip to content")) break;
        }
        expect(stops, `${key} ${viewport.width}`).toBeGreaterThan(60);
        expect.soft(hidden, `${key} ${viewport.width}`).toEqual([]);
      }
      // links in a sentence may be smaller
      const small = await page.evaluate(() =>
        [...document.querySelectorAll("a, button, input, select, summary")]
          .filter((e) => !e.matches("p > a, .dnr-hidden"))
          .map((e) => [e, (e.closest("label") ?? e).getBoundingClientRect()])
          .filter(([, { width, height }]) => width && (width < 43.9 || height < 43.9))
          .map(([e, { width, height }]) => `${e.localName}.${e.className} #${e.id}: ${Math.round(width)}×${Math.round(height)}`),
      );
      expect.soft(small, `${viewport.width}`).toEqual([]);
      for (const width of [viewport.width, 320]) {
        await page.setViewportSize({ width, height: 800 });
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
      }
      await browser.close();
    });
  }
}
