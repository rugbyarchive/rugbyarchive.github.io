const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const base = process.env.SITE_URL;
  try {
    for (const [width, theme, js] of [
      [320, 'light', true],
      [390, 'terminal', true],
      [1440, 'light', true],
      [1440, 'terminal', true],
      [390, 'terminal', false],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height: 900 },
        javaScriptEnabled: js,
      });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.addInitScript((v) => localStorage.setItem('rugby-theme', v), theme);
      await p.goto(new URL('about.html#national-tests-2012', base).href);
      const panel = p.locator('#national-tests-2012');
      assert.equal(await panel.count(), 1);
      assert.match(await panel.innerText(), /132 team appearances across 76 matches/);
      const toggle = panel.locator('summary');
      await toggle.focus();
      await p.keyboard.press('Enter');
      const table = panel.getByRole('region', { name: '2012 national Test counts' });
      await table.waitFor();
      await table.focus();
      assert.ok(await table.evaluate((el) => document.activeElement === el));
      const rows = await table.locator('tbody tr').evaluateAll((r) =>
        r.map((x) => [...x.cells].map((v) => v.innerText)),
      );
      assert.equal(new Set(rows.map((r) => r[0])).size, 20);
      assert.ok(rows.every((r) => r[1] === r[2]));
      assert.equal(rows.reduce((n, row) => n + Number(row[2]), 0), 132);
      assert.deepEqual(rows.find((r) => r[0] === 'Argentina'), ['Argentina', '12', '12']);
      assert.equal(await panel.locator('li a').count(), 5);
      assert.match(await panel.innerText(), /19–33/);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (process.env.AUDIT_SCREENSHOTS && js) {
        await table.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await p.screenshot({ path: process.env.AUDIT_SCREENSHOTS + '/table-' + width + '-' + theme + '.png' });
      }
      const download = panel.locator('a[download]');
      const response = await p.request.get(new URL(await download.getAttribute('href'), base).href);
      assert.equal(response.status(), 200);
      const csv = await response.text();
      assert.equal(csv.trim().split(/\r?\n/).length, 133);
      assert.equal(new Set(csv.match(/\/match\/\d+/g)).size, 76);
      if (js) {
        await panel.getByRole('link', { name: 'Russia v Uruguay' }).click();
        const notes = p.locator('.drawer:visible .match-evidence').first();
        await notes.getByText(/Test listings for Russia/).waitFor();
        assert.match(await notes.innerText(), /19–13/);
        assert.equal(await notes.locator('a[href$="/match/13742"]').count(), 1);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      assert.deepEqual(errors, []);
      await p.close();
    }
    console.log('PASS 20 teams and 132 Test appearances, 76 results, 5 differences, download, keyboard, both themes, no-JS, 320/390/1440.');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

