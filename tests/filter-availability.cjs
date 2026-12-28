const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1440]) {
      const p = await browser.newPage({ viewport: { width, height: 900 } });
      await p.goto(process.env.SITE_URL + 'index.html');
      await p.waitForFunction(() => window.__ARCHIVE);
      if (width < 701) await p.locator('#filtertoggle').click();
      await p.locator('#expand-filter-groups').click();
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
      const response = await p.request.get(process.env.SITE_URL + 'data/archive-data.js');
      const text = await response.text();
      const start = text.indexOf('{'), end = text.lastIndexOf('}');
      const d = JSON.parse(text.slice(start, end + 1));
      d.rows[0][d.fields.indexOf('match_class')] = 4;
      const fixture = text.slice(0, start) + JSON.stringify(d) + text.slice(end + 1);
      const integrity = 'sha256-' + createHash('sha256').update(fixture).digest('base64');
      await p.route('**/data/archive-data-web.js*', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: fixture }));
      // This is a coherent future release fixture, not a bypass of integrity.
      // Change the expected page digest together with its test-only data.
      await p.route('**/index.html', async (route) => {
        const response = await route.fetch();
        let html = await response.text(), replacements = 0;
        html = html.replace(/<script\b[^>]*\bsrc="data\/archive-data-web\.js[^"]*"[^>]*>/g, (tag) => {
          replacements++;
          return tag.replace(/integrity="[^"]*"/, 'integrity="' + integrity + '"');
        });
        assert.equal(replacements, 1);
        html = html.replace(/(<script id="release-integrity" type="application\/json">)(.*?)(<\/script>)/, (_, open, value, close) => {
          const map = JSON.parse(value); map['data/archive-data-web.js'] = integrity;
          return open + JSON.stringify(map) + close;
        });
        await route.fulfill({ response, body: html });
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
