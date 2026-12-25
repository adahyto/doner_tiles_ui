// the colors of single pixels of the page, as "#rrggbb"
export async function pixels(page, points) {
  const png = (await page.screenshot({ fullPage: true, animations: "disabled" })).toString("base64");
  return page.evaluate(async ([data, list]) => {
    const image = Object.assign(new Image(), { src: `data:image/png;base64,${data}` });
    await image.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    return list.map(([x, y]) => "#" + [...context.getImageData(Math.round(x), Math.round(y), 1, 1).data].slice(0, 3).map((c) => c.toString(16).padStart(2, "0")).join(""));
  }, [png, points]);
}
