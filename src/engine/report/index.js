const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const CYAN = '\x1b[36m';
const DIM = '\x1b[2m';

const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

export default class Reporter {
  constructor({ stream = process.stdout } = {}) {
    this.stream = stream;
    this._timer = null;
    this._frameIdx = 0;
    this._label = '';
    this._startedAt = 0;
  }

  /**
   * Called when Hokusai starts.
   * @param {number} totalSites
   */
  start(totalSites) {
    console.log(`\n${BOLD}Hokusai${RESET}`);
    console.log(`${DIM}──────────────────────────────────────────────${RESET}`);
    console.log(`Found ${totalSites} website${totalSites === 1 ? '' : 's'}\n`);
  }

  /**
   * Starts or updates an inline terminal loader while work is in progress.
   * @param {string} label
   */
  startSpinner(label) {
    this._label = label;
    if (!this._startedAt) this._startedAt = Date.now();

    if (!this.stream?.isTTY) return;
    if (this._timer) {
      this._renderSpinnerFrame();
      return;
    }

    this._frameIdx = 0;
    this._renderSpinnerFrame();
    this._timer = setInterval(() => {
      this._frameIdx = (this._frameIdx + 1) % SPINNER_FRAMES.length;
      this._renderSpinnerFrame();
    }, 80);
    this._timer.unref?.();
  }

  /**
   * Updates the current loader message without resetting elapsed time.
   * @param {string} label
   */
  updateSpinner(label) {
    this._label = label;
    if (this.stream?.isTTY && this._timer) {
      this._renderSpinnerFrame();
    }
  }

  /**
   * Stops and clears the inline terminal loader if active.
   */
  stopSpinner() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    this._startedAt = 0;
    if (this.stream?.isTTY) {
      this.stream.write('\r\x1b[2K');
    }
  }

  _renderSpinnerFrame() {
    const frame = SPINNER_FRAMES[this._frameIdx];
    const elapsed = ((Date.now() - this._startedAt) / 1000).toFixed(1);
    this.stream.write(`\r\x1b[2K  ${CYAN}${frame}${RESET} ${this._label} ${DIM}(${elapsed}s)${RESET}`);
  }

  /**
   * Called when a site starts processing.
   * @param {import('../../models/Site.js').default} site
   */
  siteStarted(site) {
    this._startedAt = Date.now();
    this.startSpinner(`${site.displayName} ${DIM}— Preparing...${RESET}`);
  }

  /**
   * Called as a site moves through load/capture/frame stages.
   * @param {import('../../models/Site.js').default} site
   * @param {string} stage
   */
  siteProgress(site, stage) {
    this.updateSpinner(`${site.displayName} ${DIM}— ${stage}...${RESET}`);
  }

  /**
   * Called when a site successfully finishes capture and framing.
   * @param {import('../../models/Site.js').default} site
   * @param {import('../../models/Screenshot.js').default[]} screenshots
   * @param {number} durationMs
   */
  siteFinished(site, screenshots, durationMs) {
    this.stopSpinner();
    const timeSec = (durationMs / 1000).toFixed(1);
    const count = screenshots.length;
    console.log(
      `  ${GREEN}✓${RESET} ${site.displayName} ${DIM}[${count} images, ${timeSec}s]${RESET}`
    );
  }

  /**
   * Called when a site processing fails.
   * @param {import('../../models/Site.js').default} site
   * @param {Error} error
   */
  siteFailed(site, error) {
    this.stopSpinner();
    console.log(`  ${RED}✗${RESET} ${site.displayName} ${RED}— ${error.message}${RESET}`);
    console.error(error.stack);
  }

  /**
   * Called at the end of the run.
   * @param {number} totalSites
   * @param {number} totalScreenshots
   * @param {number} totalDurationMs
   * @param {string} outputDir
   */
  summary(totalSites, totalScreenshots, totalDurationMs, outputDir) {
    this.stopSpinner();
    const timeSec = (totalDurationMs / 1000).toFixed(1);
    console.log(`${DIM}──────────────────────────────────────────────${RESET}`);
    console.log(
      `Completed ${totalSites} website${totalSites === 1 ? '' : 's'}.`
    );
    console.log(
      `Generated ${totalScreenshots} screenshot${totalScreenshots === 1 ? '' : 's'} → ${CYAN}${outputDir}${RESET}`
    );
    console.log(`Total time: ${timeSec}s\n`);
  }
}
