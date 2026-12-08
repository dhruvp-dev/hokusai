import { composeFramedCard, escapeXml } from './compose.js';

export default class ArcFrame {
  /**
   * Renders a browser frame around the screenshot and saves it.
   * @param {Object} params
   * @param {string} params.inputPath - path to raw screenshot
   * @param {string} params.outputPath - path to save framed screenshot
   * @param {number} params.width - logical width of viewport
   * @param {number} params.height - logical height of viewport
   * @param {number} [params.scale=1] - HiDPI scale factor
   * @param {string} [params.url] - display URL in address bar
   * @param {Object} params.config - frame configuration
   */
  async render({ inputPath, outputPath, width, scale = 1, url, config }) {
    const baseTitleBarHeight = config.titleBarHeight ?? 44;
    const urlText = escapeXml(url || 'localhost:8700');

    await composeFramedCard({
      inputPath,
      outputPath,
      logicalWidth: width,
      scale,
      baseTitleBarHeight,
      baseCornerRadius: 12,
      cardBg: '#1e1e22',
      shadowOffset: 8,
      shadowBlur: 20,
      shadowOpacity: 0.35,
      config,
      buildHeaderSvg: ({ cardWidth, titleBarHeight, scale: s }) => {
        const chromeBg = '#1e1e22';
        const urlBg = '#2a2a2e';
        const urlWidth = Math.min(cardWidth * 0.4, 400 * s);
        const urlHeight = Math.round(26 * s);
        const urlX = (cardWidth - urlWidth) / 2;
        const urlY = (titleBarHeight - urlHeight) / 2;
        const urlRadius = Math.round(6 * s);
        const dotR = 6 * s;
        const dotY = titleBarHeight / 2;
        const fontSize = Math.round(12 * s);

        return Buffer.from(`
          <svg xmlns="http://www.w3.org/2000/svg" width="${cardWidth}" height="${titleBarHeight}">
            <rect width="${cardWidth}" height="${titleBarHeight}" fill="${chromeBg}" />
            <circle cx="${20 * s}" cy="${dotY}" r="${dotR}" fill="#ff5f56" />
            <circle cx="${40 * s}" cy="${dotY}" r="${dotR}" fill="#ffbd2e" />
            <circle cx="${60 * s}" cy="${dotY}" r="${dotR}" fill="#27c93f" />
            <rect x="${urlX}" y="${urlY}" width="${urlWidth}" height="${urlHeight}" rx="${urlRadius}" ry="${urlRadius}" fill="${urlBg}" />
            <text x="${cardWidth / 2}" y="${dotY + 4 * s}" font-family="system-ui, -apple-system, sans-serif" font-size="${fontSize}" fill="#8e8e93" text-anchor="middle">${urlText}</text>
          </svg>
        `);
      },
    });
  }
}
