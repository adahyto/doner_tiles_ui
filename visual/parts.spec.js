import { test, expect, chromium, firefox, webkit } from "@playwright/test";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { contrastRatio } from "../app/doner.js";
import { pixels } from "./pixels.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = "file://" + path.join(DIR, "parts.html");
const themes = fs.readdirSync(path.join(DIR, "../styles/themes")).map((file) => file.slice(0, -4)).sort();
const setTheme = (page, theme) => page.evaluate((t) => (document.documentElement.dataset.dnrTheme = t), theme);

for (const theme of themes) {
  for (const scheme of ["light", "dark"]) {
    test(`parts ${theme} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: 700, height: 760 });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.goto(FIXTURE);
      await setTheme(page, theme);
      await expect(page).toHaveScreenshot(`parts-${theme}-${scheme}.png`, { fullPage: true });

      const box = (selector) => page.locator(selector).boundingBox();
      // what is not text needs 3:1 (WCAG 1.4.11): the handle and the line of the slider, the full part of the bar
      const [light, watered] = [await box("#light"), await box("#watered")];
      const [middle, bar] = [light.y + light.height / 2, watered.y + watered.height / 2];
      const thumb = light.x + 14 + (light.width - 28) * 0.3;
      const [handle, ring, line, tile, full, rest] = await pixels(page, [
        [thumb, middle], [thumb, middle - 12.5], [light.x + light.width * 0.8, middle], [light.x + light.width * 0.8, middle - 12],
        [watered.x + watered.width * 0.3, bar], [watered.x + watered.width * 0.9, bar],
      ]);
      expect.soft(Math.max(contrastRatio(handle, ring), contrastRatio(handle, tile)), `handle ${handle}, ring ${ring}, tile ${tile}`).toBeGreaterThanOrEqual(3);
      expect.soft(contrastRatio(line, tile), `line ${line} on ${tile}`).toBeGreaterThanOrEqual(3);
      expect.soft(contrastRatio(full, rest), `bar ${full} beside ${rest}`).toBeGreaterThanOrEqual(3);

      // text over the real pixels behind it: the same picture with the text hidden
      const texts = await page.evaluate(() => {
        const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        const hex = (color, under) => {
          for (const fill of [under, color]) {
            pixel.fillStyle = fill;
            pixel.fillRect(0, 0, 1, 1);
          }
          return "#" + [...pixel.getImageData(0, 0, 1, 1).data].slice(0, 3).map((c) => c.toString(16).padStart(2, "0")).join("");
        };
        window.mix = hex;
        const places = { nav: ".dnr-nav [href='#water']", "nav on a tile": "#list-nav [href='#week']", "current page": ".dnr-nav [aria-current=page]", step: "#progressing p" };
        const list = Object.entries(places).flatMap(([label, selector]) => {
          const element = document.querySelector(selector);
          const { left, top, width, height } = element.getBoundingClientRect();
          return [0.1, 0.5, 0.9].map((part) => ({ label, x: left + width * part, y: top + height / 2, color: getComputedStyle(element).color }));
        });
        for (const [label, item] of [["done", 1], ["current", 2], ["next", 3]]) {
          const element = document.querySelector(`#progressing li:nth-child(${item})`);
          const { left, top } = element.getBoundingClientRect();
          list.push({ label: `number, ${label}`, x: left + 8, y: top + 8, color: getComputedStyle(element, "::before").color });
        }
        return list;
      });
      await page.addStyleTag({ content: "*, ::before { color: transparent !important; text-decoration-color: transparent !important; }" });
      const under = await pixels(page, texts.map(({ x, y }) => [x, y]));
      const mixed = await page.evaluate((list) => list.map(([color, background]) => window.mix(color, background)), texts.map(({ color }, i) => [color, under[i]]));
      expect(texts.length).toBe(15);
      for (const [i, { label }] of texts.entries()) {
        expect.soft(contrastRatio(mixed[i], under[i]), `${label}: ${mixed[i]} on ${under[i]}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
}

for (const engine of [chromium, firefox, webkit]) {
  test(`one variable sets the smallest height of every control: ${engine.name()}`, async () => {
    const browser = await engine.launch();
    const page = await browser.newPage({ viewport: { width: 700, height: 900 } });
    await page.goto(FIXTURE);
    for (const theme of themes) {
      await setTheme(page, theme);
      const height = (selector) => page.locator(selector).evaluate((e) => e.getBoundingClientRect().height);
      for (const selector of ["#t-btn", "#t-chip", "#t-check"]) {
        expect.soft(Math.round(await height(selector)), `${theme} ${selector}`).toBe(44);
      }
      // a field with a thick border is a little taller in Firefox and Safari
      for (const selector of ["#t-input", "#t-select"]) {
        const field = await height(selector);
        expect.soft(field > 43.5 && field < 48.5, `${theme} ${selector}: ${field}px`).toBe(true);
      }
      expect.soft(Math.round(await height("#t-small")), `${theme} small`).toBe(36);
      expect.soft(await height(".touch .dnr-segment > :first-child"), `${theme} segment`).toBeGreaterThanOrEqual(44);
      // without the variable: as before 3.3, and a slider with room for its handle
      expect.soft(await height("#light"), `${theme} range`).toBeGreaterThanOrEqual(24);
    }
    // the text of a chip is in the middle of the taller chip
    const off = await page.locator("#t-chip").evaluate((chip) => {
      const range = document.createRange();
      range.selectNodeContents(chip.lastChild);
      const [text, box] = [range.getBoundingClientRect(), chip.getBoundingClientRect()];
      return Math.abs(text.top + text.height / 2 - box.top - box.height / 2);
    });
    expect(off).toBeLessThanOrEqual(1.5);
    await browser.close();
  });

  test(`a file button, a slider and a disabled button: ${engine.name()}`, async () => {
    const browser = await engine.launch();
    const page = await browser.newPage({ viewport: { width: 700, height: 900 }, reducedMotion: "reduce" });
    // Playwright catches the file picker only once something listens: a listener added together with the click may be too late
    page.on("filechooser", () => {});
    await page.goto(FIXTURE);

    // a click at the very edge of the button opens the file picker
    const box = await page.locator("#photo").boundingBox();
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.mouse.click(box.x + 4, box.y + box.height / 2)]);
    await chooser.setFiles({ name: "basil.png", mimeType: "image/png", buffer: Buffer.from("x") });
    expect(await page.locator("#photo-input").evaluate((e) => e.files[0].name)).toBe("basil.png");

    // the slider works with a keyboard and shows where the focus is
    await page.locator("#list-nav button").focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#light")).toHaveValue("31");
    expect(await page.locator("#light").evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");

    // a disabled button gets the pointer, so its title shows, and does nothing with it
    const look = () => page.locator("#disabled").evaluate((e) => {
      const { boxShadow, filter, transform, backgroundSize } = getComputedStyle(e);
      return { boxShadow, filter, transform, backgroundSize };
    });
    for (const hover of ["shadow", "lift", "press", "glow", "ring", "fill", "none"]) {
      await page.evaluate((h) => (document.documentElement.dataset.dnrHover = h), hover);
      await page.mouse.move(0, 0);
      const before = await look();
      await page.locator("#disabled").hover({ force: true });
      expect(await page.locator("#disabled").evaluate((e) => e.matches(":hover"))).toBe(true);
      expect(await look(), hover).toEqual(before);
    }
    await browser.close();
  });
}

test("the file button shows the focus of its input", async ({ page }) => {
  await page.goto(FIXTURE);
  await page.locator("#light").focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("#photo-input")).toBeFocused();
  expect(await page.locator("#photo").evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
});

test("a link that is off is not clickable", async ({ page }) => {
  await page.goto(FIXTURE);
  const events = await page.evaluate(() => {
    const link = Object.assign(document.createElement("a"), { className: "dnr-btn", href: "#x" });
    link.setAttribute("aria-disabled", "true");
    document.body.append(link);
    return getComputedStyle(link).pointerEvents;
  });
  expect(events).toBe("none");
});

test("steps before the current one are done, without a current one none is", async ({ page }) => {
  await page.goto(FIXTURE);
  const numbers = (id) => page.locator(`#${id} > li`).evaluateAll((all) => all.map((li) => getComputedStyle(li, "::before").content));
  expect(await numbers("progressing")).toEqual(['"✓"', "counter(list-item)", "counter(list-item)"]);
  expect(await numbers("plain")).toEqual(["counter(list-item)", "counter(list-item)"]);
  await expect(page.locator("#plain").getByRole("listitem")).toHaveCount(2);
});

