// Opponent links should support native Back and Forward without losing focus.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[];
  let server,base=process.env.SITE_URL;
  try{
    if(!base){
      server=require('node:child_process').fork(path.join(__dirname,'server.cjs'));
      base=await new Promise(resolve=>server.once('message',resolve));
    }
    for(const [width,theme] of [[320,'light'],[390,'terminal'],[1440,'light'],[1440,'terminal']]){
      const mobile=width<700;
      const p=await browser.newPage({viewport:{width,height:870},hasTouch:mobile,isMobile:mobile});
      p.setDefaultTimeout(18000);p.on('pageerror',e=>errors.push(e.message));
      await p.route(/formspree|cloudflareinsights/,r=>r.abort());
      await p.addInitScript(t=>{if(location.protocol.startsWith('http'))localStorage.setItem('rugby-theme',t)},theme);
      const go=async query=>{
        await p.goto('about:blank');
        await p.goto(base+'head-to-head.html#'+query);
        await p.waitForFunction(()=>!!window.__H2H);
      };
      const snapshot=async()=>p.evaluate(async()=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const el=document.activeElement,r=el.getBoundingClientRect(),get=id=>document.getElementById(id).value;
        return {focus:el.dataset.mode||el.tagName,href:el.getAttribute('href'),visible:r.top>=0&&r.bottom<=innerHeight,
          dates:['aFrom','aTo','bFrom','bTo'].map(get),find:get('opp-find'),url:location.hash,
          overflow:document.documentElement.scrollWidth-innerWidth,notice:document.getElementById('link-notice')?.innerText||''};
      });
      for(const mode of ['meetings','compare']){
        const dates='&mode=compare&aFrom=2000-01-01&aTo=2003-12-31&bFrom=2010-01-01&bTo=2013-12-31';
        await go('a=France&find=New&oppSort=0&oppOrder=asc'+(mode==='compare'?dates:'&era=2017'));
        const row=p.locator('#oppbody a[href*="b=New%20Zealand"]').first(),list=await snapshot();
        assert.notEqual(list.focus,'A');
        const href=await row.getAttribute('href');
        if(mobile)await row.tap();else{await row.focus();await p.keyboard.press('Enter');}
        const opened=async()=>{
          await p.waitForFunction(()=>document.getElementById('f-b').value==='New Zealand');
          const v=await snapshot();
          assert.equal(v.focus,mode);assert(v.visible);assert.equal(v.overflow,0);
          if(mode==='compare')assert.deepEqual(v.dates,['2000-01-01','2003-12-31','2010-01-01','2013-12-31']);
          else assert.match(v.url,/era=2017/);
          return v.url;
        };
        const url=await opened();
        await p.goBack();
        await p.waitForFunction(()=>!document.getElementById('f-b').value);
        const ret=await snapshot();
        assert.equal(ret.href,href);assert.equal(ret.url,list.url);assert.equal(ret.find,'New');
        assert(ret.visible);assert.equal(ret.overflow,0);
        await p.goForward();assert.equal(await opened(),url);
        await go(url.slice(1));assert.notEqual((await snapshot()).focus,mode);
      }
      const pair='mode=compare&a=France&b=New%20Zealand&sameDates=1';
      await go(pair+'&bFrom=2001-01-01&bTo=2003-12-31');
      const old=await snapshot();
      assert.deepEqual(old.dates,['2001-01-01','2003-12-31','2001-01-01','2003-12-31']);
      for(const suffix of ['&aFrom=2000-01-01&bFrom=2001-01-01','&aFrom=2010-01-01&bTo=2003-12-31','&aTo=2000-01-01&bTo=2001-01-01']){
        await p.evaluate(v=>location.hash=v,pair+suffix);
        await p.waitForFunction(hash=>location.hash===hash,old.url);
        const check=await snapshot();assert.deepEqual(check.dates,old.dates);
        assert.match(check.notice,/conflicting periods/);assert.equal(check.overflow,0);
      }
      await p.close();console.log('PASS',width,theme,'opponent focus, Back, Forward, dates, fresh links and conflicts');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();if(server)server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
