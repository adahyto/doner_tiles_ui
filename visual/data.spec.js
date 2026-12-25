import { test, expect, chromium, firefox, webkit } from "@playwright/test";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { contrastRatio } from "../app/doner.js";
import { pixels } from "./pixels.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = "file://" + path.join(DIR, "data.html");
const themes = fs.readdirSync(path.join(DIR, "../styles/themes")).map((file) => file.slice(0, -4)).sort();
const setTheme = (page, theme) => page.evaluate((t) => (document.documentElement.dataset.dnrTheme = t), theme);

for (const theme of themes) {
  for (const scheme of ["light", "dark"]) {
    test(`data ${theme} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: 700, height: 860 });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.goto(FIXTURE);
      await setTheme(page, theme);
      await page.locator("#open").click();
      await page.mouse.move(0, 0);
      await expect(page).toHaveScreenshot(`data-${theme}-${scheme}.png`);

      // the full part of a meter beside the rest of it: 3:1 (WCAG 1.4.11)
      for (const [id, value] of [["good", 0.4], ["fair", 0.7], ["poor", 0.95]]) {
        const box = await page.locator(`#${id}`).boundingBox();
        const [full, rest] = await pixels(page, [value - 0.1, value + 0.03].map((part) => [box.x + box.width * part, box.y + box.height / 2]));
        expect.soft(contrastRatio(full, rest), `${id}: ${full} beside ${rest}`).toBeGreaterThanOrEqual(3);
      }

      // text over the real pixels behind it: the same picture with the text hidden
      const texts = await page.evaluate(() => {
        const places = {
          "label": "#all", "number": "#all b", "label, danger": "#dry", "number, danger": "#dry b", "label, warn": "#soon", "number, warn": "#soon b",
          "label, ok": "#fine", "number, ok": "#fine b", "label on a tile": "#numbers dt", "number on a tile": "#numbers dd",
          "label, accent": "#numbers [data-dnr-tone] dt", "number, accent": "#numbers [data-dnr-tone] dd", "name": "#facts dt", "fact": "#facts dd", "menu": "#water",
        };
        return Object.entries(places).map(([label, selector]) => {
          const element = document.querySelector(selector);
          const range = document.createRange();
          range.selectNodeContents(element.lastChild);
          const { left, top, width, height } = range.getBoundingClientRect();
          return { label, x: left + width / 2, y: top + height / 2, color: getComputedStyle(element).color };
        });
      });
      await page.addStyleTag({ content: "*, ::before { color: transparent !important; }" });
      const under = await pixels(page, texts.map(({ x, y }) => [x, y]));
      const mixed = await page.evaluate((list) => {
        const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        return list.map((fills) => {
          for (const fill of fills) {
            pixel.fillStyle = fill;
            pixel.fillRect(0, 0, 1, 1);
          }
          return "#" + [...pixel.getImageData(0, 0, 1, 1).data].slice(0, 3).map((c) => c.toString(16).padStart(2, "0")).join("");
        });
      }, texts.map(({ color }, i) => [under[i], color]));
      for (const [i, { label }] of texts.entries()) {
        expect.soft(contrastRatio(mixed[i], under[i]), `${label}: ${mixed[i]} on ${under[i]}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
}

for (const engine of [chromium, firefox, webkit]) {
  test(`a menu under its button, inside the screen, closed by Esc and a click outside: ${engine.name()}`, async () => {
    const browser = await engine.launch();
    for (const width of [320, 700]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.goto(FIXTURE);
      for (const [button, menu] of [["#open", "#menu"], ["#open-last", "#menu-last"]]) {
        await expect(page.locator(menu)).toBeHidden();
        await page.locator(button).click();
        await expect(page.locator(menu)).toBeVisible();
        const [from, box] = [await page.locator(button).boundingBox(), await page.locator(menu).boundingBox()];
        const gap = box.y > from.y ? box.y - from.y - from.height : from.y - box.y - box.height;
        expect(gap, `${width}px ${menu}: gap to the button`).toBeGreaterThan(4);
        expect(gap, `${width}px ${menu}: gap to the button`).toBeLessThan(12);
        expect(box.x, `${width}px ${menu}: left edge`).toBeGreaterThanOrEqual(7);
        expect(box.x + box.width, `${width}px ${menu}: right edge`).toBeLessThanOrEqual(width - 7);
        await page.keyboard.press("Escape");
        await expect(page.locator(menu)).toBeHidden();
        await page.locator(button).click();
        await page.mouse.click(3, 3);
        await expect(page.locator(menu)).toBeHidden();
      }
      // no room below: over the button
      await page.setViewportSize({ width, height: 640 });
      await page.locator("#open").evaluate((e) => e.scrollIntoView({ block: "end" }));
      await page.locator("#open").click();
      const [from, box] = [await page.locator("#open").boundingBox(), await page.locator("#menu").boundingBox()];
      expect(box.y + box.height, `${width}px: over the button`).toBeLessThanOrEqual(from.y);
      expect(box.y).toBeGreaterThanOrEqual(0);
      // the keyboard goes from the button into the menu
      if (engine !== webkit) {
        await page.locator("#open").focus();
        await page.keyboard.press("Tab");
        await expect(page.locator("#water")).toBeFocused();
      }
      await page.close();
    }
    await browser.close();
  });

  test(`a meter is filled from top to bottom, in the color of its state: ${engine.name()}`, async () => {
    const browser = await engine.launch();
    const page = await browser.newPage({ viewport: { width: 700, height: 900 } });
    await page.goto(FIXTURE);
    await setTheme(page, "minimal");
    for (const [id, tone] of [["good", "ok"], ["fair", "warn"], ["poor", "danger"]]) {
      const box = await page.locator(`#${id}`).boundingBox();
      const color = await page.evaluate((t) => {
        const probe = document.body.appendChild(document.createElement("i"));
        probe.style.color = `var(--dnr-${t})`;
        const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number);
        probe.remove();
        return "#" + [r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("");
      }, tone);
      const found = await pixels(page, [0.2, 0.5, 0.8].map((part) => [box.x + 40, box.y + box.height * part]));
      expect.soft(found, id).toEqual([color, color, color]);
    }
    await browser.close();
  });

  test(`hidden text takes no room, a hidden link shows with the focus: ${engine.name()}`, async () => {
    const browser = await engine.launch();
    const page = await browser.newPage({ viewport: { width: 320, height: 700 } });
    await page.goto(FIXTURE);
    const link = page.locator("#skip");
    const look = () => link.evaluate((e) => [getComputedStyle(e).clipPath, getComputedStyle(e).position]);
    expect(await look()).toEqual(["inset(50%)", "absolute"]);
    const before = await page.locator("#main").boundingBox();
    await link.focus();
    expect(await look()).toEqual(["none", "absolute"]);
    const box = await link.boundingBox();
    expect(box.x >= 7 && box.y >= 7 && box.width > 100, JSON.stringify(box)).toBe(true);
    // over the page, nothing moves
    expect(await page.locator("#main").boundingBox()).toEqual(before);
    const top = await page.evaluate(([x, y]) => document.elementFromPoint(x, y).id, [box.x + box.width / 2, box.y + box.height - 3]);
    expect(top).toBe("skip");
    await page.keyboard.press("Enter");
    expect(new URL(page.url()).hash).toBe("#main");
    await expect(page.locator("#open")).toHaveAccessibleName("Basil actions");
    const width = await page.locator("#hidden").evaluate((e) => e.getBoundingClientRect().width);
    expect(width).toBe(1);
    await browser.close();
  });
}

