const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const measurements = [];
  try {
    for (const width of [320, 390, 700, 1440])
      for (const theme of ['terminal', 'light']) {
        const p = await b.newPage({ viewport: { width, height: 844 } });
        await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
        const errors = [];
        p.on('pageerror', (e) => errors.push(e.message));
        await p.goto(
          process.env.SITE_URL + 'rankings.html#source=archive&date=2022-11-19',
        );
        await p.waitForFunction(() => window.__TM);
        await p
          .locator('#themeswitch [data-theme="' + theme + '"]')
          .dispatchEvent('click');
        const button = p.locator('#time-travel-toggle');
        const geometry = () =>
          p.evaluate(() => ({
            timebar: document.querySelector('.timebar').getBoundingClientRect()
              .height,
            table:
              document.querySelector('#tablehead').getBoundingClientRect().top +
              scrollY,
          }));
        if (width <= 700) {
          assert(await button.isVisible());
          assert.equal(await button.getAttribute('aria-expanded'), 'false');
          assert(!(await p.locator('#datebox').isVisible()));
          assert(await p.locator('#asat-date').isVisible());
          const before = await geometry();
          await button.focus();
          await p.keyboard.press('Enter');
          assert.equal(await button.getAttribute('aria-expanded'), 'true');
          assert(await p.locator('#datebox').isVisible());
          const after = await geometry();
          assert(after.timebar - before.timebar > 100);
          measurements.push({
            width,
            theme,
            collapsed: before,
            expanded: after,
          });
          await p.locator('#datebox').fill('2022-11-12');
          await p.locator('#datebox').dispatchEvent('change');
          assert(p.url().includes('date=2022-11-12'));
          await p.locator('#previous').click();
          assert.notEqual(
            await p.locator('#datebox').inputValue(),
            '2022-11-12',
          );
          await p.locator('#play').click();
          assert.equal(
            await p.locator('#play').getAttribute('aria-pressed'),
            'true',
          );
          await button.focus();
          await p.keyboard.press('Space');
          assert.equal(await button.getAttribute('aria-expanded'), 'false');
          assert.equal(
            await p.locator('#play').getAttribute('aria-pressed'),
            'false',
          );
          assert.equal(
            await p.evaluate(() => document.activeElement.id),
            'time-travel-toggle',
          );
          await p.keyboard.press('Tab');
          assert(
            !(await p.evaluate(
              () =>
                !!document.activeElement.closest(
                  '#timecontrols,#timeline-milestones,#timeline-steps',
                ),
            )),
          );
          // A source change preserves compact view and the selected source remains visible.
          await p.locator('#f-source [data-v="world"]').click();
          await p.waitForFunction(() => __TM.state().source === 'world');
          assert(!(await p.locator('#datebox').isVisible()));
          await button.click();
          await p.locator('#today').click();
          assert.equal(
            await p.locator('#slider').inputValue(),
            await p.locator('#slider').getAttribute('max'),
          );
          const shared = p.url();
          await p.reload();
          await p.waitForFunction(
            () => window.__TM && __TM.state().source === 'world',
          );
          assert.equal(p.url(), shared);
          assert.equal(await button.getAttribute('aria-expanded'), 'false');
          // Desktop remains fully available; narrowing stops hidden playback and returns focus.
          await p.setViewportSize({ width: 1440, height: 844 });
          assert(!(await button.isVisible()));
          assert(await p.locator('#datebox').isVisible());
          await p.locator('#play').click();
          await p.locator('#datebox').focus();
          await p.setViewportSize({ width, height: 844 });
          await p.waitForFunction(
            () => document.activeElement.id === 'time-travel-toggle',
          );
          assert.equal(
            await p.locator('#play').getAttribute('aria-pressed'),
            'false',
          );
          await p.emulateMedia({ reducedMotion: 'reduce' });
          await button.click();
          assert(await p.locator('#play').isDisabled());
          assert(await p.locator('#motion-note').isVisible());
          await button.click();
        } else {
          assert(!(await button.isVisible()));
          assert(await p.locator('#datebox').isVisible());
          measurements.push({ width, theme, ...(await geometry()) });
        }
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        );
        assert.deepEqual(errors, []);
        if (
          process.env.AUDIT_SCREENSHOT &&
          width === 390 &&
          theme === 'terminal'
        )
          await p.screenshot({
            path: process.env.AUDIT_SCREENSHOT,
            fullPage: true,
          });
        await p.close();
      }
    console.log(JSON.stringify(measurements));
    console.log(
      'PASS mobile timeline: compact controls, source/date visibility, keyboard expansion, hidden playback stop, stepping and latest official, shared-link reload, resize focus, reduced motion, both themes and desktop',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
