// Published ranking steps use match identities, so earlier insertions cannot move a bookmark.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');

(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
  });
  const errors = [];
  const game = 'BFA-ZWE-2021-07-18-001';
  const base = process.env.SITE_URL + 'rankings.html#';
  const day = 'source=archive&date=2021-07-18';
  const step = day + '&unit=match&after=';

  async function check(page, link, ids, download = false) {
    await page.goto(base + link);
    await page.reload();
    await page.waitForFunction(() => window.__TM && window.__TM.view().length);
    if (link.includes('source=world')) {
      await page.waitForFunction(
        () =>
          window.__TM.state().source === 'world' &&
          document
            .querySelector('#rulenote')
            .textContent.includes('actual positions'),
      );
    }
    const note = page.locator('#rulenote');
    assert.equal(
      await note.locator('a[href="about.html#host-allowance"]').count(),
      Number(ids.length > 0),
      link,
    );
    const matches = await note
      .locator('a[href^="index.html#match="]')
      .evaluateAll((links) => links.map((a) => a.hash.slice(7)));
    assert.deepEqual(matches, ids, link);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    if (!download) return;
    await page.evaluate(() => {
      const button = document.querySelector('#export');
      for (
        let d = button.closest('details');
        d;
        d = d.parentElement.closest('details')
      )
        d.open = true;
    });
    const pending = page.waitForEvent('download');
    await page.locator('#export').click();
    const file = await pending;
    const raw = await fs.readFile(await file.path(), 'utf8');
    const notices = raw
      .split(/\r?\n/)
      .filter((t) => t.startsWith('Home advantage,'));
    assert.equal(notices.length, ids.length);
    ids.forEach((id, i) =>
      assert(
        notices[i].includes(
          'https://rugbyarchive.github.io/index.html#match=' + id,
        ),
      ),
    );
    await file.delete();
  }

  try {
    for (const width of [390, 1280]) {
      const p = await browser.newPage({
        viewport: { width, height: 860 },
        reducedMotion: 'reduce',
      });
      p.on('pageerror', (e) => errors.push(e.message));
      await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
      await check(
        p,
        step + encodeURIComponent(JSON.stringify(['Uruguay', 'Chile', 15, 10])),
        [],
        true,
      );
      assert.match(
        await p.locator('#step-status').innerText(),
        /match 1 of 3/i,
      );
      await check(
        p,
        step +
          encodeURIComponent(
            JSON.stringify(['Burkina Faso', 'Zimbabwe', 3, 101]),
          ),
        [game],
        true,
      );
      assert.match(
        await p.locator('#step-status').innerText(),
        /match 3 of 3/i,
      );
      await check(p, day + '&find=Chile', [], true);
      await check(p, day + '&find=Burkina', [game]);
      await check(p, day + '&find=Zimbabwe', [game]);
      await check(
        p,
        'source=archive&date=2025-07-19&find=Uganda',
        [
          'KEN-UGA-2025-07-08-001',
          'MAR-UGA-2025-07-13-001',
          'CIV-UGA-2025-07-19-001',
        ],
        true,
      );
      await check(p, 'source=archive&date=2025-07-19&find=Kenya', [
        'KEN-UGA-2025-07-08-001',
      ]);
      await check(p, 'source=world&date=2021-07-19', [], true);
      const langford = 'BRA-CAN-2018-02-17-001';
      await check(p, 'source=archive&date=2018-02-16', []);
      await check(p, 'source=archive&date=2018-02-17&find=Brazil', [langford], true);
      await check(p, 'source=archive&date=2018-02-19&find=Canada', [langford], true);
      await check(p, 'source=archive&date=2018-02-17&find=Chile', []);
      await check(p, 'source=archive&date=2018-02-20', []);
      await check(p, 'source=world&date=2018-02-19', [], true);
      const denver = 'SAM-USA-2025-09-14-001';
      await check(p, 'source=archive&date=2025-09-13', []);
      await check(p, 'source=archive&date=2025-09-14&find=USA', [denver], true);
      await check(p, 'source=archive&date=2025-09-15&find=Samoa', [denver], true);
      await check(p, 'source=archive&date=2025-09-14&find=Fiji', []);
      await check(p, 'source=archive&date=2025-09-16', []);
      await check(p, 'source=world&date=2025-09-15', [], true);
      await p.emulateMedia({ reducedMotion: 'no-preference' });
      await check(
        p,
        'source=archive&date=2025-07-19&unit=calendar-day&find=Uganda',
        [
          'KEN-UGA-2025-07-08-001',
          'MAR-UGA-2025-07-13-001',
          'CIV-UGA-2025-07-19-001',
        ],
      );
      const play = p.locator('#play');
      if (!(await play.isVisible()))
        await p.locator('#time-travel-toggle').click();
      const links = p.locator('#rulenote a');
      await links.first().evaluate((link) => {
        const panel = link.closest('details');
        if (panel) panel.open = true;
      });
      const initialDay = await p.evaluate(() => window.__TM.state().day);
      for (const target of [links.first(), links.last()]) {
        await play.click();
        assert.equal(await play.getAttribute('aria-pressed'), 'true');
        await target.focus();
        assert.equal(await play.getAttribute('aria-pressed'), 'false');
        await p.keyboard.press('ArrowRight');
        assert(await target.evaluate((a) => a === document.activeElement));
        assert.equal(
          await p.evaluate(() => window.__TM.state().day),
          initialDay,
        );
      }
      await play.click();
      await p.waitForFunction((d) => window.__TM.state().day > d, initialDay);
      await play.click();
      assert.equal(await play.getAttribute('aria-pressed'), 'false');
      await links.last().press('Enter');
      await p.waitForURL('**/index.html#match=CIV-UGA-2025-07-19-001');
      await p.waitForFunction(() => !!window.__ARCHIVE);
      await p.close();
    }
    assert.deepEqual(errors, []);
    console.log(
      'Passed 28 ranking link cases and 16 CSV checks plus replay focus, restart and activation across two widths.',
    );
  } finally {
    await browser.close();
  }
})();
