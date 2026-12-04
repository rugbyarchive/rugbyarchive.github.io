const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [390, 1440]) {
      const p = await browser.newPage({ viewport: { width, height: 900 } });
      for (const source of ['archive', 'world']) {
        await p.goto(
          process.env.SITE_URL +
            'rankings.html#source=' +
            source +
            '&date=2020-01-31&unit=month',
        );
        await p.waitForFunction(
          (source) =>
            window.__TM &&
            __TM.state().source === source &&
            document.querySelector('#datebox').value === '2020-01-31',
          source,
        );
        const step = async (dir, expected) => {
          await p.evaluate((dir) => __TM.step(dir), dir);
          assert.equal(await p.locator('#datebox').inputValue(), expected);
        };
        await step(1, '2020-02-29');
        await p.locator('#speed [data-v="2"]').dispatchEvent('click');
        await step(1, '2020-03-31');
        await step(-1, '2020-02-29');
        await step(-1, '2020-01-31');
        await p.evaluate(() => __TM.set({ date: '2021-01-31', unit: 'month' }));
        await step(1, '2021-02-28');
        await step(1, '2021-03-31');
        await p.evaluate(() => __TM.set({ date: '2020-02-29', unit: 'year' }));
        for (const date of [
          '2021-02-28',
          '2022-02-28',
          '2023-02-28',
          '2024-02-29',
        ])
          await step(1, date);
        await step(-1, '2023-02-28');
        // Deliberately choosing the displayed short-month date starts a new sequence.
        await p.locator('#datebox').dispatchEvent('change');
        await step(1, '2024-02-28');
        await p.evaluate(() => __TM.set({ date: '2021-01-31', unit: 'month' }));
        await step(1, '2021-02-28');
        // A shared URL represents the selected date, not hidden navigation history.
        await p.reload();
        await p.waitForFunction(
          () =>
            window.__TM &&
            document.querySelector('#datebox').value === '2021-02-28',
        );
        await step(1, '2021-03-28');
        await p.evaluate(() => __TM.set({ date: '2021-01-31', unit: 'month' }));
        await step(1, '2021-02-28');

        if (await p.locator('#time-travel-toggle').isVisible())
          await p.locator('#time-travel-toggle').click();
        await p.selectOption('#step-unit', 'year');
        await step(1, '2022-02-28');
        await p.selectOption('#step-unit', 'month');
        await step(1, '2022-03-28');
      }
      await p.close();
    }
    console.log(
      'PASS calendar stepping: month-end recovery, reverse steps, leap years, explicit date and unit resets, shared-link reload; archive/official, phone/desktop',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
