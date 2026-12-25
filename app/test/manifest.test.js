import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";
import { MANIFEST_SCHEMA, buildManifest, manifestText } from "../build-manifest.js";
import { listBaseVariables, listComponents, listThemes } from "../doner.js";

const APP_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = path.join(APP_DIR, "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const manifest = buildManifest();
const sorted = (values) => [...new Set(values)].sort();
const source = (file) => fs.readFileSync(path.join(APP_DIR, "src", file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
// the CSS of a component with its parts, without the hover presets, which are a component of their own
const css = (name) => read(`styles/components/${name}.css`);
const withClasses = manifest.components.filter((component) => component.classes.length);
const classNames = (text) => [...text.matchAll(/\.(dnr-[\w-]+)/g)].map((match) => match[1]);

test("manifest.json is up to date", () => {
  assert.equal(read("manifest.json"), manifestText(), "run npm run build:styles");
  assert.equal(manifest.schema, MANIFEST_SCHEMA);
  assert.equal(manifest.version, JSON.parse(read("package.json")).version);
});

test("the manifest is in the package", () => {
  assert.ok(JSON.parse(read("package.json")).files.includes("manifest.json"));
  const require = createRequire(path.join(ROOT, "index.js"));
  assert.equal(require.resolve("doner-tiles-ui/manifest.json"), path.join(ROOT, "manifest.json"));
  for (const { file } of [manifest.base, ...manifest.components, ...manifest.themes]) {
    assert.ok(fs.existsSync(require.resolve(`doner-tiles-ui/${file}`)), file);
  }
  assert.ok(fs.existsSync(path.join(ROOT, manifest.file)));
});

test("the manifest has every component file, in the order of a page", () => {
  const files = fs.readdirSync(path.join(ROOT, "styles/components")).filter((file) => file !== "base.css");
  assert.deepEqual(manifest.components.map((component) => component.file).sort(), files.sort());
  const names = manifest.components.map((component) => component.name);
  assert.equal(names.indexOf("button-hover"), names.indexOf("button") + 1);
  assert.equal(names.at(-1), "print");
  assert.deepEqual(manifest.components.filter((component) => component.extra).map((component) => component.name), ["print"]);
  for (const { name, needs } of manifest.components) for (const other of needs) assert.ok(names.includes(other), `${name} needs ${other}`);
  assert.deepEqual(manifest.themes.map((theme) => theme.name), listThemes());
});

test("every component has the classes of its CSS, no more and no less", () => {
  for (const { name, classes } of withClasses) assert.deepEqual(classes.map((c) => c.name).sort(), sorted(classNames(css(name))), name);
  const all = withClasses.flatMap((component) => component.classes.map((c) => c.name));
  assert.deepEqual(sorted(all), sorted(classNames(read("styles/doner-tiles.css"))));
  assert.equal(all.length, new Set(all).size, "a class belongs to one component");
});

test("every attribute that the CSS of a component looks at is described", () => {
  const known = manifest.attributes.map((attribute) => attribute.name);
  for (const { name, classes, childAttributes } of withClasses) {
    const described = [...childAttributes, ...classes.flatMap((c) => c.attributes)];
    for (const { name: attribute, values, text } of described) {
      assert.ok(known.includes(attribute) || text, `${name}: ${attribute} needs a text`);
      assert.ok(!known.includes(attribute) || !values, `${name}: the values of ${attribute} are in one place`);
    }
    for (const [, attribute, value] of css(name).matchAll(/\[([\w-]+)(?:="?([\w-]+)"?)?\]/g)) {
      const found = described.filter((d) => d.name === attribute);
      assert.ok(found.length, `${name}: ${attribute} is not described`);
      if (value) assert.ok(found.some((d) => !d.values || d.values.includes(value)), `${name}: ${attribute}="${value}"`);
    }
  }
});

test("requirements use known rules only", () => {
  const fields = { attribute: ["name"], "accessible-name": [], class: ["name"], inside: ["selector"], child: ["selector"] };
  const classes = withClasses.flatMap((component) => component.classes);
  for (const { name, on, requires } of classes) {
    for (const tag of on ?? []) assert.match(tag, /^[a-z]+$/, name);
    for (const requirement of requires) {
      assert.ok(requirement.rule in fields, `${name}: ${requirement.rule}`);
      assert.match(requirement.level, /^(error|warning)$/, name);
      for (const field of fields[requirement.rule]) assert.equal(typeof requirement[field], "string", `${name}: ${requirement.rule}`);
      if (requirement.rule === "class") assert.ok(classes.some((c) => c.name === requirement.name), `${name}: ${requirement.name}`);
      const allowed = ["rule", "level", "text", "value", ...fields[requirement.rule]];
      for (const key of Object.keys(requirement)) assert.ok(allowed.includes(key), `${name}: ${key}`);
    }
  }
});

test("examples have known classes and values only, and show every class", () => {
  const known = new Set(withClasses.flatMap((component) => component.classes.map((c) => c.name)));
  for (const { name, classes, examples } of manifest.components) {
    if (name !== "print") assert.ok(examples.length, `${name} has no example`);
    const html = examples.map((example) => example.html).join("\n");
    const used = [...html.matchAll(/class="([^"]*)"/g)].flatMap((match) => match[1].split(" "));
    for (const c of used) assert.ok(known.has(c), `${name}: ${c}`);
    for (const { name: c } of classes) assert.ok(used.includes(c), `no example of ${c}`);
    for (const { name: attribute, values } of manifest.attributes) {
      for (const [, value] of html.matchAll(new RegExp(`${attribute}="([^"]*)"`, "g"))) assert.ok(values.includes(value), `${name}: ${value}`);
    }
  }
});

test("every variable is described once, but for the ones of the inside", () => {
  // a color handed from the accent button to the button, and the parts of the shadows and pictures of single themes
  const inside = ["--dnr-btn-color", "--dnr-btn-fill-text", "--dnr-shade", "--dnr-glint", "--dnr-hi", "--dnr-lo", "--dnr-grid"];
  const sources = [...listComponents().map((c) => `components/${c}/index.css`), ...listThemes().map((t) => `themes/${t}.css`)];
  const found = sources.flatMap((file) => source(file).match(/--dnr-[\w-]+(?=\s*[:,)])/g) ?? []);
  const described = manifest.variables.map((variable) => variable.name);
  assert.deepEqual(sorted([...described, ...inside]), sorted(found));
  assert.equal(described.length, new Set(described).size);
  const group = (name) => manifest.variables.filter((variable) => variable.group === name).map((variable) => variable.name);
  // the base sets these two options as well, but only in high contrast mode
  const highContrast = ["--dnr-chosen", "--dnr-chosen-contrast"];
  assert.deepEqual([...group("base"), ...highContrast].sort(), listBaseVariables().sort());
  for (const theme of manifest.themes) for (const name of group("theme")) assert.ok(theme.variables[name], `${theme.name}: ${name}`);
});

test("the README describes the variables of the manifest", () => {
  const readme = read("README.md");
  for (const { name } of manifest.variables) assert.ok(readme.includes(name), `README misses ${name}`);
});
