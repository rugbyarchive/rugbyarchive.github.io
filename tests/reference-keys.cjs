const fs = require('node:fs');
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const out = [];
  try {
    for (const width of [1440, 390]) {
      const p = await b.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      p.on('pageerror', (e) => errors.push(String(e)));
      p.setDefaultTimeout(20000);
      await p.goto(
        (process.env.SITE_URL || 'http://127.0.0.1:8870/') +
          'index.html#match=ENG-SCO-2009-03-21-001',
      );
      const btn = p.locator('[data-recorded-references]:visible').first();
      await btn.waitFor();
      await btn.click();
      await p
        .getByText(/Ian Bronderson, The Five Nations/)
        .first()
        .waitFor();
      const settle = async () =>
        p.evaluate(
          () =>
            new Promise((res) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => requestAnimationFrame(res)),
              ),
            ),
        );
      const setup = async () => {
        await btn.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await settle();
        await btn.focus();
        await settle();
      };
      await p.evaluate(() => {
        window.referenceClicks = 0;
        document.addEventListener(
          'click',
          (e) => {
            if (e.target.closest('[data-recorded-references]'))
              window.referenceClicks++;
          },
          true,
        );
      });
      for (const key of [
        'Space',
        'Enter',
        'Shift+Tab',
        'Space+smallScroll',
        'Space+pendingScroll',
        'Space+Tab',
      ]) {
        await setup();
        const before = await btn.getAttribute('aria-expanded');
        const count = await p.evaluate(() => window.referenceClicks);
        const isTab = key === 'Shift+Tab';
        const code = key.startsWith('Space') ? 'Space' : key;
        if (isTab) {
          await p.keyboard.press(key);
          await p.keyboard.press('Tab');
        } else {
          await p.keyboard.down(code);
          if (key.includes('smallScroll')) {
            await p.evaluate(() => {
              const panel = document.querySelector('#tablewrap');
              panel.scrollTop += panel.scrollTop > 0 ? -1 : 1;
            });
            await settle();
          }
          if (key === 'Space+pendingScroll' || key === 'Space+Tab') {
            await p.evaluate(() =>
              document
                .querySelector('#tablewrap')
                .dispatchEvent(new Event('scroll')),
            );
            await settle();
          }
          if (key === 'Space+Tab') await p.keyboard.press('Tab');
          await p.keyboard.up(code);
        }
        await settle();
        const after = await btn.getAttribute('aria-expanded');
        const focus = await btn.evaluate((el) => document.activeElement === el);
        const clicks = (await p.evaluate(() => window.referenceClicks)) - count;
        const away = key === 'Space+Tab';
        const pass =
          focus !== away &&
          (isTab || away
            ? before === after && clicks === 0
            : before !== after && clicks === 1);
        out.push({ width, key, before, after, focus, clicks, pass });
      }
      if (width === 1440) {
        for (const action of ['pointercancel', 'blur']) {
          await setup();
          const box = await btn.evaluate((el) =>
            el.getBoundingClientRect().toJSON(),
          );
          const start = await btn.getAttribute('aria-expanded');
          await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          await btn.evaluate((el) => {
            window.held = el;
            el.addEventListener(
              'pointerdown',
              (e) => {
                window.currentPid = e.pointerId;
              },
              { once: true },
            );
          });
          await p.mouse.down();
          await p.evaluate(() => {
            document.querySelector('#tablewrap').scrollTop -= 1;
          });
          await settle();
          const held = await p.evaluate(() => held.isConnected);
          await p.evaluate((action) => {
            if (action === 'blur') window.dispatchEvent(new Event('blur'));
            else
              window.held.dispatchEvent(
                new PointerEvent('pointercancel', {
                  pointerId: window.currentPid,
                  isPrimary: true,
                  bubbles: true,
                }),
              );
          }, action);
          await settle();
          const released = await p.evaluate(() => !window.held.isConnected);
          await p.mouse.move(3, 3);
          await p.mouse.up();
          await settle();
          const after = await btn.getAttribute('aria-expanded');
          out.push({
            width,
            action,
            simulated: true,
            held,
            released,
            start,
            after,
            pass: held && released && start === after,
          });
        }
      }
      assert.deepEqual(errors, []);
      await p.close();
    }
  } finally {
    if (process.env.KEY_PROOF)
      fs.writeFileSync(process.env.KEY_PROOF, JSON.stringify(out, null, 2));
    console.log(out.map((x) => [x.width, x.key || x.action, x.pass]));
    await b.close();
  }
  assert.equal(out.length, 14);
  assert(
    out.every((x) => x.pass),
    JSON.stringify(out.filter((x) => !x.pass)),
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
