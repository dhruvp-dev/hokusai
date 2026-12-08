import sharp from 'sharp';
import { getFrameRenderer } from '../../frames/index.js';
import Screenshot from '../../models/Screenshot.js';

/**
 * Applies browser frames to raw screenshots and converts them to final WebP.
 * 
 * @param {Screenshot[]} screenshots - Array of raw Screenshot instances (.png)
 * @param {Object} config - Config object containing frame properties
 * @param {Object} outputManager - OutputManager instance
 * @returns {Promise<Screenshot[]>} Final processed Screenshots (.webp)
 */
export async function applyFrames(screenshots, config, outputManager) {
  const results = [];
  const quality = config.screenshot?.quality ?? 95;
  const defaultScale = config.screenshot?.scale ?? 2;

  for (const shot of screenshots) {
    const finalPath = shot.path.replace('-raw.png', '.webp');
    const scale = shot.scale ?? defaultScale;

    // 1. If viewport is 'full' or framing is disabled or no frame renderer is found
    const frameRenderer = getFrameRenderer(shot.viewport);

    if (shot.viewport === 'full' || !config.frame?.enabled || !frameRenderer) {
      // Just convert raw PNG to final WebP with specified quality and smart subsampling
      await sharp(shot.path)
        .webp({ quality, smartSubsample: true })
        .toFile(finalPath);

      // Clean up the raw PNG
      await outputManager.cleanup(shot.path);

      results.push(
        new Screenshot({
          viewport: shot.viewport,
          width: shot.width,
          height: shot.height,
          scale,
          path: finalPath,
          framed: false,
          url: shot.url,
        })
      );
      continue;
    }

    // 2. Render frame (reads raw PNG, composites frame, writes final WebP)
    await frameRenderer.render({
      inputPath: shot.path,
      outputPath: finalPath,
      width: shot.width,
      height: shot.height,
      scale,
      url: shot.url,
      config: { ...config.frame, quality },
    });

    // Clean up the raw PNG
    await outputManager.cleanup(shot.path);

    results.push(
      new Screenshot({
        viewport: shot.viewport,
        width: shot.width,
        height: shot.height,
        scale,
        path: finalPath,
        framed: true,
        url: shot.url,
      })
    );
  }

  return results;
}
