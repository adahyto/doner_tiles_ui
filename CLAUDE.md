# doner-tiles-ui

CSS library (npm `doner-tiles-ui`, MIT) and its demo, https://ui.doner.cloud. This repository is public: no private
data, server addresses or keys in it. Code, comments, README and CHANGELOG are in English.

## Where things are

- `app/src/themes/<name>.css` – a theme: variables only, one block, `light-dark()` where the schemes differ.
- `app/src/components/base/` – what the small components share, worked out from the theme.
- `app/src/components/<name>/index.css` – a component; subfolders are its parts and go into the same single file.
- `app/doner.js` – the generator, `app/build-styles.js` – builds `styles/`, which is committed. Never edit `styles/` by hand.
- `app/build-manifest.js` – builds `manifest.json` (committed, in the npm package) from the CSS, `src/components/<name>/about.json` and `src/variables.json`.
- `app/css.js` – what the generator and the demo share, without imports of Node; `composeCss` makes one file of the single ones.
- `index.html`, `app/index.css`, `app/demo.js`, `app/builder.js` ("Build your own set") – the demo. `app/recipes.js` – scripts for
  people to copy (README, "Recipes"), not in the npm package: each block works alone, the same text is in the README and on the demo (a test compares). `visual/` – screenshot and contrast tests.

## Commands

```sh
cd app && npm run build:styles && npm test
```

Screenshots only in the Playwright image that CI uses (command in README, "Development"). `visual/node_modules` is
not committed.

## Rules

- A new component: useful in at least two projects, native HTML, no JavaScript, at most 450 B after gzip, and no new
  variable in the themes. It reads the variables of the themes and the base; if several components need something
  new, it goes to the base with a default.
- Classes, variables and file names are public API: add, do not rename or remove outside a major version.
- Every change of `styles/` has a version in `package.json`, `app/package.json` and `CHANGELOG.md` (a test compares them).
- `manifest.json` is public API too. Never edit it by hand; adding keys is fine, renaming, removing or a new meaning needs a new `MANIFEST_SCHEMA`.
- Light and dark come only from `color-scheme`: no `prefers-color-scheme` and no second block in themes or components.
- Text 7:1, a focus with the area of a 2px line, targets of 44px with the option: `visual/aaa.spec.js` measures them on pixels in three
  browsers. A new component or state goes to `visual/aaa.html`. The demo keeps the same numbers: `visual/a11y-demo.spec.js` (axe with the AAA
  rules, contrast, 44px, nothing with the focus under the header). What the page says about accessibility is only what these tests measure.
- Take one screenshot of the whole page before positions of text are read: the first one makes Chromium change the system font of the code.

## Traps

- `Canvas` in the dark scheme is `#121212` in Chrome, `#1c1b22` in Firefox and `#1e1e1e` in Safari: a color that passes in one may fail in another.
- A dotted or dashed ring covers about half of its line: 3px of dots is less than the 2px WCAG 2.4.13 asks for.
- A system color as text (`Canvas`) is not replaced in high contrast mode, but the background under it is: the text disappears. Use a pair of
  system colors with `forced-color-adjust: none`; without it Chrome paints the page behind the text.
- Text on a translucent tile (glassmorphism) has the page behind it: badges, alerts and fields have an opaque
  background mixed with `Canvas`, a tint mixed with `transparent` fails AA there.
- Zero lengths used in `min()`/`calc()` need a unit (`0px`), a bare `0` makes the whole declaration invalid.
- `light-dark()` takes only colors; for other differences list both versions and make one `transparent`.
- A page rule outside of layers beats the library (`a { color: inherit }` hides the text of a link button); README has the fix.
- Theme variables that read others (`--dnr-focus-ring`) are resolved where the theme is set, so change
  `--dnr-accent` on `:root` or on the element with `data-dnr-theme`, not deeper.
- Everything has the same specificity inside `@layer doner`, so the order in a file matters: `button-hover.css` goes
  after `button.css`.
