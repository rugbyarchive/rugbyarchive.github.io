// Unlink after a swap must restore the period for the right team, even on reload.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  const errors=[];
  let server,base=process.env.SITE_URL;
  try{
    if(!base){
      server=require('node:child_process').fork(path.join(__dirname,'server.cjs'));
      base=await new Promise(resolve=>server.once('message',resolve));
    }
    const first=['2000-01-01','2003-12-31'],second=['2010-01-01','2013-12-31'];
    const start=[...first,...second],shared=[...first,...first],reversed=[...second,...first];
    for(const [width,theme] of [[320,'light'],[390,'terminal'],[1440,'light'],[1440,'terminal']]){
      const mobile=width<700;
      const p=await browser.newPage({viewport:{width,height:870},hasTouch:mobile,isMobile:mobile});
      p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));
      await p.route(/formspree|cloudflareinsights/,r=>r.abort());
      await p.addInitScript(t=>{if(location.protocol.startsWith('http'))localStorage.setItem('rugby-theme',t)},theme);
      const box=id=>p.locator('#'+id);
      const ready=()=>p.waitForFunction(()=>!!window.__H2H);
      const go=async(other='New Zealand')=>{
        const query=new URLSearchParams({mode:'compare',a:'France',b:other,aFrom:first[0],aTo:first[1],bFrom:second[0],bTo:second[1]});
        await p.goto('about:blank');
        await p.goto(base+'head-to-head.html#'+query);await ready();
      };
      const link=()=>box('sameDates').check(),unlink=()=>box('sameDates').uncheck();
      const swap=()=>mobile?box('swap').tap():box('swap').press('Enter');
      const reload=async()=>{await p.reload();await ready()};
      const read=async()=>p.evaluate(()=>{
        const el=id=>document.getElementById(id);
        return {
          teams:[el('f-a').value,el('f-b').value],
          periods:['aFrom','aTo','bFrom','bTo'].map(k=>el(k).value),
          paired:el('sameDates').checked,disabled:el('bTo').disabled,
          overflow:document.documentElement.scrollWidth-innerWidth,
          hash:location.hash,status:el('era-status').textContent
        };
      });
      const check=async(periods,joined,teams=['New Zealand','France'])=>{
        const value=await read();
        assert.deepEqual(value.teams,teams);assert.deepEqual(value.periods,periods);
        assert.equal(joined,value.paired);assert.equal(joined,value.disabled);assert(value.overflow<=1);
        const q=new URLSearchParams(value.hash.slice(1));
        for(const [i,k]of ['aFrom','aTo','bFrom','bTo'].entries())assert.equal(q.get(k),periods[i]);
        assert.equal(q.get('sameDates'),joined?'1':null);
        assert(value.status.includes(teams[0])&&value.status.includes(teams[1]));
      };
      const csv=async()=>{
        const [d]=await Promise.all([p.waitForEvent('download'),box('export').click()]);
        return fs.readFileSync(await d.path(),'utf8').split(/\r?\n/).find(l=>l.startsWith('Measure,'));
      };
      await go();await link();await swap();await check(shared,true);
      const linkedUrl=p.url();
      assert(!linkedUrl.includes(second[0]));
      assert.equal(await csv(),'Measure,New Zealand · 2000-01-01 to 2003-12-31,France · 2000-01-01 to 2003-12-31');
      await unlink();await check(reversed,false);
      assert.equal(await csv(),'Measure,New Zealand · 2010-01-01 to 2013-12-31,France · 2000-01-01 to 2003-12-31');
      await swap();await check(start,false,['France','New Zealand']);
      await link();await swap();await reload();await unlink();await check(reversed,false);
      await go();await link();await swap();await swap();await unlink();await check(start,false,['France','New Zealand']);
      await go();await link();await swap();await p.goto(base+'about.html');await p.goBack();await ready();await unlink();await check(reversed,false);
      // A fresh visit through a shared link cannot reveal a private, unlinked period.
      await p.goto('about:blank');await p.goto(linkedUrl);await ready();await unlink();await check(shared,false);
      await go();await link();await swap();await box('aFrom').fill('1999-01-01');await box('aFrom').press('Tab');
      await reload();await unlink();await check(['1999-01-01',first[1],...first],false);
      await go('France');await link();await swap();await reload();await unlink();await check(reversed,false,['France','France']);
      await go();await link();await swap();await box('f-b').selectOption('Ireland');await unlink();await check(shared,false,['New Zealand','Ireland']);
      await p.close();console.log('PASS',width,theme,'swap, double swap, reload, Back, CSV, fresh link, edit, same team, team change');
    }
    assert.deepEqual(errors,[]);
  }finally{
    await browser.close();
    if(server)server.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
