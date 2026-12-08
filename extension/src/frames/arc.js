import { createCanvas, loadImage, canvasToDataUrl, drawBackground } from './shared/canvas.js';
import { cardDimensions, roundRect } from './shared/geometry.js';
import { drawShadow } from './shared/shadow.js';
import { drawText } from './shared/text.js';

export async function renderArc(dataUrl, opts = {}) {
  const img = await loadImage(dataUrl);
  const imgW = img.width;
  const imgH = img.height;

  const s = Math.max(1, Number(opts.scale) || 1);
  const bg = opts.background || 'aurora';
  const quality = Number(opts.quality) || 95;
  const format = opts.format || 'webp';
  const paddingVal = Math.round((Number(opts.padding) || 40) * s);
  const titleBarH = Math.round(44 * s);
  const radius = Math.round(12 * s);

  const dims = cardDimensions(imgW, imgH, titleBarH, paddingVal);
  const { cardWidth, cardHeight, canvasWidth, canvasHeight, titleBarHeight, padding } = dims;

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
    radius,
    blur: Math.round(24 * s),
    opacity: 0.4,
    offsetY: Math.round(10 * s)
  });

  // 3. Card Base & Clip
  ctx.save();
  roundRect(ctx, padding, padding, cardWidth, cardHeight, radius);
  ctx.clip();

  // Chrome Background
  ctx.fillStyle = '#1e1e22';
  ctx.fillRect(padding, padding, cardWidth, titleBarHeight);

  // Traffic lights
  const cy = padding + titleBarHeight / 2;
  const dotR = 6 * s;
  ctx.fillStyle = '#ff5f56'; ctx.beginPath(); ctx.arc(padding + 20 * s, cy, dotR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffbd2e'; ctx.beginPath(); ctx.arc(padding + 40 * s, cy, dotR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#27c93f'; ctx.beginPath(); ctx.arc(padding + 60 * s, cy, dotR, 0, Math.PI * 2); ctx.fill();

  // URL Bar
  const urlWidth = Math.min(cardWidth * 0.4, 400 * s);
  const urlHeight = Math.round(26 * s);
  const urlX = padding + (cardWidth - urlWidth) / 2;
  const urlY = padding + (titleBarHeight - urlHeight) / 2;

  ctx.fillStyle = '#2a2a2e';
  roundRect(ctx, urlX, urlY, urlWidth, urlHeight, Math.round(6 * s));
  ctx.fill();

  drawText(ctx, opts.url || 'localhost', {
    x: padding + cardWidth / 2,
    y: cy,
    size: Math.round(11 * s),
    color: '#8e8e93',
    align: 'center'
  });

  // Draw screenshot image
  ctx.drawImage(img, padding, padding + titleBarHeight, cardWidth, imgH);
  ctx.restore();

  return await canvasToDataUrl(canvas, format, quality / 100);
}
