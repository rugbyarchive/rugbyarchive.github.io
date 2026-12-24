const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const base = process.env.SITE_URL || 'http://127.0.0.1:8870/';
  const report = [];
  try {
    for (const width of [1440, 390]) {
      const p = await b.newPage({ viewport: { width, height: 900 } });
      let requests = 0,
        fail = true;
      let resume;
      const gate = new Promise((resolve) => {
        resume = resolve;
      });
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
      await copy.evaluate((el) => {
        el.scrollIntoView({ block: 'center' });
        el.focus({ preventScroll: true });
      });
      resume();
      await p
        .getByText(
          'Ian Bronderson, The Five Nations / Six Nations 1970–2009: A Complete Record (2009)',
          { exact: true },
        )
        .waitFor();
      assert.equal(await button.getAttribute('aria-expanded'), 'true');
      assert(
        await copy.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const box = el
            .closest('.mobile-match-content, #tablewrap')
            .getBoundingClientRect();
          return (
            document.activeElement === el &&
            r.top >= Math.max(0, box.top) - 1 &&
            r.bottom <= Math.min(innerHeight, box.bottom) + 1
          );
        }),
        'The focused copy button must remain visible after references load',
      );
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
      for (const motion of ['event', 'pixel', 'still', 'drag']) {
        await button.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await p.evaluate(
          () =>
            new Promise((end) =>
              requestAnimationFrame(() => requestAnimationFrame(end)),
            ),
        );
        await button.waitFor({ state: 'visible' });
        const box = await button.evaluate((el) =>
          el.getBoundingClientRect().toJSON(),
        );
        assert(box.width && box.height);
        const x = box.x + box.width / 2,
          y = box.y + box.height / 2;
        await p.mouse.move(x, y);
        await p.mouse.down();
        const isTarget = await button.evaluate(
          (el, point) => {
            window._pressEl = el;
            return document.elementFromPoint(point.x, point.y) === el;
          },
          { x, y },
        );
        assert(isTarget);
        await p.evaluate(async (motion) => {
          const panel = document.querySelector('#tablewrap');
          if (motion === 'event') panel.dispatchEvent(new Event('scroll'));
          if (motion === 'pixel' || motion === 'drag')
            panel.scrollTop += panel.scrollTop > 0 ? -1 : 1;
          await new Promise((end) =>
            requestAnimationFrame(() => requestAnimationFrame(end)),
          );
        }, motion);
        const state = await button.evaluate(
          (el, point) => ({
            same: el === window._pressEl,
            under: el === document.elementFromPoint(point.x, point.y),
          }),
          { x, y },
        );
        if (motion === 'drag') await p.mouse.move(x, y + 70);
        await p.mouse.up();
        await p.evaluate(
          () =>
            new Promise((end) =>
              requestAnimationFrame(() => requestAnimationFrame(end)),
            ),
        );
        const expanded = await button.getAttribute('aria-expanded');
        report.push({ width, motion, ...state, expanded });
        assert(state.under && state.same, JSON.stringify(report.at(-1)));
        assert.equal(expanded, motion === 'drag' ? 'true' : 'false');
        if (expanded === 'false') await button.click();
      }
      if (width > 700) {
        // A deliberate long scroll still needs the next rows while held.
        await button.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await p.evaluate(
          () =>
            new Promise((end) =>
              requestAnimationFrame(() => requestAnimationFrame(end)),
            ),
        );
        await button.waitFor({ state: 'visible' });
        const box = await button.evaluate((el) =>
          el.getBoundingClientRect().toJSON(),
        );
        assert(box.width && box.height);
        await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await p.mouse.down();
        await button.evaluate((el) => {
          window._pressEl = el;
        });
        await p.locator('#tablewrap').evaluate((w) => {
          if (w.scrollTop < 200) throw Error('Test requires an older match');
          w.scrollTop = 0;
        });
        await p.waitForFunction(() =>
          [...document.querySelectorAll('#tablewrap .trow')].some((el) => {
            const r = el.getBoundingClientRect(),
              w = document.getElementById('tablewrap').getBoundingClientRect();
            return (
              r.bottom > w.top &&
              r.top < w.bottom &&
              /2026/.test(el.textContent) &&
              !window._pressEl.isConnected
            );
          }),
        );
        await p.mouse.up();
      }
      await p.close();
    }
    console.log(report);
  } finally {
    if (process.env.PRESS_PROOF)
      require('node:fs').writeFileSync(
        process.env.PRESS_PROOF,
        JSON.stringify(report, null, 2),
      );
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
