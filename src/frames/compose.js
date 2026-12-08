import sharp from 'sharp';
import path from 'path';
import { ensureDir } from '../utils/files.js';
import { createBackgroundCanvas } from './background.js';

/**
 * Escapes special XML characters for safe SVG text interpolation.
 * @param {string} str
 * @returns {string}
 */
export function escapeXml(str) {
  return String(str).replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

/**
 * Composites a header SVG + screenshot into a rounded card with drop shadow and background.
 * Automatically scales all metrics to match HiDPI raw screenshot dimensions.
 *
 * @param {Object} params
 * @param {string} params.inputPath
 * @param {string} params.outputPath
 * @param {number} params.logicalWidth
 * @param {number} [params.scale=1]
 * @param {number} params.baseTitleBarHeight
 * @param {number} params.baseCornerRadius
 * @param {string} params.cardBg
 * @param {number} params.shadowOffset
 * @param {number} params.shadowBlur
 * @param {number} params.shadowOpacity
 * @param {Object} params.config
 * @param {(dims: { cardWidth: number, titleBarHeight: number, scale: number }) => Buffer} params.buildHeaderSvg
 */
export async function composeFramedCard({
  inputPath,
  outputPath,
  logicalWidth,
  scale = 1,
  baseTitleBarHeight,
  baseCornerRadius,
  cardBg,
  shadowOffset,
  shadowBlur,
  shadowOpacity,
  config,
  buildHeaderSvg,
}) {
  const meta = await sharp(inputPath).metadata();
  const cardWidth = meta.width;
  const shotHeight = meta.height;
  const effectiveScale = logicalWidth > 0 ? cardWidth / logicalWidth : scale;

  const padding = Math.round((config.padding ?? 40) * effectiveScale);
  const titleBarHeight = Math.round(baseTitleBarHeight * effectiveScale);
  const cornerRadius = Math.round(baseCornerRadius * effectiveScale);
  const cardHeight = shotHeight + titleBarHeight;
  const canvasWidth = cardWidth + padding * 2;
  const canvasHeight = cardHeight + padding * 2;

  const headerSvg = buildHeaderSvg({ cardWidth, titleBarHeight, scale: effectiveScale });

  const maskSvg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${cardWidth}" height="${cardHeight}">` +
      `<rect x="0" y="0" width="${cardWidth}" height="${cardHeight}" rx="${cornerRadius}" ry="${cornerRadius}" fill="#000" />` +
    `</svg>`
  );

  const cardBase = await sharp({
    create: {
      width: cardWidth,
      height: cardHeight,
      channels: 4,
      background: cardBg,
    },
  })
    .composite([
      { input: headerSvg, top: 0, left: 0 },
      { input: inputPath, top: titleBarHeight, left: 0 },
      { input: maskSvg, blend: 'dest-in', top: 0, left: 0 },
    ])
    .png()
    .toBuffer();

  const scaledOffset = Math.round(shadowOffset * effectiveScale);
  const scaledBlur = Math.max(1, Math.round(shadowBlur * effectiveScale));
  const shadowSvg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasWidth}" height="${canvasHeight}">` +
      `<rect x="${padding}" y="${padding + scaledOffset}" width="${cardWidth}" height="${cardHeight}" rx="${cornerRadius}" ry="${cornerRadius}" fill="rgba(0,0,0,${shadowOpacity})" />` +
    `</svg>`
  );

  const blurredShadow = await sharp({
    create: {
      width: canvasWidth,
      height: canvasHeight,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: shadowSvg, top: 0, left: 0 }])
    .blur(scaledBlur)
    .png()
    .toBuffer();

  await ensureDir(path.dirname(outputPath));

  const bgValue = config.background ?? 'aurora';
  const canvasSource = await createBackgroundCanvas(bgValue, canvasWidth, canvasHeight, effectiveScale);

  await canvasSource
    .composite([
      { input: blurredShadow, top: 0, left: 0 },
      { input: cardBase, top: padding, left: padding },
    ])
    .webp({ quality: config.quality ?? 95, smartSubsample: true })
    .toFile(outputPath);
}
