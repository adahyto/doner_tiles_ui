// Renders og.html to app/img/og.jpg, 1200×630. Run it in the Playwright image after a change of a theme:
//   node og.js   (in visual/, see "Development" in the README)
import { chromium } from "@playwright/test";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
// theme, scheme: light and dark in turn, so both show
const CELLS = [
  ["glassmorphism", "dark"],
  ["neuromorphism", "light"],
  ["neobrutalism", "dark"],
  ["material", "light"],
  ["minimal", "dark"],
  ["poster", "light"],
  ["pricetag", "light"],
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto("file://" + path.join(DIR, "og.html"));
await page.evaluate((cells) => {
  for (const [theme, scheme] of cells) {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div class="cell" data-dnr-theme="${theme}" data-dnr-scheme="${scheme}"><div class="dnr-tile"><h2>${theme}</h2>` +
        `<span class="dnr-badge" data-dnr-tone="ok">${scheme}</span><span class="dnr-btn dnr-btn--accent">Button</span></div></div>`,
    );
  }
}, CELLS);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(DIR, "../app/img/og.jpg"), type: "jpeg", quality: 88 });
await browser.close();
