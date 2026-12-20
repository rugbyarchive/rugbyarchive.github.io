const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  const errors = [];
  const base = process.env.SITE_URL;
  assert(base);
  try {
    for (const width of [390, 1280]) {
      const p = await browser.newPage({ viewport: { width, height: 850 } });
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route(/cloudflareinsights|formspree/, (r) => r.abort());
      let pending;
      await p.route("**/data/rankings-official.js*", (r) => {
        pending = r;
      });
      const world = '#f-source [data-v="world"]';
      const archive = '#f-source [data-v="archive"]';
      const focus = async (sel) => {
        const target = p.locator(sel).first();
        await target.evaluate((el) => {
          for (let d = el; d; d = d.parentElement)
            if (d.tagName === "DETAILS") d.open = true;
        });
        await target.focus();
        assert(
          await target.evaluate((el) => el === document.activeElement),
          sel,
        );
      };
      const has = async (sel) => {
        await p.waitForFunction((s) => document.activeElement.matches(s), sel, {
          timeout: 4000,
        });
        assert(await p.locator(sel).first().isVisible(), sel);
      };
      const press = async (sel) => {
        await focus(sel);
        await p.keyboard.press("Enter");
      };
      for (const [i, key] of [
        "idle",
        "jump",
        "team",
        "find",
        "fail",
        "cancel",
      ].entries()) {
        pending = null;
        const theme = i % 2 ? "light" : "terminal";
        await p.goto(
          base +
            "rankings.html?focus=" +
            key +
            "#source=archive&date=2025-07-19",
        );
        await p.waitForFunction(
          () =>
            window.__TM && document.querySelectorAll("#jumps button").length,
        );
        await p.evaluate(
          (t) => document.documentElement.setAttribute("data-theme", t),
          theme,
        );
        await press(world);
        await p.locator("#official-status").waitFor({ state: "visible" });
        assert.match(
          await p.locator("#official-status").innerText(),
          /Loading World Rugby/,
        );
        if (
          key === "jump" &&
          (await p.locator("#time-travel-toggle").isVisible()) &&
          (await p
            .locator("#time-travel-toggle")
            .getAttribute("aria-expanded")) === "false"
        )
          await p.locator("#time-travel-toggle").click();
        const target =
          {
            idle: "#f-dormant button",
            jump: "#jumps button",
            team: "#tablebody .teamcell a",
            cancel: archive,
          }[key] || "#f-find";
        await focus(target);
        if (key === "team") {
          await p.evaluate(() => window.dispatchEvent(new Event("resize")));
          await has("#tablebody .teamcell a");
        }
        const href = await p.evaluate(() =>
          document.activeElement.getAttribute("href"),
        );
        if (key === "find") await p.keyboard.type("Japan");
        for (let j = 0; j < 150 && !pending; j++) await p.waitForTimeout(30);
        assert(pending);
        if (key === "fail") {
          await pending.abort();
          const retry = "#official-status button";
          await p.locator(retry).waitFor();
          await has(target);
          pending = null;
          await press(retry);
          await has(world);
          for (let j = 0; j < 150 && !pending; j++) await p.waitForTimeout(30);
          assert(pending);
        }
        if (key === "cancel") {
          await p.keyboard.press("Enter");
          await pending.continue();
          await p.waitForFunction(() => window.RUGBY_OFFICIAL);
          await has(archive);
          assert.equal(
            await p.locator(archive).getAttribute("aria-pressed"),
            "true",
          );
          assert(!(await p.locator("#official-status").isVisible()));
          continue;
        }
        await pending.continue();
        await p.waitForFunction(
          () =>
            document
              .querySelector('#f-source [data-v="world"]')
              .getAttribute("aria-pressed") === "true",
        );
        await p.waitForTimeout(160);
        assert.match(
          await p.locator("#source-notice").textContent(),
          /World Rugby rankings shown/,
        );
        assert(!(await p.locator("#official-status").isVisible()));
        const expected =
          {
            idle: "#f-find",
            jump: "#timeline-milestones summary",
            fail: world,
          }[key] || target;
        await has(expected);
        if (key === "team")
          assert.equal(
            await p.evaluate(() => document.activeElement.getAttribute("href")),
            href,
          );
        if (key === "find")
          assert.equal(await p.locator(target).inputValue(), "Japan");
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        );
        await press(archive);
        await has(archive);
        assert.match(
          await p.locator("#source-notice").textContent(),
          /Archive rankings shown/,
        );
      }
      await p.close();
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS delayed source, cancellation, failure, retry, resize and keyboard focus at 390 and 1280",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
