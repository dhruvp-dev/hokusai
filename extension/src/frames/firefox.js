import { createCanvas, loadImage, canvasToDataUrl, drawBackground } from './shared/canvas.js';
import { cardDimensions, roundRect } from './shared/geometry.js';
import { drawShadow } from './shared/shadow.js';
import { drawText } from './shared/text.js';

export async function renderFirefox(dataUrl, opts = {}) {
  const img = await loadImage(dataUrl);
  const imgW = img.width;
  const imgH = img.height;

  const s = Math.max(1, Number(opts.scale) || 1);
  const bg = opts.background || 'aurora';
  const quality = Number(opts.quality) || 95;
  const format = opts.format || 'webp';
  const paddingVal = Math.round((Number(opts.padding) || 40) * s);
  const titleBarH = Math.round(40 * s);
  const radius = Math.round(8 * s);

  const dims = cardDimensions(imgW, imgH, titleBarH, paddingVal);
  const { cardWidth, cardHeight, canvasWidth, canvasHeight, titleBarHeight, padding } = dims;

  const canvas = createCanvas(canvasWidth, canvasHeight);
  const ctx = canvas.getContext('2d');

  // Backdrop
  drawBackground(ctx, canvasWidth, canvasHeight, bg, s);

  // Shadow
  drawShadow(ctx, {
    x: padding,
    y: padding,
    width: cardWidth,
    height: cardHeight,
    radius,
    blur: Math.round(20 * s),
    opacity: 0.35,
    offsetY: Math.round(6 * s)
  });

  // Card Base
  ctx.save();
  roundRect(ctx, padding, padding, cardWidth, cardHeight, radius);
  ctx.clip();

  // Firefox Quantum Dark Header
  ctx.fillStyle = '#2b2a33';
  ctx.fillRect(padding, padding, cardWidth, titleBarHeight);

  // Nav icons (Back/Forward placeholders)
  const cy = padding + titleBarHeight / 2;
  ctx.fillStyle = '#8f8f9d';
  ctx.font = `${Math.round(12 * s)}px system-ui`;
  ctx.fillText('‹  ›  ↻', padding + 16 * s, cy + 4 * s);

  // Address Bar
  const urlWidth = cardWidth - Math.round(140 * s);
  const urlHeight = Math.round(24 * s);
  const urlX = padding + Math.round(80 * s);
  const urlY = padding + (titleBarHeight - urlHeight) / 2;

  ctx.fillStyle = '#1c1b22';
  roundRect(ctx, urlX, urlY, urlWidth, urlHeight, Math.round(4 * s));
  ctx.fill();

  drawText(ctx, opts.url || 'https://mozilla.org', {
    x: urlX + Math.round(16 * s),
    y: cy,
    size: Math.round(11 * s),
    color: '#fbfbfe',
    align: 'left'
  });

  // Image
  ctx.drawImage(img, padding, padding + titleBarHeight, cardWidth, imgH);
  ctx.restore();

  return await canvasToDataUrl(canvas, format, quality / 100);
}
