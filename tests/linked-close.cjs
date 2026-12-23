const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const base = process.env.SITE_URL || pathToFileURL(path.resolve(__dirname, '..')).href + '/';
const id = 'ENG-NZL-2019-10-26-001';
const alias = 'AUS-RSA-2021-09-12-001';
const canonical = 'AUS-RSA-2021-09-11-001';
const filter = 'team=England&yearFrom=2019&yearTo=2019';
(async () => {
  const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true });
  try {
    for (const width of [1280, 390]) {
      const phone = width === 390;
      const p = await b.newPage({ viewport: { width, height: 800 }, isMobile: phone, hasTouch: phone });
      p.setDefaultTimeout(32000);
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      await p.route(/cloudflareinsights|formspree/, r => r.abort());
      await p.addInitScript(light => localStorage.setItem('rugby-theme', light ? 'light' : 'terminal'),phone);
      const link = (hash) => base + 'index.html?via=share#' + hash;
      const panel = p.locator(phone ? 'dialog.mobile-match[open]' : '.drawer:visible').first();
      const trigger = p.locator('#exp-' + id);
      const dismiss = async row => {
        if (phone) await p.getByRole('button', {name: 'Back to matches'}).tap();
        else await row.press('Enter');
        await panel.waitFor({state:'hidden'});
      };
      await p.goto(base + 'about.html',{waitUntil:'domcontentloaded'});
      await p.goto(link(filter+'&match='+id),{waitUntil:'domcontentloaded'});
      await panel.waitFor({state:'visible'});
      assert((await panel.locator('.copylink').first().getAttribute('data-link')).endsWith('#match='+id));
      const original = p.url();
      if (!phone) {
        assert.match(await trigger.getAttribute('aria-label'), /^Hide match details for England versus New Zealand/);
        assert.equal(await trigger.getAttribute('aria-expanded'),'true');
        const other = p.locator('[data-exp][aria-expanded="false"]').first();
        const control = p.locator('#'+await other.getAttribute('id'));
        await control.press('Enter');
        await control.press('Enter');
        assert.equal(p.url(),original);
      }
      await dismiss(trigger);
      assert.match(await trigger.getAttribute('aria-label'), /^Show match details for England versus New Zealand/);
      assert.equal(await trigger.getAttribute('aria-expanded'),'false');
      assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
      const closed = new URL(p.url());
      assert.equal(closed.search,'?via=share');
      assert.equal(closed.hash, new URL(original).hash.replace('&match='+id,''));
      assert.equal(await p.locator('#f-team').inputValue(),'England');
      await p.reload({waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>!!window.__ARCHIVE);
      assert.equal(await panel.isVisible(),false);
      assert.equal(await p.locator('#f-team').inputValue(),'England');
      await p.goBack({waitUntil:'domcontentloaded'});
      assert(p.url().endsWith('/about.html'));
      await p.goto(link('match='+alias),{waitUntil:'domcontentloaded'});
      await panel.waitFor({state:'visible'});
      assert((await panel.locator('.copylink').first().getAttribute('data-link')).endsWith('#match='+canonical));
      await dismiss(p.locator('#exp-'+canonical));
      assert.equal(new URL(p.url()).hash,'');
      if (!phone) {
        await p.goto(link(filter+'&match='+id));
        await panel.waitFor({state:'visible'});
        const all=p.locator('#expandall');
        await all.press('Enter');
        assert.equal((await all.innerText()).trim().toLowerCase(),'collapse all');
        assert(p.url().includes('match='+id));
        await all.press('Enter');
        await panel.waitFor({state:'hidden'});
        assert(!p.url().includes('match=')&&p.url().includes('team=England'));
        await p.goto(link('match='+id));
        await panel.waitFor({state:'visible'});
        await p.setViewportSize({width:390,height:785});
        await p.locator('dialog.mobile-match[open]').waitFor();
        assert(p.url().includes('match='+id));
        await p.keyboard.press('Escape');
        await p.locator('dialog.mobile-match[open]').waitFor({state:'hidden'});
        assert.equal(new URL(p.url()).hash,'');
      }
      // Back from a paired historical record returns to the comparison
      // link, including when the table has recycled the original match.
      await p.setViewportSize({width,height:800});
      // The former Midwest duplicate is retired. Keep a negative control
      // and use a live pair whose identities remain disputed for navigation.
      await p.goto(base+'index.html#match=MAS-RSA-1981-09-19-001');
      const resolved = p.locator('.drawer:visible').filter({hasText:'MAS-RSA-1981-09-19-001'}).first();
      await resolved.waitFor();
      assert.equal(await resolved.locator('.match-review').count(),0);
      const first = 'BMU-GUY-1994-05-15-001', second = 'BMU-MTQ-1994-05-16-001';
      const peer = match => p.locator((phone ? 'dialog.mobile-match[open]' : '.drawer:visible') +
        ' .match-review a[href="index.html#match=' + match + '"]').first();
      await p.goto(base+'index.html#match='+first);
      await peer(second).waitFor({state:'visible'});
      if (phone) await peer(second).tap();
      else await peer(second).press('Enter');
      await peer(first).waitFor({state:'visible'});
      assert.equal(new URL(p.url()).hash,'#match='+second);
      await p.goBack();
      await p.waitForFunction(href => document.activeElement.getAttribute('href') === href,
        'index.html#match='+second);
      assert.equal(new URL(p.url()).hash,'#match='+first);
      assert(await peer(second).evaluate(a => {
        const r = a.getBoundingClientRect();
        return a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      }));
      await p.goForward();
      await peer(first).waitFor({state:'visible'});
      assert.equal(new URL(p.url()).hash,'#match='+second);
      // A filter edit replaces the peer's URL. Back should still find the
      // source link. Forward should return to the edited search.
      const closePeer = async () => {
        if (phone) await p.keyboard.press('Escape');
        else await p.locator('#exp-'+second).press('Enter');
        await peer(first).waitFor({state:'hidden'});
      };
      const expectOrigin = async () => {
        await p.goBack();
        await p.waitForFunction(href => document.activeElement.getAttribute('href') === href,
          'index.html#match='+second);
      };
      await closePeer();
      await p.evaluate(() => __ARCHIVE.setFilters({yearFrom:2020}));
      const edited = p.url();
      await expectOrigin();
      assert.equal(new URL(p.url()).hash,'#match='+first);
      await p.goForward();
      await p.waitForFunction(() => __ARCHIVE.state().yearFrom === 2020);
      assert.equal(p.url(),edited);
      assert.equal(await p.locator('dialog.mobile-match[open]').count(),0);

      // The source row was opened manually. Both entries now have the
      // same filter URL, so returning only fires popstate.
      await p.goto(base+'index.html#team=Bermuda&yearFrom=1994&yearTo=1994');
      await p.reload();
      const filterOrigin = p.url();
      await p.locator('#exp-'+first).press('Enter');
      await peer(second).press('Enter');
      await peer(first).waitFor({state:'visible'});
      await closePeer();
      await p.evaluate(() => __ARCHIVE.setFilters({team:'Bermuda',yearFrom:1994,yearTo:1994}));
      assert.equal(p.url(),filterOrigin);
      await expectOrigin();
      assert.equal(p.url(),filterOrigin);
      await p.goForward();
      await p.waitForFunction(() => !history.state?.archiveReturn);
      assert.equal(p.url(),filterOrigin);
      assert.equal(await p.locator('dialog.mobile-match[open]').count(),0);
      assert.deepEqual(errors,[]);
      console.log('PASS',width,'link, canonical copy target, explicit close, reload, Back, alias',phone?'phone':'other drawer, collapse all, resize');
      await p.close();
    }
    // Linked results should expose the start of the expanded panel even
    // when the desktop table is used in a short landscape window.
    for (const [width,height] of [[740,360],[844,390],[1024,768]]) {
      const p = await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
      await p.route(/cloudflareinsights|formspree/,r=>r.abort());
      await p.goto(base+'index.html#match='+id);
      await p.waitForFunction(id=>document.activeElement.id==='exp-'+id,id);
      const view=await p.evaluate(()=>{
        const el=document.activeElement,r=el.getBoundingClientRect();
        const bounds=document.querySelector('.results').getBoundingClientRect();
        const panel=document.getElementById('det-'+el.dataset.exp).getBoundingClientRect();
        return {focus:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),
                room:Math.min(innerHeight,bounds.bottom)-panel.top, available:bounds.height-r.height};
      });
      assert(view.focus && view.room >= Math.min(110,view.available-8), JSON.stringify({width,view}));
      await p.close();
    }
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

