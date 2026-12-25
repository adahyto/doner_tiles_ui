# Changelog

## 4.3.0

Text, the focus and, with one option, the size of controls meet the numbers of WCAG 2.2 AAA in every theme, measured in Chrome, Firefox and Safari's
engine. Class names and variables are the same; some colors are a little darker or lighter.

- **Fixed: high contrast mode of the system.** A chosen `dnr-chip` was invisible and a chosen part of `dnr-segment` had no text. They have the
  colors of the system for what is chosen now. `segment` needs `base.css` for that; without it nothing else changes.
- **Fixed: `glassmorphism` in the dark scheme.** Text over the bright spots of the page was hard to read (2.7:1 at worst). The tile is darker.
- **Fixed: the focus of the current link in `dnr-stats`** looked the same as no focus in `minimal`. Its ring stands away from the edge.
- Contrast of 7:1 (1.4.6): the colors of `ok`, `warn` and `danger`, quiet text (`--dnr-muted`), and the accent of `glassmorphism`, `sketch` and dark
  `neuromorphism`. Your own accent stays as you set it.
- Focus (2.4.13): thicker dots in `retro` and dashes in `sketch`, so that what is left between the gaps is enough.
- Controls of 44px (2.5.5): `--dnr-control-height` works for `dnr-crumbs` too and is also the smallest width of short chips, segments, links and small buttons.
  `dnr-nav` is as tall as the option says, not taller by its padding.
