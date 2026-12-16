/**
 * Night / Midnight brand mark for the selective-disclosure reveal.
 *
 * Official asset: Project Library `media/night-official-logo.png`
 * (black ring + three stacked squares on white). Copied into the repo as
 * `public/night-logo.png`. Swapping `MIDNIGHT_LOGO_SRC` updates the canvas reveal.
 *
 * For the dark Night District UI, `prepareNightLogoForDarkUi` keeps geometry
 * exact while remapping black ink → teal and white → transparent.
 */
export const MIDNIGHT_LOGO_SRC = "/night-logo.png";

/** Brand accent used when adapting the official black mark for dark UI. */
export const MIDNIGHT_LOGO_DARK_INK = {
  r: 0,
  g: 201,
  b: 167,
} as const;

/**
 * Remap official logo pixels in place: dark ink → teal, light background → alpha 0.
 * Geometry (which pixels are ink) is preserved exactly.
 */
export function remapNightLogoPixels(data: Uint8ClampedArray): void {
  const { r: tr, g: tg, b: tb } = MIDNIGHT_LOGO_DARK_INK;
  for (let i = 0; i < data.length; i += 4) {
    const luminance = (data[i] + data[i + 1] + data[i + 2]) / 3;
    if (luminance < 140) {
      // Soft anti-alias: darker → fuller teal ink.
      const strength = Math.min(1, Math.max(0, (140 - luminance) / 140));
      data[i] = tr;
      data[i + 1] = tg;
      data[i + 2] = tb;
      data[i + 3] = Math.round(255 * strength);
    } else {
      data[i + 3] = 0;
    }
  }
}

/**
 * Draw the official PNG into an offscreen canvas and adapt it for dark UI.
 * Returns null if the 2D context is unavailable.
 */
export function prepareNightLogoForDarkUi(
  source: CanvasImageSource & { width?: number; naturalWidth?: number; height?: number; naturalHeight?: number },
): HTMLCanvasElement | null {
  const width =
    ("naturalWidth" in source && source.naturalWidth) ||
    ("width" in source && typeof source.width === "number" && source.width) ||
    256;
  const height =
    ("naturalHeight" in source && source.naturalHeight) ||
    ("height" in source && typeof source.height === "number" && source.height) ||
    width;

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  remapNightLogoPixels(imageData.data);
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}
