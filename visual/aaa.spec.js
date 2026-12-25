// The thresholds of WCAG 2.2 AAA that a stylesheet decides about: contrast of text (1.4.6), the look of the focus (2.4.13) and the size of
// what is clicked (2.5.5). Measured on pixels in three browsers: Canvas has another color in each, and a glass tile shows the page behind it.
import { test, expect, chromium, firefox, webkit } from "@playwright/test";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = "file://" + path.join(DIR, "aaa.html");
const themes = fs.readdirSync(path.join(DIR, "../styles/themes")).map((file) => file.slice(0, -4)).sort();
const VIEW = { width: 1280, height: 900 };

// text and everything drawn with its color goes away, the background stays
const HIDE_TEXT = "*, *::before, *::placeholder { color: transparent !important; -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; }";
// on pixels of the size of those of a phone, the dots of a ring have clear edges
const SCALE = 2;

const shot = async (page, clip) => (await page.screenshot({ ...(clip ? { clip } : { fullPage: true }), animations: "disabled" })).toString("base64");

async function open(page, theme, scheme) {
  // reduced motion: colors are the final ones, also in WebKit without a window
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
  await page.goto(FIXTURE);
  await page.addStyleTag({ content: "* { caret-color: transparent !important; }" });
  await page.evaluate((t) => {
    document.documentElement.dataset.dnrTheme = t;
    // helpers for the pixels
    const linear = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    window.luminance = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    window.contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    window.pixels = async (png) => {
      const image = Object.assign(new Image(), { src: `data:image/png;base64,${png}` });
      await image.decode();
      const context = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }).getContext("2d", { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      return (rect = [0, 0, image.width, image.height]) => context.getImageData(...rect).data;
    };
  }, theme);
}

// every color behind a tile and behind a plain button on it; an opaque tile has only its own, seen under the text itself
async function surfaces(page, theme, scheme) {
  const colors = { tile: [], button: [] };
  await open(page, theme, scheme);
  if (await page.evaluate(() => getComputedStyle(document.querySelector(".dnr-tile")).backdropFilter === "none")) return colors;
  for (const kind of ["tile", "button"]) {
    await open(page, theme, scheme);
    await page.evaluate((k) => (document.body.innerHTML = `<div class="dnr-tile all">${k === "button" ? '<div class="dnr-btn"></div>' : ""}</div>`), kind);
    colors[kind] = await page.evaluate(async (png) => {
      const data = (await pixels(png))();
      const found = new Set();
      for (let i = 0; i < data.length; i += 4 * 61) found.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      return [...found];
    }, await shot(page, { x: 0, y: 0, ...VIEW }));
  }
  return colors;
}

