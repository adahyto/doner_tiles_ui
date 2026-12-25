// The contrast of text as it is on the screen: the color of the text against the pixels behind it.
// text and everything drawn with its color goes away, the background stays
const HIDE_TEXT = "*, *::before, *::placeholder { color: transparent !important; -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; }";
// on pixels of the size of those of a phone, the dots of a ring have clear edges
export const SCALE = 2;

export const shot = async (page, clip) => (await page.screenshot({ ...(clip ? { clip } : { fullPage: true }), animations: "disabled" })).toString("base64");

// functions for the pixels, inside the page
export const addPixels = (page) =>
  page.evaluate(() => {
    const linear = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    window.luminance = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    window.contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    window.pixels = async (png) => {
      const image = Object.assign(new Image(), { src: `data:image/png;base64,${png}` });
      await image.decode();
      const context = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }).getContext("2d", { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      return (rect = [0, 0, image.width, image.height]) => context.getImageData(...rect).data;
    };
  });

// [text, contrast with the worst color behind it, contrast it needs] of every text in the element
export async function texts(page, root, behind, scale = SCALE) {
  const list = await page.evaluate((selector) => {
    const parse = (color) => {
      const srgb = color.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)$/);
      if (srgb) return [srgb[1] * 255, srgb[2] * 255, srgb[3] * 255, Number(srgb[4] ?? 1)];
      const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number);
      return [r, g, b, a];
    };
    // on what the text is: something opaque, or a translucent button or tile
    const surface = (element) => {
      for (let e = element; e; e = e.parentElement) {
        if (e.matches(".dnr-menu, .dnr-dialog, .nav, .footer") || parse(getComputedStyle(e).backgroundColor)[3] === 1) return "opaque";
        if (parse(getComputedStyle(e).backgroundColor)[3] > 0 && e.matches(".dnr-btn, .dnr-segment")) return "button";
        if (e.matches(".dnr-tile")) return "tile";
      }
      return "opaque";
    };
    const found = [];
    const add = (element, text, color, { x, y, width, height }, on = surface(element)) => {
      const { fontSize, fontWeight } = getComputedStyle(element);
      const large = parseFloat(fontSize) >= 24 || (parseFloat(fontSize) >= 18.66 && fontWeight >= 700);
      if (width > 1 && height > 1) found.push({ text, color: parse(color), on, needed: large ? 4.5 : 7, rect: [x + scrollX, y + scrollY, width, height] });
    };
    const top = document.querySelector(selector);
    for (const element of top.querySelectorAll("*")) {
      if (element.closest(".dnr-menu, .dnr-dialog, body") !== top.closest(".dnr-menu, .dnr-dialog, body") || element.matches("option")) continue;
      // inside a closed <details>, clipped or scrolled away, or off: WCAG asks nothing of a disabled control
      if (!element.checkVisibility() || element.closest(".dnr-hidden, .code--long, :disabled")) continue;
      const { color } = getComputedStyle(element);
      if (element.matches(".dnr-input")) {
        const { x, y, width, height } = element.getBoundingClientRect();
        const shown = element.placeholder ? getComputedStyle(element, "::placeholder").color : color;
        add(element, element.id, shown, { x: x + 14, y: y + 12, width: width - 60, height: height - 24 });
        continue;
      }
      if (element.matches(".dnr-steps > *")) {
        const { x, y } = element.getBoundingClientRect();
        add(element, `number of ${element.textContent}`, getComputedStyle(element, "::before").color, { x: x + 8, y: y + 8, width: 14, height: 14 }, "opaque");
      }
      for (const node of element.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE || !node.data.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        add(element, node.data.trim(), color, range.getBoundingClientRect());
      }
    }
    return found;
  }, root);
  const hidden = await page.addStyleTag({ content: HIDE_TEXT });
  const png = await shot(page);
  await hidden.evaluate((style) => style.remove());
  return page.evaluate(
    async ([image, items, others, scale]) => {
      const read = await pixels(image);
      return items.map(({ text, color: [r, g, b, alpha], on, needed, rect }) => {
        const data = read(rect.map((v) => Math.round(v * scale)));
        const colors = new Set(others[on]);
        for (let i = 0; i < data.length; i += 4) colors.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
        let worst = 21;
        for (const packed of colors) {
          const back = [packed >> 16, (packed >> 8) & 255, packed & 255];
          const front = [r, g, b].map((c, i) => Math.round(c * alpha + back[i] * (1 - alpha)));
          worst = Math.min(worst, contrast(luminance(front), luminance(back)));
        }
        return [text, worst, needed];
      });
    },
    [png, list, behind, scale],
  );
}
