// An invalid partial date must not replace an existing usable comparison.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[];
  let server,base=process.env.SITE_URL;
  try{
    if(!base){
      server=require('node:child_process').fork(path.join(__dirname,'server.cjs'));
      base=await new Promise(resolve=>server.once('message',resolve));
    }
    const pair='mode=compare&a=Japan&b=USA&',initial='mode=compare&a=France&b=New%20Zealand&aFrom=2000-01-01&aTo=2003-12-31&bFrom=2010-01-01&bTo=2013-12-31';
    for(const [width,theme] of [[320,'light'],[390,'terminal'],[1440,'light'],[1440,'terminal']]){
      const mobile=width<700;
      const p=await browser.newPage({viewport:{width,height:870},hasTouch:mobile,isMobile:mobile});
      p.setDefaultTimeout(18000);p.on('pageerror',e=>errors.push(e.message));
      await p.route(/formspree|cloudflareinsights/,r=>r.abort());
      await p.addInitScript(t=>{
        if(!location.protocol.startsWith('http'))return;
        localStorage.setItem('rugby-theme',t);
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}});
      },theme);
      const ready=()=>p.waitForFunction(()=>!!window.__H2H && document.querySelector('#copy-view-link'));
      const go=async query=>{
        await p.goto('about:blank');
        await p.goto(base+'head-to-head.html#'+query);
        await ready();
      };
      const snap=()=>p.evaluate(()=>{
        const el=k=>document.getElementById(k);
        return {teams:[el('f-a').value,el('f-b').value],
          dates:['aFrom','aTo','bFrom','bTo'].map(k=>el(k).value),url:location.href,
          copy:!el('copy-view-link').disabled,export:!el('export').disabled,
          overflow:document.documentElement.scrollWidth-innerWidth};
      });
      const copy=async()=>{
        await p.evaluate(()=>{window.copied=null;});
        if(mobile)await p.locator('#copy-view-link').tap();
        else await p.locator('#copy-view-link').press('Enter');
        await p.waitForFunction(()=>!!window.copied);
        assert.equal(await p.evaluate(()=>window.copied),p.url());
      };
      await go(initial);const original=await snap();assert(original.copy&&original.export);
      const notice=p.locator('#link-notice');
      for(const suffix of ['aTo=1880-01-01','bFrom=9999-12-31','sameDates=1&bTo=1880-01-01','aFrom=0000-01-01']){
        await p.evaluate(h=>location.hash=h,pair+suffix);
        await p.waitForFunction(url=>location.href===url,original.url);
        assert.deepEqual(await snap(),original);
        assert(await notice.isVisible());assert.equal(await notice.getAttribute('role'),'alert');
        assert.match(await notice.innerText(),suffix.includes('0000')?/invalid value/:/Supply both dates/);
      }
      await copy();
      const download=p.waitForEvent('download');await p.locator('#export').click();
      const text=fs.readFileSync(await (await download).path(),'utf8');
      assert(text.includes('France · 2000-01-01 to 2003-12-31,New Zealand · 2010-01-01 to 2013-12-31'));
      await p.goBack();await ready();await notice.waitFor({state:'hidden'});assert.deepEqual(await snap(),original);
      await p.goForward();await ready();assert(!(await notice.isVisible()));assert.deepEqual(await snap(),original);
      await go(pair+'aTo=1880-01-01');
      assert.deepEqual((await snap()).teams,['','']);assert(await notice.isVisible());
      await go(pair+'aTo=2012-06-30&bFrom=2015-01-01');
      const partial=await snap();
      assert.deepEqual(partial.teams,['Japan','USA']);assert.equal(partial.dates[1],'2012-06-30');
      assert.equal(partial.dates[2],'2015-01-01');assert(partial.copy&&partial.export&&partial.overflow<=1);
      await copy();await p.reload();await ready();assert.deepEqual(await snap(),partial);
      await go(pair+'aFrom=1871-01-01&aTo=1880-01-01');
      assert.deepEqual((await snap()).dates.slice(0,2),['1871-01-01','1880-01-01']);
      assert((await snap()).export);assert(!(await notice.isVisible()));
      await go(pair+'sameDates=1&bTo=2004-01-01');
      const same=await snap();assert.deepEqual(same.dates.slice(0,2),same.dates.slice(2));assert.equal(same.dates[1],'2004-01-01');
      await p.goto(base+'index.html#team=France&dateFrom=0000-01-01');
      await p.waitForFunction(()=>!!window.__ARCHIVE);await notice.waitFor({state:'visible'});
      assert.match(await notice.innerText(),/invalid value/);
      await p.close();console.log('PASS',width,theme,'first load, rejected edit, copy, download, Back, reload, linked dates, valid empty era and year zero');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();if(server)server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
