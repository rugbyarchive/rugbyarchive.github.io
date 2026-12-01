const { chromium } = require('playwright');
const { fork } = require('node:child_process');
const assert = require('node:assert/strict');
(async () => {
  let server, b;
  try {
    let url = process.env.SITE_URL;
    if (!url) {
      server = fork(require('node:path').join(__dirname, 'server.cjs'));
      url = await new Promise((r) => server.once('message', r));
    }
    b = await chromium.launch({ channel: 'msedge', headless: true });
    const p = await b.newPage({ deviceScaleFactor: 1 });
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    for (const width of [1440, 390]) {
      await p.setViewportSize({ width, height: 900 });
      for (const [file, title, hook] of [
        ['index', 'Super Filter', '__ARCHIVE'],
        ['rankings', 'Rankings Time Machine', '__TM'],
        ['head-to-head', 'Head to Head', '__H2H'],
        ['scoring', 'Score Normalisation', '__SC'],
      ]) {
        await p.goto(url + file + '.html');
        await p.waitForFunction((h) => window[h], hook);
        assert.equal(await p.locator('h1').count(), 1);
        assert.equal(await p.locator('h1').innerText(), title);
        assert(await p.locator('h1').isVisible());
        for (const theme of ['terminal', 'light']) {
          await p.evaluate((t) => RUGBY_THEME.apply(t, false), theme);
          const state = await p.evaluate(() => ({
            overflow: document.documentElement.scrollWidth > innerWidth,
            overflowNodes: [...document.querySelectorAll('body *')]
              .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
              .map((e) => ({
                html: e.parentElement.outerHTML.slice(0, 650),
                c: e.className,
                r: e.getBoundingClientRect().right,
                t: e.textContent.slice(0, 50),
              }))
              .slice(0, 15),
            heading: getComputedStyle(document.querySelector('h1')).fontFamily,
            bad: [
              ...document.querySelectorAll(
                'button,select,.f>span,summary,.mainnav a',
              ),
            ]
              .filter(
                (e) =>
                  e.getClientRects().length &&
                  getComputedStyle(e).fontFamily.includes('Pixelify'),
              )
              .map((e) => e.textContent.slice(0, 30)),
          }));
          if (state.overflow) console.log(state);
          assert.equal(state.overflow, false, file + ' ' + width + ' ' + theme);
          assert.deepEqual(state.bad, []);
          assert.match(state.heading, /Pixelify/);
        }
        if (process.env.REPORT_DIR && file === 'index') {
          await p.evaluate(() => RUGBY_THEME.apply('terminal', false));
          await p.screenshot({
            path: process.env.REPORT_DIR + '/readability-' + width + '.png',
          });
        }
      }
    }
    console.log(
      'PASS tool readability: one visible named H1 and purpose on four tools; clear monospace controls and pixel headings; both themes,390/1440, standard-density layout without overflow',
    );
  } finally {
    if (b) await b.close();
    if (server) server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
