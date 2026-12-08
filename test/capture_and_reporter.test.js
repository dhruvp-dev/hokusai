import { test } from 'node:test';
import assert from 'node:assert/strict';
import { injectAnimationKill } from '../src/engine/capture/css.js';
import { takeScreenshot } from '../src/engine/capture/screenshot.js';
import Reporter from '../src/engine/report/index.js';

test('injectAnimationKill does not throw when CSP blocks addStyleTag', async () => {
  const fakePage = {
    async addStyleTag() {
      throw new Error("Applying inline style violates Content Security Policy directive 'style-src 'self''");
    },
  };

  await assert.doesNotReject(() => injectAnimationKill(fakePage));
});

test('takeScreenshot passes animations: disabled to Playwright', async () => {
  let receivedOpts = null;
  const fakePage = {
    async screenshot(opts) {
      receivedOpts = opts;
    },
  };

  const out = await takeScreenshot(fakePage, { outPath: '/tmp/test.png', fullPage: true });
  assert.equal(out, '/tmp/test.png');
  assert.deepEqual(receivedOpts, {
    path: '/tmp/test.png',
    type: 'png',
    fullPage: true,
    animations: 'disabled',
  });
});

test('Reporter renders and clears TTY loader cleanly across stages', () => {
  const writes = [];
  const fakeTty = {
    isTTY: true,
    write(chunk) {
      writes.push(chunk);
    },
  };

  const reporter = new Reporter({ stream: fakeTty });
  const site = { displayName: 'status.dhruvp.tech' };

  reporter.siteStarted(site);
  reporter.siteProgress(site, 'Capturing desktop');
  reporter.stopSpinner();

  assert.ok(writes.some((w) => w.includes('status.dhruvp.tech') && w.includes('Preparing')));
  assert.ok(writes.some((w) => w.includes('Capturing desktop')));
  assert.equal(writes[writes.length - 1], '\r\x1b[2K');
});

test('Reporter skips ANSI spinner writes on non-TTY streams', () => {
  const writes = [];
  const nonTty = {
    isTTY: false,
    write(chunk) {
      writes.push(chunk);
    },
  };

  const reporter = new Reporter({ stream: nonTty });
  const site = { displayName: 'status.dhruvp.tech' };

  reporter.siteStarted(site);
  reporter.siteProgress(site, 'Capturing desktop');
  reporter.stopSpinner();

  assert.equal(writes.length, 0);
});
