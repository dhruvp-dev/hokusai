/**
 * Waits for network idle, font loading, image loading, and a short buffer
 * to ensure page contents are stable before screenshot.
 * 
 * Includes 5-second timeouts for fonts and images to remain resilient to
 * broken assets or lazy-loaded assets.
 * 
 * @param {import('playwright').Page} page
 * @param {number} [bufferMs=300] - safety buffer duration
 * @param {number} [delayMs=0] - additional user-defined wait duration in ms
 * @returns {Promise<void>}
 */
export async function waitUntilStable(page, bufferMs = 300, delayMs = 0) {
  // 1. Wait for network connections to drop to 0 (default timeout 30s is fine, or set to 10s)
  try {
    await page.waitForLoadState('networkidle', { timeout: 10000 });
  } catch (err) {
    // Proceed even if network doesn't completely quiet down (e.g. infinite polling/websockets)
  }

  // 2. Wait for web fonts to load (max 5s)
  try {
    await page.waitForFunction(() => document.fonts.ready, null, { timeout: 5000 });
  } catch (err) {
    // Proceed if fonts take too long
  }

  // 3a. Scroll through the page slowly so lazy-loaded images (loading="lazy")
  // start fetching and scroll-reveal sections (opacity 0 until intersecting)
  // become visible. Then return to the top for a clean full-page capture.
  try {
    await page.evaluate(async () => {
      const step = Math.max(Math.floor(window.innerHeight / 2), 300);
      const deadline = Date.now() + 15000;
      const max = document.documentElement.scrollHeight;
      for (let y = 0; y < max && Date.now() < deadline; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 250));
      }
      window.scrollTo(0, 0);
    });
    // Give lazy fetches and reveal transitions time to finish after the scroll.
    await page.waitForTimeout(1000);
  } catch (err) {
    // Scrolling is best-effort; continue if the page blocks it
  }

  // 3b. Let newly triggered lazy network requests settle after scroll
  try {
    await page.waitForLoadState('networkidle', { timeout: 3000 });
  } catch (err) {
    // Best-effort
  }

  // 3c. Wait for all image tags to load and decode completely (max 5s)
  try {
    await page.waitForFunction(() => {
      const images = Array.from(document.images);
      return images.every((img) => img.complete);
    }, null, { timeout: 5000 });

    await page.evaluate(async () => {
      const decoders = Array.from(document.images)
        .filter((img) => img.complete && img.naturalWidth > 0 && typeof img.decode === 'function')
        .map((img) => img.decode().catch(() => {}));
      await Promise.race([
        Promise.all(decoders),
        new Promise((r) => setTimeout(r, 3000)),
      ]);
    });
  } catch (err) {
    // Proceed if images take too long (e.g. lazy loaded or slow external images)
  }

  // 4. Wait for active CSS and Web Animations to complete/settle (max 3s)
  try {
    await page.waitForFunction(() => {
      if (!document.getAnimations) return true;
      const animations = document.getAnimations();
      return animations.every((anim) => anim.playState === 'finished' || anim.playState === 'paused');
    }, null, { timeout: 3000 });
  } catch (err) {
    // Proceed if animations don't settle within timeout
  }

  // 5. User-configured delay if specified
  if (delayMs > 0) {
    await page.waitForTimeout(delayMs);
  }

  // 6. Final safety timeout
  await page.waitForTimeout(bufferMs);
}
