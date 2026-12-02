const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1440]) {
      const p = await browser.newPage({ viewport: { width, height: 900 } });
      await p.goto(process.env.SITE_URL + 'index.html');
      await p.waitForFunction(() => window.__ARCHIVE);
      if (width < 701) await p.locator('#filtertoggle').click();
      assert.equal(await p.locator('#f-side button:disabled').count(), 4);
      assert.equal(
        await p.locator('#f-mclass [data-v="4"]').isVisible(),
        false,
      );
      assert.equal(
        await p.locator('#f-mclass [data-v="4"]').isDisabled(),
        true,
      );
      for (const id of ['f-team', 'f-opp'])
        assert.equal(
          await p.locator('#' + id).getAttribute('aria-describedby'),
          'team-count-note',
        );
      assert.match(
        await p.locator('#team-count-note').innerText(),
        /all archive matches, before other filters/,
      );
      const before = await p
        .locator('#f-team option[value="France"]')
        .first()
        .innerText();
      await p.locator('#f-year-from').fill('2020');
      assert.equal(
        await p.locator('#f-team option[value="France"]').first().innerText(),
        before,
      );
      await p.selectOption('#f-opp', 'France');
      assert.equal(await p.locator('#f-side button:disabled').count(), 4);
      await p.selectOption('#f-opp', '');
      await p.selectOption('#f-team', 'France');
      assert.equal(await p.locator('#f-side button:disabled').count(), 0);
      await p.locator('#reset').click();
      assert.equal(await p.locator('#f-side button:disabled').count(), 4);
      // Future data must be able to make the classification filter available again.
      await p.route('**/data/archive-data.js*', async (route) => {
        const response = await route.fetch();
        const text = await response.text();
        const start = text.indexOf('{'),
          end = text.lastIndexOf('}');
        const d = JSON.parse(text.slice(start, end + 1));
        d.rows[0][d.fields.indexOf('match_class')] = 4;
        await route.fulfill({
          response,
          body: text.slice(0, start) + JSON.stringify(d) + text.slice(end + 1),
        });
      });
      await p.reload();
      await p.waitForFunction(() => window.__ARCHIVE);
      if (width < 701) await p.locator('#filtertoggle').click();
      assert.equal(await p.locator('#f-mclass [data-v="4"]').isVisible(), true);
      assert.equal(
        await p.locator('#f-mclass [data-v="4"]').isDisabled(),
        false,
      );
      await p.locator('#f-mclass [data-v="4"]').click();
      assert.equal((await p.locator('#rowcount').innerText()).trim(), '1');
      await p.close();
    }
    console.log(
      'PASS filter availability: team-only home/away controls; explicitly global team counts; absent classification hidden and re-enabled by fixture data; phone/desktop',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
