const fs = require("fs"),
  path = require("path"),
  { chromium } = require("playwright"),
  { fork } = require("child_process");
const assert = require("node:assert/strict");
(async () => {
  const rows = [],
    errors = [];
  let b,
    server,
    url = process.env.SITE_URL;
  try {
    if (!url) {
      server = fork(path.join(__dirname, "server.cjs"));
      url = await new Promise((resolve) => server.once("message", resolve));
    }
    b = await chromium.launch({ channel: "msedge", headless: true });
    for (const theme of ["terminal", "light"]) {
      const p = await b.newPage({
        viewport: { width: 390, height: 844 },
        reducedMotion: "reduce",
      });
      p.on("pageerror", (e) => errors.push(e.message));
      await p.addInitScript(
        (t) => localStorage.setItem("rugby-theme", t),
        theme,
      );
      await p.route(/cloudflareinsights|formspree/, (r) => r.abort());

      const settle = () =>
        p.evaluate(async () => {
          await document.fonts.ready;
          for (let n = 0; n < 8; n++) await new Promise(requestAnimationFrame);
        });
      const resize = async (w, h = 770) => {
        await p.setViewportSize({ width: w, height: h });
        await settle();
      };
      const view = () =>
        p.evaluate(() => {
          const a = document.activeElement,
            box = a.getBoundingClientRect(),
            header = document.querySelector("#opphead button.sorted"),
            sel = document.querySelector("#mobile-opp-sort");
          const l = [...document.querySelectorAll("#oppbody a[href]")].map(
            (x) => x.getAttribute("href"),
          );
          const center = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          );
          return {
            id: a.id,
            tag: a.tagName,
            href: a.getAttribute("href"),
            col: header?.dataset.oppSort || sel?.value,
            dir:
              header?.dataset.direction ||
              { 1: "ascending", "-1": "descending" }[
                document.querySelector("#mobile-opp-order")?.value
              ],
            hash: location.hash,
            links: l,
            visible: a.contains(center),
            active: !!(a === header || a === sel),
            width: innerWidth,
          };
        });
      for (const fragment of [
        "a=France&oppSort=0&oppOrder=asc",
        "a=France&find=New&oppSort=9&oppOrder=asc",
        "a=France&find=ZZZ&oppSort=5",
      ]) {
        await resize(700);
        await p.goto(new URL("head-to-head.html#" + fragment, url).href);
        await p
          .locator("#mobile-opp-sort")
          .waitFor({ state: "visible", timeout: 15000 });
        await settle();
        for (const [from, to] of [
          [700, 701],
          [701, 700],
        ]) {
          const list = (await view()).links;
          for (const kind of [
            ...(list.length ? ["last-rivalry"] : []),
            "sort",
            from === 700 ? "direction" : "other-col",
            "outside",
          ]) {
            await resize(from);
            const x =
              kind === "last-rivalry"
                ? p.locator("#oppbody a[href]").last()
                : kind === "direction"
                  ? p.locator("#mobile-opp-order")
                  : kind === "outside"
                    ? p.locator('a[href="index.html"]:visible').first()
                    : kind === "other-col"
                      ? p.locator("#opphead button:not(.sorted)").first()
                      : p.locator(
                          from === 700
                            ? "#mobile-opp-sort"
                            : "#opphead button.sorted",
                        );
            await x.focus({ timeout: 5000 });
            await settle();
            assert(await x.evaluate((a) => document.activeElement === a));
            const before = await view();
            await resize(to, to === 701 ? 475 : 770);
            const after = await view();
            const state =
              before.hash === after.hash &&
              before.col === after.col &&
              before.dir === after.dir &&
              JSON.stringify(before.links) === JSON.stringify(after.links);
            const focus =
              kind === "last-rivalry" || kind === "outside"
                ? before.href === after.href && after.tag === "A"
                : after.active;
            rows.push({
              theme,
              fragment,
              from,
              to,
              kind,
              count: list.length,
              state,
              focus,
              onscreen: after.visible,
              pass: state && focus && after.visible,
            });
          }
        }
      }
      // Rapid resizing can finish in the same layout with a clipped link.
      await resize(390);
      await p.goto(new URL("head-to-head.html#a=France", url).href);
      const link = p.locator('#oppbody a[href="#a=France&b=New%20Zealand"]');
      await link.focus();
      const before = await view();
      for (const width of [700, 701, 700, 910, 699, 910, 410, 1220, 390]) {
        await p.setViewportSize({ width, height: 610 });
      }
      await settle();
      const after = await view();
      assert.equal(after.href, before.href);
      assert.equal(after.hash, before.hash);
      assert(after.visible);
      await p.evaluate(() => {
        window.addEventListener(
          "resize",
          () => document.querySelector("#opp-find").focus(),
          { once: true },
        );
      });
      await resize(701, 475);
      assert.equal((await view()).id, "opp-find");
      await p.close();
    }
    assert.equal(rows.length, 44);
    assert.deepEqual(
      rows.filter((r) => !r.pass),
      [],
    );
    assert.deepEqual(errors, []);
    console.log(
      rows.length,
      "tested",
      rows.filter((r) => r.pass).length,
      "passed",
    );
  } finally {
    if (process.env.OPP_LOG)
      fs.writeFileSync(
        process.env.OPP_LOG,
        JSON.stringify({ url, version: b?.version(), rows, errors }, null, 2),
      );
    await b?.close();
    server?.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
