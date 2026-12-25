const { chromium } = require('playwright'),
  fs = require('fs');
(async () => {
  const assert = require('node:assert/strict');
  const log = [],
    b = await chromium.launch({ headless: true, channel: 'msedge' });
  try {
    for (const tool of ['index', 'rankings', 'scoring', 'head-to-head'])
      for (const width of [1440, 390])
        for (const theme of ['light', 'terminal']) {
          const p = await b.newPage({
            viewport: { width, height: 820 },
            hasTouch: width === 390,
            isMobile: width === 390,
            reducedMotion: 'reduce',
          });
          p.setDefaultTimeout(15000);
          const t = { tool, width, theme, errors: [] };
          log.push(t);
          p.on('pageerror', (e) => t.errors.push(e.message));
          try {
            await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
            await p.addInitScript(() =>
              Object.defineProperty(navigator, 'clipboard', {
                value: {
                  writeText: (url) =>
                    new Promise((_, no) => (window.rejectPaste = () => no(new Error('user denied')))),
                },
              }),
            );
            await p.addInitScript((t) => {
              if (location.protocol.startsWith('http')) localStorage.setItem('rugby-theme', t);
            }, theme);
            await p.goto(
              new URL(
                tool + '.html' + (tool === 'head-to-head' ? '#a=France&b=New%20Zealand' : ''),
                process.env.SITE_URL,
              ).href,
              { waitUntil: 'load', timeout: 20000 },
            );
            const trigger = p.locator('#copy-view-link');
            await p.waitForTimeout(300);
            if (!(await trigger.isVisible())) {
              const parent = trigger.locator('xpath=ancestor::details[not(@open)]/summary').first();
              if (await parent.count()) await parent.click();
              else if (await p.getByText('More actions', { exact: true }).count())
                await p.getByText('More actions', { exact: true }).first().click();
            }
            if (!(await trigger.isVisible()) || (await trigger.isDisabled())) {
              t.state = 'button hidden at initial position';
              continue;
            }
            await trigger.press('Enter');
            await p.waitForFunction(() => !!window.rejectPaste);
            await p.keyboard.press('Tab');
            const focus = () =>
              p.evaluate(() => [
                document.activeElement.tagName,
                document.activeElement.id,
                document.activeElement.getAttribute('aria-label'),
                document.activeElement.textContent.trim().slice(0, 35),
              ]);
            t.leftFor = await focus();
            await p.waitForTimeout(180);
            t.before = await focus();
            await p.evaluate(() => window.rejectPaste());
            await p.waitForTimeout(120);
            t.after = await focus();
            t.taken =
              t.after[2] === 'Link to this view' &&
              JSON.stringify(t.before) === JSON.stringify(t.leftFor) &&
              !['BODY', 'HTML'].includes(t.before[0]) &&
              t.before[1] !== 'copy-view-link';
            assert.deepEqual(t.leftFor, t.before);
            assert.deepEqual(t.before, t.after);
            const field = p.locator('.share-fallback textarea');
            assert(await field.isVisible());
            await field.focus();
            const selected = (e) =>
              !!e.value && e.selectionStart === 0 && e.selectionEnd === e.value.length;
            t.manual = await field.evaluate(selected);
            assert(t.manual);
            await p.locator('.share-fallback button').press('Enter');
            await p.evaluate(() => (window.rejectPaste = null));
            await trigger.press('Enter');
            await p.waitForFunction(() => !!window.rejectPaste);
            await p.evaluate(() => window.rejectPaste());
            await field.waitFor();
            t.instant = await field.evaluate(
              (e) =>
                e === document.activeElement &&
                e.selectionStart === 0 &&
                e.selectionEnd === e.value.length,
            );
            assert(t.instant);
            await p.locator('.share-fallback button').press('Enter');
            await p.evaluate(() => (window.rejectPaste = null));
            await trigger.press('Enter');
            await p.waitForFunction(() => !!window.rejectPaste);
            await p.evaluate(() => {
              window.releaseEarlier = window.rejectPaste;
              navigator.clipboard.writeText = async () => {};
            });
            await trigger.press('Enter');
            await p.evaluate(() => window.releaseEarlier());
            await p.waitForTimeout(150);
            t.race =
              !(await field.isVisible()) &&
              (await p.locator('.share-status').first().textContent()) === 'Link copied.';
            assert(t.race);
            console.log(tool, width, t.taken, t.manual, t.instant, t.race);
          } catch (e) {
            t.errors.push(e.message.slice(0, 160));
          } finally {
            await p.close();
            if (process.env.VIEW_SHARE_PROOF)
              fs.writeFileSync(process.env.VIEW_SHARE_PROOF, JSON.stringify(log, null, 2));
          }
        }
    assert(
      log.length === 16 &&
        log.every((t) => t.race && t.manual && t.instant && !t.taken && !t.errors.length),
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
