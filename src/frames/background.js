import sharp from 'sharp';

/**
 * Curated background presets rendered for Sharp.
 * Any value not matching a preset name is treated as a CSS solid color.
 */

export const BACKGROUND_PRESETS = {
  aurora: {
    label: 'Aurora',
    base: '#020617',
    radials: [
      { cx: '18%', cy: '18%', r: '58%', color: '#5b21b6', opacity: 0.72 },
      { cx: '84%', cy: '16%', r: '54%', color: '#0ea5e9', opacity: 0.62 },
      { cx: '72%', cy: '84%', r: '56%', color: '#10b981', opacity: 0.52 },
      { cx: '16%', cy: '86%', r: '52%', color: '#1d4ed8', opacity: 0.58 },
    ],
  },
  mesh: {
    label: 'Mesh',
    base: '#060414',
    radials: [
      { cx: '22%', cy: '26%', r: '56%', color: '#e12afb', opacity: 0.62 },
      { cx: '78%', cy: '22%', r: '55%', color: '#00a6f4', opacity: 0.64 },
      { cx: '26%', cy: '78%', r: '54%', color: '#00d492', opacity: 0.52 },
      { cx: '80%', cy: '74%', r: '54%', color: '#ffb900', opacity: 0.48 },
    ],
  },
  studio: {
    label: 'Studio',
    base: '#0b0d13',
    radials: [
      { cx: '50%', cy: '0%', r: '72%', color: '#6366f1', opacity: 0.34 },
      { cx: '85%', cy: '90%', r: '55%', color: '#0ea5e9', opacity: 0.22 },
      { cx: '15%', cy: '85%', r: '50%', color: '#8b5cf6', opacity: 0.18 },
    ],
    dots: { color: '#ffffff', opacity: 0.08, spacing: 24, radius: 1.1 },
  },
  arctic: {
    label: 'Arctic',
    base: '#05050a',
    radials: [
      { cx: '16%', cy: '22%', r: '58%', color: '#2563eb', opacity: 0.65 },
      { cx: '84%', cy: '26%', r: '55%', color: '#2dd4bf', opacity: 0.52 },
      { cx: '52%', cy: '84%', r: '60%', color: '#7c3aed', opacity: 0.56 },
    ],
  },
  cream: {
    label: 'Cream',
    base: '#f5f0e8',
    radials: [
      { cx: '18%', cy: '18%', r: '62%', color: '#fde68a', opacity: 0.72 },
      { cx: '84%', cy: '28%', r: '58%', color: '#fdba74', opacity: 0.55 },
      { cx: '54%', cy: '88%', r: '64%', color: '#ddd6fe', opacity: 0.52 },
    ],
    dots: { color: '#0f172a', opacity: 0.055, spacing: 24, radius: 1.0 },
  },
  dotted: {
    label: 'Dotted',
    type: 'dither',
  },
  dark: {
    label: 'Dark',
    base: '#0f0f14',
    radials: [
      { cx: '30%', cy: '25%', r: '70%', color: '#1e1e26', opacity: 0.85 },
    ],
  },
  hyper: {
    label: 'Hyper',
    linear: {
      x1: '0%', y1: '0%', x2: '100%', y2: '100%',
      stops: [
        { offset: '0%', color: '#ec4899' },
        { offset: '50%', color: '#8b5cf6' },
        { offset: '100%', color: '#3b82f6' },
      ],
    },
  },
  midnight: {
    label: 'Midnight',
    linear: {
      x1: '0%', y1: '0%', x2: '100%', y2: '100%',
      stops: [
        { offset: '0%', color: '#0f172a' },
        { offset: '100%', color: '#1e1b4b' },
      ],
    },
    radials: [
      { cx: '78%', cy: '20%', r: '55%', color: '#4338ca', opacity: 0.35 },
    ],
  },
  sunset: {
    label: 'Sunset',
    linear: {
      x1: '0%', y1: '0%', x2: '100%', y2: '100%',
      stops: [
        { offset: '0%', color: '#f97316' },
        { offset: '50%', color: '#d946ef' },
        { offset: '100%', color: '#8b5cf6' },
      ],
    },
  },
  glass: {
    label: 'Glass',
    linear: {
      x1: '0%', y1: '0%', x2: '100%', y2: '100%',
      stops: [
        { offset: '0%', color: '#181824' },
        { offset: '100%', color: '#2e2a4a' },
      ],
    },
    radials: [
      { cx: '82%', cy: '18%', r: '60%', color: '#3b82f6', opacity: 0.42 },
      { cx: '20%', cy: '85%', r: '50%', color: '#a855f7', opacity: 0.25 },
    ],
  },
};

export const PRESET_NAMES = Object.keys(BACKGROUND_PRESETS);

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

