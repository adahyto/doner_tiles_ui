import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { listComponents, listHoverPresets } from "../doner.js";

// what search engines, link previews and AI assistants read of the demo, https://ui.doner.cloud
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const URL_ = "https://ui.doner.cloud/";
const html = read("index.html");
const llms = read("llms.txt");
const meta = (name) => html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`))?.[1];
const names = (dir) => fs.readdirSync(path.join(ROOT, dir)).map((file) => file.replace(/\.css$/, ""));

test("title, description and addresses of the demo", () => {
  const title = html.match(/<title>([^<]*)<\/title>/)[1];
  assert.ok(title.length <= 60, `title has ${title.length} characters`);
  assert.ok(meta("description").length <= 160, `description has ${meta("description").length} characters`);
  assert.equal(meta("og:title"), title);
  assert.equal(meta("og:description"), meta("description"));
  assert.equal(meta("og:url"), URL_);
  assert.ok(html.includes(`<link rel="canonical" href="${URL_}" />`));
});

test("headings go one level at a time and every image has a text", () => {
  const levels = [...html.matchAll(/<h([1-6])[ >]/g)].map((match) => Number(match[1]));
  assert.equal(levels.filter((level) => level === 1).length, 1);
  levels.reduce((previous, level) => (assert.ok(level <= previous + 1, `h${previous} → h${level}`), level), 0);
  for (const [img] of html.matchAll(/<img[^>]*?>/gs)) {
    if (!img.includes('src=""')) assert.match(img, /alt="[^"]+"/);
  }
});

test("the link preview image is there, 1200×630", () => {
  assert.ok(meta("og:image").startsWith(URL_));
  const jpg = fs.readFileSync(path.join(ROOT, meta("og:image").slice(URL_.length)));
  let at = 2;
  // the size is in the first SOF segment (C0–C3)
  while (jpg[at + 1] < 0xc0 || jpg[at + 1] > 0xc3) at += 2 + jpg.readUInt16BE(at + 2);
  assert.deepEqual([jpg.readUInt16BE(at + 7), jpg.readUInt16BE(at + 5)], [1200, 630]);
  assert.deepEqual([meta("og:image:width"), meta("og:image:height")], ["1200", "630"]);
  assert.ok(jpg.length < 300_000, `${jpg.length} B`);
});

test("structured data is valid JSON about this page", () => {
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const library = data["@graph"].find((item) => item["@type"] === "SoftwareSourceCode");
  assert.equal(library.url, URL_);
  assert.equal(library.description, meta("description"));
  assert.equal(library.alternateName, JSON.parse(read("package.json")).name);
});

test("the table of sizes on the demo is true", () => {
  const rows = [...html.matchAll(/<tr><th scope="row">([\w-]+)<\/th>.*?dnr-table-num">(\d+)</g)].map((match) => [match[1], Number(match[2])]);
  const components = names("styles/components").filter((name) => name !== "base");
  assert.deepEqual(rows.map(([name]) => name).sort(), components.sort());
  for (const [name, size] of rows) {
    const real = zlib.gzipSync(read(`styles/components/${name}.css`), { level: 9 }).length;
    // zlib differs by a few bytes between versions of Node
    assert.ok(Math.abs(real - size) <= 5, `${name}: ${size} B on the page, ${real} B in the file`);
  }
});

test("robots.txt leads to the sitemap, the sitemap to the page", () => {
  assert.match(read("robots.txt"), /^Sitemap: https:\/\/ui\.doner\.cloud\/sitemap\.xml$/m);
  const sitemap = read("sitemap.xml");
  assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]), [URL_]);
  assert.match(sitemap, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
});

test("llms.txt and the theme picker know every theme, llms.txt every component and class", () => {
  for (const theme of names("styles/themes")) {
    assert.ok(llms.includes(`- \`${theme}\`:`), `llms.txt misses the theme ${theme}`);
    assert.ok(html.includes(`<option value="${theme}">`), `the demo misses the theme ${theme}`);
  }
  for (const component of names("styles/components")) assert.ok(llms.includes(component), `llms.txt misses ${component}`);
  const classes = new Set(read("styles/doner-tiles.css").match(/(?<=\.)dnr-[\w-]+/g));
  for (const name of classes) assert.ok(llms.includes(`\`${name}\``), `llms.txt misses the class ${name}`);
  for (const [name] of llms.matchAll(/(?<!--)\bdnr-[a-z-]+(?<!-)(?=[`" ])/g)) {
    assert.ok(classes.has(name) || /^dnr-(theme|scheme|tone)$/.test(name), `llms.txt has an unknown class ${name}`);
  }
});

test("the builder on the demo offers every component and theme of this version", () => {
  const values = (name) => [...html.matchAll(new RegExp(`name="${name}" value="([\\w-]+)"`, "g"))].map((match) => match[1]);
  const order = [...new Set(listComponents().map((component) => component.split("/")[0]))].filter((name) => name !== "base");
  // the order of the chips is the order in the file
  order.splice(order.indexOf("button") + 1, 0, "button-hover");
  assert.deepEqual(values("component"), order);
  assert.deepEqual(values("moreThemes").sort(), names("styles/themes").sort());
  const samples = [...html.matchAll(/data-for="([\w-]+)"/g)].map((match) => match[1]);
  assert.deepEqual(samples.sort(), order.filter((name) => name !== "button-hover").sort());
  const hovers = html.match(/<select[^>]*id="builderHover"[\s\S]*?<\/select>/)[0].matchAll(/value="([\w-]+)"/g);
  assert.deepEqual([...hovers].map((match) => match[1]), listHoverPresets());
  assert.equal(html.match(/data-version="([^"]+)"/)[1], JSON.parse(read("package.json")).version);
});

test("the recipes in the README and on the demo are the ones that run", () => {
  const scripts = read("app/recipes.js").split(/\n(?=\/\/ (?:Tabs|File button|Slider):)/).map((script) => script.trim());
  assert.equal(scripts.length, 3);
  const readme = read("README.md").split("\n## Recipes\n")[1].split("\n## ")[0];
  const page = html.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
  for (const script of scripts) for (const [name, text] of Object.entries({ readme, page })) assert.ok(text.includes(script), `${name}: ${script.split("\n")[0]}`);
  const examples = [...readme.matchAll(/```html\n([\s\S]*?)\n```/g)].map((match) => match[1]);
  assert.equal(examples.length, 4);
  for (const example of examples) assert.ok(page.includes(example), example);
  assert.ok(html.includes('<script src="app/recipes.js"></script>'));
});
