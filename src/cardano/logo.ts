/** Recolour the official Cardano mark to white while keeping its alpha mask. */
export function whitenCardanoMark(logo: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = logo.naturalWidth;
  canvas.height = logo.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.drawImage(logo, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

export function cardanoMarkSize(logo: CanvasImageSource): { width: number; height: number } {
  if (logo instanceof HTMLImageElement) {
    return { width: logo.naturalWidth, height: logo.naturalHeight };
  }
  if (logo instanceof HTMLCanvasElement) {
    return { width: logo.width, height: logo.height };
  }
  return { width: 0, height: 0 };
}
