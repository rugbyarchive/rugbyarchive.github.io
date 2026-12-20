const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const url = process.env.SITE_URL;
  const browser = await chromium.launch({channel:'msedge',headless:true});
  const results = [], errors = [];
  try {
    for (const width of [1024, 1440, 820, 390]) for (const theme of ['terminal', 'light']) {
      const page = await browser.newPage({viewport:{width,height:940}});
      page.on('pageerror', e => errors.push(e.message));
      await page.route(/cloudflareinsights|formspree/, r => r.abort());
      await page.addInitScript(t => localStorage.setItem('rugby-theme',t),theme);
      await page.goto(new URL('index.html',url).href);
      await page.waitForFunction(() => window.__ARCHIVE && document.querySelector('#tablebody .expbtn'));
      const wrap = page.locator('#tablewrap');
      const press = async key => {
        await page.keyboard.press(key);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
      };
      const observe = () => page.evaluate(() => {
        const w = document.querySelector('#tablewrap'), rect = w.getBoundingClientRect(), a = document.activeElement;
        const r = a.getBoundingClientRect(), left = rect.left + w.clientLeft;
        const label = document.querySelector('#tablehead').firstElementChild.getBoundingClientRect();
        const date = w.querySelector('.fx').firstElementChild.getBoundingClientRect();
        return {key:a.dataset.key || a.id || a.tagName, keyboard:a.matches(':focus-visible'),
          clipped:Math.max(0,left-r.left,r.right-left-w.clientWidth), x:w.scrollLeft, y:w.scrollTop, pageX:scrollX,
          aligned:Math.abs(label.left-date.left), hit:a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};
      });
      if (width > 700) {
        await page.locator('#colbtn').click();
        for (const col of ['rank','comp','venue','crowd']) await page.locator('#colpanel input[data-col="'+col+'"]').check();
        await page.locator('#colbtn').click();
      }
      for (const filter of ['team','opp']) {
        await page.evaluate(k => {
          const args = {team:'',opp:'',teamI:-1,oppI:-1};
          args[k]='France'; args[k+'I']=RUGBY_DATA.lookups.teams.indexOf('France');
          __ARCHIVE.setFilters(args);
        },filter);
        await page.waitForTimeout(180);
        const keys = await page.locator('#tablehead button:visible').evaluateAll(els=>els.map(e=>e.dataset.key));
        assert(keys.includes('date') && keys.includes('margin'));
        for (const pos of [0,0.5,1]) {
          await wrap.evaluate((w,f) => { w.scrollLeft=w.scrollWidth; w.scrollTop=f*(w.scrollHeight-w.clientHeight); w.focus(); },pos);
          await page.waitForTimeout(130);
          const initial = await observe(), back = [], forward = [];
          for (const key of [...keys].reverse()) {
            await press('Shift+Tab');
            back.push(await observe());
          }
          for (const key of keys.slice(1)) {
            await press('Tab');
            forward.push(await observe());
          }
          results.push({width,theme,filter,pos,initial,back,forward});
        }
        await press('Enter');
        await page.waitForTimeout(140);
        results.at(-1).sort = await observe();
      }
      await page.close();
    }
  } finally {
    if (process.env.SORT_LOG) fs.writeFileSync(process.env.SORT_LOG,JSON.stringify({results,errors,version:browser.version()},null,2));
    await browser.close();
  }
  assert.deepEqual(errors,[]);
  assert.equal(results.length,48);
  for (const r of results) {
    assert.equal(r.back.at(-1).key,'date');
    assert.deepEqual(r.forward.map(x=>x.key), r.back.map(x=>x.key).reverse().slice(1));
    if (r.sort) assert.equal(r.sort.key,r.forward.at(-1).key);
    for (const a of [...r.forward,...r.back,r.sort].filter(Boolean)) {
      assert(a.hit && a.keyboard && a.clipped<=1 && a.aligned<=1 && !a.pageX, JSON.stringify({width:r.width,theme:r.theme,filter:r.filter,pos:r.pos,a}));
      if (a!==r.sort) assert(Math.abs(a.y-r.initial.y)<=1);
    }
  }
  console.log('PASS keyboard navigation and sort focus, 48 combinations across 4 widths, 2 themes, team and opponent filters, first/middle/last.');
})().catch(e=>{console.error(e);process.exitCode=1});
