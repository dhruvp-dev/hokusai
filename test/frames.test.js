import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { PRESET_NAMES, isPresetBackground, buildBackgroundSvg, generateDitheredSkyPixels } from '../src/frames/background.js';
import ArcFrame from '../src/frames/arc.js';
import MobileFrame from '../src/frames/mobile.js';

test('background presets include aurora, mesh, studio, arctic, cream, and dotted', () => {
  for (const name of ['aurora', 'mesh', 'studio', 'arctic', 'cream', 'dotted', 'dark', 'hyper', 'midnight', 'sunset', 'glass']) {
    assert.ok(PRESET_NAMES.includes(name));
    assert.equal(isPresetBackground(name), true);
    assert.equal(isPresetBackground(name.toUpperCase()), true);
  }
  assert.equal(isPresetBackground('#0f0f14'), false);
});

test('buildBackgroundSvg produces valid SVG for presets and null for CSS colors', () => {
  const svg = buildBackgroundSvg('studio', 800, 600, 2);
  assert.ok(Buffer.isBuffer(svg));
  const text = svg.toString('utf8');
  assert.ok(text.includes('width="800"'));
  assert.ok(text.includes('height="600"'));
  assert.ok(text.includes('pattern id="bg-dots"'));

  assert.equal(buildBackgroundSvg('#ffffff', 800, 600, 2), null);
});

test('generateDitheredSkyPixels produces quantized RGBA pixels and ArcFrame renders dotted preset', async () => {
  const pixels = generateDitheredSkyPixels(40, 30);
  assert.equal(pixels.length, 40 * 30 * 4);
  assert.equal(pixels[3], 255);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hokusai-dotted-test-'));
  try {
    const raw = path.join(tmpDir, 'raw.png');
    const out = path.join(tmpDir, 'dotted.webp');
    await sharp({
      create: { width: 800, height: 500, channels: 4, background: '#ffffff' },
    }).png().toFile(raw);

    const arc = new ArcFrame();
    await arc.render({
      inputPath: raw,
      outputPath: out,
      width: 400,
      height: 250,
      scale: 2,
      url: 'paperlab.app',
      config: { padding: 40, titleBarHeight: 44, background: 'dotted', quality: 95 },
    });

    const meta = await sharp(out).metadata();
    assert.equal(meta.format, 'webp');
    assert.equal(meta.width, 960);
    assert.equal(meta.height, 748);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('ArcFrame and MobileFrame composite 2x HiDPI captures at full 2x resolution', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hokusai-frame-test-'));
  try {
    const desktopRaw = path.join(tmpDir, 'desktop-raw.png');
    const desktopOut = path.join(tmpDir, 'desktop.webp');
    await sharp({
      create: { width: 800, height: 500, channels: 4, background: '#334155' },
    }).png().toFile(desktopRaw);

    const arc = new ArcFrame();
    await arc.render({
      inputPath: desktopRaw,
      outputPath: desktopOut,
      width: 400,
      height: 250,
      scale: 2,
      url: 'example.com/a&b',
      config: { padding: 40, titleBarHeight: 44, background: 'aurora', quality: 95 },
    });

    const desktopMeta = await sharp(desktopOut).metadata();
    assert.equal(desktopMeta.format, 'webp');
    // 2x: (400 + 40*2)*2 = 960; (250 + 44 + 40*2)*2 = 748
    assert.equal(desktopMeta.width, 960);
    assert.equal(desktopMeta.height, 748);

    const mobileRaw = path.join(tmpDir, 'mobile-raw.png');
    const mobileOut = path.join(tmpDir, 'mobile.webp');
    await sharp({
      create: { width: 780, height: 1688, channels: 4, background: '#1e293b' },
    }).png().toFile(mobileRaw);

    const mobile = new MobileFrame();
    await mobile.render({
      inputPath: mobileRaw,
      outputPath: mobileOut,
      width: 390,
      height: 844,
      scale: 2,
      config: { padding: 40, background: 'cream', quality: 95 },
    });

    const mobileMeta = await sharp(mobileOut).metadata();
    assert.equal(mobileMeta.format, 'webp');
    // 2x: (390 + 40*2)*2 = 940; (844 + 40 + 40*2)*2 = 1928
    assert.equal(mobileMeta.width, 940);
    assert.equal(mobileMeta.height, 1928);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
