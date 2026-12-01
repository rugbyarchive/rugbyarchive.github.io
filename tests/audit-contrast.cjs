const { chromium } = require('playwright');
const { fork } = require('node:child_process');
const assert = require('node:assert/strict');
(async () => {
  let server, b;
  try {
    let url = process.env.SITE_URL;
    if (!url) {
      server = fork(require('node:path').join(__dirname, 'server.cjs'));
      url = await new Promise((r) => server.once('message', r));
    }
    b = await chromium.launch({ channel: 'msedge' });
    const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    await p.route(/cloudflareinsights/, (r) => r.abort());
    const results = [];
    for (const file of ['index', 'rankings', 'head-to-head', 'scoring']) {
      await p.goto(url + file + '.html');
      await p.waitForFunction(
        () =>
          getComputedStyle(document.documentElement)
            .getPropertyValue('--ink')
            .trim().length > 0,
      );
      for (const theme of ['terminal', 'light']) {
        await p.locator('#themeswitch [data-theme="' + theme + '"]').click();
        await p.evaluate(
          () =>
            new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            ),
        );
        const rows = await p.evaluate(() => {
          function rgb(s) {
            return (s.match(/[\d.]+/g) || []).map(Number);
          }
          function lum(c) {
            return c
              .slice(0, 3)
              .map((x) => {
                x /= 255;
                return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
              })
              .reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
          }
          function ratio(a, b) {
            let x = lum(a),
              y = lum(b);
            return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
          }
          function bg(e) {
            while (e) {
              const c = rgb(getComputedStyle(e).backgroundColor);
              if (c.length === 3 || c[3] === 1) return c;
              e = e.parentElement;
            }
            return [255, 255, 255];
          }
          const sample = document.createElement('div');
          sample.style.background = 'var(--panel)';
          sample.innerHTML =
            '<p class="note">Explanation</p><span class="nr">not recorded</span><div class="formstrip"><i class="W">W</i><i class="D">D</i><i class="L">L</i></div>';
          document.body.append(sample);
          const rows = [...sample.querySelectorAll('.note,.nr,i')].map((e) => {
            let s = getComputedStyle(e),
              back = bg(e),
              alpha = Number(s.opacity),
              fg = rgb(s.color).map((x, i) =>
                i < 3 ? x * alpha + back[i] * (1 - alpha) : x,
              );
            return {
              kind: 'text',
              name: e.className,
              ratio: ratio(fg, back),
              required: 4.5,
            };
          });
          sample.remove();
          for (const e of document.querySelectorAll(
            'input[placeholder],select,textarea',
          )) {
            if (!e.getBoundingClientRect().width || e.disabled) continue;
            let s = getComputedStyle(e),
              back = bg(e);
            if (e.hasAttribute('placeholder')) {
              const ps = getComputedStyle(e, '::placeholder'),
                alpha = Number(ps.opacity),
                fg = rgb(ps.color).map((x, i) =>
                  i < 3 ? x * alpha + back[i] * (1 - alpha) : x,
                );
              rows.push({
                kind: 'placeholder',
                name: e.id,
                ratio: ratio(fg, back),
                required: 4.5,
              });
            }
            rows.push({
              kind: 'boundary',
              name: e.id,
              ratio: Math.min(
                ratio(rgb(s.borderTopColor), back),
                ratio(rgb(s.borderTopColor), bg(e.parentElement)),
              ),
              required: 3,
            });
          }
          return rows;
        });
        assert(rows.length >= 5);
        for (const r of rows)
          assert(r.ratio >= r.required, JSON.stringify({ file, theme, ...r }));
        results.push({
          file,
          theme,
          minimum: Math.min(...rows.map((r) => r.ratio)),
          checks: rows.length,
        });
      }
    }
    console.log(JSON.stringify(results));
    console.log(
      'PASS audit contrast: explanatory notes, missing-value text, W/D/L samples, visible placeholders and control boundaries across four tools in both themes',
    );
  } finally {
    if (b) await b.close();
    if (server) server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