test("high contrast mode: the slider and the bar of the browser, a line only under the current page", async ({ page }) => {
  await page.goto(FIXTURE);
  const appearance = (id) => page.locator(id).evaluate((e) => getComputedStyle(e).appearance);
  expect([await appearance("#light"), await appearance("#watered")]).toEqual(["none", "none"]);
  await page.emulateMedia({ forcedColors: "active" });
  expect(await appearance("#light")).not.toBe("none");
  expect(await appearance("#watered")).not.toBe("none");
  const lines = await page.locator("nav.dnr-nav a").evaluateAll((all) => all.map((a) => getComputedStyle(a).textDecorationLine));
  expect(lines).toEqual(["underline", "none", "none"]);
});

// the class on the nav or on the list in it: the same picture, on one line and wrapped, in a page without resets
for (const engine of [chromium, firefox, webkit]) {
  test(`a menu made of a list looks the same with the class on the nav: ${engine.name()}`, async () => {
    const browser = await engine.launch();
    const page = await browser.newPage();
    await page.goto(FIXTURE);
    for (const width of [700, 180]) {
      await page.setViewportSize({ width, height: 300 });
      const pictures = [];
      for (const [nav, list, tag] of [["", ' class="dnr-nav"', "ul"], [' class="dnr-nav"', "", "ul"], [' class="dnr-nav"', "", "ol"]]) {
        await page.evaluate((html) => (document.body.innerHTML = html), `<nav aria-label="Main"${nav}><${tag}${list}>
          <li><a href="#a" aria-current="page">Plants</a></li>
          <li><a href="#b">Watering</a></li>
          <li><a href="#c">Questions</a></li>
        </${tag}></nav>`);
        const tops = await page.locator("a").evaluateAll((all) => new Set(all.map((a) => a.getBoundingClientRect().top)).size);
        expect(tops > 1, `${width} px, lines`).toBe(width === 180);
        pictures.push(await page.screenshot());
      }
      expect(pictures[1].equals(pictures[0]), `ul in ${width} px`).toBe(true);
      expect(pictures[2].equals(pictures[0]), `ol in ${width} px`).toBe(true);
    }
    await browser.close();
  });
}