- The demo has two columns: "how to use it" on the left, components and accessibility on the right. A new section goes to the shorter one;
  `visual/demo-columns.spec.js` fails when one is over 15 % shorter. On a phone the left column comes first.
- The demo has a strict CSP: no inline scripts or `style` attributes, no requests to other sites.
- Screenshots of the old fixture (`visual/fixture.html`) must not change when a component is added; new components go
  to a fixture of their own, to `visual/controls.html`, `visual/content.html`, `visual/lists.html`, `visual/parts.html`, `visual/data.html` or `visual/print.html`.
- High contrast mode (`forced-colors`) drops background pictures of form fields, so the select arrow is inside
  `@media (forced-colors: none)`.
- The same goes for sliders and progress bars: `dnr-range` and `dnr-progress` draw their own only inside that query.
- Optional variables (`--dnr-control-height` and so on, README "Sizes and the chosen color") have no default in themes
  or the base: a component reads them as `var(--x, what it was)`, so nothing changes until a page sets them. The one
  exception: the base sets `--dnr-chosen` and `--dnr-chosen-contrast` in high contrast mode.
- Safari does not lay out a grid item with a `min-height` again when the page gets wider or narrower (a phone is turned). So
  `dnr-check` gets its height from padding. Buttons and chips of many lines straight in a grid still have it: `align-self: start` helps.
- The whole file has a limit of 5300 B after gzip and is close to it. Measure with the Node of the CI (22): another zlib gives another
  size (Node 20 of Debian shows about 9 B less).
- `print` is an extra (`EXTRA_COMPONENTS` in `app/doner.js`): a file of its own, always last, not in the files with everything, so it does not count for their limit.
- In `print` only `color-scheme` is `!important`: an important rule of a layer beats the page, so nobody could change it back.
- A new component also needs a chip and a sample in "Build your own set" (`index.html`); tests check the chips, the samples, the version in
  `data-version` and that the builder makes the same CSS as the generator.
- `app/builder.js` is a module and fetches files, so it does nothing from `file://`: tests open the demo with `visual/demo.js`, which has the CSP of the real page.
- A new theme has to differ in shape in every component, not only in the tile or in colors: put screenshots of all themes next to each
  other in grayscale, it has to be easy to tell apart (`poster` and `pricetag` were not and left in 4.0.0). The menu opens over a tile of the same
  color, so a theme without a tile border needs a `--dnr-menu-shadow` that shows its edge.
- `dnr-menu` has no `display`: it would show a closed popover. A page that needs one sets it on `:popover-open`.
- `justify-self: anchor-center` in `dnr-menu` looks needless in new browsers; Chrome before 144 and Firefox 147 need it, or the menu goes off the
  screen (crbug.com/438334710). The Playwright of the tests has newer ones, so no test fails without it.
- `dnr-hidden` is `position: absolute`, so browsers put a space before its text in the name of a button: no comma at its start.
- Chrome lays the bar of a `<meter>` in the middle row of three: `grid-row: 1/4` makes it as tall as the meter.
- No `overflow-wrap: anywhere` on buttons and badges: in a table it squeezes them to a few letters a line, and
  `break-word` does nothing inside a flex box.
- Muted text and thin lines on a glassmorphism tile: measure them there, the page behind has very bright spots.
- `dnr-check` and `dnr-empty` hold sentences with links: no `flex` or `grid` there, it cuts a sentence into columns.
- The demo has a table with the size of every component file; a test compares it with the files.
- The demo (ui.doner.cloud) is updated with every change of the library: new themes and components appear there in the same PR.
  Pictures of the demo are in `app/img/` (deployed, not in the npm package).
- `robots.txt`, `sitemap.xml`, `llms.txt` and the head of `index.html` are the demo's SEO; `app/test/demo.test.js` checks them. A new theme
  or class also goes to `llms.txt`, and `app/img/og.jpg` is rendered again with `visual/og.js`. `lastmod` changes with `index.html`.
- JSON-LD in `index.html` is a data block, so the CSP allows it; a script that runs has to be a file.
