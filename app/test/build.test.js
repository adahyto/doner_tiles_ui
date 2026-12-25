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
  schemeValues,
} from "../doner.js";
import { stylesFiles } from "../build-styles.js";
import { composeCss } from "../css.js";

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

const themeVariables = (theme) => {
  const source = fs.readFileSync(path.join(APP_DIR, "src/themes", `${theme}.css`), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return parseDeclarations(source.slice(source.indexOf("{") + 1, source.lastIndexOf("}")));
};

test("every theme defines every variable the components use", () => {
  const used = new Set(["--dnr-page"]);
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
    const own = themeVariables(theme);
    for (const name of used) assert.ok(own.has(name), `${theme} misses ${name}`);
    // what a theme declares beyond that is a part of its other values or of the base (set again on every
    // [data-dnr-theme]), so nothing leaks into another theme inside the page
    const values = [...own.values()].join(" ");
    for (const name of own.keys()) {
      const known = used.has(name) || listBaseVariables().includes(name) || /-(btn-filter-hover|btn-fill-text)$/.test(name);
      assert.ok(known || values.includes(`var(${name})`), `${theme}: nothing reads ${name}`);
    }
  }
});

test("light-dark() is only ever given two colors", () => {
  const color = /^(transparent|#[0-9a-f]{6}|rgba\([^()]*\))$/;
  for (const theme of listThemes()) {
    for (const [name, value] of themeVariables(theme)) {
      for (const [call] of value.matchAll(/light-dark\((?:[^()]|\([^()]*\))*\)/g)) {
        for (const side of schemeValues(call)) assert.match(side, color, `${theme} ${name}`);
      }
      assert.equal((value.match(/\(/g) ?? []).length, (value.match(/\)/g) ?? []).length, `${theme} ${name}`);
    }
  }
});

test("the light and the dark side of a value", () => {
  assert.deepEqual(schemeValues("light-dark(#fff, #000)"), ["#fff", "#000"]);
  assert.deepEqual(schemeValues("light-dark(rgba(1, 2, 3, .4), var(--x))"), ["rgba(1, 2, 3, .4)", "var(--x)"]);
  assert.deepEqual(schemeValues("#123456"), ["#123456", "#123456"]);
  const two = "light-dark(#fff, #000) light-dark(#000, #fff)";
  assert.deepEqual(schemeValues(two), [two, two]);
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

test("first theme is the default on :root, others only on their attribute, schemes come from color-scheme", () => {
  const css = new Doner({ config: { ...baseConfig, themes: ["material", "neobrutalism"] } }).build();
  assert.ok(css.startsWith("@layer doner{") && css.endsWith("}"));
  assert.match(css, /:root,\[data-dnr-theme="material"\]\{/);
  assert.match(css, /\}\[data-dnr-theme="neobrutalism"\]\{/);
  assert.ok(css.includes(":where(:root){color-scheme:light dark}"));
  assert.ok(css.includes('[data-dnr-scheme="light"]{color-scheme:light}[data-dnr-scheme="dark"]{color-scheme:dark}'));
  assert.doesNotMatch(css, /prefers-color-scheme/);
});

test("config colors replace the light side, colors.dark the dark one", () => {
  const accent = (colors) => new Doner({ config: { ...baseConfig, colors } }).build().match(/--dnr-accent:([^;]+);/)[1];
  assert.equal(accent({ accent: "#123456", dark: { accent: "#abcdef" } }), "light-dark(#123456,#abcdef)");
  assert.equal(accent({ accent: "#123456" }), "light-dark(#123456,#b0bdfc)");
  assert.equal(accent({ dark: { accent: "rgb(1 2 3)" } }), "light-dark(#3d33be,rgb(1 2 3))");
  assert.equal(accent({}), "light-dark(#3d33be,#b0bdfc)");
});

test("a theme in the format of 2.x stops the build", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "doner-"));
  try {
    fs.cpSync(path.join(APP_DIR, "src"), path.join(root, "src"), { recursive: true });
    fs.writeFileSync(path.join(root, "src/themes/old.css"), '[data-dnr-scheme="light"] { --dnr-text: #000; }');
    const doner = new Doner({ root, config: { ...baseConfig, themes: ["old"] } });
    assert.throws(() => doner.build(), /Theme "old" must be one \[data-dnr-theme="old"\]/);
  } finally {
    fs.rmSync(root, { recursive: true });
  }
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

test("a small component stays small: 450 B after gzip", () => {
  // the button is older than the limit
  for (const component of listComponents().filter((c) => c !== "button")) {
    const css = minifyCss(fs.readFileSync(path.join(APP_DIR, "src/components", component, "index.css"), "utf8"));
    assert.ok(gzip(css) <= 450, `${component}: ${gzip(css)} B`);
  }
  assert.ok(gzip(files.get("components/button.css")) <= 750, "button without the hover presets");
  assert.ok(gzip(files.get("doner-tiles.css")) <= 5300, "everything");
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

test("print is a file of its own, last in a build that asks for it", () => {
  for (const [name, css] of files) assert.equal(css.includes("@media print"), name === "components/print.css", name);
  const css = new Doner({ config: { ...baseConfig, components: ["print", "tile", "button"] } }).build();
  assert.ok(css.indexOf("@media print") > css.indexOf(".dnr-btn{"));
  assert.ok(css.indexOf("@media print") > css.indexOf(".dnr-tile{"));
});

// the presets stand in the middle of the button's source and in a file of their own in styles/, so they are compared apart
const PRESETS = /:where\(\[data-dnr-hover="[\w-]+"\]\) \.dnr-btn,\.dnr-btn\[data-dnr-hover="[\w-]+"\]\{[^}]*\}/g;

test("a set put together from single files is what the generator makes", () => {
  const groups = [...new Set(listComponents().map((c) => c.split("/")[0]))].filter((c) => c !== "base");
  const file = (name) => files.get(name);
  const sets = [
    { themes: ["glassmorphism"], components: ["badge", "button", "tile"], hover: "shadow" },
    { themes: ["sketch", "minimal"], components: ["tile"] },
    { themes: ["material"], components: ["button", "print"], hover: "fill", colors: { accent: "#123456", dark: { accent: "#abcdef", accentContrast: "#000000" } } },
    { themes: listThemes(), components: groups, hover: "glow", colors: { accent: "#123456", accentContrast: "#ffffff" } },
    ...groups.map((component) => ({ themes: ["neuromorphism"], components: [component] })),
  ];
  for (const { themes, components, hover, colors } of sets) {
    const made = (presets) =>
      composeCss({
        themes: themes.map((theme) => file(`themes/${theme}.css`)),
        components: Object.fromEntries(components.map((name) => [name, file(`components/${name}.css`)])),
        base: file("components/base.css"),
        presets,
        hover: hover && { name: hover, presets: file("components/button-hover.css") },
        colors,
      });
    const all = listComponents().filter((c) => components.includes(c.split("/")[0]));
    const built = new Doner({ config: { themes, components: all, hover, colors } }).build();
    assert.equal(made(""), built.replace(PRESETS, ""), `${themes}: ${components}`);
    if (components.includes("button")) {
      const whole = made(file("components/button-hover.css"));
      assert.deepEqual(whole.match(PRESETS), built.match(PRESETS));
      assert.equal(whole.length, built.length);
    }
  }
});
