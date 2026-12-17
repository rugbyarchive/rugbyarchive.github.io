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
    b = await chromium.launch({ channel: 'msedge' });
    const p = await b.newPage();
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    for (const width of [320, 390, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      await p.goto(url + 'index.html');
      await p.waitForFunction(() => window.__ARCHIVE);
      assert.equal(await p.locator('#location-coverage-note').count(), 1);
      if (width < 701) await p.locator('#filtertoggle').click();
      await p.locator('#expand-filter-groups').click();
      for (const id of ['f-country', 'f-city', 'f-venue'])
        assert.equal(
          await p.locator('#' + id).getAttribute('aria-describedby'),
          'location-coverage-note',
        );
      assert.equal(
        await p.locator('#f-comp').getAttribute('aria-describedby'),
        'competition-coverage-note',
      );
      assert.match(
        await p.locator('#location-coverage-note').innerText(),
        /only return matches with/,
      );
      assert.match(
        await p.locator('#competition-coverage-note').innerText(),
        /excludes matches with no competition recorded/,
      );
      assert.match(
        await p.locator('#attendance-coverage-note').innerText(),
        /not a zero crowd/,
      );
      for (const theme of ['terminal', 'light']) {
        await p.evaluate((t) => RUGBY_THEME.apply(t, false), theme);
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
        );
        if (width < 701)
          assert.equal(
            await p
              .locator('.mobile-filters')
              .evaluate((e) => e.scrollWidth > e.clientWidth),
            false,
          );
      }
      assert.equal(
        Number((await p.locator('#rowcount').innerText()).replaceAll(',', '')),
        await p.evaluate(() => RUGBY_DATA.rows.length),
      );
    }
    console.log(
      'PASS filter coverage: location and competition exclusion notes linked to controls; unknown attendance distinguished from zero; data counts unchanged;320/390/1440 both themes and phone dialog fit',
    );
  } finally {
    if (b) await b.close();
    if (server) server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
