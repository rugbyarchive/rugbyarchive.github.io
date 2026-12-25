const { chromium } = require('playwright'),
  fs = require('fs');
(async () => {
  const assert = require('node:assert/strict');
  const log = [],
    b = await chromium.launch({ headless: true, channel: 'msedge' });
  try {
    for (const tool of ['head-to-head'])
      for (const width of [1440, 390])
        for (const theme of ['light', 'terminal']) {
          const p = await b.newPage({
            viewport: { width, height: 820 },
            hasTouch: width === 390,
            isMobile: width === 390,
            reducedMotion: 'reduce',
          });
          p.setDefaultTimeout(17000);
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
            for (const change of ['Japan', 'France', 'England']) {
              const old = p.url();
              await p.evaluate(() => (window.rejectPaste = null));
              if (width === 390) await trigger.tap();
              else await trigger.press('Enter');
              await p.waitForFunction(() => !!window.rejectPaste);
              const team = p.locator('#f-b');
              await team.focus();
              await team.selectOption(change);
              await p.waitForTimeout(120);
              const same = p.url() === old,
                blocked = await trigger.isDisabled(),
                field = p.locator('.share-fallback textarea');
              await p.evaluate(() => window.rejectPaste());
              await p.waitForTimeout(180);
              t[change] = {
                old,
                current: p.url(),
                same,
                blocked,
                shown: await field.isVisible(),
                value: await field.inputValue(),
                status: await p.locator('.share-status').first().textContent(),
              };
              console.log(width, change, same, blocked, t[change].shown);
              if (change === 'France') await team.selectOption('New Zealand');
            }
          } catch (e) {
            t.errors.push(e.message.slice(0, 160));
          } finally {
            await p.close();
            if (process.env.VIEW_CHANGE_PROOF)
              fs.writeFileSync(process.env.VIEW_CHANGE_PROOF, JSON.stringify(log, null, 2));
          }
        }
    assert(
      log.length === 4 &&
        log.every(
          (t) =>
            !t.errors.length &&
            t.France.blocked &&
            t.France.same &&
            !t.England.blocked &&
            !t.Japan.same &&
            ['Japan', 'England', 'France'].every((k) => !t[k].shown && !t[k].status),
        ),
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