// a page gets wider and narrower when a phone is turned: every part has to be as tall as on a page opened at that width.
// Safari keeps the old height of a grid item that has a min-height. A button or a chip of many lines, straight in a grid,
// still has that; a check does not, its text is the longest.
for (const engine of [chromium, firefox, webkit]) {
  test(`parts are laid out again after the width changes: ${engine.name()}`, async () => {
    const browser = await engine.launch();
    const heights = (page, but = "none") => page.evaluate((b) => [...document.querySelectorAll(`#turn > :not(${b})`)].map((e) => `${e.className}: ${Math.round(e.getBoundingClientRect().height)}`), but);
    for (const [touch, display] of [[false, "block"], [false, "grid"], [true, "block"], [true, "grid"]]) {
      const open = async (width) => {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        await page.goto(FIXTURE);
        await page.evaluate(([t, d]) => {
          const text = "Remind me about water also in winter, when the soil dries slowly and the days are short";
          document.body.innerHTML = `<div id="turn"${t ? ' class="touch"' : ""}>
            <label class="dnr-check"><input type="checkbox">${text}</label>
            <label class="dnr-check"><input type="checkbox">${text}, <a href="#x">more about it</a></label>
            <label class="dnr-chip"><input type="checkbox">${text}</label>
            <nav class="dnr-nav"><a href="#a">${text}</a></nav>
            <button class="dnr-btn">${text}</button>
            <ol class="dnr-steps"><li>${text}</li><li>${text}</li></ol>
            <div class="dnr-alert">${text}</div>
            <p class="dnr-empty">${text}</p>
          </div>`;
          Object.assign(document.querySelector("#turn").style, { display: d, gap: "16px" });
        }, [touch, display]);
        return page;
      };
      const [narrow, wide] = [await open(320), await open(1200)];
      const known = engine === webkit && touch && display === "grid" ? ".dnr-btn, .dnr-chip" : "none";
      const [small, large] = [await heights(narrow, known), await heights(wide, known)];
      expect(small).not.toEqual(large);
      await narrow.setViewportSize({ width: 1200, height: 900 });
      await wide.setViewportSize({ width: 320, height: 900 });
      await narrow.waitForTimeout(150);
      await wide.waitForTimeout(150);
      expect.soft(await heights(narrow, known), `wider, touch ${touch}, ${display}`).toEqual(large);
      expect.soft(await heights(wide, known), `narrower, touch ${touch}, ${display}`).toEqual(small);
    }
    await browser.close();
  });
}
