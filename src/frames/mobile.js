import { composeFramedCard } from './compose.js';

export default class MobileFrame {
  /**
   * Renders a mobile phone shell frame around the screenshot and saves it.
   * @param {Object} params
   * @param {string} params.inputPath - path to raw screenshot
   * @param {string} params.outputPath - path to save framed screenshot
   * @param {number} params.width - logical width of viewport (390)
   * @param {number} params.height - logical height of viewport (844)
   * @param {number} [params.scale=1] - HiDPI scale factor
   * @param {Object} params.config - frame configuration
   */
  async render({ inputPath, outputPath, width, scale = 1, config }) {
    await composeFramedCard({
      inputPath,
      outputPath,
      logicalWidth: width,
      scale,
      baseTitleBarHeight: 40,
      baseCornerRadius: 32,
      cardBg: '#000000',
      shadowOffset: 10,
      shadowBlur: 24,
      shadowOpacity: 0.4,
      config,
      buildHeaderSvg: ({ cardWidth, titleBarHeight, scale: s }) => {
        const phoneBg = '#000000';
        const notchW = 110 * s;
        const notchH = 26 * s;
        const notchR = 13 * s;

        return Buffer.from(`
          <svg xmlns="http://www.w3.org/2000/svg" width="${cardWidth}" height="${titleBarHeight}">
            <rect width="${cardWidth}" height="${titleBarHeight}" fill="${phoneBg}" />
            <text x="${32 * s}" y="${25 * s}" font-family="system-ui, -apple-system, sans-serif" font-weight="600" font-size="${Math.round(14 * s)}" fill="#ffffff" text-anchor="start">9:41</text>
            <rect x="${(cardWidth - notchW) / 2}" y="${7 * s}" width="${notchW}" height="${notchH}" rx="${notchR}" ry="${notchR}" fill="#1e1e1e" />
            <rect x="${cardWidth - 80 * s}" y="${17 * s}" width="${3 * s}" height="${8 * s}" rx="${1 * s}" fill="#ffffff" />
            <rect x="${cardWidth - 75 * s}" y="${14 * s}" width="${3 * s}" height="${11 * s}" rx="${1 * s}" fill="#ffffff" />
            <rect x="${cardWidth - 70 * s}" y="${11 * s}" width="${3 * s}" height="${14 * s}" rx="${1 * s}" fill="#ffffff" />
            <circle cx="${cardWidth - 52 * s}" cy="${18 * s}" r="${4 * s}" fill="none" stroke="#ffffff" stroke-width="${2 * s}" />
            <circle cx="${cardWidth - 52 * s}" cy="${18 * s}" r="${1 * s}" fill="#ffffff" />
            <rect x="${cardWidth - 38 * s}" y="${13 * s}" width="${22 * s}" height="${11 * s}" rx="${3 * s}" fill="none" stroke="#ffffff" stroke-width="${1.5 * s}" />
            <rect x="${cardWidth - 36 * s}" y="${15 * s}" width="${15 * s}" height="${7 * s}" rx="${1.5 * s}" fill="#ffffff" />
            <rect x="${cardWidth - 15 * s}" y="${16 * s}" width="${1.5 * s}" height="${5 * s}" rx="${0.5 * s}" fill="#ffffff" />
          </svg>
        `);
      },
    });
  }
}
