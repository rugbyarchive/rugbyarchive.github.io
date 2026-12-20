const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const base = process.env.SITE_URL || require('node:url').pathToFileURL(path.resolve(__dirname,'..') + path.sep).href;
const id = 'ENG-NZL-2019-10-26-001', old = 'AUS-RSA-2021-09-12-001', corrected = 'AUS-RSA-2021-09-11-001';
(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const [width, key, expected, theme] of [[390,id,id,'light'],[1280,id,id,'terminal'],[1440,old,corrected,'light'],[320,'1278',id,'terminal'],[700,old,corrected,'light']]) {
      const phone = width <= 700, errors = [];
      const p = await browser.newPage({viewport:{width,height:820},isMobile:phone,hasTouch:phone});
      p.setDefaultTimeout(22000);
      p.on('pageerror',e=>errors.push(e.message));
      await p.route(/cloudflareinsights|formspree/, r=>r.abort());
      await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
      let attempts=0;
      if (width === 700) await p.route(/legacy-match-links\.js/, async r=>{
        if (++attempts===1) return r.abort();
        await new Promise(resolve=>setTimeout(resolve,390));
        await r.continue();
      });
      const hash='#team=France&'+(width===320?'yearFrom=1750&yearTo=1751&':'')+'match='+key;
      const start=base+'index.html?via=share'+hash;
      const panel=p.locator(phone?'dialog.mobile-match[open]':'#tablebody .drawer:visible').first();
      const warn=p.locator('.fchip.warn'), action=warn.getByRole('link',{name:'Show match without filters'});
      // Compare the live button and focus in one DOM read. Async evidence
      // can replace a button between locator resolution and evaluation.
      const focused=()=>p.evaluate(key=>{
        const row=document.getElementById('exp-'+key);
        return !!row && row.isConnected && row===document.activeElement;
      },expected);
      await p.goto(start,{waitUntil:'domcontentloaded'});
      if(width===700) await warn.getByRole('button',{name:'Try again'}).tap();
      await action.waitFor({state:'visible'});
      await p.waitForFunction(()=>!!window.__ARCHIVE);
      if (width===320) {
        assert.equal(await p.evaluate(()=>window.__ARCHIVE.stats().played),0);
        await p.addStyleTag({content:'.fchip.warn {font-size: 21px !important}'});
      }
      if (width===1280) await p.locator('[data-result-view="charts"]').click();
      if (width===390) {
        await p.setViewportSize({width:1120,height:820});
        await p.waitForFunction(()=>!window.__MOBILE_MATCH_OPEN);
        await p.setViewportSize({width:390,height:820});
        await p.waitForFunction(()=>!!window.__MOBILE_MATCH_OPEN);
      }
      await p.waitForTimeout(320);
      assert.equal(await panel.count(),0);
      assert.equal(await p.locator('#f-team').inputValue(),'France');
      assert.equal(await action.getAttribute('href'),'#match='+expected);
      assert((await action.boundingBox()).height>=44);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      if(phone) await action.tap(); else await action.press('Enter');
      await panel.waitFor({state:'visible'});
      assert.equal(await warn.count(),0);
      assert.equal(await p.locator('#f-team').inputValue(),'');
      assert(p.url().endsWith('?via=share#match='+expected));
      assert((await panel.locator('.copylink').first().getAttribute('data-link')).endsWith('#match='+expected));
      if (phone) {
        await p.getByRole('button',{name:'Back to matches'}).tap();
      } else {
        assert(await focused());
        await p.keyboard.press('Space');
      }
      await panel.waitFor({state:'hidden'});
      await p.waitForTimeout(400);
      assert(await focused());
      assert(p.url().endsWith('?via=share'));
      await p.goBack();
      await action.waitFor({state:'visible'});
      assert.equal(await p.locator('#f-team').inputValue(),'France');
      assert.equal(await panel.count(),0);
      if (phone) await p.locator('#chipclear').tap(); else await p.locator('#reset').press('Enter');
      await warn.waitFor({state:'detached'});
      assert.equal(await p.locator('#f-team').inputValue(),'');
      assert.equal(await panel.count(),0);
      assert.equal(new URL(p.url()).hash,'');
      if (width===700) assert.equal(attempts,2);
      for (const [other,pattern] of [['ZZZ-ZZZ-2021-01-01-001',/not found/],['BRA-CHL-2020-10-25-001',/excluded/]]) {
        await p.evaluate(k=>{location.hash='team=France&match='+k;},other);
        await warn.filter({hasText:pattern}).waitFor({state:'visible'});
        assert.equal(await action.count(),0);
        assert.equal(await panel.count(),0);
      }
      assert.deepEqual(errors,[]);
      console.log('PASS',width,theme,key,expected,'warning, open, focus, Back, reset, unknown, excluded');
      await p.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
