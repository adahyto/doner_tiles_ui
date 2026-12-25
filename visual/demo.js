import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { html: "text/html", css: "text/css", js: "text/javascript", svg: "image/svg+xml", woff2: "font/woff2" };
export const DEMO = "https://demo.test/";

// The demo at an address of its own, with the Content-Security-Policy of ui.doner.cloud: scripts that import and fetch
// files do not work from file://. Returns what went wrong on the page, an empty list is what a test wants.
export async function openDemo(page) {
  const problems = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  page.on("pageerror", (error) => problems.push(error.message));
  await page.route(`${DEMO}**`, (route) => {
    const name = new URL(route.request().url()).pathname.slice(1) || "index.html";
    const file = path.join(ROOT, name);
    if (!fs.existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({
      body: fs.readFileSync(file),
      contentType: TYPES[name.split(".").pop()] ?? "application/octet-stream",
      headers: {
        "content-security-policy":
          "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      },
    });
  });
  await page.goto(DEMO);
  await page.locator("#builderResult").waitFor();
  return problems;
}
