const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const rows = [];
  const search = {
    index: '#team=Ireland',
    rankings: '#date=2020-11-01',
    'head-to-head': '#a=France&b=New%20Zealand',
    scoring: '#show=flip',
  };
  try {
    for (const [tool, hash] of Object.entries(search)) {
      for (const width of [390, 1440, 320]) {
        const errors = [];
        const theme = width === 1440 ? 'terminal' : 'light';
        const p = await browser.newPage({
          viewport: { width, height: 850 },
          reducedMotion: 'reduce',
          hasTouch: width < 700,
          isMobile: width < 700,
        });
        p.setDefaultTimeout(15000);
        p.on('pageerror', (e) => errors.push(e.message));
        await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
        await p.addInitScript((t) => {
          if (location.protocol.startsWith('http')) localStorage.setItem('rugby-theme', t);
          Object.defineProperty(navigator, 'clipboard', { value: undefined });
        }, theme);
        try {
          await p.goto(new URL(tool + '.html' + hash, process.env.SITE_URL).href);
          const help = p.locator('a.export-help');
          const copy = p.locator('#copy-view-link');
          if (!(await help.isVisible())) {
            const parent = help.locator('xpath=ancestor::details[not(@open)]/summary').first();
            await parent.click();
          }
          await help.waitFor();
          if (width !== 1440) {
            await copy.press('Enter');
            await p.getByRole('textbox', { name: 'Link to this view' }).waitFor();
          }
          const before = p.url();
          await help.press('Enter');
          await p.waitForURL('**/about.html#printing');
          await p.goBack();
          await p.waitForFunction(() => !!document.querySelector('#copy-view-link'));
          await p.waitForFunction(() => document.activeElement.matches('a.export-help'), null, { timeout: 1300 })
            .catch(() => {});
          const result = await help.evaluate((a) => {
            const r = a.getBoundingClientRect();
            return {
              focused: document.activeElement === a,
              visible: r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + 1,
              overflow: document.documentElement.scrollWidth > innerWidth + 1,
              active: document.activeElement.tagName,
              target: a.href,
            };
          });
          if (tool === 'index') {
            assert.equal(await p.locator('#f-team').inputValue(), 'Ireland');
            assert.equal((await p.locator('#rowcount').textContent()).trim(), '796');
          }
          const same = p.url() === before;
          await p.keyboard.press('Tab');
          const advanced = await copy.evaluate((x) => document.activeElement === x);
          rows.push({ tool, theme, width, before, after: p.url(), same, ...result, advanced, errors });
          console.log(tool, width, same, result.focused, result.visible, advanced);
        } finally {
          await p.close();
        }
      }
    }
  } finally {
    await browser.close();
    if (process.env.PRINT_RETURN_PROOF)
      fs.writeFileSync(process.env.PRINT_RETURN_PROOF, JSON.stringify(rows, null, 2));
  }
  assert.equal(rows.length, 12);
  assert(rows.every((x) => x.same && x.focused && x.visible && x.advanced && !x.overflow && !x.errors.length));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
