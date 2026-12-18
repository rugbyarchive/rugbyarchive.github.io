const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const base = process.env.SITE_URL || 'http://127.0.0.1:8870/';
  try {
    for (const width of [1440, 390]) {
      const p = await b.newPage({ viewport: { width, height: 900 } });
      let requests = 0,
        fail = true;
      let resume;
      const gate = new Promise(resolve => { resume = resolve; });
      await p.route('**/data/recorded-references.js*', async (route) => {
        if (!fail) await gate;
        requests++;
        return fail ? route.abort() : route.continue();
      });
      await p.goto(base + 'index.html#match=ENG-SCO-2009-03-21-001');
      if (width < 700) await p.locator('dialog.mobile-match[open]').waitFor();
      const button = p.locator('[data-recorded-references]:visible').first();
      await button.waitFor();
      assert.equal(
        requests,
        0,
        'References must not download before requested',
      );
      await button.click();
      await p
        .getByText(
          'Recorded references could not load. Select the button again to retry.',
          { exact: true },
        )
        .waitFor();
      fail = false;
      await button.click();
      const copy = p.locator('.drawer:visible .copylink').first();
      await copy.evaluate(el => {
        el.scrollIntoView({block:'center'});
        el.focus({preventScroll:true});
      });
      resume();
      await p
        .getByText(
          'Ian Bronderson, The Five Nations / Six Nations 1970–2009: A Complete Record (2009)',
          { exact: true },
        )
        .waitFor();
      assert.equal(await button.getAttribute('aria-expanded'), 'true');
      assert(await copy.evaluate(el => {
        const r = el.getBoundingClientRect();
        const box = el.closest('.mobile-match-content, #tablewrap').getBoundingClientRect();
        return document.activeElement === el && r.top >= Math.max(0, box.top)-1 &&
          r.bottom <= Math.min(innerHeight, box.bottom)+1;
      }), 'The focused copy button must remain visible after references load');
      const output = button.locator('xpath=following-sibling::div');
      assert.match(await output.innerText(), /have not been rechecked/);
      if (process.env.EVIDENCE_DIR)
        await button.locator('xpath=ancestor::section[1]').screenshot({
          path: process.env.EVIDENCE_DIR + '/recorded-books-' + width + '.png',
        });
      assert.equal(requests, 2);
      if (width > 700) {
        await p.locator('#tablewrap').evaluate((el) => {
          el.scrollTop += 12;
          el.dispatchEvent(new Event('scroll'));
        });
        await p.waitForTimeout(100);
        assert.match(
          await button.locator('xpath=following-sibling::div').innerText(),
          /Bronderson/,
        );
      }
      await button.click();
      assert.equal(await button.getAttribute('aria-expanded'), 'false');
      await button.click();
      assert.equal(requests, 2);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.evaluate(() => {
        RUGBY_RECORDED_REFERENCES.books.bronderson2009 =
          '<img src=x onerror="window.referenceInjection=1">';
      });
      // Keep the deliberately mutated in-memory book label while changing matches.
      await p.evaluate(() => { location.hash = 'match=ENG-FRA-2009-03-15-001'; });
      const next = p
        .locator('[data-recorded-references="ENG-FRA-2009-03-15-001"]:visible')
        .first();
      await next.click();
      await next
        .locator('xpath=following-sibling::div')
        .getByText('<img src=x onerror="window.referenceInjection=1">', {
          exact: true,
        })
        .waitFor();
      assert.equal(
        await p.evaluate(() => window.referenceInjection),
        undefined,
      );
      await p.close();
    }
    console.log(
      'PASS recorded references: requested-only download, honest attribution, retry, collapse, cache and hostile text at desktop/phone widths',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