- A field with an error has a thick edge at its start, not only another color. High contrast mode shows it too.
- A heading in `dnr-tile-content` has its own line height, not that of the text around it. Hints have lines 1.5 apart.
- README: a section about [accessibility](README.md#accessibility), what is measured and what stays yours.

## 4.2.0

- `dnr-nav` on a `<nav>` with a `<ul>` or `<ol>` of links straight inside looks like the menu it is. Before, the list kept its bullets and stood
  in a column, and the class had to go on the list. Both ways work now.

## 4.1.0

No change in the styles: every file in `styles/` is the same as in 4.0.0.

- **New file `manifest.json`** (`doner-tiles-ui/manifest.json`): what is in the package, for tools such as editors, checkers and AI assistants.
  Every component with its file, classes, the elements they go on, attributes, what they need to be accessible and examples of HTML; every
  theme with its variables. See [For tools](README.md#for-tools-manifestjson) in the README.

## 4.0.0

Two themes are gone and two new ones take their place. If you use neither `poster` nor `pricetag`, nothing changes for you.

- **Removed: `poster` and `pricetag`**, with their files in `styles/`. They differed from the other themes in colors more than in shape.
  To keep one, stay on 3.x or copy its block from `styles/themes/` of the version you use into your own CSS: a theme is only variables.
- **New theme `retro`**: windows of the nineties. Gray raised panels, buttons that go in when pressed, sunken fields.
- **New theme `sketch`**: drawn by hand. Uneven pen lines on squared paper, in the dark scheme chalk on a blackboard. Its page is a
  gradient, so use `background: var(--dnr-page)`, not `background-color`.
- New variables: `--dnr-small-radius` and `--dnr-panel-radius` (corners of small parts and of panels), `--dnr-btn-shadow-active` (a pressed
  button). Unset, everything looks as before.
- `doner-tiles.css` is now a little over 5 kB after gzip.

## 3.6.0

Two themes have a new look, they were too close to `neobrutalism` and `minimal`. If you use one of them, look at your pages after the update;
to keep the old look stay on 3.5. Other themes and all classes are as before.

- `poster`: every tile is a field of one color, yellow in the light scheme and brick in the dark one, without a frame. The accent is
  ink in the light scheme and yellow in the dark one.
- `pricetag`: a yellow strip along the top of a tile and a dashed edge, like a shelf label. Corners are 6px and not 12px, tiles have more
  room inside.
- `--dnr-menu-shadow`: the shadow of `dnr-menu`, the same as that of a tile unless a theme or your page sets another.

## 3.5.0

Nothing that was there has changed, the file with everything is the same as in 3.4.0.

- `print.css`: the page on paper. Dark text on white in every theme, also when the screen is dark, no shadows, no buttons and menus, tiles
  and table rows in one piece, bars and chosen chips with their colors. A file of its own, for pages that get printed: add it after the others.
- [Build your own set](https://ui.doner.cloud/#build) on the demo: pick components, themes and an accent color, see them and the size, and download
  one CSS file. The browser puts it together, nothing is sent. The generator in `app/` stays and makes the same file.

## 3.4.0

New components. Nothing that was there has changed.

- `dnr-stats`: a row of numbers with labels, plain or links, with tones and the chosen one marked.
- `dnr-facts`: a list of names and what they are, in two columns.
- `dnr-meter`: how much of a limit is used, green, amber or red after the `low`, `high` and `optimum` of `<meter>`.
- `dnr-menu`: a list of actions under a button, on the native `popover`: Esc and a click outside close it without JavaScript.
- `dnr-hidden`: text for screen readers only. On a link it shows when the link has the focus, for a "Skip to content".

The files are a little smaller: the generator puts the themes before the components and drops needless characters.

## 3.3.0

New components:

- `dnr-nav`: a menu of pages or sections, the current one underlined.
- `dnr-steps`: numbered steps, side by side when there is room. With `aria-current="step"` the steps before it get a check mark.
- `dnr-range`: a slider in the colors of the theme, the same in every browser.
- `dnr-progress`: a progress bar, with `data-dnr-tone` too.
- `dnr-file`: a button that picks a file.

New variables. None of them is set, so a page looks as before until it sets one:

- `--dnr-control-height`, `--dnr-control-height-small`: the smallest height of buttons, fields, chips and the rest, e.g. `44px` for fingers.
- `--dnr-btn-padding`, `--dnr-btn-weight`: the button. `--dnr-field-radius`: corners of the fields.
- `--dnr-chosen`, `--dnr-chosen-contrast`: the chosen chip or segment, e.g. in the accent color.

Changed:

- A disabled `<button>` gets the pointer, so its `title` shows; before, a click went through it to what is behind. Links with
  `aria-disabled="true"` still cannot be clicked.
- A `<textarea>` with `dnr-input` has a line height of 1.5 and is resized only up and down.
- `<fieldset class="dnr-field">` has no frame of the browser.
- A very long word in a chip breaks instead of making the page wider.

## 3.2.0

New:

- `dnr-check`: a checkbox or a radio with its text beside it, however many lines the text has.
- `dnr-crumbs`: breadcrumbs, a list of links with arrows that screen readers do not read out.
- `dnr-empty`: what stands where a list would be: a sentence, or a heading with a button.

Changed:

- `dnr-input` on a `<select>` has an arrow of its own, the same in every browser, and is as tall as an `<input>`. In high
  contrast mode and on `multiple` or `size` lists nothing changes.
- If your page sets its own `padding` on selects, leave 2.3em on the right for the arrow. If it sets `background`, change
  it to `background-color`, or the arrow goes away.

## 3.1.1

- `dnr-field` and `dnr-input` never get wider than their place: a long option of a `<select>` (Safari), a date in a
  narrow column (Chrome, Firefox) and a long address in a hint no longer make the page scroll sideways.

## 3.1.0

New components, all on native elements and without JavaScript. Nothing that was there has changed.

- `dnr-table`, `dnr-table-num`, `dnr-table-scroll`: a table with quiet lines that scrolls inside its frame on a phone.
- `dnr-details`: a folded section, for questions and answers.
- `dnr-chip`: filters and other choices, any number at once; on a label with an input, a button or a link.
- `dnr-dialog`: a window over the page, filled with the parts of a tile.
- Demo: all four, and the size of every component.

## 3.0.0

Breaking, see "Migrating from 2.x" in the README:

- The themes use `light-dark()`: Chrome 123, Safari 17.5 or Firefox 120. Older browsers lose the colors of the themes.
- Theme sources are one `[data-dnr-theme="<name>"]` block instead of a light and a dark one.
- A color read in JavaScript with `getPropertyValue("--dnr-accent")` is now the text `light-dark(…, …)`.

New:

- `data-dnr-scheme` works on any element, not only on `<html>`, and a page may switch the scheme with the CSS property
  `color-scheme` alone, so a light/dark switch needs no JavaScript.
- Component `dnr-segment`: a few choices in one frame, links or radio buttons.
- Theme `poster`: flat paper and ink, thick lines, square corners. Made for doner.cloud.
- `neuromorphism`: `--dnr-shade` and `--dnr-glint` are its two shadow colors, so the theme can take any surface color.
- Demo: the scheme picker is a `dnr-segment`, `poster` in the theme picker.

The six older themes look the same as in 2.6.0, and `doner-tiles.css` has the seventh theme and a new component at
about the same size.

## 2.6.0

- Small components: `dnr-badge`, `dnr-alert`, `dnr-field` with `dnr-field-hint` and `dnr-input` (input, select,
  textarea), and `dnr-btn--small`. They work in every theme and scheme without a variable of their own in the themes.
- `data-dnr-tone` (`accent`, `ok`, `warn`, `danger`) sets the color of a badge, an alert or a field hint.
- Component `base`: what the small components share (quiet text, lines, field background, state colors), worked out
  from the theme. The generator adds it by itself when a chosen component needs it. State colors use `light-dark()`
  (Chrome 123, Safari 17.5, Firefox 120); older browsers show the text color instead.
- Single files, to link or import only what a page uses: `styles/components/*.css` and `styles/themes/*.css`, in the
  package as `doner-tiles-ui/badge.css` and `doner-tiles-ui/themes/minimal.css`. The hover presets are a file of
  their own, `button-hover.css`.
- `neobrutalism`: the zero radiuses are `0px`, so they work inside `min()` and `calc()`. The look does not change.
- Tiles and buttons look the same as in 2.5.0. `doner-tiles.css` grows by about 0.5 kB after gzip.
- Demo: the small components, description and canonical address for search engines.

## 2.5.0

- Theme `pricetag`: a shop shelf label, white tiles on a grey-green shelf, petrol accent, 12px corners and a
  hairline under the tile instead of a soft shadow; dark mode included. In `doner-tiles.css` and as
  `styles/pricetag-doner-tiles.css`. Made for urlhub.cloud.
- Demo: `pricetag` in the theme picker.

## 2.4.1

- README: a picture of the five themes in light and dark (`docs/themes.png`, not in the package). No change to `styles/`.

## 2.4.0

- `glassmorphism` is the default theme of `doner-tiles.css` and of the generator's `config.json`
  (was `neuromorphism`). Pages that relied on the default without `data-dnr-theme` change their look:
  add `data-dnr-theme="neuromorphism"` to `<html>` to keep it. The page needs `background: var(--dnr-page)`.
- Demo opens with glassmorphism.
- Demo for https://ui.doner.cloud: fonts served with the page, placeholder image drawn locally, script in
  `app/demo.js` (strict CSP, no requests to other sites), footer with the privacy policy; README links there.
- Demo: doner kebab favicon (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`).
- Demo readability: the library tile comes first, code in `<pre>` blocks with a label and a Copy button
  (long lines wrap), near-opaque code background, the single-theme CSS formatted and folded under
  "Only one theme?", larger labels in the header. No change to `styles/`.
- Demo header: a short tagline under the name replaces the sentence above the tiles.

## 2.3.0

- Themes `glassmorphism` (frosted translucent tiles over a gradient page) and `minimal` (hairline borders,
  no shadows), both with dark mode; in `doner-tiles.css` and as `styles/<theme>-doner-tiles.css`.
- Tile variable `--dnr-tile-backdrop` (`backdrop-filter`), `none` in the other themes.
- `--dnr-page` may be a gradient: set it with `background`, not `background-color`.
- Demo: the new themes, the header takes the tile color.

## 2.2.0

- Generator: `"hover"` in `config.json` sets the default button hover (any `data-dnr-hover` value);
  unknown values and a missing `button` component stop the build with an error.
- Hover text color is a fifth variable, `--dnr-btn-hover-color`, so `fill` works as the default too;
  the accent button's text color comes from `--dnr-btn-color`.

## 2.1.0

- Button hover effects: `data-dnr-hover="shadow|lift|press|glow|ring|fill|none"` on `<html>`, a container
  or one button; each sets `--dnr-btn-hover-shadow|transform|filter|fill`, so custom effects need no new CSS.
- Demo: hover picker in the header.

## 2.0.1

- Dark mode in `styles/doner-tiles.css`: with another theme on `<html>`, the default theme's dark variables
  no longer override it (neobrutalism got neuromorphism's soft shadows instead of its hard accent shadow).
- Every theme declares the same variables (neobrutalism: `--dnr-btn-filter-hover: none`), checked by a test.
- Demo: code boxes, labels and the nav border follow the theme in both schemes.

## 2.0.0

Breaking – see "Migrating from 1.x" in the README.

- Themes are files of `--dnr-*` variables; components read only those variables.
- Dark mode for every theme: follows the system, `data-dnr-scheme="dark|light"` on `<html>` forces it.
- Several themes in one file, switched with `data-dnr-theme` on `<html>` or any element (`styles/doner-tiles.css`).
- Tile actions switch to a row through a container query (tile width 480px) instead of the viewport width.
- Spacing and radius scale with the screen (`clamp()`).
- All CSS in `@layer doner`.
- Buttons: keyboard focus ring, `:active`, `:disabled` / `aria-disabled`, `font: inherit`, work as `<a>`;
  transitions respect `prefers-reduced-motion`.
- Tiles: spacing between content elements instead of a margin reset, `box-sizing`, image without the baseline gap,
  actions pinned to the bottom of stretched tiles.
- Generator: `themes` array, `colors.surface`/`text`/`dark`, contrast warnings (WCAG AA), config validation
  with exit code 1, works from any directory, fixed minifier (kept spaces before `:` in selectors).
- npm package `doner-tiles-ui`, MIT license, CI.

## 1.0.0

- Tile and button components with neuromorphism, neobrutalism and material themes.
- Node.js generator building a minified CSS file from `config.json`.