test("a browser without anchor positioning shows the menu in the middle of the screen", async ({ page }) => {
  const css = fs.readFileSync(path.join(DIR, "../styles/doner-tiles.css"), "utf8");
  const older = css.replace("@supports (position-area:bottom)", "@supports (position-area:nothing-knows-this)");
  expect(older).not.toBe(css);
  const html = fs.readFileSync(path.join(DIR, "data.html"), "utf8");
  await page.setContent(html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${older}</style>`));
  // the second one is inside dnr-tile-content, which sets the margins of its children
  for (const [button, menu] of [["#open", "#menu"], ["#open-last", "#menu-last"]]) {
    await page.locator(button).click();
    const [box, size] = [await page.locator(menu).boundingBox(), page.viewportSize()];
    expect(Math.abs(box.x + box.width / 2 - size.width / 2), menu).toBeLessThanOrEqual(1);
    expect(Math.abs(box.y + box.height / 2 - size.height / 2), menu).toBeLessThanOrEqual(1);
    await page.keyboard.press("Escape");
  }
});

test("high contrast mode: the meter of the browser, a frame around the current number", async ({ page }) => {
  await page.goto(FIXTURE);
  const appearance = () => page.locator("#good").evaluate((e) => getComputedStyle(e).appearance);
  expect(await appearance()).toBe("none");
  await page.emulateMedia({ forcedColors: "active" });
  expect(await appearance()).not.toBe("none");
  const outlines = await page.locator("#links a").evaluateAll((all) => all.map((a) => getComputedStyle(a).outlineStyle));
  expect(outlines).toEqual(["none", "none", "solid", "none"]);
});
