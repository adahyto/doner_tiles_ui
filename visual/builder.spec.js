import { test, expect, chromium, firefox, webkit } from "@playwright/test";
import fs from "fs";
import { DEMO, openDemo } from "./demo.js";

for (const engine of [chromium, firefox, webkit]) {
  test(`build your own set: ${engine.name()}`, async () => {
    // one long walk through the whole form: over 30 s in WebKit on a busy machine
    test.slow();
    const browser = await engine.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const problems = await openDemo(page);
    const code = page.locator("#builderCode");
    const status = page.locator("#builderStatus");
    const component = (name) => page.locator(`#builder [name="component"][value="${name}"]`);
    const accentButton = page.locator("#builderPreview .dnr-btn--accent");
    const background = () => accentButton.evaluate((e) => getComputedStyle(e).backgroundColor);

    // only what is picked is in the file and in the preview
    await expect(status).toHaveText(/^3 components, 1 theme: about 1\.\d kB after gzip\.$/);
    await expect(code).toContainText(".dnr-badge{");
    await expect(code).not.toContainText(".dnr-alert{");
    await expect(page.locator("#builderPreview .dnr-alert")).toBeHidden();
    await component("alert").check();
    await expect(code).toContainText(".dnr-alert{");
    await expect(page.locator("#builderPreview .dnr-alert")).toBeVisible();

    // the theme, more themes, the hover
    await page.locator("#builderTheme").selectOption("sketch");
    await expect(code).toContainText(':root,[data-dnr-theme="sketch"]{');
    await expect.poll(background).toBe("rgb(26, 65, 175)");
    await page.locator("#builder summary", { hasText: "More themes" }).click();
    await expect(page.locator('[name="moreThemes"][value="sketch"]')).toBeDisabled();
    await page.locator('[name="moreThemes"][value="minimal"]').check();
    await expect(code).toContainText('}[data-dnr-theme="minimal"]{');
    await page.locator("#builderHover").selectOption("lift");
    await expect(code).toContainText("--dnr-btn-hover-transform:translateY(-3px)");
    await expect(code).not.toContainText('data-dnr-hover="lift"');
    await component("button-hover").check();
    await expect(code).toContainText('data-dnr-hover="lift"');

    // own colors start from those of the theme; a pair that is hard to read gets a warning
    await page.locator('[name="ownColors"]').check();
    await expect(page.locator("#builderAccent")).toHaveValue("#1a41af");
    await page.locator("#builderAccent").fill("#ffd23f");
    await expect(code).toContainText("--dnr-accent:light-dark(#ffd23f,#ffe27a)");
    await expect.poll(background).toBe("rgb(255, 210, 63)");
    await expect(page.locator("#builderWarning")).toContainText("light 1.44:1");
    await page.locator("#builderAccentText").fill("#111111");
    await expect(page.locator("#builderWarning")).toBeHidden();

    // the downloaded file is the one on the screen
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#builderDownload").click()]);
    expect(download.suggestedFilename()).toBe("doner-tiles.css");
    expect(fs.readFileSync(await download.path(), "utf8")).toBe(await code.textContent());

    // nothing picked, everything picked
    await page.locator("#builderNone").click();
    await expect(status).toHaveText("Pick at least one component.");
    await expect(page.locator("#builderResult")).toBeHidden();
    await page.locator("#builderAll").click();
    await expect(status).toHaveText(/^\d\d components, 2 themes/);
    await expect(component("print")).toBeChecked();
    // the menu of the preview works there too
    await page.locator("#builderPreview button", { hasText: "Open the menu" }).click();
    await expect(page.locator("#builderPreview .dnr-menu")).toBeVisible();
    await page.keyboard.press("Escape");

    // with everything open nothing sticks out, on a phone and on a big screen
    await page.locator("#builder details").evaluateAll((all) => all.forEach((details) => (details.open = true)));
    for (const width of [320, 360, 430, 600, 768, 856, 1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const over = await page.evaluate(() => {
        const inside = [...document.querySelectorAll("#builder *"), ...document.getElementById("builderPreview").shadowRoot.querySelectorAll("*")];
        const tile = document.getElementById("builder").getBoundingClientRect().right;
        const wide = inside.filter((e) => e.localName !== "option" && !e.closest(".dnr-hidden") && e.getBoundingClientRect().right > tile + 0.5);
        return [...wide.map((e) => `${e.localName}.${e.className}`), ...(document.documentElement.scrollWidth > innerWidth ? ["the page"] : [])];
      });
      expect(over, `${width}px`).toEqual([]);
    }
    expect(problems).toEqual([]);
    await browser.close();
  });
}

test("the builder says when a file is missing and tries again", async ({ page }) => {
  await openDemo(page);
  const broken = `${DEMO}styles/components/chip.css`;
  await page.route(broken, (route) => route.fulfill({ status: 503 }));
  await page.locator('[name="component"][value="chip"]').check();
  await expect(page.locator("#builderStatus")).toContainText("could not be loaded");
  await expect(page.locator("#builderResult")).toBeHidden();
  await page.unroute(broken);
  await page.locator('[name="component"][value="facts"]').check();
  await expect(page.locator("#builderCode")).toContainText(".dnr-chip{");
});

test("without JavaScript there is a way to the single files instead of a dead form", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto(new URL("../index.html", import.meta.url).href);
  await expect(page.locator("#builder")).toBeHidden();
  await expect(page.getByRole("link", { name: "link single files" })).toBeVisible();
});
