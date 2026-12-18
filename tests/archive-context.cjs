const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = process.env.SITE_URL;
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1440]) {
      const p = await b.newPage({ viewport: { width, height: 844 } });
      p.setDefaultTimeout(12000);
      await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      for (const [page, name] of [
        ['about.html', "About Nuck's Rugby Archive"],
        ['report.html', 'Report a match error'],
        ['report.html?general=1', 'Send general feedback'],
      ]) {
        await p.goto(url + page);
        const heading = p.getByRole('heading', { level: 1, name, exact: true });
        await heading.waitFor();
        assert.equal(await p.locator('h1').count(), 1);
        assert(await heading.evaluate((n) => Boolean(n.closest('main'))));
        assert.equal(
          await p.locator('.site-brand a').getAttribute('href'),
          'index.html',
        );
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
      await p.goto(url + 'rankings.html#source=archive&date=1946-06-30');
      await p.waitForFunction(() => window.__TM);
      const empty = p.locator('#empty'),
        idle = p.locator('#show-idle-teams'),
        sub = p.locator('#k-no1-sub');
      assert.match(await empty.innerText(), /No active teams/);
      assert.match(await sub.textContent(), /idle for over four years/i);
      assert.match(
        await p.locator('#rulenote').textContent(),
        /Wartime interruption/,
      );
      const count = await p.locator('#k-matches').textContent();
      assert(Number(count.replace(/,/g, '')) > 0);
      assert(await idle.isVisible());
      assert(
        await empty.evaluate(
          (el) => el.getBoundingClientRect().width <= innerWidth,
        ),
      );
      assert(
        await idle.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          return (
            rect.left >= 0 && rect.right <= innerWidth && rect.height >= 44
          );
        }),
      );
      assert.equal(
        await idle.evaluate(
          (n) => n.closest('[role="rowgroup"], [role="table"]') === null,
        ),
        true,
      );
      await idle.focus();
      await p.keyboard.press('Enter');
      assert.equal(await p.locator('#k-no1').textContent(), 'South Africa');
      assert.equal(await p.locator('#k-matches').textContent(), count);
      assert(await p.evaluate(() => document.activeElement.id === 'tablewrap'));
      assert.equal(
        await p
          .locator('#f-dormant [data-v="show"]')
          .getAttribute('aria-pressed'),
        'true',
      );
      assert.equal(await empty.isVisible(), false);
      assert.equal(new URL(p.url()).hash.includes('dormant=show'), true);
      await p.reload();
      await p.waitForFunction(
        () => window.__TM && __TM.state().dormant === 'show',
      );
      assert.equal(await p.locator('#k-no1').textContent(), 'South Africa');
      const set = (o) => p.evaluate((o) => __TM.set(o), o);
      // A search can match a side removed by the activity filter.
      await set({ date: '2026-09-06', dormant: 'hide', find: 'cey' });
      assert.match(await empty.innerText(), /Only idle teams match/);
      assert(await idle.isVisible());
      assert.match(await p.locator('#related-teams').innerText(), /Sri Lanka/);
      await idle.focus();
      await p.keyboard.press('Enter');
      assert.equal(await p.evaluate(() => document.activeElement.id), 'tablewrap');
      assert.equal(await p.evaluate(() => __TM.state().find), 'cey');
      assert.equal(await p.evaluate(() => __TM.view().length), 1);
      assert.equal(await p.locator('#ranked-label').textContent(), 'ranked team');
      assert(!(await empty.isVisible()));
      await set({ date: '1925-01-01', dormant: 'hide', find: 'Ceylon' });
      assert.match(await empty.innerText(), /No teams match/);
      assert(!(await idle.isVisible()));
      const miss = 'NoSuchRugbyTeam';
      await set({ date: '1946-06-30', dormant: 'hide', find: miss });
      assert.match(await empty.innerText(), /No active teams/);
      await idle.click();
      assert.match(await empty.innerText(), /No teams match your search/);
      assert(!(await idle.isVisible()));
      for (const date of ['1918-06-01', '1943-06-01', '1944-06-01']) {
        await set({ date, find: '', dormant: 'hide' });
        assert.match(
          await p.locator('#rulenote').textContent(),
          /Wartime interruption/,
        );
        if (await p.evaluate(() => __TM.view().length > 0)) {
          assert.match(await sub.textContent(), /wartime inactivity/i);
          assert(!(await empty.isVisible()));
        } else assert.match(await empty.innerText(), /No active teams/);
        await set({ dormant: 'show' });
        assert(!(await empty.isVisible()));
      }
      for (const dormant of ['hide', 'show']) {
        await set({ date: '1871-01-01', dormant });
        assert.match(await empty.innerText(), /No team has played yet/);
        assert(!(await idle.isVisible()));
        assert.equal(await set({ date: '1871-03-27' }), 2);
        assert.equal(await p.locator('#k-no1').textContent(), 'Scotland');
        assert(!/wartime/i.test(await sub.textContent()));
        await set({ find: miss });
        assert.match(await empty.innerText(), /No teams match your search/);
        await set({ find: '' });
      }
      await p.goto(
        url + 'rankings.html?test=snapshot#source=world&date=2024-06-10',
      );
      await p.waitForFunction(
        () =>
          window.__TM &&
          __TM.state().source === 'world' &&
          __TM.view().length > 0,
      );
      await set({ find: miss });
      assert.match(await empty.innerText(), /No teams match your search/);
      assert(!(await idle.isVisible()));
      await set({ find: '' });
      assert(!(await empty.isVisible()));
      assert.match(await sub.textContent(), /published rating/);
      assert.deepEqual(errors, []);
      await p.close();
      console.log(
        'PASS',
        width,
        'headings and home links, both report modes, wartime, recovery, keyboard, reload, search, earliest date and official table',
      );
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
