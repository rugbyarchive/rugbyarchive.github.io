const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(process.env.SITE_URL + 'rankings.html');
    await page.waitForFunction(() => window.__TM);
    const play = await page.locator('#play').textContent();
    for (const selector of ['.tmextras', '.tmoptions', '.tmcontext']) {
      const details = page.locator(selector);
      const summary = details.locator(':scope > summary');
      const initiallyOpen = await details.evaluate((e) => e.open);
      await summary.focus();
      await page.keyboard.press('Space');
      await page.waitForFunction(({ selector, expected }) => document.querySelector(selector).open === expected, { selector, expected: !initiallyOpen });
      assert.equal(await page.locator('#play').textContent(), play, 'Space on a summary must not start playback');
      await summary.focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(({ selector, expected }) => document.querySelector(selector).open === expected, { selector, expected: initiallyOpen });
    }
    console.log('PASS disclosure keyboard: Space and Enter toggle ranking sections without starting playback');
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
