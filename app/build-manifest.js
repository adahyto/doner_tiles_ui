// Rebuilds ../manifest.json: what is in the package, for tools (editors, checkers, AI assistants).
// Names of files, themes, hover presets and values of variables are read from the sources; what a class is for,
// where it goes and an example come from src/components/<name>/about.json and src/variables.json.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { composeCss, parseDeclarations } from "./css.js";
import { stylesFiles, DEFAULT_THEME } from "./build-styles.js";
import { EXTRA_COMPONENTS, listComponents, listHoverPresets, listThemes } from "./doner.js";

// the number of the format: it grows when something is renamed, removed or changes its meaning, not when something is added
export const MANIFEST_SCHEMA = 1;

const APP_DIR = path.dirname(fileURLToPath(import.meta.url));
const read = (file) => fs.readFileSync(path.join(APP_DIR, file), "utf8");
const readJson = (file) => JSON.parse(read(file));
const LAYER_START = "@layer doner{";

export function buildManifest() {
  const files = new Map(stylesFiles());
  const about = (name) => readJson(`src/components/${name}/about.json`);

  const themes = listThemes().map((name) => {
    const css = read(`src/themes/${name}.css`).replace(/\/\*[\s\S]*?\*\//g, "");
    const variables = parseDeclarations(css.slice(css.indexOf("{") + 1, css.lastIndexOf("}")));
    return { name, file: `themes/${name}.css`, variables: Object.fromEntries([...variables].map(([k, v]) => [k, v.replace(/\s+/g, " ")])) };
  });

  // the same question the builder on the demo asks: does the base join a file with this component alone?
  const base = files.get("components/base.css");
  const theme = files.get(`themes/${DEFAULT_THEME}.css`);
  const baseRules = base.slice(LAYER_START.length, -1);
  const needsBase = (css) => composeCss({ themes: [theme], components: { one: css }, base }).includes(baseRules);

  const component = (name, { summary, needs = [], classes = {}, childAttributes = [], notes = [], examples = [] }) => ({
    name,
    file: `${name}.css`,
    summary,
    needsBase: needsBase(files.get(`components/${name}.css`)),
    needs,
    // not in doner-tiles.css, it has to be added
    ...(EXTRA_COMPONENTS.includes(name) && { extra: true }),
    classes: Object.entries(classes).map(([className, { summary: text, on, attributes = [], requires = [] }]) => ({
      name: className,
      summary: text,
      ...(on && { on }),
      attributes,
      requires,
    })),
    childAttributes,
    notes,
    examples: examples.map(({ title, html }) => ({ title, html: html.join("\n") })),
  });

  // the order of the files on a page: the base, the components (the hover presets after the button), the extras
  const names = [...new Set(listComponents().map((c) => c.split("/")[0]))].filter((name) => name !== "base");
  const components = names.flatMap((name) => {
    const { hover, ...rest } = about(name);
    return [component(name, rest), ...(hover ? [component(`${name}-hover`, { needs: [name], ...hover })] : [])];
  });

  return {
    schema: MANIFEST_SCHEMA,
    name: "doner-tiles-ui",
    version: readJson("../package.json").version,
    layer: "doner",
    file: "styles/doner-tiles.css",
    defaultTheme: DEFAULT_THEME,
    attributes: [
      { name: "data-dnr-theme", values: themes.map((t) => t.name), open: true, summary: "the theme of an element and what is inside; your own themes have their own names" },
      { name: "data-dnr-scheme", values: ["light", "dark"], summary: "forces a scheme on an element and what is inside; without it the system decides" },
      { name: "data-dnr-tone", values: tones(base), summary: "the color of a state; without it a component takes the text color" },
      { name: "data-dnr-hover", values: listHoverPresets(), summary: "what buttons do under the pointer; needs button-hover.css" },
    ],
    variables: Object.entries(readJson("src/variables.json")).flatMap(([group, list]) =>
      Object.entries(list).map(([name, summary]) => ({ name, group, summary })),
    ),
    themes,
    base: { file: "base.css", summary: about("base").summary },
    components,
  };
}

const tones = (base) => [...base.matchAll(/\[data-dnr-tone="([\w-]+)"\]/g)].map(([, name]) => name);

export const manifestText = () => JSON.stringify(buildManifest(), null, 2) + "\n";

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(path.join(APP_DIR, "..", "manifest.json"), manifestText());
  console.log("manifest.json");
}
