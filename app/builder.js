// "Build your own set" on the demo: puts one file together from styles/components and styles/themes, in the browser.
// The result is what the generator (npm run start) makes from the same choices; a test compares them.
import { COLOR_VARS, composeCss, contrastRatio, parseDeclarations, schemeValues } from "./css.js";

const form = document.getElementById("builder");
const { theme: themeInput, hover: hoverInput, ownColors } = form.elements;
const status = document.getElementById("builderStatus");
const warning = document.getElementById("builderWarning");
const result = document.getElementById("builderResult");
const code = document.getElementById("builderCode");
const picked = (name) => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((input) => input.value);

// every deploy gives this script a new ?v=, the files it reads get the same one
const version = new URL(import.meta.url).search;
const files = {};
const read = (file) =>
  (files[file] ??= fetch(`styles/${file}.css${version}`)
    .then((response) => {
      if (!response.ok) throw new Error(`${file}: ${response.status}`);
      return response.text();
    })
    .catch((error) => {
      // the next try asks again
      delete files[file];
      throw error;
    }));

// the preview is a page of its own (a shadow tree), so it shows what the chosen file does and nothing else
const preview = document.getElementById("builderPreview");
const previewCss = new CSSStyleSheet();
const pageCss = new CSSStyleSheet();
pageCss.replaceSync(`
  .page { display: grid; gap: 1em; padding: 1.25em; color: var(--dnr-text); background: var(--dnr-page); font-family: "Gothic A1", sans-serif; line-height: 1.5; }
  .page > * { min-width: 0; }
  .page p, .page h3 { margin: 0; }
  .page > dialog { position: static; width: auto; margin: 0; max-height: none; }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: .6em; }
`);
const shadow = preview.attachShadow({ mode: "open" });
shadow.adoptedStyleSheets = [previewCss, pageCss];
const page = document.createElement("div");
page.className = "page";
page.append(document.getElementById("builderSamples").content.cloneNode(true));
shadow.append(page);

const gzipSize = async (text) => {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return (await new Response(stream).arrayBuffer()).byteLength;
};

const colorInputs = [...form.querySelectorAll("input[type=color]")];
const chosenColors = () => {
  const [accent, accentContrast, darkAccent, darkContrast] = colorInputs.map((input) => input.value);
  return { accent, accentContrast, dark: { accent: darkAccent, accentContrast: darkContrast } };
};

// until the reader picks a color, the fields show those of the theme
let colorsTouched = false;
const showThemeColors = (themeCss) => {
  const values = parseDeclarations(themeCss.slice(themeCss.indexOf("{--dnr-") + 1).replace(/}+$/, ""));
  const [accent, contrast] = [COLOR_VARS.accent, COLOR_VARS.accentContrast].map((name) => schemeValues(values.get(name)));
  [accent[0], contrast[0], accent[1], contrast[1]].forEach((value, i) => (colorInputs[i].value = value));
};

const contrastWarning = ({ accent, accentContrast, dark }) =>
  [["light", accent, accentContrast], ["dark", dark.accent, dark.accentContrast]]
    .map(([scheme, a, b]) => [scheme, contrastRatio(a, b)])
    .filter(([, ratio]) => ratio < 7)
    .map(([scheme, ratio]) => `${scheme} ${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`)
    .join(", ");

let turn = 0;
const update = async () => {
  const mine = ++turn;
  const names = picked("component");
  const components = names.filter((name) => name !== "button-hover");
  const button = components.includes("button");
  const themes = [themeInput.value, ...picked("moreThemes").filter((theme) => theme !== themeInput.value)];

  // what makes no sense with these choices cannot be chosen
  hoverInput.disabled = !button;
  form.querySelector('[value="button-hover"]').disabled = !button;
  for (const input of form.querySelectorAll('[name="moreThemes"]')) input.disabled = input.value === themeInput.value;
  for (const sample of page.querySelectorAll("[data-for]")) sample.hidden = !components.includes(sample.dataset.for);

  if (!components.length) {
    result.hidden = preview.hidden = warning.hidden = true;
    status.textContent = "Pick at least one component.";
    return;
  }

  let css, size;
  try {
    const [themeFiles, componentFiles, base, presets] = await Promise.all([
      Promise.all(themes.map((theme) => read(`themes/${theme}`))),
      Promise.all(components.map((name) => read(`components/${name}`))),
      read("components/base"),
      button ? read("components/button-hover") : "",
    ]);
    // a newer choice has been made in the meantime
    if (mine !== turn) return;
    if (!colorsTouched) showThemeColors(themeFiles[0]);
    const colors = ownColors.checked ? chosenColors() : {};
    css = composeCss({
      themes: themeFiles,
      components: Object.fromEntries(components.map((name, i) => [name, componentFiles[i]])),
      base,
      presets: names.includes("button-hover") ? presets : "",
      hover: button ? { name: hoverInput.value, presets } : undefined,
      colors,
    });
    css = `/* doner-tiles-ui ${form.dataset.version}, MIT, https://ui.doner.cloud | ${themes.join(" ")} | ${names.join(" ")} */\n${css}\n`;
    size = await gzipSize(css);
    if (mine !== turn) return;
    const low = ownColors.checked ? contrastWarning(colors) : "";
    warning.hidden = !low;
    warning.textContent = low && `Contrast of the text on this accent color: ${low}. WCAG AA needs 4.5:1, AAA 7:1.`;
  } catch {
    if (mine !== turn) return;
    result.hidden = preview.hidden = warning.hidden = true;
    status.textContent = "The files could not be loaded. Change any choice to try again.";
    return;
  }

  previewCss.replaceSync(css);
  page.dataset.dnrTheme = themes[0];
  code.textContent = css;
  const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  status.textContent = `${count(components.length, "component")}, ${count(themes.length, "theme")}: about ${(size / 1000).toFixed(1)} kB after gzip.`;
  result.hidden = preview.hidden = false;
};

form.addEventListener("input", (event) => {
  if (event.target.type === "color") colorsTouched = true;
  document.getElementById("builderColors").hidden = !ownColors.checked;
  update();
});
form.addEventListener("submit", (event) => event.preventDefault());

for (const [id, checked] of [["builderAll", true], ["builderNone", false]]) {
  document.getElementById(id).addEventListener("click", () => {
    for (const input of form.querySelectorAll('[name="component"]')) input.checked = checked;
    update();
  });
}

document.getElementById("builderDownload").addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([code.textContent], { type: "text/css" }));
  link.download = "doner-tiles.css";
  link.click();
  // Safari reads the file a moment after the click
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
});

document.getElementById("builderColors").hidden = !ownColors.checked;
form.hidden = false;
update();
