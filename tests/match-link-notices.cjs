const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage();
    const base = process.env.SITE_URL || 'http://127.0.0.1:8870/';
    await page.goto(base + 'index.html#team=France&opp=France');
    await page.waitForFunction(() => window.__ARCHIVE);
    assert.match(
      await page.locator('#link-notice').innerText(),
      /same Team and Opponent/,
    );
    assert.equal(await page.evaluate(() => __ARCHIVE.state().team), '');
    await page.locator('#f-team').selectOption('France');
    const count = await page.evaluate(() => __ARCHIVE.stats().played);
    await page.locator('#f-opp').selectOption('France');
    assert.equal(await page.locator('#f-opp').inputValue(), '');
    assert.equal(await page.evaluate(() => __ARCHIVE.stats().played), count);
    assert.match(
      await page.locator('#link-notice').innerText(),
      /Choose different teams/,
    );
    await page.evaluate(() => (location.hash = 'team=France&opp=France'));
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => __ARCHIVE.stats().played), count);
    assert(!page.url().includes('opp=France'));
    await page.goto(base + 'index.html#match=ZZZ-ZZZ-2021-01-01-001');
    await page.waitForFunction(() => document.querySelector('.fchip.warn'));
    assert.match(
      await page.locator('.fchip.warn').innerText(),
      /not found in the archive/,
    );
    assert.equal(
      await page.locator('.fchip.warn').getAttribute('role'),
      'status',
    );
    await page.goto(
      base + 'index.html#team=France&match=IRE-ARG-2021-11-21-001',
    );
    await page.waitForFunction(() => document.querySelector('.fchip.warn'));
    assert.match(
      await page.locator('.fchip.warn').innerText(),
      /hidden by your current filters/,
    );
    await page.evaluate(() => {
      window.resetHashEvents = 0;
      window.addEventListener('hashchange', () => window.resetHashEvents++);
    });
    await page.locator('#reset').click();
    await page.waitForFunction(() => !document.querySelector('.fchip.warn'));
    assert.equal(await page.evaluate(() => __ARCHIVE.state().team), '');
    assert.equal(await page.locator('.fchip.warn').count(), 0);
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => window.resetHashEvents), 0);
    await page.locator('#f-team').selectOption('France');
    await page.locator('#chipclear').click();
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => window.resetHashEvents), 0);
    assert.equal(await page.evaluate(() => __ARCHIVE.state().team), '');
    console.log(
      'PASS match link notices: unknown, filtered, reset, same-team controls and shared links',
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
