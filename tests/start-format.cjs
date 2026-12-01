const { chromium } = require('playwright');
const { fork } = require('node:child_process');
const assert = require('node:assert/strict');
(async () => {
  let s, b;
  try {
    let url = process.env.SITE_URL;
    if (!url) {
      s = fork(require('node:path').join(__dirname, 'server.cjs'));
      url = await new Promise((r) => s.once('message', r));
    }
    b = await chromium.launch({ channel: 'msedge' });
    let report = [];
    for (const [file, hook] of [
      ['index', '__ARCHIVE'],
      ['head-to-head', '__H2H'],
      ['scoring', '__SC'],
      ['rankings', '__TM'],
    ]) {
      const p = await b.newPage();
      await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
      await p.addInitScript(() => {
        window.numberLocaleCalls = 0;
        const old = Number.prototype.toLocaleString;
        Number.prototype.toLocaleString = function (...args) {
          window.numberLocaleCalls++;
          return old.apply(this, args);
        };
      });
      await p.goto(url + file + '.html');
      await p.waitForFunction((h) => window[h], hook);
      const calls = await p.evaluate(() => numberLocaleCalls);
      report.push({ file, numberLocaleCalls: calls });
      if (!process.env.BEFORE)
        assert.equal(calls, 0, file + ' must reuse formatter during startup');
      await p.close();
    }
    console.log(JSON.stringify(report));
    if (process.env.BEFORE) return;
    const p = await b.newPage();
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    for (const width of [320, 390, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      await p.goto(url + 'head-to-head.html');
      await p.waitForFunction(() => window.__H2H);
      await p.locator('#h2h-start').waitFor({ state: 'visible' });
      assert.equal(await p.locator('#h2h-start a').count(), 4);
      assert(!(await p.locator('#allopp').isVisible()));
      for (const theme of ['terminal', 'light']) {
        await p.evaluate((t) => RUGBY_THEME.apply(t, false), theme);
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
        );
      }
      if (process.env.REPORT_DIR)
        await p.screenshot({
          path: process.env.REPORT_DIR + '/starter-' + width + '.png',
        });
      for (let i = 0; i < 4; i++) {
        const link = p.locator('#h2h-start a').nth(i);
        const hash = await link.getAttribute('href');
        await link.focus();
        await p.keyboard.press('Enter');
        await p.waitForFunction(
          () => !document.getElementById('rivalry').hidden,
        );
        assert((await p.evaluate(() => __H2H.stats().played)) > 0);
        const params = new URLSearchParams(hash.slice(1));
        assert.equal(await p.locator('#f-a').inputValue(), params.get('a'));
        assert.equal(await p.locator('#f-b').inputValue(), params.get('b'));
        await p.goBack();
        await p.locator('#h2h-start').waitFor({ state: 'visible' });
      }
    }
    console.log(
      'PASS starter and formatting: four keyboard-operable rivalries with Back restoration;320/390/1440 and both themes; four tool startups avoid per-number locale formatter construction',
    );
  } finally {
    if (b) await b.close();
    if (s) s.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
