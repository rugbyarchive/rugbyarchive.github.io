const { chromium } = require("playwright");
const { fork } = require("node:child_process");
const path = require("node:path");
const assert = require("node:assert/strict");

(async () => {
  let server, browser, url = process.env.SITE_URL;
  const failures = [], errors = [];
  let count = 0, moved = 0;
  try {
    if (!url) {
      server = fork(path.join(__dirname, "server.cjs"));
      url = await new Promise((resolve) => server.once("message", resolve));
    }
    browser = await chromium.launch({ channel: "msedge", headless: true });
    for (const width of [1024, 1440, 390]) {
      for (const theme of ["terminal", "light"]) {
        const page = await browser.newPage({ viewport: { width, height: 940 } });
        page.on("pageerror", (e) => errors.push(e.message));
        await page.route(/cloudflareinsights|formspree/, (r) => r.abort());
        await page.addInitScript((t) => localStorage.setItem("rugby-theme", t), theme);
        await page.goto(new URL("index.html", url).href);
        await page.waitForFunction(() => window.__ARCHIVE?.state() && document.querySelector("#tablebody .expbtn"));
        await page.evaluate(() => document.fonts.ready);
        if (width > 700) {
          await page.locator("#colbtn").click();
          for (const col of ["rank", "comp", "venue", "crowd"]) {
            await page.locator('#colpanel input[data-col="' + col + '"]').check();
          }
          await page.locator("#colbtn").click();
        }
        for (const filter of ["team", "opp"]) {
          const results = await page.evaluate(async (key) => {
            const options = { team: "", opp: "", teamI: -1, oppI: -1 };
            options[key] = "France";
            options[key + "I"] = RUGBY_DATA.lookups.teams.indexOf("France");
            __ARCHIVE.setFilters(options);
            const wrap = document.querySelector("#tablewrap");
            const head = document.querySelector("#tablehead");
            const offset = () => Math.abs(
              wrap.querySelector(".fx").firstElementChild.getBoundingClientRect().left -
              head.firstElementChild.getBoundingClientRect().left,
            );
            const samples = [];
            for (const right of [true, false, true, false]) {
              await new Promise(requestAnimationFrame);
              const x = wrap.scrollLeft;
              // Reproduce focus in the same task as scrolling, before delivery
              // of the queued scroll event. No timers or compositor speed assumptions.
              wrap.scrollLeft = right ? wrap.scrollWidth : 0;
              const changed = wrap.scrollLeft !== x;
              wrap.focus({ preventScroll: true });
              const first = offset();
              const btn = wrap.querySelector(".expbtn");
              btn.focus({ preventScroll: true });
              const second = offset(), active = document.activeElement === btn;
              await new Promise(requestAnimationFrame);
              samples.push({ changed, first, second, active, frame: offset() });
            }
            return samples;
          }, filter);
          for (const result of results) {
            count++;
            if (result.changed) moved++;
            if (!result.active || Math.max(result.first, result.second, result.frame) >= 1.1) {
              failures.push({ width, theme, filter, result });
            }
          }
        }
        await page.close();
      }
    }
    console.log(JSON.stringify({ count, moved, failures, errors }));
    assert.equal(count, 48);
    assert(moved > 0, "No horizontal scrolling was exercised");
    assert.deepEqual(errors, []);
    assert.equal(failures.length, 0);
  } finally {
    await browser?.close();
    server?.kill();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