const DITHER_PALETTE = [
  [93, 133, 196],   // deep sky blue
  [117, 154, 209],  // mid sky blue
  [162, 190, 229],  // soft mist blue
  [248, 250, 252],  // cloud white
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

/**
 * Generates an RGBA pixel grid of a Bayer-dithered sky-and-clouds backdrop.
 * @param {number} cols
 * @param {number} rows
 * @returns {Uint8ClampedArray}
 */
export function generateDitheredSkyPixels(cols, rows) {
  const buf = new Uint8ClampedArray(cols * rows * 4);

  for (let y = 0; y < rows; y++) {
    const v = y / Math.max(1, rows - 1);
    for (let x = 0; x < cols; x++) {
      const u = x / Math.max(1, cols - 1);

      // Cloud field: clear sky across top, billowing cloud banks on lower edges and sides
      const cloudNoise = fbm(u * 4.2 + 2.1, v * 3.1 + 0.7);
      const edgeLeft = Math.max(0, 1 - u / 0.28) * Math.max(0, (v - 0.18) / 0.55);
      const edgeRight = Math.max(0, (u - 0.74) / 0.26) * Math.max(0, (v - 0.22) / 0.55);
      const bottomBand = Math.max(0, (v - 0.62) / 0.38);
      const topWisps = Math.exp(-Math.pow((u - 0.54) / 0.18, 2) - Math.pow((v - 0.08) / 0.09, 2)) * 0.42;

      let density =
        v * 0.42 +
        cloudNoise * 0.52 +
        edgeLeft * 0.55 +
        edgeRight * 0.50 +
        bottomBand * 0.48 +
        topWisps -
        0.38;

      density = Math.max(0, Math.min(1, density));

      const threshold = (BAYER_4X4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const microJitter = (hash2d(x + 97, y + 53) - 0.5) * 0.08;
      const scaled = Math.max(0, Math.min(0.999, density + (threshold - 0.5) * 0.42 + microJitter)) * (DITHER_PALETTE.length - 1);
      const idx = Math.min(DITHER_PALETTE.length - 1, Math.round(scaled));
      const [r, g, b] = DITHER_PALETTE[idx];

      const p = (y * cols + x) * 4;
      buf[p] = r;
      buf[p + 1] = g;
      buf[p + 2] = b;
      buf[p + 3] = 255;
    }
  }

  return buf;
}

/**
 * Checks whether a background value matches a named preset.
 * @param {string} background
 * @returns {boolean}
 */
export function isPresetBackground(background) {
  if (typeof background !== 'string') return false;
  return Object.prototype.hasOwnProperty.call(BACKGROUND_PRESETS, background.trim().toLowerCase());
}

/**
 * Builds an SVG buffer for an SVG-based preset, or null for pixel/solid backgrounds.
 * @param {string} background - Preset name or CSS color
 * @param {number} width - Canvas width in pixels
 * @param {number} height - Canvas height in pixels
 * @param {number} [scale=1] - HiDPI scale factor for pattern sizing
 * @returns {Buffer | null}
 */
export function buildBackgroundSvg(background, width, height, scale = 1) {
  if (typeof background !== 'string') return null;
  const key = background.trim().toLowerCase();
  const preset = BACKGROUND_PRESETS[key];
  if (!preset || preset.type === 'dither') return null;

  const defs = [];
  const layers = [];

  if (preset.linear) {
    const stops = preset.linear.stops
      .map((s) => `<stop offset="${s.offset}" stop-color="${s.color}" />`)
      .join('');
    defs.push(
      `<linearGradient id="bg-linear" x1="${preset.linear.x1}" y1="${preset.linear.y1}" x2="${preset.linear.x2}" y2="${preset.linear.y2}">${stops}</linearGradient>`
    );
    layers.push(`<rect width="${width}" height="${height}" fill="url(#bg-linear)" />`);
  } else {
    layers.push(`<rect width="${width}" height="${height}" fill="${preset.base || '#0f0f14'}" />`);
  }

  if (preset.radials) {
    preset.radials.forEach((rad, i) => {
      const id = `bg-rad-${i}`;
      defs.push(
        `<radialGradient id="${id}" cx="${rad.cx}" cy="${rad.cy}" r="${rad.r}">` +
          `<stop offset="0%" stop-color="${rad.color}" stop-opacity="${rad.opacity}" />` +
          `<stop offset="100%" stop-color="${rad.color}" stop-opacity="0" />` +
        `</radialGradient>`
      );
      layers.push(`<rect width="${width}" height="${height}" fill="url(#${id})" />`);
    });
  }

  if (preset.dots) {
    const spacing = Math.max(8, Math.round(preset.dots.spacing * scale));
    const radius = Math.max(0.75, preset.dots.radius * scale);
    const half = spacing / 2;
    defs.push(
      `<pattern id="bg-dots" width="${spacing}" height="${spacing}" patternUnits="userSpaceOnUse">` +
        `<circle cx="${half}" cy="${half}" r="${radius}" fill="${preset.dots.color}" fill-opacity="${preset.dots.opacity}" />` +
      `</pattern>`
    );
    layers.push(`<rect width="${width}" height="${height}" fill="url(#bg-dots)" />`);
  }

  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<defs>${defs.join('')}</defs>` +
      layers.join('') +
    `</svg>`
  );
}

/**
 * Creates a Sharp pipeline initialized with the resolved background (preset or CSS color).
 * @param {string} background
 * @param {number} width
 * @param {number} height
 * @param {number} [scale=1]
 * @returns {Promise<import('sharp').Sharp>}
 */
export async function createBackgroundCanvas(background, width, height, scale = 1) {
  const key = typeof background === 'string' ? background.trim().toLowerCase() : '';
  if (key === 'dotted') {
    const cellSize = Math.max(4, Math.round(5 * scale));
    const cols = Math.max(16, Math.ceil(width / cellSize));
    const rows = Math.max(16, Math.ceil(height / cellSize));
    const pixels = generateDitheredSkyPixels(cols, rows);
    const resized = await sharp(Buffer.from(pixels.buffer), {
      raw: { width: cols, height: rows, channels: 4 },
    })
      .resize(width, height, { kernel: 'nearest' })
      .png()
      .toBuffer();
    return sharp(resized);
  }

  const bgSvg = buildBackgroundSvg(background, width, height, scale);
  if (bgSvg) {
    return sharp(bgSvg);
  }

  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: background ?? 'aurora',
    },
  });
}
