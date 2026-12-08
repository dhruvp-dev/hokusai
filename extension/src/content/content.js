browser.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'GET_DIMENSIONS') {
    sendResponse({
      scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      scrollHeight: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio || 1,
    });
    return true;
  }

  if (msg.type === 'WAIT_READY') {
    (async () => {
      try {
        await Promise.race([
          document.fonts.ready,
          new Promise((r) => setTimeout(r, 3000)),
        ]);
      } catch (_) {}
      try {
        const imgs = Array.from(document.images);
        await Promise.race([
          Promise.all(
            imgs.map((img) => {
              if (img.complete) {
                return img.naturalWidth > 0 && typeof img.decode === 'function'
                  ? img.decode().catch(() => {})
                  : Promise.resolve();
              }
              return new Promise((res) => {
                img.addEventListener('load', res, { once: true });
                img.addEventListener('error', res, { once: true });
              });
            })
          ),
          new Promise((r) => setTimeout(r, 3500)),
        ]);
      } catch (_) {}
      sendResponse({ ready: true, devicePixelRatio: window.devicePixelRatio || 1 });
    })();
    return true;
  }

  if (msg.type === 'SCROLL_TO') {
    window.scrollTo(msg.x, msg.y);
    // Double requestAnimationFrame ensures layout has repainted after scrolling
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        sendResponse({ success: true, x: window.scrollX, y: window.scrollY });
      });
    });
    return true;
  }

  if (msg.type === 'GET_META') {
    sendResponse({
      title: document.title || 'Untitled',
      url: location.href,
      favicon: document.querySelector('link[rel~="icon"]')?.href || '',
      devicePixelRatio: window.devicePixelRatio || 1,
    });
    return true;
  }
});
