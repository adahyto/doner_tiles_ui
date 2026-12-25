# Doner Tiles UI

## Composable tiles css library generator

Lightweight CSS library designed to help you build esthetic tile-based interfaces effortlessly.
Check out the repo and add your themes to match your project or build tiles CSS excluding some components.

Tiles, buttons, badges, form fields, checkboxes, sliders, alerts, switches, filters, tables, folded sections, menus, drop-down menus, breadcrumbs, steps, numbers, facts, progress bars, meters, empty states and dialogs in seven themes, each with a light and a dark scheme. No JavaScript.
Take one stylesheet with everything, or only the [files of the components you use](#only-what-you-use).

[![The same tile in five of the themes, light above and dark below: glassmorphism, neuromorphism, neobrutalism, material, minimal](https://raw.githubusercontent.com/adahyto/doner_tiles_ui/main/docs/themes.png)](https://ui.doner.cloud/)

Demo, with a theme picker and a [builder that puts your own set in one file](https://ui.doner.cloud/#build): https://ui.doner.cloud/

## Install

```html
<link rel="stylesheet" href="https://ui.doner.cloud/styles/doner-tiles.css">
```

This address always serves the latest version. For a fixed version use `npm i doner-tiles-ui` and `import "doner-tiles-ui";` (all themes) / `import "doner-tiles-ui/styles/material-doner-tiles.css";` in a bundler.

## Quick start

Use one of the ready-made files from `styles/`:

- `doner-tiles.css` – all themes, `glassmorphism` is the default (give the page `background: var(--dnr-page)`, see below),
- `<theme>-doner-tiles.css` – a single theme: `glassmorphism`, `neuromorphism`, `neobrutalism`, `material`, `minimal`, `retro`, `sketch`.

```html
<div class="dnr-tile">
  <img class="dnr-tile-img" src="" alt="" />
  <div class="dnr-tile-header">
    <h2></h2>
    <h3></h3>
  </div>
  <div class="dnr-tile-content"></div>
  <div class="dnr-tile-actions">
    <button class="dnr-btn"></button>
    <button class="dnr-btn dnr-btn--accent"></button>
  </div>
</div>
```

The tile is a size container (its buttons switch to a row at 480px of tile width), so it has to get its width
from the layout – a grid cell, a block, a flex item with `flex: 1` – not from its content.

Everything sits in `@layer doner`, so any rule of your page overrides the library without fighting specificity.

## Only what you use

Every component and every theme is also a file of its own. A page needs one theme, `base` and its components:

```js
import "doner-tiles-ui/themes/minimal.css";
import "doner-tiles-ui/base.css";
import "doner-tiles-ui/button.css";
import "doner-tiles-ui/badge.css";
```

Or pick them on the demo and download one file: [Build your own set](https://ui.doner.cloud/#build).

Without a bundler link the same files from `https://ui.doner.cloud/styles/themes/` and `https://ui.doner.cloud/styles/components/`.

| File | Classes |
| --- | --- |
| `base.css` | no classes; shared by `badge`, `alert`, `field`, `chip`, `table`, `details`, `crumbs`, `steps`, `range`, `progress`, `stats`, `facts`, `meter`, `menu`, `segment` and `empty` (not needed for `tile`, `button`, `file`, `check`, `nav`, `hidden` and `dialog`) |
| `tile.css` | `dnr-tile`, `dnr-tile-img`, `dnr-tile-header`, `dnr-tile-content`, `dnr-tile-actions` |
| `button.css` | `dnr-btn`, `dnr-btn--accent`, `dnr-btn--small` |
| `button-hover.css` | the [`data-dnr-hover`](#button-hover) values; goes after `button.css` |
| `badge.css` | `dnr-badge` |
| `alert.css` | `dnr-alert` |
| `field.css` | `dnr-field`, `dnr-field-hint`, `dnr-input` |
| `check.css` | `dnr-check` |
| `range.css` | `dnr-range` |
| `file.css` | `dnr-file`, together with `dnr-btn` |
| `segment.css` | `dnr-segment` |
| `chip.css` | `dnr-chip` |
| `table.css` | `dnr-table`, `dnr-table-num`, `dnr-table-scroll` |
| `details.css` | `dnr-details` |
| `nav.css` | `dnr-nav` |
| `menu.css` | `dnr-menu` |
| `crumbs.css` | `dnr-crumbs` |
| `steps.css` | `dnr-steps` |
| `progress.css` | `dnr-progress` |
| `meter.css` | `dnr-meter` |
| `stats.css` | `dnr-stats` |
| `facts.css` | `dnr-facts` |
| `hidden.css` | `dnr-hidden` |
| `empty.css` | `dnr-empty` |
| `dialog.css` | `dnr-dialog`; its inside is made of the parts of `tile.css` |
| `print.css` | no classes; [the page on paper](#on-paper), goes after all the others and is not in `doner-tiles.css` |

A lone theme file styles the whole page. With more of them set `data-dnr-theme` on `<html>`; the order of the theme
files does not matter then.

## Small components

```html
<span class="dnr-badge" data-dnr-tone="ok">Free</span>

<div class="dnr-alert" data-dnr-tone="warn"><p>The offer ends tomorrow.</p></div>

<div class="dnr-field">
  <label for="mail">E-mail</label>
  <input class="dnr-input" id="mail" type="email" aria-invalid="true" aria-describedby="mail-hint">
  <span class="dnr-field-hint" id="mail-hint" data-dnr-tone="danger">The @ is missing.</span>
</div>

<label class="dnr-check"><input type="checkbox" required>I have read <a href="/rules">the rules</a></label>

<button class="dnr-btn dnr-btn--small">Edit</button>

<nav class="dnr-segment" aria-label="Language">
  <a href="/" aria-current="page">EN</a>
  <a href="/pl/" lang="pl">PL</a>
</nav>

<fieldset class="dnr-segment" aria-label="View">
  <label><input type="radio" name="view" checked>List</label>
  <label><input type="radio" name="view">Map</label>
</fieldset>
```

- `data-dnr-tone` is `accent`, `ok`, `warn` or `danger`; without it a component takes the text color. Elements inside
  inherit the tone. Say the state in words too, a color alone is not enough.
- `dnr-input` works on `<input>`, `<select>` and `<textarea>`. The red edge comes with `aria-invalid="true"`, and by
  itself (`:user-invalid`) after someone leaves a field that the browser finds invalid.
- A `<select>` with `dnr-input` has the library's arrow. A page that sets its own `padding` on selects leaves 2.3em on the right
  for it, and uses `background-color`, not `background`.
- `dnr-check` goes on the `<label>`, with the checkbox or the radio as its first child.
- Several choices under one name are a `<fieldset class="dnr-field">` with a `<legend>`.
- The `title` of a disabled `<button>` shows under a mouse only. A phone and a keyboard never see it, so what matters goes into the text of the page too.
- An alert that appears after the page has loaded needs `role="status"`, or `role="alert"` when it is urgent, to be
  read out by screen readers.

## Tables, filters, folded sections, breadcrumbs, dialogs

```html
<nav aria-label="Breadcrumbs">
  <ol class="dnr-crumbs">
    <li><a href="/">Home</a></li>
    <li><a href="/plants">Plants</a></li>
    <li aria-current="page">Basil</li>
  </ol>
</nav>

<div class="dnr-empty">
  <h2>No plants yet</h2>
  <a class="dnr-btn dnr-btn--accent" href="/plants/new">Add the first one</a>
</div>
<p class="dnr-empty">Nothing matches the filters. <a href="/plants">Show all plants</a>.</p>

<label class="dnr-chip"><input type="checkbox" checked>Sunny</label>
<button type="button" class="dnr-chip" aria-pressed="false">Shade</button>

<div class="dnr-table-scroll" tabindex="0" role="region" aria-labelledby="plants">
  <table class="dnr-table">
    <caption id="plants">Plants</caption>
    <thead><tr><th scope="col">Plant</th><th scope="col" class="dnr-table-num">Water, ml</th></tr></thead>
    <tbody><tr><th scope="row">Basil</th><td class="dnr-table-num">120</td></tr></tbody>
  </table>
</div>

<details class="dnr-details" name="faq">
  <summary>How often do I water?</summary>
  <p>When the top of the soil is dry.</p>
</details>

<button type="button" class="dnr-btn" command="show-modal" commandfor="remove">Remove</button>
<dialog class="dnr-dialog" id="remove" aria-labelledby="remove-title">
  <div class="dnr-tile-header"><h2 id="remove-title">Remove basil?</h2></div>
  <div class="dnr-tile-content"><p>Its notes go away too.</p></div>
  <form method="dialog" class="dnr-tile-actions">
    <button class="dnr-btn" value="no">Keep</button>
    <button class="dnr-btn dnr-btn--accent" value="yes">Remove</button>
  </form>
</dialog>
```

- `dnr-chip` is for any number of choices, `dnr-segment` for one of a few. A chosen chip has a checked input, `aria-pressed="true"`
  or, on a link, `aria-current`.
- `dnr-table-scroll` keeps a wide table inside the page on a phone. `tabindex="0"` lets a keyboard scroll it, and the region needs a name.
- `dnr-empty` says what is missing and what to do about it. When a filter empties a list without a new page, give the place of the
  list `role="status"`, so a screen reader says so too.
- `<details>` with the same `name` close each other.
- `command="show-modal"` opens a dialog without JavaScript from Chrome 135, Firefox 144 and Safari 26.2. For older browsers add
  `button.onclick = () => dialog.showModal()`. Esc closes it, and `<form method="dialog">` puts the value of the button in `dialog.returnValue`.

## Menus, steps, sliders, progress, files

```html
<nav class="dnr-nav" aria-label="Main">
  <a href="/plants" aria-current="page">Plants</a>
  <a href="/water">Watering</a>
</nav>

<ol class="dnr-steps" role="list">
  <li><h3>Pick a plant</h3><p>Basil is easy.</p></li>
  <li aria-current="step"><h3>Pick a pot</h3></li>
  <li><h3>Water it</h3></li>
</ol>

<div class="dnr-field">
  <label for="light">Light</label>
  <input class="dnr-range" type="range" id="light" min="0" max="10">
</div>

<progress class="dnr-progress" value="3" max="5" aria-label="Plants watered">3 of 5</progress>

<label class="dnr-btn dnr-file">Add a photo<input type="file" accept="image/*"></label>
```

- `dnr-nav` goes on `<nav>`, with links or a `<ul>` of links straight inside, or on the `<ul>`. It wraps on a phone instead of scrolling. It also styles buttons with `role="tab"` and
  `aria-selected`; the script that switches the panels is in [Recipes](#recipes).
- `dnr-steps` without `aria-current` is a plain numbered list, for "how it works". The numbers are those of the `<ol>`, `start` included.
  `role="list"` is for Safari, which forgets that a list without bullets is a list. A check mark alone does not tell everyone that a step is done, a word does.
- `dnr-range` shows no value: put it in the text next to the label, or in an `<output>` that [a script](#recipes) fills.
- A `<progress>` without `value` keeps the moving bar of the browser, in the accent color. `data-dnr-tone="ok"` and the other tones color a bar.
- `dnr-file` does not show the name of the picked file, that takes [a script](#recipes). Without one use `<input type="file" class="dnr-input">`, the browser shows the name there.

## Numbers, facts, limits, drop-down menus, hidden text

```html
<nav class="dnr-stats" aria-label="Plants by state">
  <a href="/plants" aria-current="page"><b>124</b> all</a>
  <a href="/plants?dry" data-dnr-tone="danger"><b>7</b> dry</a>
</nav>
<dl class="dnr-stats">
  <div><dt>Water this month</dt><dd>12.5 l</dd></div>
</dl>

<dl class="dnr-facts">
  <dt>Place</dt><dd>Kitchen windowsill</dd>
  <dt>Light</dt><dd>South</dd>
</dl>

<label for="tank">Water in use: 70 of 100 l</label>
<meter class="dnr-meter" id="tank" max="100" low="60" high="85" optimum="0" value="70">70 of 100 l</meter>

<button type="button" class="dnr-btn" popovertarget="basil">Basil <span class="dnr-hidden">actions</span></button>
<div class="dnr-menu" id="basil" popover>
  <button type="button">Water now</button>
  <a href="/plants/basil/edit">Edit</a>
</div>

<body>
  <a class="dnr-btn dnr-btn--accent dnr-hidden" href="#main">Skip to content</a>
  …
  <main id="main">
```

- `dnr-stats` goes on a `<dl>`, a list or a `<nav>`. The number is a `<b>`, a `<strong>` or a `<dd>`, before or after its label. The chosen
  link has `aria-current`.
- `dnr-facts` takes `<dt>` and `<dd>` straight inside, without a `<div>` around each pair. One name may have several `<dd>`.
- `<meter>` is for a part of a known limit (space, a budget), `<progress>` for something that goes on. With `optimum` below `low` a meter is
  green up to `low`, amber up to `high` and red above. Say the numbers in the text too, a color alone is not enough.
- `dnr-menu` needs the `popover` attribute and a button with `popovertarget`. The browser opens it, closes it with Esc and a click outside, and
  tells screen readers if it is open. A choice inside does not close it: add `popovertarget="basil" popovertargetaction="hide"` to the
  button, and for a link to a place on the same page call `hidePopover()` in a script. It hangs under its button in Chrome 133, Safari 26 and
  Firefox 147; older browsers show it in the middle of the screen.
- Do not set `display` on a `dnr-menu`, a closed one would show. Use `.dnr-menu:popover-open { display: … }`.
- `dnr-hidden` on a link that is not a "skip" link still shows it when it gets the focus, so nobody lands on something invisible.

## Recipes

The library has no JavaScript and the package none of these scripts. A few things take a line or more; copy what you need, it is also
in one file, [`app/recipes.js`](app/recipes.js), and works on the [demo](https://ui.doner.cloud/#recipes).

### Tabs

Links to parts of the page. The script makes tabs of them, with arrows, Home and End; without it the links work and every part shows.

```html
<nav class="dnr-nav" data-tabs aria-label="Basil">
  <a href="#care">Care</a>
  <a href="#pot">Pot</a>
</nav>
<section id="care"><p>Water it twice a week.</p></section>
<section id="pot"><p>Clay, with a hole at the bottom.</p></section>
```

```js
// Tabs: links to parts of the page in <nav class="dnr-nav" data-tabs>. Without this script the links work and every part shows.
for (const list of document.querySelectorAll("[data-tabs]")) {
  const tabs = [...list.querySelectorAll('a[href^="#"]')];
  const panelOf = (tab) => document.getElementById(tab.hash.slice(1));
  const choose = (chosen) => {
    for (const tab of tabs) {
      tab.setAttribute("aria-selected", tab === chosen);
      tab.tabIndex = tab === chosen ? 0 : -1;
      panelOf(tab).hidden = tab !== chosen;
    }
  };
  const inAddress = () => tabs.find((tab) => tab.hash === location.hash);

  list.setAttribute("role", "tablist");
  for (const tab of tabs) {
    const panel = panelOf(tab);
    tab.id ||= `${panel.id}-tab`;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
  }
  choose(inAddress() ?? tabs[0]);

  list.addEventListener("click", (event) => {
    const tab = event.target.closest("a");
    if (!tabs.includes(tab) || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    choose(tab);
  });
  list.addEventListener("keydown", (event) => {
    const at = tabs.indexOf(event.target);
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: -1, " ": at }[event.key];
    if (at < 0 || to === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const tab = tabs.at(to % tabs.length);
    choose(tab);
    tab.focus();
  });
  // a link elsewhere on the page that leads to a hidden part
  addEventListener("hashchange", () => inAddress() && choose(inAddress()));
}
```

### The name of the picked file

```html
<label class="dnr-btn dnr-file">Add a photo<input type="file" aria-describedby="photo-name"></label>
<span id="photo-name" role="status">No file picked</span>
```

```js
// File button: the names of the picked files, in the element that aria-describedby of the input points to
document.addEventListener("change", ({ target }) => {
  if (!target.matches(".dnr-file input[aria-describedby]")) return;
  const names = [...target.files].map((file) => file.name).join(", ");
  document.getElementById(target.getAttribute("aria-describedby")).textContent = names || "No file picked";
});
```

### The value of a slider

A screen reader says the value of the slider itself, so `aria-live="off"` keeps it from saying it twice.

```html
<label for="light">Light in hours</label> <output for="light" aria-live="off">6</output>
<input class="dnr-range" type="range" id="light" max="12" value="6">
```

```js
// Slider: its value, in the <output> with its id in "for"; also the value that the browser brings back after a reload
const showValue = (range) => {
  for (const output of document.querySelectorAll("output")) if (output.htmlFor.contains(range.id)) output.value = range.value;
};
document.addEventListener("input", ({ target }) => target.matches(".dnr-range[id]") && showValue(target));
addEventListener("pageshow", () => document.querySelectorAll(".dnr-range[id]").forEach(showValue));
```

### A menu that closes after a choice

No script: the browser closes it and the focus goes back to the button that opened it. A click handler of your own on the same button still runs.

```html
<button type="button" class="dnr-btn" popovertarget="basil">Basil</button>
<div class="dnr-menu" id="basil" popover>
  <button type="button" popovertarget="basil" popovertargetaction="hide">Water now</button>
</div>
```

### Angular

The classes work as they are. For a form field that sets `aria-invalid`, ids and the message by itself, copy
[one file](https://github.com/adahyto/doner-tiles-packages/tree/main/docs/angular-field): reactive forms, `ngModel` and Signal Forms, Angular 21 and 22.

## On paper

```js
import "doner-tiles-ui";
import "doner-tiles-ui/print.css";
```

Without a bundler: `<link rel="stylesheet" href="https://ui.doner.cloud/styles/components/print.css">` after the other files. It works only when the
page is printed or saved as a PDF:

- dark text on white in every theme, also when the page is dark on the screen; shadows and frosted glass are gone, tiles get a thin border,
- `dnr-btn`, `dnr-nav`, `dnr-menu` and `dnr-tile-actions` are not printed. To keep one: `@media print { .my-link { display: inline-flex } }`,
- a tile, an alert or a table row goes to the next page in one piece if it fits there, and a wide table is not cut at its scroll box,
- bars, sliders, steps and chosen chips keep their colors, which browsers otherwise leave out to save ink.

A closed `dnr-details` is printed closed. Colors that your page sets itself should use `light-dark()`: a color for dark screens only stays as it is.

## Accessibility

Contrast, focus and target size are at the levels of WCAG 2.2 AAA in all seven themes, light and dark. `visual/aaa.spec.js` draws every component in
Chromium, Firefox and WebKit and measures the pixels, so a change that falls below these numbers does not pass.

| WCAG 2.2 | Level | What you get |
| --- | --- | --- |
| 1.4.6 Contrast | AAA | Text at least 7:1, also hints, placeholders, badges and errors |
| 2.4.13 Focus appearance | AAA | A ring as big as a line of 2px, 3:1 against what was there |
| 2.5.5 Target size | AAA | 44px with `--dnr-control-height`, at least 24px high without it (AA) |
| 2.1.3 Keyboard | AAA | Native HTML elements, so everything works without a mouse |
| 2.3.3 Animation | AAA | Nothing moves when the system asks for less motion |
| 1.4.11 Non-text contrast | AA | Edges of fields, sliders and bars at least 3:1 |
| 1.4.10 Reflow | AA | Fits a screen of 320px |

The high contrast mode of the system (`forced-colors`) works too. For controls of 44px:

```css
:root { --dnr-control-height: 44px; --dnr-control-height-small: 44px }
```

WCAG is about whole pages, so no stylesheet makes a page conform. What stays yours: labels, alternative texts, headings, the order of the focus, the
words, and your own colors, 7:1 for AAA. Links in your text have the color of the browser; `p a { color: inherit }` gives them that of the text.

Not checked yet: screen readers, high contrast mode on a real Windows, Safari on a real iPhone. Found a barrier? [Write an issue](https://github.com/adahyto/doner_tiles_ui/issues).

## Themes and dark mode

| Theme | Look |
| --- | --- |
| `neuromorphism` | soft extruded surfaces, the page has the tile color |
| `neobrutalism` | hard borders and offset shadows in the accent color |
| `material` | flat cards with soft elevation |
| `glassmorphism` | frosted translucent tiles over a gradient page |
| `minimal` | hairline borders, no shadows |
| `retro` | windows of the nineties: gray raised panels, buttons that go in when pressed, sunken fields |
| `sketch` | drawn by hand: uneven pen lines on squared paper, chalk on a blackboard in the dark scheme |

The first theme of a build applies to the whole page. Any other theme in the file can be set on `<html>` or on any element:

```html
<html data-dnr-theme="neobrutalism">
<section data-dnr-theme="material">…</section>
```

Dark mode follows the system. Force a scheme with `data-dnr-scheme` on `<html>` or on a part of the page:

```html
<html data-dnr-scheme="dark">   <!-- or "light" -->
<section data-dnr-scheme="dark"><div class="dnr-tile">…</div></section>
```

The schemes are the CSS property `color-scheme` and nothing else, so a switch can work without JavaScript:

```css
/* <input type="checkbox" id="dark"> */
:root:has(#dark:checked) { color-scheme: dark; }
```

For the page background use `var(--dnr-page)` with `background`, not `background-color` – it is a gradient in
glassmorphism (frosted glass needs something colorful behind it) and in sketch (squared paper), and neuromorphism only looks right when the page
has the tile color:

```css
body { min-height: 100vh; background: var(--dnr-page); color: var(--dnr-text); } /* min-height: a gradient would repeat under short pages */
```

### Your own colors

Set the variables on the same element as the theme, both schemes at once:

```css
:root {
  --dnr-accent: light-dark(#a83a1c, #f08a63);
  --dnr-accent-contrast: light-dark(#ffffff, #1c1f2b);
}
```

[doner.cloud](https://doner.cloud) is `neuromorphism` in its own colors; the demo shows the seven variables it sets.
`neuromorphism` is one color with a darker and a lighter shadow, so change them together: `--dnr-page` and
`--dnr-surface` (the same color), `--dnr-shade`, `--dnr-glint`.

### Sizes and the chosen color

These are not set by any theme. Without them everything is as it was:

| Variable | Used for | Without it |
| --- | --- | --- |
| `--dnr-control-height` | smallest height of `dnr-btn`, `dnr-input`, `dnr-chip`, `dnr-check` (as room above and below its text), `dnr-segment`, `dnr-nav`, `dnr-crumbs`, `dnr-menu` and `dnr-range`; also the smallest width of those that may be as narrow as one letter | as big as the text needs |
| `--dnr-control-height-small` | the same for `dnr-btn--small` | as big as the text needs |
| `--dnr-btn-padding`, `--dnr-btn-weight` | padding and font weight of `dnr-btn` (the small button has its own padding) | `15px 25px`, the weight of the text around |
| `--dnr-field-radius` | corners of `dnr-input` | those of the button, at most `1.4em` |
| `--dnr-chosen`, `--dnr-chosen-contrast` | background and text of a chosen `dnr-chip` or `dnr-segment` | text and background swapped |

For a page used with fingers, with choices in the accent color:

```css
:root {
  --dnr-control-height: 44px;
  --dnr-control-height-small: 44px;
  --dnr-btn-padding: 8px 18px; /* the default is already taller than 44px */
  --dnr-chosen: var(--dnr-accent);
  --dnr-chosen-contrast: var(--dnr-accent-contrast);
}
```

### Rules of your page win

The library sits in a layer and any rule outside of layers beats it, also a very general one: with
`a { color: inherit }` on the page the text of `<a class="dnr-btn dnr-btn--accent">` takes the color of the page. Put such rules in a
layer before the library:

```css
@layer reset, doner;
@layer reset { a { color: inherit; } }
```

## Button hover

Pick how buttons react to the pointer with `data-dnr-hover` on `<html>`, on a container or on a single button
(the button's own attribute wins):

```html
<html data-dnr-hover="lift">
<button class="dnr-btn" data-dnr-hover="glow">…</button>
```

| Value | Effect |
| --- | --- |
| `shadow` | the theme's hover shadow (default) |
| `lift` | rises by 3px with the theme's hover shadow |
| `press` | sinks in: inner shadow, scaled to 96% |
| `glow` | soft halo in the accent color |
| `ring` | accent ring around the button |
| `fill` | the accent sweeps in from the left; the accent button inverts |
| `none` | no change |

Without the attribute buttons use `hover` from [your build's config](#build-your-own-css) (`shadow` in the ready files).

Each value only sets five variables on the button, so you can also write your own:
`--dnr-btn-hover-shadow`, `--dnr-btn-hover-transform`, `--dnr-btn-hover-filter`, `--dnr-btn-hover-fill`
(`0%`–`100%`, width of the `--dnr-btn-fill-color` sweep) and `--dnr-btn-hover-color` (`initial` keeps the text color). With `prefers-reduced-motion` buttons do not move.

## Variables

Override any of them on `:root` or on the element with `data-dnr-theme`:

| Variable | Used for |
| --- | --- |
| `--dnr-accent`, `--dnr-accent-contrast` | accent button background and its text |
| `--dnr-surface`, `--dnr-text` | tile background and text |
| `--dnr-page` | suggested page background (not used by the components) |
| `--dnr-space` | tile padding and spacing |
| `--dnr-radius`, `--dnr-img-radius`, `--dnr-btn-radius` | corner radius of tile, image, button |
| `--dnr-tile-border`, `--dnr-tile-shadow` | tile border and shadow |
| `--dnr-tile-backdrop` | `backdrop-filter` of the tile (frosted glass), `none` in most themes |
| `--dnr-btn-bg`, `--dnr-btn-border`, `--dnr-btn-shadow`, `--dnr-btn-shadow-hover`, `--dnr-btn-filter-hover` | button |
| `--dnr-btn-accent-border`, `--dnr-btn-accent-shadow-hover` | accent button |
| `--dnr-focus-ring` | keyboard focus outline |

The base works these out from the ones above. A theme or a page may set them too:

| Variable | Used for |
| --- | --- |
| `--dnr-muted`, `--dnr-line` | quiet text (hints, placeholders), hairlines |
| `--dnr-well`, `--dnr-well-border`, `--dnr-well-shadow` | what you type into: background, border, shadow |
| `--dnr-menu-shadow` | shadow of `dnr-menu`, that of the tile unless set |
| `--dnr-small-radius`, `--dnr-panel-radius` | corners of small parts (badge, progress bar, slider, field) and of panels (menu, dialog, alert, stats); by default those of the button and the tile, up to a limit |
| `--dnr-btn-shadow-active` | shadow of a pressed button, by default that of `:hover` |
| `--dnr-ok`, `--dnr-warn`, `--dnr-danger` | state colors |
| `--dnr-tone`, `--dnr-tint` | the color picked with `data-dnr-tone` and its pale background |

## For tools: manifest.json

`doner-tiles-ui/manifest.json` describes the package for editors, checkers and AI assistants. Pages do not need it, and it is in no CSS file.

```js
import manifest from "doner-tiles-ui/manifest.json" with { type: "json" };
manifest.components.find((component) => component.name === "field").classes;
```

| Key | What it has |
| --- | --- |
| `schema` | the number of the format, `1`. It grows when something is renamed, removed or changes its meaning; new keys do not change it |
| `version` | the version of the package |
| `attributes` | `data-dnr-theme`, `-scheme`, `-tone` and `-hover` with their values; `open` marks one that takes other values too |
| `variables` | every variable, its `group` (`theme`, `base`, `option`, `hover`) and what it is for |
| `themes` | every theme, its file and the values of its variables |
| `base`, `components` | the files in the order they should have on a page, after a theme. `needsBase`: it needs `base.css`; `needs`: other components it is made of; `extra`: it is not in `doner-tiles.css` |

A component has `examples` of HTML, `notes`, `childAttributes` (of the elements inside) and `classes`. A class has `on` (the elements it goes on; any
without it), `attributes` and `requires`, a list of rules with a `level`, `error` or `warning`:

| Rule | Meaning |
| --- | --- |
| `attribute` | the element has the attribute `name`, with this `value` if there is one |
| `accessible-name` | a screen reader has a name to read: a label, a text or `aria-label` |
| `class` | the element has the class `name` too |
| `inside` | the element is somewhere inside `selector` |
| `child` | `selector` is a direct child of the element |

## Build your own CSS

The quickest way is [on the demo](https://ui.doner.cloud/#build). The generator below makes the same file and also takes your own themes and components.

Requires Node.js 18.17+, no dependencies.

1. Edit `app/config.json`:

   ```json
   {
     "themes": ["neobrutalism", "material"],
     "components": ["tile", "tile/header", "tile/image", "tile/actions", "button", "button/accent", "badge"],
     "hover": "lift",
     "colors": {
       "accent": "#122446",
       "accentContrast": "#ffffff",
       "dark": { "accent": "#ffd23f", "accentContrast": "#111111" }
     }
   }
   ```

   - `themes` – files from `app/src/themes/`, the first one is the default,
   - `components` – folders from `app/src/components/`; `base` joins by itself when one of them needs it,
   - `hover` (optional) – the default [button hover](#button-hover) (`shadow` when left out);
     `data-dnr-hover` on the page still overrides it,
   - `colors` (optional) – `accent`, `accentContrast`, `surface`, `text`; `colors.dark` for the dark scheme.
     Colors below WCAG AA contrast (4.5:1) print a warning.
2. Run:

   ```sh
   cd app
   npm run start
   ```

3. The minified file is written to `app/_dist/doner-tiles.css`.

### Adding a theme

Create `app/src/themes/<name>.css` with one block that sets every variable from the table, `light-dark()` where the
schemes differ:

```css
[data-dnr-theme="<name>"] { --dnr-accent: light-dark(#122446, #a6bfff); … }
```

`light-dark()` takes only colors. For a shadow of another size in the dark scheme list both and make one of them
`transparent`: `0 1px 2px light-dark(#0003, transparent), 0 1px 3px light-dark(transparent, #0009)`. The variables of
the base are optional. `npm test` checks that the theme defines every variable the components use.

### Adding a component

Create `app/src/components/<name>/index.css`. A component

- reads only variables of the themes and of the base, so no theme has to change,
- works without JavaScript, on the native HTML element when there is one,
- has at most 450 B after gzip and AAA contrast (7:1) and a clear focus in every theme (all tested: add it to `visual/aaa.html`),
- has an `about.json` next to its CSS: what its classes are for, where they go and an example. It goes to [`manifest.json`](#for-tools-manifestjson).

## Migrating from 2.x

- Browsers: Chrome 123, Safari 17.5, Firefox 120 (spring 2024) or newer. If you need older ones, stay on 2.6.
- Classes, file names, `data-dnr-*` attributes and variables are the same.
- JavaScript that reads a color: `getPropertyValue("--dnr-accent")` gives `light-dark(…, …)`. Read a resolved one from
  an element that uses it: `getComputedStyle(element).color`.
- Your own overrides for the dark scheme keep working; `light-dark()` makes them one line.
- Your own themes: join the two blocks into one `[data-dnr-theme="<name>"]` block, see
  [Adding a theme](#adding-a-theme). The generator stops at the old format.

## Migrating from 1.x

- Variables are prefixed: `--accent-color` → `--dnr-accent`, `--accent-color--contrast` → `--dnr-accent-contrast`,
  theme variables (`--shadow--std`, `--border-radius--std`, …) are replaced by the ones in the table.
- `config.json`: `"theme": "x"` → `"themes": ["x"]`; the output is `_dist/doner-tiles.css`.
- Themes are single files of variables (`src/themes/<name>.css`) instead of folders with component overrides.
- Switch themes at runtime with `data-dnr-theme` instead of swapping the stylesheet.

## Development

```sh
cd app
npm run build:styles   # rebuild styles/ (every component, every theme, theme colors) and manifest.json
npm test               # checks that styles/ is up to date, themes are complete and the generator works
```

Visual tests compare screenshots of every theme (light, dark, both forced), every button hover and the small
components with `visual/snapshots/`, and check the contrast of the small components as the browser draws them. Fonts and rendering differ between systems, so run them in the Playwright image that CI uses:

```sh
docker run --rm -v "$PWD":/repo -w /repo/visual -u "$(id -u):$(id -g)" -e HOME=/tmp \
  mcr.microsoft.com/playwright:v1.63.0-noble sh -c "npm ci && npx playwright test"
```

After an intended change of the look, add `--update-snapshots` to `npx playwright test` and commit the new images.
The link preview image of the demo (`app/img/og.jpg`) is made in the same image with `node og.js` instead of `npx playwright test`.
When CI fails, the `visual-report` artifact shows the expected, actual and diff images.