// [text, contrast with the worst color behind it, contrast it needs] of every text in the element
async function texts(page, root, behind) {
  const list = await page.evaluate((selector) => {
    const parse = (color) => {
      const srgb = color.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)$/);
      if (srgb) return [srgb[1] * 255, srgb[2] * 255, srgb[3] * 255, Number(srgb[4] ?? 1)];
      const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number);
      return [r, g, b, a];
    };
    // on what the text is: something opaque, or a translucent button or tile
    const surface = (element) => {
      for (let e = element; e; e = e.parentElement) {
        if (e.matches(".dnr-menu, .dnr-dialog") || parse(getComputedStyle(e).backgroundColor)[3] === 1) return "opaque";
        if (parse(getComputedStyle(e).backgroundColor)[3] > 0 && e.matches(".dnr-btn, .dnr-segment")) return "button";
        if (e.matches(".dnr-tile")) return "tile";
      }
      return "opaque";
    };
    const found = [];
    const add = (element, text, color, { x, y, width, height }, on = surface(element)) => {
      const { fontSize, fontWeight } = getComputedStyle(element);
      const large = parseFloat(fontSize) >= 24 || (parseFloat(fontSize) >= 18.66 && fontWeight >= 700);
      if (width > 1 && height > 1) found.push({ text, color: parse(color), on, needed: large ? 4.5 : 7, rect: [x + scrollX, y + scrollY, width, height] });
    };
    const top = document.querySelector(selector);
    for (const element of top.querySelectorAll("*")) {
      if (element.closest(".dnr-menu, .dnr-dialog, body") !== top.closest(".dnr-menu, .dnr-dialog, body") || element.matches("option")) continue;
      const { color } = getComputedStyle(element);
      if (element.matches(".dnr-input")) {
        const { x, y, width, height } = element.getBoundingClientRect();
        const shown = element.placeholder ? getComputedStyle(element, "::placeholder").color : color;
        add(element, element.id, shown, { x: x + 14, y: y + 12, width: width - 60, height: height - 24 });
        continue;
      }
      if (element.matches(".dnr-steps > *")) {
        const { x, y } = element.getBoundingClientRect();
        add(element, `number of ${element.textContent}`, getComputedStyle(element, "::before").color, { x: x + 8, y: y + 8, width: 14, height: 14 }, "opaque");
      }
      for (const node of element.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE || !node.data.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        add(element, node.data.trim(), color, range.getBoundingClientRect());
      }
    }
    return found;
  }, root);
  const hidden = await page.addStyleTag({ content: HIDE_TEXT });
  const png = await shot(page);
  await hidden.evaluate((style) => style.remove());
  return page.evaluate(
    async ([image, items, others, scale]) => {
      const read = await pixels(image);
      return items.map(({ text, color: [r, g, b, alpha], on, needed, rect }) => {
        const data = read(rect.map((v) => Math.round(v * scale)));
        const colors = new Set(others[on]);
        for (let i = 0; i < data.length; i += 4) colors.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
        let worst = 21;
        for (const packed of colors) {
          const back = [packed >> 16, (packed >> 8) & 255, packed & 255];
          const front = [r, g, b].map((c, i) => Math.round(c * alpha + back[i] * (1 - alpha)));
          worst = Math.min(worst, contrast(luminance(front), luminance(back)));
        }
        return [text, worst, needed];
      });
    },
    [png, list, behind, SCALE],
  );
}

// how much of the element changes by 3:1 when it gets the focus, against the area of a line of 2px around it
async function focusArea(page, id) {
  // where the ring is: a checkbox is the control, its label is not; a file input and the input of a chip lie under theirs
  const ring = id === "check" ? "#check input" : `#${id}`;
  const input = ["check", "file", "chip-chosen"].includes(id) ? `#${id} input` : `#${id}`;
  const box = await page.evaluate((selector) => {
    const element = document.querySelector(selector);
    if (!element.closest("[popover], dialog")) element.scrollIntoView({ block: "center" });
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  }, ring);
  const margin = 12;
  const x = Math.max(0, Math.floor(box.x - margin));
  const y = Math.max(0, Math.floor(box.y - margin));
  const clip = { x, y, width: Math.min(VIEW.width - x, Math.ceil(box.width + 2 * margin)), height: Math.min(VIEW.height - y, Math.ceil(box.height + 2 * margin)) };
  const blur = () => page.evaluate(() => document.activeElement?.blur());
  await blur();
  const before = await shot(page, clip);
  await page.evaluate((selector) => document.querySelector(selector).focus({ focusVisible: true, preventScroll: true }), input);
  const after = await shot(page, clip);
  await blur();
  await page.evaluate((selector) => document.querySelector(selector).setAttribute("data-line", ""), ring);
  const style = await page.addStyleTag({ content: "[data-line] { outline: 2px solid #f0f !important; outline-offset: -2px !important; }" });
  const line = await shot(page, clip);
  await style.evaluate((element) => element.remove());
  await page.evaluate(() => document.querySelector("[data-line]").removeAttribute("data-line"));
  return page.evaluate(async (images) => {
    const [a, b, c] = await Promise.all(images.map(async (image) => (await pixels(image))()));
    let changed = 0;
    let needed = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (contrast(luminance([a[i], a[i + 1], a[i + 2]]), luminance([b[i], b[i + 1], b[i + 2]])) >= 3) changed++;
      if (c[i] > 200 && c[i + 1] < 60 && c[i + 2] > 200) needed++;
    }
    return changed / needed;
  }, [before, after, line]);
}

const FOCUSED = ["button", "accent", "small", "file", "input", "select", "check", "range", "chip", "chip-chosen", "segment", "segment-chosen", "nav", "crumb", "stat", "stat-current", "summary", "table"];
const openMenu = (page) => page.locator("#open-menu").click();
const openDialog = (page) => page.evaluate(() => document.querySelector("#dialog").showModal());

