import { test, expect, chromium, firefox, webkit } from "@playwright/test";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { DEMO, openDemo } from "./demo.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
// the HTML of the README, exactly as people copy it
const recipes = read("README.md").split("\n## Recipes\n")[1].split("\n## ")[0];
const examples = [...recipes.matchAll(/```html\n([\s\S]*?)```/g)].map((match) => match[1]).join("\n<hr>\n");
const PAGE = `<!doctype html><html lang="en"><title>Recipes</title><link rel="stylesheet" href="styles/doner-tiles.css">
  <main>${examples}</main><p><a href="#pot">About the pot</a></p><script src="app/recipes.js"></script></html>`;

for (const engine of [chromium, firefox, webkit]) {
  test.describe(engine.name(), () => {
    let browser;
    test.beforeAll(async () => (browser = await engine.launch()));
    test.afterAll(() => browser.close());

    const open = async (hash = "", options = {}) => {
      const page = await browser.newPage(options);
      page.problems = [];
      page.on("pageerror", (error) => page.problems.push(error.message));
      await page.route("https://recipes.test/**", (route) => {
        const name = new URL(route.request().url()).pathname.slice(1);
        return name ? route.fulfill({ path: path.join(ROOT, name) }) : route.fulfill({ contentType: "text/html", body: PAGE });
      });
      await page.goto(`https://recipes.test/${hash}`);
      return page;
    };

    test("tabs with a mouse, a keyboard, an address and a link", async () => {
      const page = await open();
      const [care, pot] = ["Care", "Pot"].map((name) => page.getByRole("tab", { name }));
      const panel = (name) => page.getByRole("tabpanel", { name });
      const shows = async (name, other) => {
        await expect(page.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
        await expect(page.getByRole("tab", { name: other })).toHaveAttribute("aria-selected", "false");
        await expect(panel(name)).toBeVisible();
        await expect(page.getByRole("tabpanel")).toHaveCount(1);
      };
      await expect(page.getByRole("tablist", { name: "Basil" })).toBeVisible();
      await shows("Care", "Pot");
      await pot.click();
      await shows("Pot", "Care");
      expect(page.url()).toBe("https://recipes.test/");
      for (const [key, name, other] of [["ArrowRight", "Care", "Pot"], ["ArrowLeft", "Pot", "Care"], ["Home", "Care", "Pot"], ["End", "Pot", "Care"], [" ", "Pot", "Care"], ["Enter", "Pot", "Care"]]) {
        await page.keyboard.press(key);
        await shows(name, other);
        await expect(page.getByRole("tab", { name })).toBeFocused();
      }
      // one stop for all tabs, the next is what they show
      await expect(care).toHaveAttribute("tabindex", "-1");
      await care.click();
      await page.getByRole("link", { name: "About the pot" }).click();
      await shows("Pot", "Care");
      await page.close();

      const linked = await open("#pot");
      await expect(linked.getByRole("tabpanel", { name: "Pot" })).toBeVisible();
      expect([...page.problems, ...linked.problems]).toEqual([]);
      await linked.close();
    });

    test("without scripts the tabs are links and every part shows", async () => {
      const page = await open("", { javaScriptEnabled: false });
      await expect(page.getByRole("link", { name: "Pot", exact: true })).toBeVisible();
      await expect(page.locator("#care")).toBeVisible();
      await expect(page.locator("#pot")).toBeVisible();
      await page.close();
    });

    test("the name of the file, the value of the slider, a menu that closes", async () => {
      const page = await open();
      const input = page.getByLabel("Add a photo");
      await expect(input).toHaveAccessibleDescription("No file picked");
      await input.setInputFiles({ name: "basil <b>.jpg", mimeType: "image/jpeg", buffer: Buffer.from("x") });
      await expect(page.locator("#photo-name")).toHaveText("basil <b>.jpg");
      await input.setInputFiles([]);
      await expect(page.locator("#photo-name")).toHaveText("No file picked");

      const slider = page.getByRole("slider", { name: "Light in hours" });
      await slider.fill("9");
      await expect(page.locator("output")).toHaveText("9");
      await slider.press("ArrowRight");
      await expect(page.locator("output")).toHaveText("10");

      const opener = page.getByRole("button", { name: "Basil" });
      await page.evaluate(() => document.querySelector("#basil button").addEventListener("click", () => (window.watered = true)));
      await opener.click();
      await page.getByRole("button", { name: "Water now" }).click();
      await expect(page.locator("#basil")).toBeHidden();
      expect(await page.evaluate(() => window.watered)).toBe(true);
      await opener.focus();
      await page.keyboard.press("Enter");
      await page.getByRole("button", { name: "Water now" }).focus();
      await page.keyboard.press("Enter");
      await expect(page.locator("#basil")).toBeHidden();
      await expect(opener).toBeFocused();
      expect(page.problems).toEqual([]);
      await page.close();
    });
  });
}

test("the recipes on the demo, with its Content-Security-Policy", async ({ page }) => {
  const problems = await openDemo(page);
  await page.getByRole("tab", { name: "Light" }).click();
  await expect(page.getByRole("tabpanel", { name: "Light" })).toContainText("Six hours");
  await page.locator("#recipeHours").fill("3");
  await expect(page.locator('output[for="recipeHours"]')).toHaveText("3");
  await page.goto(`${DEMO}#recipe-pot`);
  await expect(page.getByRole("tabpanel", { name: "Pot" })).toBeVisible();
  expect(problems).toEqual([]);
});
