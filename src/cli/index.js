#!/usr/bin/env node

import path from 'path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import defaultConfig, { applyCliOverrides } from '../config.js';
import { discover, detectSiteProvider } from '../engine/discover/index.js';
import { normalize } from '../engine/discover/normalize.js';
import { capture } from '../engine/capture/index.js';
import { applyFrames } from '../engine/frame/index.js';
import OutputManager from '../engine/frame/output.js';
import Reporter from '../engine/report/index.js';
import HtmlProvider from '../providers/html/index.js';
import ViteProvider from '../providers/vite/index.js';
import NextProvider from '../providers/next/index.js';
import UrlProvider from '../providers/url/index.js';
import { resolveSitemapUrls } from '../utils/sitemap.js';
import { parseAndNormalizeUrl, slugFromUrl } from '../utils/url.js';
import Site from '../models/Site.js';

function printHelp() {
  console.log(`
Hokusai - Beautiful website screenshots. Zero configuration.

Usage:
  hokusai [target-directory] [options]
  hokusai-ss [target-directory] [options]

Options:
  -u, --url <url>                     Capture a live website URL (can be specified multiple times).
                                      Example: -u https://example.com -u https://vercel.com
  -v, --viewport <name:widthxheight>  Override or add a viewport configuration (can be specified multiple times).
                                      Example: -v desktop:1920x1080 -v widescreen:2560x1440
  -b, --background <preset|color>     Override background preset or CSS color.
                                      Presets: aurora, mesh, studio, arctic, cream, dotted, dark, hyper, midnight, sunset, glass
                                      Example: -b mesh or -b "#ffffff"
  -p, --padding <number>              Override padding size in pixels.
                                      Example: -p 60
  --scale <number>                    Device pixel scale factor (1-4, default: 2 for HiDPI HQ).
  --quality <number>                  WebP output quality (1-100, default: 95).
  -d, --delay <number>                Wait duration in milliseconds after page load before capture.
                                      Example: -d 1000
  --wait-after-load <number>          Alias for --delay.
  -s, --sitemap <path|url>            Capture every page listed in a sitemap.xml (URL or local file).
                                      Sitemap indexes are followed. Pages are sorted by <priority>.
                                      Example: -s https://example.com/sitemap.xml --limit 15
  --limit <number>                    Maximum number of sitemap pages to capture.
  --no-frame                          Disable device frames entirely.
  -h, --help                          Show this help message.

Defaults:
  Target Directory:  Current working directory
  Padding:           40px
  Background:        aurora
  Scale:             2x (HiDPI)
  Quality:           95
  Viewports:         desktop (1440x900), tablet (1024x1366), mobile (390x844)
  Output:            ./screenshots/ (WebP: desktop, tablet, mobile, full)

Supported projects (folder mode):
  Plain HTML, Vite, and Next.js are detected automatically. A built dist/ (Vite) or
  out/ (Next.js) is served if present; otherwise the dev server is started and stopped for you.
  For any other framework, start your dev server and use --url http://localhost:<port>.

Examples:
  hokusai                                   Capture every site found in the current folder
  hokusai ./my-project                      Capture one project folder
  hokusai --url https://example.com         Capture a live website
  hokusai --url http://localhost:3000       Capture an app that is already running
  hokusai -s https://example.com/sitemap.xml --limit 10
                                            Capture the first 10 pages of a sitemap
  hokusai --url https://example.com -d 1000 -b "#ffffff" -p 80 --no-frame
`);
}

