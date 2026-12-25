// What the generator (doner.js) and the "Build your own set" part of the demo (builder.js) share.
// It runs in Node and in the browser: no imports here.

export const COLOR_VARS = {
  accent: "--dnr-accent",
  accentContrast: "--dnr-accent-contrast",
  surface: "--dnr-surface",
  text: "--dnr-text",
};

export const BASE_VARIABLE = /(--dnr-[\w-]+)\s*:/g;

export function minifyCss(input) {
  return input
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    // a space before ":" may be a descendant combinator (".a :is(b)"), so only the space after it goes
    .replace(/\s*([{};,>])\s*/g, "$1")
    .replace(/;}/g, "}")
    .replace(/:\s+/g, ":")
    .replace(/\s*!\s*important/gi, "!important")
    .trim();
}

export function parseDeclarations(body) {
  const declarations = new Map();
  for (const declaration of body.split(";")) {
    const colon = declaration.indexOf(":");
    if (colon === -1) continue;
    const key = declaration.slice(0, colon).trim();
    const value = declaration.slice(colon + 1).trim();
    if (key && value) declarations.set(key, value);
  }
  return declarations;
}

// the light and the dark side of a value that is one whole light-dark(), or the value itself for both
export function schemeValues(value) {
  const inner = value.match(/^light-dark\((.*)\)$/s)?.[1];
  if (inner === undefined) return [value, value];
  let depth = 0;
  let comma = -1;
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === "(") depth++;
    if (inner[i] === ")") depth--;
    // the first light-dark() has ended: the value has more parts
    if (depth < 0) return [value, value];
    if (inner[i] === "," && !depth) comma = i;
  }
  return [inner.slice(0, comma).trim(), inner.slice(comma + 1).trim()];
}

export function contrastRatio(a, b) {
  const luminance = (hex) => {
    const full = hex.length === 4 ? hex.replace(/\w/g, (c) => c + c) : hex;
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(full.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const inLayer = (css) => css.trim().replace(/^@layer doner{([\s\S]*)}$/, "$1");
const HOVER_VALUE = /(--dnr-btn-hover-[\w-]+):([^;}]*)/g;

// One file made of the single files of styles/, the same that the generator builds from the sources:
//   themes      the text of styles/themes/*.css, the first one is the default
//   components  { name: the text of styles/components/<name>.css }, in the order they should have
//   base        the text of styles/components/base.css, it joins when a component needs it
//   presets     the text of styles/components/button-hover.css: every preset, for data-dnr-hover
//   hover       { name, presets }: what the button does by itself
//   colors      { accent, accentContrast, surface, text, dark: { … } }
export function composeCss({ themes, components, base, presets = "", hover, colors = {} }) {
  const start = ":root:where(:not([data-dnr-theme])),";
  const { dark = {}, ...light } = colors;
  let css = inLayer(themes[0]).split(start)[0];
  themes.forEach((theme, i) => {
    let block = inLayer(theme).split(start)[1];
    for (const [key, name] of Object.entries(COLOR_VARS)) {
      if (!(key in light) && !(key in dark)) continue;
      block = block.replace(new RegExp(`(${name}:)([^;}]*)`), (_, property, value) => {
        const [day, night] = schemeValues(value);
        return `${property}light-dark(${light[key] ?? day},${dark[key] ?? night})`;
      });
    }
    css += (i ? "" : ":root,") + block;
  });
  let parts = "";
  for (const [name, text] of Object.entries(components)) {
    parts += name === "button" ? withHover(inLayer(text), hover) + inLayer(presets) : inLayer(text);
  }
  const needsBase = [...base.matchAll(BASE_VARIABLE)].some(([, name]) => parts.includes(`var(${name})`));
  return `@layer doner{${css}${needsBase ? inLayer(base) : ""}${parts}}`;
}

// the first rule of the button holds the values of its hover, the chosen preset replaces them
function withHover(button, hover) {
  if (!hover) return button;
  const preset = hover.presets.split(`.dnr-btn[data-dnr-hover="${hover.name}"]{`)[1].split("}")[0];
  const values = new Map([...preset.matchAll(HOVER_VALUE)].map(([, name, value]) => [name, value]));
  const end = button.indexOf("}");
  return button.slice(0, end).replace(HOVER_VALUE, (_, name, value) => `${name}:${values.get(name) ?? value}`) + button.slice(end);
}
