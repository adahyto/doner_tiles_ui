import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// the examples of manifest.json are what people and AI assistants copy: each one keeps the rules of the manifest and passes axe
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
const css = fs.readFileSync(path.join(ROOT, "styles/minimal-doner-tiles.css"), "utf8");
const classes = Object.fromEntries(manifest.components.flatMap((component) => component.classes.map((c) => [c.name, c])));

const open = (page, html) =>
  page.setContent(
    `<!doctype html><html lang="en"><head><title>Example</title><style>${css} body { background: var(--dnr-page); color: var(--dnr-text) }</style></head><body>${html}</body></html>`,
  );

// what an element breaks; names are left to axe
const broken = (page) =>
  page.evaluate((known) => {
    const problems = [];
    for (const element of document.querySelectorAll("[class]")) {
      for (const name of element.classList) {
        const { on, requires } = known[name];
        const wrong = (what) => problems.push(`${name}: ${what}`);
        if (on && !on.includes(element.localName)) wrong(`on ${element.localName}`);
        for (const { rule, name: needed, value, selector } of requires) {
          if (rule === "attribute" && !(element.hasAttribute(needed) && (value === undefined || element.getAttribute(needed) === value))) wrong(needed);
          if (rule === "class" && !element.classList.contains(needed)) wrong(needed);
          if (rule === "inside" && !element.parentElement.closest(selector)) wrong(`not inside ${selector}`);
          if (rule === "child" && ![...element.children].some((child) => child.matches(selector))) wrong(`no ${selector}`);
        }
      }
    }
    return problems;
  }, classes);

for (const { name, examples } of manifest.components) {
  for (const { title, html } of examples) {
    test(`example of ${name}: ${title}`, async ({ page }) => {
      await open(page, html);
      expect(await broken(page)).toEqual([]);
      // a closed dialog or menu hides what is inside from axe
      await page.evaluate(() => {
        document.querySelector("dialog")?.showModal();
        document.querySelector("[popover]")?.showPopover();
      });
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(" ")}`)).toEqual([]);
    });
  }
}

test("a broken example is noticed", async ({ page }) => {
  await open(page, '<p class="dnr-input">x</p><label class="dnr-file">Photo</label><div class="dnr-menu"></div><input class="dnr-input">');
  expect(await broken(page)).toEqual(["dnr-input: on p", "dnr-file: dnr-btn", "dnr-file: no input[type=file]", "dnr-menu: popover", "dnr-menu: id"]);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a"]).analyze();
  expect(violations.map(({ id }) => id)).toContain("label");
});
