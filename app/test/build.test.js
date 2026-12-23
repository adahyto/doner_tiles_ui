import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import { createRequire } from "module";
import os from "os";
import path from "path";
import zlib from "zlib";
import { fileURLToPath } from "url";
import Doner, {
  DonerError,
  contrastRatio,
  listBaseVariables,
  listComponents,
  listHoverPresets,
  listThemes,
  minifyCss,
  parseDeclarations,
} from "../doner.js";
import { stylesFiles } from "../build-styles.js";

const APP_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const STYLES_DIR = path.join(APP_DIR, "..", "styles");
const baseConfig = JSON.parse(fs.readFileSync(path.join(APP_DIR, "config.json"), "utf8"));

const files = new Map(stylesFiles());

for (const [name, css] of files) {
  test(`styles/${name} is up to date`, () => {
    assert.equal(fs.readFileSync(path.join(STYLES_DIR, name), "utf8"), css, "run npm run build:styles");
  });
}

test("styles/ has no files left from removed components or themes", () => {
  const found = fs
    .readdirSync(STYLES_DIR, { recursive: true })
    .filter((file) => file.endsWith(".css"))
    .map((file) => file.split(path.sep).join("/"));
  assert.deepEqual(found.sort(), [...files.keys()].sort());
});

test("every theme defines every variable the components use, in both schemes", () => {
  const used = new Set();
  for (const component of listComponents()) {
    const css = fs.readFileSync(path.join(APP_DIR, "src/components", component, "index.css"), "utf8");
    // var(--x, fallback) is optional
    for (const [, name] of css.matchAll(/var\((--dnr-[\w-]+)\)/g)) used.add(name);
  }
  // the button's own hover variables are set by the component, not by the themes
  for (const name of used) if (/^--dnr-btn-(hover-|fill-color$)/.test(name)) used.delete(name);
  // the base works these out from the theme
  for (const name of listBaseVariables()) used.delete(name);
  for (const theme of listThemes()) {
    const source = fs.readFileSync(path.join(APP_DIR, "src/themes", `${theme}.css`), "utf8");
    const light = parseDeclarations(source.match(/\[data-dnr-scheme="light"\]\s*{([^}]*)}/)[1]);
    const dark = parseDeclarations(source.match(/\[data-dnr-scheme="dark"\]\s*{([^}]*)}/)[1]);
    for (const name of used) assert.ok(light.has(name), `${theme} misses ${name}`);
    for (const name of dark.keys()) assert.ok(light.has(name), `${theme} dark-only ${name}`);
  }
});

// the base sets its variables again on every [data-dnr-theme], so a theme that changes one does not leak it either
test("every theme declares the same variables, so none leaks in from the default theme on :root", () => {
  const optional = listBaseVariables();
  const names = (theme) => {
    const source = fs.readFileSync(path.join(APP_DIR, "src/themes", `${theme}.css`), "utf8");
    return [...parseDeclarations(source.match(/\[data-dnr-scheme="light"\]\s*{([^}]*)}/)[1]).keys()]
      .filter((name) => !optional.includes(name))
      .sort();
  };
  const [first, ...rest] = listThemes();
  for (const theme of rest) assert.deepEqual(names(theme), names(first), `${theme} vs ${first}`);
});

test("default themes pass the contrast check", () => {
  const doner = new Doner({ config: { themes: listThemes(), components: listComponents() } });
  doner.build();
  assert.deepEqual(doner.warnings, []);
});

