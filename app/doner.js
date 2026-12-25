import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { BASE_VARIABLE, COLOR_VARS, contrastRatio, minifyCss, parseDeclarations, schemeValues } from "./css.js";

export { contrastRatio, minifyCss, parseDeclarations, schemeValues };

const APP_DIR = path.dirname(fileURLToPath(import.meta.url));

// hex, a color function (rgb(), hsl(), oklch(), …) or a named color; nothing that could close a CSS block
const COLOR_PATTERN =
  /^(#[0-9a-f]{3,8}|(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^;{}()]*\)|[a-z]+)$/i;

// pairs checked against WCAG AA for normal text
const CONTRAST_PAIRS = [
  ["--dnr-accent-contrast", "--dnr-accent"],
  ["--dnr-text", "--dnr-surface"],
];

// not in the files with everything: a page that is never printed does not need it
export const EXTRA_COMPONENTS = ["print"];

const HOVER_PRESET = /\.dnr-btn\[data-dnr-hover="([\w-]+)"\]\s*{([^}]*)}/g;
const HOVER_PRESET_RULE =
  /:where\(\[data-dnr-hover="[\w-]+"\]\) \.dnr-btn,\s*\.dnr-btn\[data-dnr-hover="[\w-]+"\]\s*{[^}]*}/g;
// light and dark come from the color-scheme alone, so data-dnr-scheme works on any element, and a page may set
// color-scheme itself instead (a switch without JavaScript)
const SCHEME_RULES =
  ":where(:root){color-scheme:light dark}" +
  '[data-dnr-scheme="light"]{color-scheme:light}[data-dnr-scheme="dark"]{color-scheme:dark}';
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export class DonerError extends Error {}

export function listThemes(root = APP_DIR) {
  return fs
    .readdirSync(path.join(root, "src/themes"))
    .filter((file) => file.endsWith(".css"))
    .map((file) => file.slice(0, -4))
    .sort();
}

const isExtra = (component) => EXTRA_COMPONENTS.includes(component);

// hover presets of the button component, in the order of the file
export function listHoverPresets(root = APP_DIR) {
  const css = fs.readFileSync(path.join(root, "src/components/button/index.css"), "utf8");
  return [...css.matchAll(HOVER_PRESET)].map(([, name]) => name);
}

export function listComponents(root = APP_DIR) {
  return fs
    .readdirSync(path.join(root, "src/components"), { recursive: true })
    .filter((file) => path.basename(file) === "index.css")
    .map((file) => path.dirname(file).split(path.sep).join("/"))
    // the base comes first, the extras that change other components last, the rest in alphabetical order
    .sort((a, b) => (b === "base") - (a === "base") || isExtra(a) - isExtra(b) || (a < b ? -1 : 1));
}

// variables that src/components/base works out from the theme; a theme may set them itself
export function listBaseVariables(root = APP_DIR) {
  const css = fs.readFileSync(path.join(root, "src/components/base/index.css"), "utf8");
  return [...new Set([...css.matchAll(BASE_VARIABLE)].map(([, name]) => name))];
}

const declarationsCss = (declarations) =>
  [...declarations].map(([k, v]) => `${k}:${v};`).join("");

export default class DonerClass {
  #configJson;
  #root;
  warnings = [];

  constructor({ root = APP_DIR, config } = {}) {
    this.#root = root;
    this.#configJson = config ?? this.#loadConfig();
    this.#validateConfig();
  }

  init() {
    const distDir = path.join(this.#root, "_dist");
    fs.mkdirSync(distDir, { recursive: true });
    const file = path.join(distDir, "doner-tiles.css");
    fs.writeFileSync(file, this.build());
    return file;
  }

  build() {
    this.warnings = [];
    const { themes } = this.#configJson;
    // themes first, as in the single files; they share no property with the components, and this way gzip saves 30 B
    return this.#layer(
      SCHEME_RULES +
        themes.map((theme, i) => this.#themeCss(theme, i === 0)).join("") +
        this.#componentsWithBase().map((c) => this.#componentCss(c)).join(""),
    );
  }

  // the parts below are for pages that link single files (styles/components, styles/themes)

  // the components of the config alone: no theme, no base, no data-dnr-hover presets
  buildComponents() {
    const css = this.#configJson.components.map((c) => this.#componentCss(c)).join("");
    return this.#layer(css.replace(HOVER_PRESET_RULE, ""));
  }

  // the data-dnr-hover presets alone, they go after the button
  buildHoverPresets() {
    return this.#layer(this.#readFile("src/components/button/index.css").match(HOVER_PRESET_RULE).join(""));
  }

  // the first theme of the config alone
  buildTheme() {
    this.warnings = [];
    return this.#layer(SCHEME_RULES + this.#themeCss(this.#configJson.themes[0], true, true));
  }

  // a layer lets any unlayered rule of the page override the library without specificity hacks
  #layer(css) {
    return minifyCss(`@layer doner{${css}}`);
  }

