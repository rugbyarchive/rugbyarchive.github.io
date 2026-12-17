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
    const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    await p.goto(url + 'index.html');
    await p.waitForFunction(() => window.__ARCHIVE);
    await p.locator('#expand-filter-groups').click();
    await p.locator('#f-year-from').fill('2000');
    const good = await p.evaluate(() => location.href);
    await p.locator('#f-year-to').fill('1990');
    assert.equal(
      await p.evaluate(() => location.href),
      good,
      'A reversed draft must not replace a valid share URL',
    );
    assert.equal(
      await p.locator('#f-year-to').getAttribute('aria-invalid'),
      'true',
    );
    await p.locator('#f-year-to').fill('2020');
    assert((await p.evaluate(() => location.href)).includes('yearTo=2020'));
    await p.locator('#f-year-from').fill('-5');
    assert(!(await p.evaluate(() => location.href)).includes('-5'));
    assert.equal(
      await p.locator('#f-year-from').getAttribute('aria-invalid'),
      'true',
    );
    await p.locator('#f-year-from').fill('2000');
    await p.locator('#f-margin-min').fill('-1');
    assert(!(await p.evaluate(() => location.href)).includes('marginMin=-1'));
    await p.locator('#f-margin-min').fill('0');
    await p.locator('#f-margin-max').fill('0');
    assert.equal(await p.evaluate(() => __ARCHIVE.state().marginMin), 0);
    await p.reload();
    await p.waitForFunction(() => window.__ARCHIVE);
    assert.equal(await p.evaluate(() => __ARCHIVE.state().marginMax), 0);
    assert.equal(await p.locator('#link-notice').isVisible(), false);
    await p.selectOption('#rank-preset', 'custom');
    await p.locator('#f-oppr-min').fill('10');
    const rankGood = await p.evaluate(() => location.href);
    await p.locator('#f-oppr-max').fill('2');
    assert.equal(await p.evaluate(() => location.href), rankGood);
    await p.evaluate(() => __ARCHIVE.reset());
    assert.equal(await p.locator('[aria-invalid="true"]').count(), 0);
    assert.equal(await p.locator('.numeric-error:visible').count(), 0);
    console.log(
      'PASS numeric drafts: reversed years/ranks, negative numbers, zero margins, correction, reload and reset; invalid values never overwrite valid URLs',
    );
  } finally {
    if (b) await b.close();
    if (server) server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
