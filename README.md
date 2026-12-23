# Doner Tiles UI

## Composable tiles css library generator

Lightweight CSS library designed to help you build esthetic tile-based interfaces effortlessly.
Check out the repo and add your themes to match your project or build tiles CSS excluding some components.

Tiles, buttons, badges, form fields and alerts in six themes, each with a light and a dark scheme. No JavaScript.
Take one stylesheet with everything, or only the [files of the components you use](#only-what-you-use).

[![The same tile in the five themes, light above and dark below: glassmorphism, neuromorphism, neobrutalism, material, minimal](https://raw.githubusercontent.com/adahyto/doner_tiles_ui/main/docs/themes.png)](https://ui.doner.cloud/)

Demo, with a theme picker and a generator for your own build: https://ui.doner.cloud/

## Install

```html
<link rel="stylesheet" href="https://ui.doner.cloud/styles/doner-tiles.css">
```

This address always serves the latest version. For a fixed version use `npm i doner-tiles-ui` and `import "doner-tiles-ui";` (all themes) / `import "doner-tiles-ui/styles/material-doner-tiles.css";` in a bundler.

## Quick start

Use one of the ready-made files from `styles/`:

- `doner-tiles.css` – all themes, `glassmorphism` is the default (give the page `background: var(--dnr-page)`, see below),
- `<theme>-doner-tiles.css` – a single theme: `glassmorphism`, `neuromorphism`, `neobrutalism`, `material`, `minimal`, `pricetag`.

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

Without a bundler link the same files from `https://ui.doner.cloud/styles/themes/` and `https://ui.doner.cloud/styles/components/`.

| File | Classes |
| --- | --- |
| `base.css` | no classes; shared by `badge`, `alert` and `field` (not needed for `tile` and `button`) |
| `tile.css` | `dnr-tile`, `dnr-tile-img`, `dnr-tile-header`, `dnr-tile-content`, `dnr-tile-actions` |
| `button.css` | `dnr-btn`, `dnr-btn--accent`, `dnr-btn--small` |
| `button-hover.css` | the [`data-dnr-hover`](#button-hover) values; goes after `button.css` |
| `badge.css` | `dnr-badge` |
| `alert.css` | `dnr-alert` |
| `field.css` | `dnr-field`, `dnr-field-hint`, `dnr-input` |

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

<button class="dnr-btn dnr-btn--small">Edit</button>
```

- `data-dnr-tone` is `accent`, `ok`, `warn` or `danger`; without it a component takes the text color. Elements inside
  inherit the tone. Say the state in words too, a color alone is not enough.
- `dnr-input` works on `<input>`, `<select>` and `<textarea>`. The red edge comes with `aria-invalid="true"`, and by
  itself (`:user-invalid`) after someone leaves a field that the browser finds invalid.
- An alert that appears after the page has loaded needs `role="status"`, or `role="alert"` when it is urgent, to be
  read out by screen readers.

## Themes and dark mode

| Theme | Look |
| --- | --- |
| `neuromorphism` | soft extruded surfaces, the page has the tile color |
| `neobrutalism` | hard borders and offset shadows in the accent color |
| `material` | flat cards with soft elevation |
| `glassmorphism` | frosted translucent tiles over a gradient page |
| `minimal` | hairline borders, no shadows |
| `pricetag` | a shop shelf label: white tiles on a grey-green shelf, petrol accent ([urlhub.cloud](https://urlhub.cloud) uses it) |

The first theme of a build applies to the whole page. Any other theme in the file can be set on `<html>` or on any element:

```html
<html data-dnr-theme="neobrutalism">
<section data-dnr-theme="material">…</section>
```

Dark mode follows the system. Force a scheme with `data-dnr-scheme` on `<html>`:

```html
<html data-dnr-scheme="dark">   <!-- or "light" -->
```

For the page background use `var(--dnr-page)` with `background`, not `background-color` – it is a gradient in
glassmorphism (frosted glass needs something colorful behind it), and neuromorphism only looks right when the page
has the tile color:

```css
body { min-height: 100vh; background: var(--dnr-page); color: var(--dnr-text); } /* min-height: a gradient would repeat under short pages */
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
| `--dnr-ok`, `--dnr-warn`, `--dnr-danger` | state colors |
| `--dnr-tone`, `--dnr-tint` | the color picked with `data-dnr-tone` and its pale background |

## Build your own CSS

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

Create `app/src/themes/<name>.css` with two blocks of variables – every variable from the table in the light block,
only the overrides in the dark one:

```css
[data-dnr-scheme="light"] { color-scheme: light; --dnr-accent: …; … }
[data-dnr-scheme="dark"]  { color-scheme: dark; --dnr-accent: …; }
```

The generator turns them into the right selectors. The variables of the base are optional. `npm test` checks that the theme defines every variable.

### Adding a component

Create `app/src/components/<name>/index.css`. A component

- reads only variables of the themes and of the base, so no theme has to change,
- works without JavaScript, on the native HTML element when there is one,
- has at most 350 B after gzip and AA contrast in every theme (both are tested).

## Migrating from 1.x

- Variables are prefixed: `--accent-color` → `--dnr-accent`, `--accent-color--contrast` → `--dnr-accent-contrast`,
  theme variables (`--shadow--std`, `--border-radius--std`, …) are replaced by the ones in the table.
- `config.json`: `"theme": "x"` → `"themes": ["x"]`; the output is `_dist/doner-tiles.css`.
- Themes are single files of variables (`src/themes/<name>.css`) instead of folders with component overrides.
- Switch themes at runtime with `data-dnr-theme` instead of swapping the stylesheet.

## Development

```sh
cd app
npm run build:styles   # rebuild styles/ (every component, every theme, theme colors)
npm test               # checks that styles/ is up to date, themes are complete and the generator works
```

Visual tests compare screenshots of every theme (light, dark, both forced), every button hover and the small
components with `visual/snapshots/`, and check the contrast of the small components as the browser draws them. Fonts and rendering differ between systems, so run them in the Playwright image that CI uses:

```sh
docker run --rm -v "$PWD":/repo -w /repo/visual -u "$(id -u):$(id -g)" -e HOME=/tmp \
  mcr.microsoft.com/playwright:v1.63.0-noble sh -c "npm ci && npx playwright test"
```

After an intended change of the look, add `--update-snapshots` to `npx playwright test` and commit the new images.
When CI fails, the `visual-report` artifact shows the expected, actual and diff images.
