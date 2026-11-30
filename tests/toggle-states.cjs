const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  const p = await b.newPage();
  await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
  const selectors = '.segbtns button, #f-era.chips button, #f-dow.chips button';
  async function check() {
    await p.waitForFunction(
      (sel) =>
        Array.from(document.querySelectorAll(sel)).every(
          (b) =>
            b.getAttribute('aria-pressed') ===
            String(b.classList.contains('on')),
        ),
      selectors,
    );
    assert((await p.locator(selectors).count()) > 0);
  }
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 900 });
    for (const page of ['index', 'scoring', 'head-to-head', 'rankings']) {
      await p.goto(process.env.SITE_URL + page + '.html');
      await p.waitForFunction(
        () => window.__ARCHIVE || window.__SC || window.__H2H || window.__TM,
      );
      await check();
      const groups = await p
        .locator('.segbtns, #f-era.chips, #f-dow.chips')
        .evaluateAll((xs) => xs.map((x) => x.id).filter(Boolean));
      for (const id of groups) {
        if (id === 'f-source') continue;
        await p.evaluate((id) => {
          const buttons = Array.from(
            document
              .getElementById(id)
              .querySelectorAll('button:not(:disabled)'),
          );
          if (buttons.length) buttons[buttons.length - 1].click();
        }, id);
        await check();
      }
      if (page === 'index') {
        await p.evaluate(() =>
          __ARCHIVE.setFilters({ team: 'France', opp: '' }),
        );
        if (width === 390) await p.locator('#statstoggle').click();
        assert.equal(await p.locator('#an-title').textContent(), 'France');
        assert(!(await p.locator('#an-sub').textContent()).includes('France'));
        const hash = await p.evaluate(() => location.hash);

        await p.locator('[data-jump-results]').click();
        assert.equal(
          await p.evaluate(() => document.activeElement.id),
          'tablewrap',
        );
        assert.equal(await p.evaluate(() => location.hash), hash);
        assert(await p.locator('#tablewrap').isVisible());
        await p.evaluate(() => __ARCHIVE.reset());
        await check();
      }
      await p.reload();
      await p.waitForFunction(
        () => window.__ARCHIVE || window.__SC || window.__H2H || window.__TM,
      );
      await check();
    }
  }
  await b.close();
  console.log(
    'PASS toggle states: four tools expose initial, changed and reloaded segmented selections; archive reset and weekday/era buttons agree with visible state; summary shortcut reaches matches and focus without changing filters at desktop/phone widths.',
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
