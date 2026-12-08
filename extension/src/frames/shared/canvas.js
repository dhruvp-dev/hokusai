export function createCanvas(width, height) {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export async function loadImage(dataUrl) {
  if (typeof createImageBitmap !== 'undefined' && typeof fetch !== 'undefined') {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      return await createImageBitmap(blob);
    } catch (e) {
      // Fallback if fetch fails for dataUrl
    }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image element'));
    img.src = dataUrl;
  });
}

export async function canvasToDataUrl(canvas, format = 'webp', quality = 0.95) {
  const mimeType = format === 'png' ? 'image/png' : 'image/webp';
  if (canvas.convertToBlob) {
    const blob = await canvas.convertToBlob({ type: mimeType, quality });
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  }
  return canvas.toDataURL(mimeType, quality);
}

function drawRadialGlow(ctx, width, height, cxPct, cyPct, rPct, rgbaInner, rgbaOuter) {
  const cx = width * cxPct;
  const cy = height * cyPct;
  const r = Math.max(width, height) * rPct;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  grad.addColorStop(0, rgbaInner);
  grad.addColorStop(1, rgbaOuter);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

function drawDotGrid(ctx, width, height, color, spacing = 24, radius = 1.1) {
  ctx.fillStyle = color;
  const offset = spacing / 2;
  for (let y = offset; y < height; y += spacing) {
    for (let x = offset; x < width; x += spacing) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

const DITHER_PALETTE = [
  [93, 133, 196],
  [117, 154, 209],
  [162, 190, 229],
  [248, 250, 252],
];

function hash2d(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2d(ix, iy);
  const b = hash2d(ix + 1, iy);
  const c = hash2d(ix, iy + 1);
  const d = hash2d(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y) {
  return (
    smoothNoise(x, y) * 0.56 +
    smoothNoise(x * 2.03 + 11.7, y * 2.03 + 5.3) * 0.28 +
    smoothNoise(x * 4.11 + 23.1, y * 4.11 + 17.9) * 0.16
  );
}

function drawDitheredSky(ctx, width, height, scale = 1) {
  const cellSize = Math.max(4, Math.round(5 * scale));
  const cols = Math.max(16, Math.ceil(width / cellSize));
  const rows = Math.max(16, Math.ceil(height / cellSize));

  const small = createCanvas(cols, rows);
  const sctx = small.getContext('2d');
  const imgData = sctx.createImageData(cols, rows);
  const buf = imgData.data;

  for (let y = 0; y < rows; y++) {
    const v = y / Math.max(1, rows - 1);
    for (let x = 0; x < cols; x++) {
      const u = x / Math.max(1, cols - 1);
      const cloudNoise = fbm(u * 4.2 + 2.1, v * 3.1 + 0.7);
      const edgeLeft = Math.max(0, 1 - u / 0.28) * Math.max(0, (v - 0.18) / 0.55);
      const edgeRight = Math.max(0, (u - 0.74) / 0.26) * Math.max(0, (v - 0.22) / 0.55);
      const bottomBand = Math.max(0, (v - 0.62) / 0.38);
      const topWisps = Math.exp(-Math.pow((u - 0.54) / 0.18, 2) - Math.pow((v - 0.08) / 0.09, 2)) * 0.42;

      const density = Math.max(0, Math.min(1,
        v * 0.42 +
        cloudNoise * 0.52 +
        edgeLeft * 0.55 +
        edgeRight * 0.50 +
        bottomBand * 0.48 +
        topWisps -
        0.38
      ));

      const threshold = (BAYER_4X4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const microJitter = (hash2d(x + 97, y + 53) - 0.5) * 0.08;
      const scaled = Math.max(0, Math.min(0.999, density + (threshold - 0.5) * 0.42 + microJitter)) * (DITHER_PALETTE.length - 1);
      const [r, g, b] = DITHER_PALETTE[Math.min(DITHER_PALETTE.length - 1, Math.round(scaled))];

      const p = (y * cols + x) * 4;
      buf[p] = r;
      buf[p + 1] = g;
      buf[p + 2] = b;
      buf[p + 3] = 255;
    }
  }

  sctx.putImageData(imgData, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, cols * cellSize, rows * cellSize);
}

export function drawBackground(ctx, width, height, bg = 'aurora', scale = 1) {
  ctx.save();
  const lowerBg = (bg || '').trim().toLowerCase();

  if (lowerBg === 'dotted') {
    drawDitheredSky(ctx, width, height, scale);
  } else if (lowerBg === 'aurora') {
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, width, height);
    drawRadialGlow(ctx, width, height, 0.18, 0.18, 0.58, 'rgba(91, 33, 182, 0.72)', 'rgba(91, 33, 182, 0)');
    drawRadialGlow(ctx, width, height, 0.84, 0.16, 0.54, 'rgba(14, 165, 233, 0.62)', 'rgba(14, 165, 233, 0)');
    drawRadialGlow(ctx, width, height, 0.72, 0.84, 0.56, 'rgba(16, 185, 129, 0.52)', 'rgba(16, 185, 129, 0)');
    drawRadialGlow(ctx, width, height, 0.16, 0.86, 0.52, 'rgba(29, 78, 216, 0.58)', 'rgba(29, 78, 216, 0)');
  } else if (lowerBg === 'mesh') {
    ctx.fillStyle = '#060414';
    ctx.fillRect(0, 0, width, height);
    drawRadialGlow(ctx, width, height, 0.22, 0.26, 0.56, 'rgba(225, 42, 251, 0.62)', 'rgba(225, 42, 251, 0)');
    drawRadialGlow(ctx, width, height, 0.78, 0.22, 0.55, 'rgba(0, 166, 244, 0.64)', 'rgba(0, 166, 244, 0)');
    drawRadialGlow(ctx, width, height, 0.26, 0.78, 0.54, 'rgba(0, 212, 146, 0.52)', 'rgba(0, 212, 146, 0)');
    drawRadialGlow(ctx, width, height, 0.80, 0.74, 0.54, 'rgba(255, 185, 0, 0.48)', 'rgba(255, 185, 0, 0)');
  } else if (lowerBg === 'studio') {
    ctx.fillStyle = '#0b0d13';
    ctx.fillRect(0, 0, width, height);
    drawRadialGlow(ctx, width, height, 0.50, 0.0, 0.72, 'rgba(99, 102, 241, 0.34)', 'rgba(99, 102, 241, 0)');
    drawRadialGlow(ctx, width, height, 0.85, 0.90, 0.55, 'rgba(14, 165, 233, 0.22)', 'rgba(14, 165, 233, 0)');
    drawRadialGlow(ctx, width, height, 0.15, 0.85, 0.50, 'rgba(139, 92, 246, 0.18)', 'rgba(139, 92, 246, 0)');
    drawDotGrid(ctx, width, height, 'rgba(255, 255, 255, 0.08)', Math.max(8, Math.round(24 * scale)), Math.max(0.75, 1.1 * scale));
  } else if (lowerBg === 'arctic') {
    ctx.fillStyle = '#05050a';
    ctx.fillRect(0, 0, width, height);
    drawRadialGlow(ctx, width, height, 0.16, 0.22, 0.58, 'rgba(37, 99, 235, 0.65)', 'rgba(37, 99, 235, 0)');
    drawRadialGlow(ctx, width, height, 0.84, 0.26, 0.55, 'rgba(45, 212, 191, 0.52)', 'rgba(45, 212, 191, 0)');
    drawRadialGlow(ctx, width, height, 0.52, 0.84, 0.60, 'rgba(124, 58, 237, 0.56)', 'rgba(124, 58, 237, 0)');
  } else if (lowerBg === 'cream') {
    ctx.fillStyle = '#f5f0e8';
    ctx.fillRect(0, 0, width, height);
    drawRadialGlow(ctx, width, height, 0.18, 0.18, 0.62, 'rgba(253, 230, 138, 0.72)', 'rgba(253, 230, 138, 0)');
    drawRadialGlow(ctx, width, height, 0.84, 0.28, 0.58, 'rgba(253, 186, 116, 0.55)', 'rgba(253, 186, 116, 0)');
    drawRadialGlow(ctx, width, height, 0.54, 0.88, 0.64, 'rgba(221, 214, 254, 0.52)', 'rgba(221, 214, 254, 0)');
    drawDotGrid(ctx, width, height, 'rgba(15, 23, 42, 0.055)', Math.max(8, Math.round(24 * scale)), Math.max(0.75, 1.0 * scale));
  } else if (lowerBg === 'hyper') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#ec4899');
    grad.addColorStop(0.5, '#8b5cf6');
    grad.addColorStop(1, '#3b82f6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (lowerBg === 'midnight') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    drawRadialGlow(ctx, width, height, 0.78, 0.20, 0.55, 'rgba(67, 56, 202, 0.35)', 'rgba(67, 56, 202, 0)');
  } else if (lowerBg === 'sunset') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#f97316');
    grad.addColorStop(0.5, '#d946ef');
    grad.addColorStop(1, '#8b5cf6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (lowerBg === 'glass') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#181824');
    grad.addColorStop(1, '#2e2a4a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    drawRadialGlow(ctx, width, height, 0.82, 0.18, 0.60, 'rgba(59, 130, 246, 0.42)', 'rgba(59, 130, 246, 0)');
    drawRadialGlow(ctx, width, height, 0.20, 0.85, 0.50, 'rgba(168, 85, 247, 0.25)', 'rgba(168, 85, 247, 0)');
  } else if (lowerBg === 'dark' || lowerBg === '#0f0f14') {
    ctx.fillStyle = '#0f0f14';
    ctx.fillRect(0, 0, width, height);
    drawRadialGlow(ctx, width, height, 0.30, 0.25, 0.70, 'rgba(30, 30, 38, 0.85)', 'rgba(30, 30, 38, 0)');
  } else {
    ctx.fillStyle = bg || '#0f0f14';
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}
