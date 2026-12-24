const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const proof = [];
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [320, 390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 925 },
        isMobile: width < 700, hasTouch: width < 700, reducedMotion: 'no-preference' });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route(/cloudflareinsights|formspree/, route => route.abort());
      for (const [source, unit] of [['archive', 'match'], ['world', 'snapshot'], ['world', 'month']]) {
        await page.goto('about:blank');
        await page.goto(process.env.SITE_URL + 'rankings.html#source=' + source + '&date=2023-10-31&unit=' + unit);
        await page.waitForFunction(([src, u]) => window.__TM?.state().source === src &&
          document.querySelector('#step-unit').value === u, [source, unit]);
        if (!await page.locator('#previous').isVisible()) await page.locator('#time-travel-toggle').click();
        const speed = page.locator('#speed button[data-v="4"]');
        await speed.click();
        await speed.focus();
        const status = page.locator('#step-status');
        const normal = await status.textContent();
        assert(normal.includes('4× = 1.25 seconds'));
        const date = await page.locator('#datebox').inputValue();
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.waitForFunction(() => document.getElementById('play').disabled);
        const manual = await status.textContent();
        const focus = await page.evaluate(() => document.activeElement.id);
        const visible = await speed.isVisible();
        assert.equal(await page.locator('#datebox').inputValue(), date);
        assert.equal(visible, false);
        assert.equal(focus, 'step-unit');
        assert.equal(manual, normal.split(' · 4×')[0] + ' · Manual stepping');
        await page.locator('#previous').click();
        const step = await status.textContent();
        const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#export').evaluate(el => el.click())]);
        const csv = fs.readFileSync(await file.path(), 'utf8').split(/\r?\n/).find(row => row.startsWith('Step,'));
        assert(csv && csv.includes(step));
        assert(step.endsWith(' · Manual stepping') && !step.includes('seconds per'));
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.waitForFunction(() => !document.getElementById('play').disabled);
        const restored = await status.textContent();
        assert(await speed.isVisible());
        assert(restored.includes('4× = 1.25 seconds') && !restored.includes('Manual stepping'));
        proof.push({width, source, unit, date, normal, manual, visible, focus, step, csv, restored});
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
  if (process.env.MANUAL_PROOF) fs.writeFileSync(process.env.MANUAL_PROOF, JSON.stringify(proof, null, 2));
  console.log('PASS reduced motion, focus, manual stepping, export and speed restoration', proof.length);
})().catch(error => { console.error(error); process.exitCode = 1; });

