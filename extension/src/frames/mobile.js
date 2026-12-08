import { createCanvas, loadImage, canvasToDataUrl, drawBackground } from './shared/canvas.js';
import { cardDimensions, roundRect } from './shared/geometry.js';
import { drawShadow } from './shared/shadow.js';

export async function renderMobile(dataUrl, opts = {}) {
  const img = await loadImage(dataUrl);
  const imgW = img.width;
  const imgH = img.height;

  const s = Math.max(1, Number(opts.scale) || 1);
  const bg = opts.background || 'aurora';
  const quality = Number(opts.quality) || 95;
  const format = opts.format || 'webp';
  const paddingVal = Math.round((Number(opts.padding) || 40) * s);

  const titleBarH = Math.round(44 * s);
  const cornerRadius = Math.round(32 * s);
  const dims = cardDimensions(imgW, imgH, titleBarH, paddingVal);
  const { cardWidth, cardHeight, canvasWidth, canvasHeight, padding } = dims;

  const canvas = createCanvas(canvasWidth, canvasHeight);
  const ctx = canvas.getContext('2d');

  // 1. Fill backdrop canvas
  drawBackground(ctx, canvasWidth, canvasHeight, bg, s);

  // 2. Drop Shadow
  drawShadow(ctx, {
    x: padding,
    y: padding,
    width: cardWidth,
    height: cardHeight,
    radius: cornerRadius,
    blur: Math.round(24 * s),
    opacity: 0.4,
    offsetY: Math.round(10 * s)
  });

  // 3. Card Base & Clip
  ctx.save();
  roundRect(ctx, padding, padding, cardWidth, cardHeight, cornerRadius);
  ctx.clip();

  // Phone background
  ctx.fillStyle = '#000000';
  ctx.fillRect(padding, padding, cardWidth, cardHeight);

  // Status Bar elements
  const cy = padding + titleBarH / 2;

  // Time (9:41)
  ctx.font = `600 ${Math.round(13 * s)}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('9:41', padding + 28 * s, cy);

  // Dynamic Island / Notch in center
  const notchWidth = Math.min(110 * s, cardWidth * 0.32);
  const notchHeight = Math.round(24 * s);
  const notchX = padding + (cardWidth - notchWidth) / 2;
  const notchY = padding + (titleBarH - notchHeight) / 2;
  ctx.fillStyle = '#1c1c1e';
  roundRect(ctx, notchX, notchY, notchWidth, notchHeight, Math.round(12 * s));
  ctx.fill();

  // Status Icons (Signal, Wifi, Battery) on right
  const rightStart = padding + cardWidth - 28 * s;

  // Battery
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2 * s;
  roundRect(ctx, rightStart - 20 * s, cy - 5 * s, 20 * s, 10 * s, 2.5 * s);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, rightStart - 18 * s, cy - 3 * s, 13 * s, 6 * s, 1.5 * s);
  ctx.fill();
  roundRect(ctx, rightStart + 1 * s, cy - 2 * s, 1.5 * s, 4 * s, 0.5 * s);
  ctx.fill();

  // Wifi
  ctx.beginPath();
  ctx.arc(rightStart - 32 * s, cy, 3.5 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rightStart - 32 * s, cy, 1.2 * s, 0, Math.PI * 2);
  ctx.fill();

  // Signal bars
  ctx.fillRect(rightStart - 54 * s, cy + 1 * s, 2.5 * s, 6 * s);
  ctx.fillRect(rightStart - 49 * s, cy - 2 * s, 2.5 * s, 9 * s);
  ctx.fillRect(rightStart - 44 * s, cy - 5 * s, 2.5 * s, 12 * s);

  // Draw screenshot image below status bar
  ctx.drawImage(img, padding, padding + titleBarH, cardWidth, imgH);
  ctx.restore();

  return await canvasToDataUrl(canvas, format, quality / 100);
}