async function main() {
  const startTime = Date.now();

  let args;
  try {
    args = parseArgs({
      args: process.argv.slice(2),
      options: {
        url: { type: 'string', short: 'u', multiple: true },
        viewport: { type: 'string', short: 'v', multiple: true },
        background: { type: 'string', short: 'b' },
        padding: { type: 'string', short: 'p' },
        scale: { type: 'string' },
        quality: { type: 'string' },
        delay: { type: 'string', short: 'd' },
        'wait-after-load': { type: 'string' },
        sitemap: { type: 'string', short: 's' },
        limit: { type: 'string' },
        frame: { type: 'boolean', default: true },
        'no-frame': { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
      strict: true,
      allowPositionals: true,
    });
  } catch (err) {
    console.error(`Error: ${err.message}`);
    console.log('Run with -h or --help to see usage instructions.');
    process.exit(1);
  }

  const { values, positionals } = args;

  if (values.help) {
    printHelp();
    return;
  }

  if (values['no-frame']) {
    values.frame = false;
  }

  // 1. Resolve target scan directory and configuration overrides
  const config = applyCliOverrides(defaultConfig, values);
  const targetArg = positionals[0];
  const targetDir = targetArg ? path.resolve(process.cwd(), targetArg) : process.cwd();

  const sites = [];

  // 2a. Discover local sites if positional arg is provided OR if no --url flag is passed
  const hasUrlOption = values.url && values.url.length > 0;
  if (targetArg || (!hasUrlOption && !values.sitemap)) {
    const sitePaths = await discover(targetDir, config.exclude);
    for (const sitePath of sitePaths) {
      const providerType = detectSiteProvider(sitePath);
      const { slug, displayName } = normalize(sitePath, targetDir);
      sites.push(new Site({ slug, displayName, absolutePath: sitePath, providerType }));
    }
  }

  // 2b. Add live URL targets
  if (hasUrlOption) {
    const urlList = Array.isArray(values.url) ? values.url : [values.url];
    for (const rawUrl of urlList) {
      try {
        const parsed = parseAndNormalizeUrl(rawUrl);
        const slug = slugFromUrl(parsed);
        const displayName = parsed.hostname + (parsed.pathname !== '/' ? parsed.pathname : '');
        sites.push(new Site({ slug, displayName, absolutePath: parsed.href, isUrl: true, providerType: 'url' }));
      } catch (err) {
        console.error(`Error: Invalid URL '${rawUrl}' - ${err.message}`);
        process.exit(1);
      }
    }
  }

  // 2c. Add pages from a sitemap
  if (values.sitemap) {
    const limit = values.limit !== undefined ? parseInt(values.limit, 10) : null;
    if (values.limit !== undefined && (Number.isNaN(limit) || limit < 1)) {
      console.error(`Error: --limit must be a positive number, got '${values.limit}'`);
      process.exit(1);
    }
    let sitemapUrls;
    try {
      sitemapUrls = await resolveSitemapUrls(values.sitemap, limit);
    } catch (err) {
      console.error(`Error: ${err.message}`);
      process.exit(1);
    }
    if (sitemapUrls.length === 0) {
      console.error(`Error: No pages found in sitemap '${values.sitemap}'`);
      process.exit(1);
    }
    for (const pageUrl of sitemapUrls) {
      const parsed = new URL(pageUrl);
      const slug = slugFromUrl(parsed);
      const displayName = parsed.hostname + (parsed.pathname !== '/' ? parsed.pathname : '');
      sites.push(new Site({ slug, displayName, absolutePath: parsed.href, isUrl: true, providerType: 'url' }));
    }
  }

  const reporter = new Reporter();
  reporter.start(sites.length);

  if (sites.length === 0) {
    console.log('No websites or target URLs were found.');
    return;
  }

  // 4. Initialize output manager (always output to process.cwd()/screenshots)
  const outputDir = path.resolve(process.cwd(), config.outputDir);
  const outputManager = new OutputManager(outputDir);
  await outputManager.ensureOutputDir();

  // 5. Launch Playwright
  reporter.startSpinner('Launching browser...');
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } finally {
    reporter.stopSpinner();
  }
  let totalScreenshots = 0;

  // 6. Process sites sequentially
  for (const site of sites) {
    const siteStartTime = Date.now();
    reporter.siteStarted(site);

    let providerResult = null;
    let page = null;

    try {
      // Prepare site source (local static server, Vite, Next.js, or live URL)
      let provider;
      if (site.isUrl) {
        provider = new UrlProvider();
      } else if (site.providerType === 'vite') {
        provider = new ViteProvider();
      } else if (site.providerType === 'next') {
        provider = new NextProvider();
      } else {
        provider = new HtmlProvider();
      }

      site.provider = provider;
      providerResult = await provider.prepare(site.absolutePath);
      site.url = providerResult.url;

      // Open a fresh page per site with HiDPI scale, initial desktop viewport,
      // and bypassCSP so strict site CSP policies never block capture helpers.
      const initialVp = config.viewports[0] || { width: 1440, height: 900 };
      const scale = config.screenshot?.scale ?? 2;
      reporter.siteProgress(site, 'Loading page');
      page = await browser.newPage({
        viewport: { width: initialVp.width, height: initialVp.height },
        deviceScaleFactor: scale,
        bypassCSP: true,
      });
      await page.goto(site.url, { waitUntil: 'load' });

      // Capture raw screenshots
      const rawShots = await capture(page, site, config, outputManager, (stage) => {
        reporter.siteProgress(site, stage);
      });

      // Apply frames & post-processing
      reporter.siteProgress(site, 'Framing screenshots');
      const finalShots = await applyFrames(rawShots, config, outputManager);
      site.screenshots = finalShots;
      totalScreenshots += finalShots.length;

      // Cleanup page and server
      await page.close();
      await providerResult.teardown();

      site.durationMs = Date.now() - siteStartTime;
      reporter.siteFinished(site, finalShots, site.durationMs);
    } catch (err) {
      site.errors.push(err);
      reporter.siteFailed(site, err);

      // Ensure cleanup in case of errors
      if (page) {
        try {
          await page.close();
        } catch (_) {}
      }
      if (providerResult) {
        try {
          await providerResult.teardown();
        } catch (_) {}
      }
    }
  }

  // 7. Cleanup browser
  await browser.close();

  // 8. Output final summary
  const totalDuration = Date.now() - startTime;
  reporter.summary(sites.length, totalScreenshots, totalDuration, outputDir);
}

main().catch((err) => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
