import { test } from 'node:test';
import assert from 'node:assert/strict';
import defaultConfig, { applyCliOverrides } from '../src/config.js';

test('default config uses 2x HiDPI scale, 95 quality, and aurora background', () => {
  assert.equal(defaultConfig.screenshot.scale, 2);
  assert.equal(defaultConfig.screenshot.quality, 95);
  assert.equal(defaultConfig.frame.background, 'aurora');
});

test('applyCliOverrides applies valid scale, quality, and background overrides', () => {
  const overridden = applyCliOverrides(defaultConfig, {
    scale: '3',
    quality: '98',
    background: 'mesh',
    padding: '64',
  });

  assert.equal(overridden.screenshot.scale, 3);
  assert.equal(overridden.screenshot.quality, 98);
  assert.equal(overridden.frame.background, 'mesh');
  assert.equal(overridden.frame.padding, 64);
});

test('applyCliOverrides ignores out-of-range scale and quality', () => {
  const overridden = applyCliOverrides(defaultConfig, {
    scale: '10',
    quality: '0',
  });

  assert.equal(overridden.screenshot.scale, 2);
  assert.equal(overridden.screenshot.quality, 95);
});
