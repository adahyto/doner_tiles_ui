import { test, expect } from "@playwright/test";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { contrastRatio } from "../app/doner.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = "file://" + path.join(DIR, "lists.html");
const themes = fs.readdirSync(path.join(DIR, "../styles/themes")).map((file) => file.slice(0, -4)).sort();
const setTheme = (page, theme) => page.evaluate((t) => (document.documentElement.dataset.dnrTheme = t), theme);

for (const theme of themes) {
  for (const scheme of ["light", "dark"]) {
    test(`lists ${theme} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: 700, height: 760 });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.goto(FIXTURE);
      await setTheme(page, theme);
      await expect(page).toHaveScreenshot(`lists-${theme}-${scheme}.png`, { fullPage: true });

      // the text over the real pixels behind it (glassmorphism has a gradient there): the same picture without the text
      await page.addStyleTag({ content: "*, ::before { color: transparent !important; }" });
      const png = (await page.screenshot({ fullPage: true })).toString("base64");
      await page.evaluate(() => document.querySelector("head > style:last-of-type").remove());
      const worst = await page.evaluate(async (data) => {
        const image = Object.assign(new Image(), { src: `data:image/png;base64,${data}` });
        await image.decode();
        const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(image, 0, 0);
        const hex = (channels) => "#" + [...channels].slice(0, 3).map((c) => c.toString(16).padStart(2, "0")).join("");
        const places = { crumb: ".dnr-crumbs a", "this page": ".dnr-crumbs [aria-current]", select: "#place", check: "label:has(#terms)", empty: "#with-button p", "empty on the page": "#sentence" };
        return Object.entries(places).flatMap(([label, selector]) => {
          const element = document.querySelector(selector);
          const range = document.createRange();
          range.selectNodeContents(element.localName === "select" ? element : element.lastChild);
          const box = element.localName === "select" ? element.getBoundingClientRect() : range.getClientRects()[0];
          const color = getComputedStyle(element).color;
          return [0.1, 0.3, 0.5, 0.7, 0.9].map((part) => {
            const [x, y] = [Math.round(box.left + box.width * part), Math.round(box.top + box.height / 2)];
            const under = context.getImageData(x, y, 1, 1).data;
            const pixel = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d");
            for (const fill of [hex(under), color]) {
              pixel.fillStyle = fill;
              pixel.fillRect(0, 0, 1, 1);
            }
            return [label, hex(pixel.getImageData(0, 0, 1, 1).data), hex(under)];
          });
        });
      }, png);
      expect(worst.length).toBe(30);
      for (const [label, color, background] of worst) {
        expect.soft(contrastRatio(color, background), `${label}: ${color} on ${background}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
}

test("a select is as tall as an input, its arrow is not under a long option", async ({ page }) => {
  await page.goto(FIXTURE);
  for (const theme of themes) {
    await setTheme(page, theme);
    const box = (id) => page.locator(id).evaluate((e) => {
      const { paddingRight, backgroundImage, fontSize } = getComputedStyle(e);
      return { height: e.offsetHeight, room: parseFloat(paddingRight) / parseFloat(fontSize), arrow: backgroundImage !== "none" };
    });
    const [select, input, many] = [await box("#place"), await box("#name"), await box("#many")];
    expect(Math.abs(select.height - input.height), theme).toBeLessThanOrEqual(1);
    expect(select.arrow && select.room > 2, theme).toBe(true);
    expect(many.arrow, `${theme}: a list that is always open has no arrow`).toBe(false);
  }
});

test("a sentence with a link stays one sentence, in line with its box", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto(FIXTURE);
  const [starts, box, empty] = await page.evaluate(() => {
    const label = document.querySelector("label:has(#terms)");
    const range = document.createRange();
    range.selectNodeContents(label);
    // left edges of the lines of text: the box is an element, so it is left out
    const left = new Map();
    for (const node of [...label.childNodes, ...label.querySelector("a").childNodes].filter((n) => n.nodeType === 3 && n.data.trim())) {
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) left.set(Math.round(r.top / 6), Math.min(left.get(Math.round(r.top / 6)) ?? 1e6, Math.round(r.left)));
    }
    const input = document.querySelector("#terms").getBoundingClientRect();
    const sentence = document.querySelector("#sentence");
    range.selectNodeContents(sentence.firstChild);
    const text = range.getClientRects();
    return [[...left.values()], input.right, sentence.querySelector("a").getClientRects()[0].top - text[text.length - 1].top];
  });
  expect(starts.length).toBeGreaterThan(3);
  expect(Math.max(...starts) - Math.min(...starts)).toBeLessThanOrEqual(1);
  expect(Math.min(...starts)).toBeGreaterThan(box);
  expect(Math.abs(empty)).toBeLessThan(30);
});

test("check works with a mouse and a keyboard, crumbs are a list for a screen reader", async ({ page }) => {
  await page.goto(FIXTURE);
  await page.getByText("Remind me about water").click();
  await expect(page.locator("#water")).not.toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(page.locator("#terms")).toBeChecked();
  expect(await page.locator("#terms").evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
  await page.getByText("Plastic pot").click();
  await expect(page.locator("#clay")).not.toBeChecked();
  await expect(page.getByRole("navigation", { name: "Breadcrumbs" }).getByRole("listitem")).toHaveCount(3);
});

test("high contrast mode keeps the arrow of the browser", async ({ page }) => {
  await page.goto(FIXTURE);
  const appearance = () => page.locator("#place").evaluate((e) => getComputedStyle(e).appearance);
  expect(await appearance()).toBe("none");
  await page.emulateMedia({ forcedColors: "active" });
  expect(await appearance()).not.toBe("none");
});
