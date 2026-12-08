/**
 * Represents a generated screenshot.
 */
export default class Screenshot {
  /**
   * @param {Object} params
   * @param {string} params.viewport - 'desktop' | 'tablet' | 'mobile' | 'full'
   * @param {number} [params.width]
   * @param {number} [params.height]
   * @param {number} [params.scale=1]
   * @param {string} params.path - absolute file path
   * @param {boolean} params.framed - whether the browser frame was applied
   * @param {string} [params.url] - display label for browser frame URL bar
   */
  constructor({ viewport, width, height, scale = 1, path, framed, url }) {
    this.viewport = viewport;
    this.width = width;
    this.height = height;
    this.scale = scale;
    this.path = path;
    this.framed = framed;
    this.url = url;
  }
}
