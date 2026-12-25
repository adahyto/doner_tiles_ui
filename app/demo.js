// Demo page: theme, scheme, hover and color pickers, code blocks with Copy, theme CSS read from styles/
const themeChangeInput = document.getElementById("themeChange");
themeChangeInput.addEventListener("change", () => {
  document.documentElement.dataset.dnrTheme = themeChangeInput.value;
  syncColorInputs();
  showThemeCode();
});

document.getElementById("schemeChange").addEventListener("change", (event) => {
  if (event.target.value) {
    document.documentElement.dataset.dnrScheme = event.target.value;
  } else {
    delete document.documentElement.dataset.dnrScheme;
  }
  syncColorInputs();
});

const hoverChangeInput = document.getElementById("hoverChange");
hoverChangeInput.addEventListener("change", () => {
  document.documentElement.dataset.dnrHover = hoverChangeInput.value;
});

const colorChangeInput = document.getElementById("colorChange");
colorChangeInput.addEventListener("input", () => {
  changeCSSVariable("--dnr-accent", colorChangeInput.value);
});

const colorContrastChange = document.getElementById("colorContrastChange");
colorContrastChange.addEventListener("input", () => {
  changeCSSVariable("--dnr-accent-contrast", colorContrastChange.value);
});

// the variables hold light-dark(…, …), an element that uses one shows the color of the current scheme
const probe = document.createElement("i");
probe.hidden = true;
document.body.append(probe);
const currentHex = (name) => {
  probe.style.color = `var(${name})`;
  const channels = getComputedStyle(probe).color.match(/\d+/g).slice(0, 3);
  return "#" + channels.map((c) => Number(c).toString(16).padStart(2, "0")).join("");
};
const isDark = () => {
  probe.style.color = "light-dark(#000, #fff)";
  return getComputedStyle(probe).color === "rgb(255, 255, 255)";
};

// until the user picks a color, the inputs show the colors of the current theme and scheme
const syncColorInputs = () => {
  for (const [input, name] of [[colorChangeInput, "--dnr-accent"], [colorContrastChange, "--dnr-accent-contrast"]]) {
    if (!document.documentElement.style.getPropertyValue(name)) {
      input.value = currentHex(name);
    }
  }
  refreshPreview();
};

// hex next to each color picker, and the placeholder image drawn in the accent colors of the current scheme
// (an SVG made here, so the page loads nothing from other sites)
const demoImage = document.getElementById("demoImage");
const placeholder = (bg, fg) =>
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="256" viewBox="0 0 512 256">` +
      `<rect width="512" height="256" fill="${bg}"/>` +
      `<text x="256" y="128" fill="${fg}" font-family="sans-serif" font-size="56" font-weight="600" ` +
      `text-anchor="middle" dominant-baseline="central">512 × 256</text></svg>`,
  );
const refreshPreview = () => {
  for (const input of [colorChangeInput, colorContrastChange]) {
    document.querySelector(`output[for="${input.id}"]`).value = input.value;
  }
  let [bg, fg] = [currentHex("--dnr-accent"), currentHex("--dnr-accent-contrast")];
  // the dark scheme has a light accent, a big light block would glare there
  if (isDark()) [bg, fg] = [fg, bg];
  demoImage.src = placeholder(bg, fg);
};
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncColorInputs);
syncColorInputs();

// "Only one theme?" shows the built file from styles/ for the picked theme, so it never drifts from the library;
// the minified file is spread over lines here to be readable, the colors picked above are written into it
const themeCss = {};
const themeDetails = document.querySelector(".theme-css");
const themeCode = document.getElementById("themeCode");

const formatCss = (css) => {
  let out = "";
  let depth = 0;
  let quote = "";
  const newline = () => "\n" + "  ".repeat(depth);
  for (const ch of css) {
    if (quote) {
      out += ch;
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
    } else if (ch === "{") {
      depth++;
      out += " {" + newline();
    } else if (ch === ";") {
      out += ";" + newline();
    } else if (ch === "}") {
      depth = Math.max(0, depth - 1);
      out = out.trimEnd() + newline() + "}" + newline();
    } else {
      out += ch;
    }
  }
  return out.replace(/\n\s*\n/g, "\n").trim() + "\n";
};

const showThemeCode = async () => {
  const theme = themeChangeInput.value;
  const file = `${theme}-doner-tiles.css`;
  try {
    themeCss[theme] ??= await fetch(`styles/${file}`).then((response) => {
      if (!response.ok) throw new Error(response.status);
      return response.text();
    });
  } catch {
    themeDetails.hidden = true;
    return;
  }
  if (theme !== themeChangeInput.value) return;
  let css = themeCss[theme];
  // replace the whole current value, both schemes, so every change lands in the code
  for (const name of ["--dnr-accent", "--dnr-accent-contrast"]) {
    const value = document.documentElement.style.getPropertyValue(name);
    if (value) css = css.replace(new RegExp(`(${name}:)[^;}]*`), `$1${value.replace(/[;{}$]/g, "")}`);
  }
  document.getElementById("themeFile").textContent = file;
  themeCode.textContent = formatCss(css);
  themeDetails.hidden = false;
};
showThemeCode();

const changeCSSVariable = (name, value) => {
  document.documentElement.style.setProperty(name, value);
  refreshPreview();
  showThemeCode();
};

// what has the focus stops under the sticky header, however tall that is: the reader may make the text bigger
const header = document.querySelector(".nav");
new ResizeObserver(() => {
  const sticky = getComputedStyle(header).position === "sticky";
  document.documentElement.style.scrollPaddingTop = sticky ? `${header.offsetHeight + 16}px` : "";
}).observe(header);

// a wide table takes the focus only when there is something to scroll
for (const scroller of document.querySelectorAll(".dnr-table-scroll")) {
  new ResizeObserver(() => {
    if (scroller.scrollWidth > scroller.clientWidth) scroller.tabIndex = 0;
    else scroller.removeAttribute("tabindex");
  }).observe(scroller);
}

// a Copy button on every code block (added here, so the page without JavaScript has no dead buttons)
const copied = Object.assign(document.createElement("p"), { className: "dnr-hidden" });
copied.setAttribute("role", "status");
document.body.append(copied);
document.querySelectorAll(".code").forEach((block, i) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "dnr-btn code__copy";
  button.textContent = "Copy";
  // twenty buttons called Copy: a screen reader adds of what
  const language = block.querySelector(".code__bar span");
  language.id = `code-${i}`;
  button.setAttribute("aria-describedby", language.id);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(block.querySelector("code").textContent);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Select and copy";
    }
    copied.textContent = button.textContent;
    setTimeout(() => {
      button.textContent = "Copy";
      copied.textContent = "";
    }, 2000);
  });
  block.querySelector(".code__bar").append(button);
});

// browsers without command="show-modal" on buttons
if (!("commandForElement" in HTMLButtonElement.prototype)) {
  for (const button of document.querySelectorAll('[command="show-modal"]')) {
    button.addEventListener("click", () => document.getElementById(button.getAttribute("commandfor")).showModal());
  }
}
