// Rebuilds ../styles, always with the themes' own colors, independent of config.json:
//   doner-tiles.css                 every theme (the first one is the default) and every component but the extras (print)
//   <theme>-doner-tiles.css         one theme and every component
//   themes/<theme>.css              one theme alone
//   components/<component>.css      one component alone, with its parts (tile/header and so on)
//   components/button-hover.css     the data-dnr-hover presets
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import Doner, { EXTRA_COMPONENTS, listComponents, listThemes } from "./doner.js";

export const DEFAULT_THEME = "glassmorphism";

// [file, css] pairs
export function stylesFiles() {
  const components = listComponents();
  const themes = listThemes();
  const all = [DEFAULT_THEME, ...themes.filter((t) => t !== DEFAULT_THEME)];
  const groups = [...new Set(components.map((c) => c.split("/")[0]))];
  const everything = components.filter((c) => !EXTRA_COMPONENTS.includes(c));
  const doner = (config) => new Doner({ config: { themes: all, components: everything, ...config } });
  return [
    ...themes.map((theme) => [`${theme}-doner-tiles.css`, doner({ themes: [theme] }).build()]),
    ["doner-tiles.css", doner().build()],
    ...themes.map((theme) => [`themes/${theme}.css`, doner({ themes: [theme] }).buildTheme()]),
    ...groups.map((group) => [
      `components/${group}.css`,
      doner({ components: components.filter((c) => c.split("/")[0] === group) }).buildComponents(),
    ]),
    ["components/button-hover.css", doner().buildHoverPresets()],
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const stylesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "styles");
  for (const [name, css] of stylesFiles()) {
    const file = path.join(stylesDir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, css);
    console.log(`✅ ${path.relative(process.cwd(), file)}`);
  }
}
