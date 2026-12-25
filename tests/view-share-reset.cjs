// A displayed manual link expires when the selected view changes.
const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true }),
    log = [];
  try {
    for (const tool of ['index', 'scoring', 'head-to-head', 'rankings'])
      for (const width of [320, 1440]) {
        const phone = width === 320,
          theme = phone ? 'light' : 'terminal',
          errors = [];
        const p = await b.newPage({
          viewport: { width, height: 860 },
          hasTouch: phone,
          isMobile: phone,
          reducedMotion: 'reduce',
        });
        p.setDefaultTimeout(15000);
        try {
          p.on('pageerror', (e) => errors.push(e.message));
          await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
          await p.addInitScript((t) => {
            if (location.protocol.startsWith('http')) localStorage.setItem('rugby-theme', t);
            Object.defineProperty(navigator, 'clipboard', { value: undefined });
          }, theme);
          await p.goto(
            new URL(
              tool + '.html' + (tool === 'head-to-head' ? '#a=France&b=New%20Zealand' : ''),
              process.env.SITE_URL,
            ).href,
          );
          const button = p.locator('#copy-view-link');
          if (!(await button.isVisible())) {
            const details = button.locator('xpath=ancestor::details[not(@open)]/summary').first();
            if (await details.count()) await details.click();
            else await p.getByText('More actions', { exact: true }).first().click();
          }
          await button.waitFor();
          const field = p.getByRole('textbox', { name: 'Link to this view', exact: true });
          const original = p.url();
          if (phone) await button.tap();
          else await button.press('Enter');
          await field.waitFor();
          assert.equal(await field.inputValue(), original);
          const box = await field.evaluate((e) => ({
            full:
              e.getBoundingClientRect().bottom <= innerHeight + 1 &&
              e.getBoundingClientRect().top >= -1,
            left: e.getBoundingClientRect().left,
            right: e.getBoundingClientRect().right,
            width: innerWidth,
            fits: e.scrollWidth <= e.clientWidth + 1,
            wrapped: e.scrollHeight <= e.clientHeight + 1,
          }));
          assert(
            box.full && box.left >= -1 && box.right <= box.width + 1 && box.fits && box.wrapped,
            JSON.stringify(box),
          );
          assert(
            await field.evaluate(
              (e) => e.readOnly && e.selectionEnd === e.value.length && e.selectionStart === 0,
            ),
          );
          assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          if (process.env.VIEW_RESET_PROOF)
            await p.screenshot({
              path: process.env.VIEW_RESET_PROOF.replace('.json', '-' + tool + '-' + width + '.png'),
            });
          if (tool === 'index') {
            if (phone) await p.locator('#filtertoggle').tap();
            await p.locator('#f-team').selectOption('Ireland');
            if (phone) await p.locator('.mobile-filter-footer .mobile-primary').tap();
          }
          if (tool === 'head-to-head') await p.locator('#f-b').selectOption('Ireland');
          if (tool === 'scoring') await p.locator('#f-show [data-v=flip]').evaluate((el) => el.click());
          if (tool === 'rankings')
            await p.locator('#datebox').evaluate((el) => {
              el.value = '2020-11-01';
              el.dispatchEvent(new Event('change', { bubbles: true }));
            });
          await p.waitForFunction((h) => location.href !== h, original);
          await field.waitFor({ state: 'hidden' });
          assert.deepEqual(
            await p.evaluate(() => {
              let b = document.querySelector('#copy-view-link');
              return [
                b.nextElementSibling.textContent,
                b.nextElementSibling.nextElementSibling.querySelector('textarea').value,
              ];
            }),
            ['', ''],
          );
          if (!(await button.isVisible()))
            await p.getByText('More actions', { exact: true }).first().click();
          if (phone) await button.tap();
          else await button.press('Enter');
          await field.waitFor();
          assert.equal(await field.inputValue(), p.url());
          assert.notEqual(p.url(), original);
          const close = p.getByRole('button', { name: 'Close link', exact: true });
          await close.press('Enter');
          assert(await button.evaluate((e) => e === document.activeElement));
          assert.deepEqual(errors, []);
          log.push({ tool, width, theme, box, cleared: true, renewed: true, errors });
          console.log('PASS', tool, width);
        } finally {
          await p.close();
        }
      }
    assert.equal(log.length, 8);
    if (process.env.VIEW_RESET_PROOF)
      fs.writeFileSync(process.env.VIEW_RESET_PROOF, JSON.stringify(log, null, 2));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