  // the base is added by itself when a chosen component reads its variables without a fallback of its own
  #componentsWithBase() {
    const components = this.#configJson.components.filter((c) => c !== "base").sort((a, b) => isExtra(a) - isExtra(b));
    const css = components.map((c) => this.#componentCss(c)).join("");
    const needed =
      components.length < this.#configJson.components.length ||
      (this.#exists("src/components/base/index.css") &&
        listBaseVariables(this.#root).some((name) => css.includes(`var(${name})`)));
    return needed ? ["base", ...components] : components;
  }

  // standalone: a file of its own, which may meet other themes' files in any order. Its :root rule then skips
  // a page with data-dnr-theme and weighs as much as the attribute alone, so the order cannot decide the theme
  #themeCss(theme, isDefault, standalone = false) {
    const source = this.#readFile(`src/themes/${theme}.css`).replace(/\/\*[\s\S]*?\*\//g, "");
    const attribute = `[data-dnr-theme="${theme}"]`;
    const block = source.trim().match(/^\[data-dnr-theme="([\w-]+)"\]\s*{([^{}]*)}$/);
    if (block?.[1] !== theme) {
      throw new DonerError(`Theme "${theme}" must be one ${attribute} { … } block, with light-dark() for the dark scheme`);
    }
    const declarations = parseDeclarations(block[2]);
    this.#applyColors(declarations);
    this.#checkContrast(theme, declarations);
    const root = standalone ? ":root:where(:not([data-dnr-theme]))" : ":root";
    return `${isDefault ? `${root},` : ""}${attribute}{${declarationsCss(declarations)}}`;
  }

  // colors of the config replace the light side, colors.dark the dark one
  #applyColors(declarations) {
    const { dark: darkColors = {}, ...lightColors } = this.#configJson.colors ?? {};
    for (const [key, name] of Object.entries(COLOR_VARS)) {
      if (!(key in lightColors) && !(key in darkColors)) continue;
      const [light, dark] = schemeValues(declarations.get(name));
      declarations.set(name, `light-dark(${lightColors[key] ?? light}, ${darkColors[key] ?? dark})`);
    }
  }

  #checkContrast(theme, declarations) {
    for (const [i, scheme] of ["light", "dark"].entries()) {
      for (const [fg, bg] of CONTRAST_PAIRS) {
        const [a, b] = [fg, bg].map((name) => schemeValues(declarations.get(name) ?? "")[i]);
        if (!HEX.test(a) || !HEX.test(b)) continue;
        const ratio = contrastRatio(a, b);
        if (ratio < 4.5) {
          this.warnings.push(
            `${theme} (${scheme}): ${fg} ${a} on ${bg} ${b} has contrast ${ratio.toFixed(2)}:1, WCAG AA needs 4.5:1`,
          );
        }
      }
    }
  }

  #loadConfig() {
    try {
      return JSON.parse(this.#readFile("config.json"));
    } catch (err) {
      throw new DonerError(`config.json: ${err.message}`);
    }
  }

  #componentCss(component) {
    const css = this.#readFile(`src/components/${component}/index.css`);
    const { hover } = this.#configJson;
    if (component !== "button" || !hover) return css;
    // the chosen preset's values become the button's defaults; data-dnr-hover still overrides them
    const preset = [...css.matchAll(HOVER_PRESET)].find(([, name]) => name === hover);
    const values = parseDeclarations(preset[2]);
    return css.replace(/^\.dnr-btn\s*{[^}]*}/m, (block) =>
      block.replace(/(--dnr-btn-hover-[\w-]+)\s*:[^;]*;/g, (declaration, name) =>
        values.has(name) ? `${name}: ${values.get(name)};` : declaration,
      ),
    );
  }

  #validateConfig() {
    const { themes, components, colors = {}, hover } = this.#configJson;

    if (!Array.isArray(themes) || !themes.length) {
      throw new DonerError(`"themes" must be a non-empty array, the first one is the default`);
    }
    for (const theme of themes) {
      if (typeof theme !== "string" || !/^[\w-]+$/.test(theme) || !this.#exists(`src/themes/${theme}.css`)) {
        throw new DonerError(`Unknown theme "${theme}" - see src/themes/`);
      }
    }
    if (!Array.isArray(components) || !components.length) {
      throw new DonerError(`"components" must be a non-empty array`);
    }
    for (const component of components) {
      if (!this.#exists(`src/components/${component}/index.css`)) {
        throw new DonerError(`Unknown component "${component}" - see src/components/`);
      }
    }
    if (hover !== undefined) {
      const presets = this.#exists("src/components/button/index.css") ? listHoverPresets(this.#root) : [];
      if (!presets.includes(hover)) {
        throw new DonerError(`"hover" must be one of ${presets.join(", ")}, got ${JSON.stringify(hover)}`);
      }
      if (!components.includes("button")) {
        throw new DonerError(`"hover" needs the "button" component`);
      }
    }
    const { dark = {}, ...light } = colors;
    for (const [prefix, group] of [["colors", light], ["colors.dark", dark]]) {
      for (const [key, value] of Object.entries(group)) {
        if (!(key in COLOR_VARS)) {
          throw new DonerError(`Unknown ${prefix}.${key} - use ${Object.keys(COLOR_VARS).join(", ")}`);
        }
        if (!COLOR_PATTERN.test(value)) {
          throw new DonerError(`${prefix}.${key} must be a CSS color, got "${value}"`);
        }
      }
    }
  }

  #exists(filePath) {
    return fs.existsSync(path.join(this.#root, filePath));
  }

  #readFile(filePath) {
    return fs.readFileSync(path.join(this.#root, filePath), "utf8");
  }
}