for (const engine of [chromium, firefox, webkit]) {
  for (const theme of themes) {
    for (const scheme of ["light", "dark"]) {
      test(`AAA ${engine.name()} ${theme} ${scheme}`, async () => {
        // many small screenshots: over 30 s on a busy machine
        test.slow();
        const browser = await engine.launch();
        const page = await (await browser.newContext({ viewport: VIEW, deviceScaleFactor: SCALE })).newPage();
        const behind = { ...(await surfaces(page, theme, scheme)), opaque: [] };
        const check = async (root) => {
          const found = await texts(page, root, behind);
          expect(found.length).toBeGreaterThan(1);
          for (const [text, ratio, needed] of found) expect.soft(ratio, `contrast of "${text}"`).toBeGreaterThanOrEqual(needed);
        };
        const focus = async (id) => expect.soft(await focusArea(page, id), `area of the focus of ${id}`).toBeGreaterThanOrEqual(1);

        await open(page, theme, scheme);
        await check(".grid");
        // a key first, so that the browser shows the focus set by the script
        await page.keyboard.press("Shift");
        for (const id of FOCUSED) await focus(id);
        await openMenu(page);
        await check("#menu");
        await focus("menu-item");
        await open(page, theme, scheme);
        await openDialog(page);
        await check("#dialog");
        await page.keyboard.press("Shift");
        await focus("dialog-button");
        await browser.close();
      });
    }
  }

  // the option from the README, also for controls with a text of one letter
  test(`targets of 44px ${engine.name()}`, async () => {
    test.slow();
    const browser = await engine.launch();
    const page = await browser.newPage({ viewport: VIEW });
    for (const theme of themes) {
      await open(page, theme, "light");
      await page.addStyleTag({ content: ":root { --dnr-control-height: 44px; --dnr-control-height-small: 44px; }" });
      await openMenu(page);
      const small = await page.evaluate((ids) =>
        ids.map((id) => [id, document.getElementById(id).getBoundingClientRect()]).filter(([, { width, height }]) => width < 43.9 || height < 43.9).map(([id, { width, height }]) => `${id} ${width}x${height}`),
        [...FOCUSED.filter((id) => id !== "table"), "textarea", "menu-item"],
      );
      expect.soft(small, theme).toEqual([]);
      // and no more than that where the option decides
      expect.soft(await page.evaluate(() => document.getElementById("nav").offsetHeight), theme).toBe(44);
    }
    await browser.close();
  });
}

test("lines of text are 1.5 apart, headings in the content of a tile too", async ({ page }) => {
  await open(page, "minimal", "light");
  const ratios = await page.evaluate(() =>
    ["#heading", ".dnr-tile-content > p", ".dnr-alert p", ".dnr-field-hint", ".dnr-empty p", ".dnr-details p", ".dnr-facts dd", ".dnr-table td"].map((selector) => {
      const { lineHeight, fontSize } = getComputedStyle(document.querySelector(selector));
      return [selector, parseFloat(lineHeight) / parseFloat(fontSize)];
    }),
  );
  for (const [selector, ratio] of ratios) expect.soft(ratio, selector).toBeGreaterThanOrEqual(1.5);
});

for (const engine of [chromium, firefox]) {
  test(`high contrast mode: what is chosen can be read and differs: ${engine.name()}`, async () => {
    const browser = await engine.launch();
    const page = await browser.newPage({ viewport: VIEW });
    for (const scheme of ["light", "dark"]) {
      await open(page, "minimal", scheme);
      await page.emulateMedia({ colorScheme: scheme, forcedColors: "active" });
      const colors = await page.evaluate(() =>
        Object.fromEntries(
          ["chip", "chip-chosen", "segment", "segment-chosen"].map((id) => {
            const { color, backgroundColor } = getComputedStyle(document.getElementById(id));
            return [id, { back: backgroundColor, ratio: contrast(...[color, backgroundColor].map((c) => luminance(c.match(/[\d.]+/g).map(Number)))) }];
          }),
        ),
      );
      for (const name of ["chip", "segment"]) {
        // both colors are those of the system, their contrast is up to it; before 4.3.0 it was 1
        expect(colors[`${name}-chosen`].ratio, `${name} ${scheme}`).toBeGreaterThan(2);
        expect(colors[`${name}-chosen`].back, `${name} ${scheme}`).not.toBe(colors[name].back);
      }
    }
    await browser.close();
  });
}
