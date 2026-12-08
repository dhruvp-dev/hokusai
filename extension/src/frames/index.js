import { renderArc } from './arc.js';
import { renderFirefox } from './firefox.js';
import { renderMinimal } from './minimal.js';
import { renderMobile } from './mobile.js';
import { createCanvas, loadImage, canvasToDataUrl } from './shared/canvas.js';

export async function applyFrame(captureInput, style = 'arc', opts = {}) {
  // If captureInput is stitched fullpage strips, assemble canvas first
  let dataUrl = captureInput;
  let detectedScale = opts.scale;
  if (typeof captureInput === 'object' && captureInput.isStitched) {
    const assembled = await assembleStrips(captureInput, style, opts);
    dataUrl = assembled.dataUrl;
    if (!detectedScale) detectedScale = assembled.scale;
  }

  const frameOpts = detectedScale ? { ...opts, scale: detectedScale } : opts;

  if (style === 'none') return dataUrl;
  if (frameOpts.device === 'mobile' || style === 'mobile') {
    return await renderMobile(dataUrl, frameOpts);
  }
  if (style === 'arc')     return await renderArc(dataUrl, frameOpts);
  if (style === 'firefox') return await renderFirefox(dataUrl, frameOpts);
  if (style === 'minimal') return await renderMinimal(dataUrl, frameOpts);
  return dataUrl;
}

async function assembleStrips(stitched, style, opts) {
  const { width, height, strips } = stitched;
  if (!strips || strips.length === 0) {
    return { dataUrl: '', scale: 1 };
  }

  const firstImg = await loadImage(strips[0].dataUrl);
  const scale = width > 0 ? firstImg.width / width : 1;
  const physWidth = Math.round(width * scale);
  const physHeight = Math.round(height * scale);

  const canvas = createCanvas(physWidth, physHeight);
  const ctx = canvas.getContext('2d');

  ctx.drawImage(firstImg, 0, Math.round(strips[0].y * scale));
  for (let i = 1; i < strips.length; i++) {
    const img = await loadImage(strips[i].dataUrl);
    ctx.drawImage(img, 0, Math.round(strips[i].y * scale));
  }

  // Use lossless PNG before framing to avoid double lossy WebP compression
  const format = style === 'none' ? (opts.format || 'webp') : 'png';
  const quality = (opts.quality || 95) / 100;
  const dataUrl = await canvasToDataUrl(canvas, format, quality);
  return { dataUrl, scale };
}
