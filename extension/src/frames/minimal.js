import { createCanvas, loadImage, canvasToDataUrl, drawBackground } from './shared/canvas.js';
import { cardDimensions, roundRect } from './shared/geometry.js';
import { drawShadow } from './shared/shadow.js';

export async function renderMinimal(dataUrl, opts = {}) {
  const img = await loadImage(dataUrl);
  const imgW = img.width;
  const imgH = img.height;

  const s = Math.max(1, Number(opts.scale) || 1);
  const bg = opts.background || 'aurora';
  const quality = Number(opts.quality) || 95;
  const format = opts.format || 'webp';
  const paddingVal = Math.round((Number(opts.padding) || 40) * s);
  const radius = Math.round(12 * s);

  const dims = cardDimensions(imgW, imgH, 0, paddingVal);
  const { cardWidth, cardHeight, canvasWidth, canvasHeight, padding } = dims;

  const canvas = createCanvas(canvasWidth, canvasHeight);
  const ctx = canvas.getContext('2d');

  // Backdrop
  drawBackground(ctx, canvasWidth, canvasHeight, bg, s);

  // Soft shadow
  drawShadow(ctx, {
    x: padding,
    y: padding,
    width: cardWidth,
    height: cardHeight,
    radius,
    blur: Math.round(24 * s),
    opacity: 0.35,
    offsetY: Math.round(8 * s)
  });

  // Rounded image clip
  ctx.save();
  roundRect(ctx, padding, padding, cardWidth, cardHeight, radius);
  ctx.clip();
  ctx.drawImage(img, padding, padding, cardWidth, cardHeight);
  ctx.restore();

  return await canvasToDataUrl(canvas, format, quality / 100);
}