test("low contrast colors produce a warning", () => {
  const doner = new Doner({ config: { ...baseConfig, colors: { accent: "#777", accentContrast: "#888" } } });
  doner.build();
  assert.equal(doner.warnings.length, 1);
  assert.match(doner.warnings[0], /glassmorphism \(light\).*--dnr-accent-contrast #888/);
  assert.equal(contrastRatio("#000000", "#ffffff").toFixed(0), "21");
});

test("first theme is the default on :root, others only on their attribute, dark scheme auto and forced", () => {
  const css = new Doner({ config: { ...baseConfig, themes: ["material", "neobrutalism"] } }).build();
  assert.ok(css.startsWith("@layer doner{") && css.endsWith("}"));
  assert.match(css, /:root,\[data-dnr-theme="material"\]\{/);
  assert.match(css, /\}\[data-dnr-theme="neobrutalism"\]\{/);
  assert.match(css, /@media \(prefers-color-scheme:dark\)\{:root:not\(\[data-dnr-scheme="light"\]\):not\(\[data-dnr-theme\]\),/);
  // the default dark block must not outrank another theme's light block on <html>
  assert.match(css, /\}:root\[data-dnr-scheme="dark"\]:not\(\[data-dnr-theme\]\),/);
  assert.match(css, /:root\[data-dnr-scheme="dark"\] \[data-dnr-theme="neobrutalism"\]\{/);
  assert.doesNotMatch(css, /:root\[data-dnr-scheme="dark"\],:root\[data-dnr-scheme="dark"\]\[data-dnr-theme="neobrutalism"\]/);
});

test("config colors override the theme, colors.dark only the dark scheme", () => {
  const css = new Doner({ config: { ...baseConfig, colors: { accent: "#123456", dark: { accent: "#abcdef" } } } }).build();
  const [light, dark] = css.split("@media (prefers-color-scheme");
  assert.match(light, /--dnr-accent:#123456;/);
  assert.match(dark, /--dnr-accent:#abcdef;/);
});

test("minifier keeps descendant combinators before pseudo-classes", () => {
  assert.equal(minifyCss(".a :is(h2, h3) { margin : 0 }"), ".a :is(h2,h3){margin :0}");
  assert.equal(minifyCss("p :first-child{x: 1}"), "p :first-child{x:1}");
  assert.equal(minifyCss("@media (min-width: 856px) { a { b: c !important } }"), "@media (min-width:856px){a{b:c!important}}");
});

test("declarations keep values with colons and a last one without semicolon", () => {
  const d = parseDeclarations(" --a: 1px; --b: url(data:x) ");
  assert.equal(d.get("--a"), "1px");
  assert.equal(d.get("--b"), "url(data:x)");
});

test("init writes _dist next to the generator, whatever the cwd", () => {
  const cwd = process.cwd();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "doner-"));
  try {
    process.chdir(tmp);
    const file = new Doner().init();
    assert.equal(file, path.join(APP_DIR, "_dist", "doner-tiles.css"));
    assert.ok(fs.existsSync(file));
  } finally {
    process.chdir(cwd);
    fs.rmSync(tmp, { recursive: true });
  }
});

test("invalid config fails loudly", () => {
  const bad = [
    { ...baseConfig, themes: ["nope"] },
    { ...baseConfig, themes: "neuromorphism" },
    { ...baseConfig, themes: ["../neuromorphism"] },
    { ...baseConfig, components: ["tile", "nope"] },
    { ...baseConfig, components: [] },
    { ...baseConfig, colors: { accent: "red;}body{display:none" } },
    { ...baseConfig, colors: { dark: { text: "url(x)" } } },
    { ...baseConfig, colors: { border: "#fff" } },
  ];
  for (const config of bad) {
    assert.throws(() => new Doner({ config }), DonerError, JSON.stringify(config));
  }
  assert.doesNotThrow(() => new Doner({ config: { ...baseConfig, colors: { accent: "rgb(1 2 3 / 50%)", accentContrast: "white" } } }));
});

test("package versions and CHANGELOG agree", () => {
  const root = JSON.parse(fs.readFileSync(path.join(APP_DIR, "..", "package.json"), "utf8"));
  const app = JSON.parse(fs.readFileSync(path.join(APP_DIR, "package.json"), "utf8"));
  const changelog = fs.readFileSync(path.join(APP_DIR, "..", "CHANGELOG.md"), "utf8");
  assert.equal(app.version, root.version);
  assert.equal(changelog.match(/^## (\S+)/m)[1], root.version);
});

test("every hover preset sets all five hover variables", () => {
  const css = fs.readFileSync(path.join(APP_DIR, "src/components/button/index.css"), "utf8");
  const presets = [...css.matchAll(/\.dnr-btn\[data-dnr-hover="([\w-]+)"\]\s*{([^}]*)}/g)];
  assert.deepEqual(presets.map(([, name]) => name), ["shadow", "lift", "press", "glow", "ring", "fill", "none"]);
  for (const [, name, body] of presets) {
    const keys = [...parseDeclarations(body).keys()].sort();
    assert.deepEqual(
      keys,
      ["--dnr-btn-hover-color", "--dnr-btn-hover-fill", "--dnr-btn-hover-filter", "--dnr-btn-hover-shadow", "--dnr-btn-hover-transform"],
      name,
    );
  }
});

test("config hover makes a preset the button default, data-dnr-hover still overrides it", () => {
  const base = new Doner({ config: baseConfig }).build();
  for (const hover of listHoverPresets()) {
    const css = new Doner({ config: { ...baseConfig, hover } }).build();
    const defaults = parseDeclarations(css.match(/\.dnr-btn\{([^}]*)\}/)[1]);
    const preset = parseDeclarations(css.match(new RegExp(`\\.dnr-btn\\[data-dnr-hover="${hover}"\\]\\{([^}]*)\\}`))[1]);
    for (const [name, value] of preset) assert.equal(defaults.get(name), value, `${hover} ${name}`);
    // nothing outside the button's default block changes
    const withoutDefaults = (text) => text.replace(/\.dnr-btn\{[^}]*\}/, "");
    assert.equal(withoutDefaults(css), withoutDefaults(base), hover);
  }
  assert.equal(new Doner({ config: { ...baseConfig, hover: "shadow" } }).build(), base);
});

test("config hover must be a known preset and needs the button", () => {
  assert.throws(() => new Doner({ config: { ...baseConfig, hover: "wobble" } }), /"hover" must be one of shadow, lift/);
  assert.throws(() => new Doner({ config: { ...baseConfig, hover: 1 } }), DonerError);
  assert.throws(() => new Doner({ config: { ...baseConfig, components: ["tile"], hover: "lift" } }), /needs the "button"/);
});

const gzip = (css) => zlib.gzipSync(css, { level: 9 }).length;

test("a small component stays small: 350 B after gzip", () => {
  // the button is older than the limit
  for (const component of listComponents().filter((c) => c !== "button")) {
    const css = minifyCss(fs.readFileSync(path.join(APP_DIR, "src/components", component, "index.css"), "utf8"));
    assert.ok(gzip(css) <= 350, `${component}: ${gzip(css)} B`);
  }
  assert.ok(gzip(files.get("components/button.css")) <= 700, "button without the hover presets");
  assert.ok(gzip(files.get("doner-tiles.css")) <= 3200, "everything");
});

test("the base joins a build by itself, only when a component needs it", () => {
  const build = (components) => new Doner({ config: { ...baseConfig, components } }).build();
  const base = "--dnr-tint:";
  assert.ok(!build(["tile", "button", "button/accent"]).includes(base));
  assert.ok(build(["button", "badge"]).includes(base));
  assert.ok(build(["base", "button"]).includes(base));
  assert.equal(build(["badge", "base"]), build(["badge"]));
  assert.ok(build(["badge"]).indexOf(base) < build(["badge"]).indexOf(".dnr-badge"));
});

test("single files: the button without presets, the presets alone, a theme alone", () => {
  const button = files.get("components/button.css");
  assert.doesNotMatch(button, /data-dnr-hover/);
  assert.match(button, /\.dnr-btn:hover\{/);
  assert.match(button, /\.dnr-btn--accent\{/);
  const presets = files.get("components/button-hover.css");
  for (const hover of listHoverPresets()) assert.ok(presets.includes(`.dnr-btn[data-dnr-hover="${hover}"]{`), hover);
  assert.doesNotMatch(presets, /\.dnr-btn:/);
  for (const theme of listThemes()) assert.doesNotMatch(files.get(`themes/${theme}.css`), /\.dnr-/);
});

test("package exports lead to every single file", () => {
  // a package may import itself by its name, so this is what a bundler gets
  const require = createRequire(path.join(APP_DIR, "..", "index.js"));
  const resolved = (name) => path.relative(STYLES_DIR, require.resolve(name)).split(path.sep).join("/");
  assert.equal(resolved("doner-tiles-ui"), "doner-tiles.css");
  assert.equal(resolved("doner-tiles-ui/styles/material-doner-tiles.css"), "material-doner-tiles.css");
  for (const file of files.keys()) {
    if (file.includes("/")) assert.equal(resolved(`doner-tiles-ui/${file.replace("components/", "")}`), file);
  }
});
