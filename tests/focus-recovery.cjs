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
    const p = await b.newPage();
    await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
    await p.goto(url + 'index.html#team=France&yearFrom=2000');
    await p.waitForFunction(() => window.__ARCHIVE);
    await p.locator('#chipset button').first().focus();
    await p.keyboard.press('Enter');
    assert.equal(
      await p.evaluate(() => document.activeElement?.getAttribute('data-chip')),
      '0',
    );
    await p.keyboard.press('Enter');
    assert.equal(
      await p.evaluate(() => document.activeElement.id),
      'tablewrap',
    );
    await p.evaluate(() =>
      __ARCHIVE.setFilters({ team: 'France', yearFrom: 2000 }),
    );
    await p.locator('#chipclear').focus();
    await p.keyboard.press('Enter');
    assert.equal(
      await p.evaluate(() => document.activeElement.id),
      'tablewrap',
    );
    await p.goto(url + 'rankings.html');
    await p.waitForFunction(() => window.__TM);
    const sort = p.locator('button[data-key="team"]');
    await sort.focus();
    await p.keyboard.press('Enter');
    assert.equal(
      await p.evaluate(() => document.activeElement?.getAttribute('data-key')),
      'team',
    );
    await p.keyboard.press('Enter');
    assert.equal(
      await p.evaluate(() => document.activeElement?.getAttribute('data-key')),
      'team',
    );
    console.log(
      'PASS focus recovery: chip removal follows remaining chips, final/Clear all reaches results, repeated ranking sorts retain the active header',
    );
  } finally {
    if (b) await b.close();
    if (server) server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
