// Keep an empty edit distinct from a full date range. Confirm exports after recovery.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  let server,base=process.env.SITE_URL;
  const errors=[];
  try{
    if(!base){
      server=require('node:child_process').fork(path.join(__dirname,'server.cjs'));
      base=await new Promise(resolve=>server.once('message',resolve));
    }
    for(const [width,theme] of [[320,'light'],[390,'terminal'],[1440,'light'],[1440,'terminal']]){
      const mobile=width<700;
      const p=await browser.newPage({viewport:{width,height:850},hasTouch:mobile,isMobile:mobile});
      p.setDefaultTimeout(18000);
      p.on('pageerror',e=>errors.push(e.message));
      await p.route(/cloudflareinsights|formspree/,r=>r.abort());
      await p.addInitScript(t=>{if(location.protocol.startsWith('http'))localStorage.setItem('rugby-theme',t)},theme);
      const go=async hash=>{
        await p.goto('about:blank');
        await p.goto(base+'head-to-head.html#'+hash);
        await p.waitForFunction(()=>!!window.__H2H);
      };
      const input=id=>p.locator('#'+id);
      const edit=async(id,v)=>{await input(id).fill(v);await input(id).press('Tab');};
      const snap=()=>p.evaluate(()=>{
        const el=id=>document.getElementById(id);
        return {dates:['aFrom','aTo','bFrom','bTo'].map(id=>el(id).value),
          hash:location.hash,copy:!el('copy-view-link').disabled,export:!el('export').disabled,
          status:el('era-status').textContent,overflow:document.documentElement.scrollWidth-innerWidth};
      });
      await go('a=France&find=New%20Zealand');
      assert.equal(await input('opp-find').inputValue(),'New Zealand');
      await input('f-a').selectOption('New Zealand');
      assert.equal(await input('opp-find').inputValue(),'');
      assert.ok(Number(await input('oppcount').textContent())>0);
      assert.ok(!p.url().includes('find='));
      await p.reload();await p.waitForFunction(()=>!!window.__H2H);
      assert.equal(await input('opp-find').inputValue(),'');
      await go('a=South%20America&b=South%20Africa');
      await input('f-a').selectOption('France');
      await p.locator('[data-mode="compare"]').click();
      const defaults=await snap();
      await go('a=France&b=South%20Africa&mode=compare');
      assert.deepEqual((await snap()).dates,defaults.dates);
      await go('a=France&b=New%20Zealand&mode=compare&aFrom=2000-01-01&aTo=2003-12-31&bFrom=2010-01-01&bTo=2013-12-31');
      const pair=await snap();
      for(const [ix,id]of ['aFrom','aTo','bFrom','bTo'].entries()){
        await edit(id,'');
        const missing=await snap();
        assert.equal(missing.dates[ix],'');
        assert.equal(missing.hash,pair.hash);
        assert.ok(!missing.copy&&!missing.export&&missing.overflow<=1);
        assert.match(missing.status,/Enter both dates/);
        assert.equal(await input(id).getAttribute('aria-invalid'),'true');
        assert.equal(await input(id).getAttribute('aria-describedby'),'era-status');
        await edit(id,pair.dates[ix]);
        assert.deepEqual(await snap(),pair);
        assert.equal(await input(id).getAttribute('aria-invalid'),null);
      }
      await input('sameDates').check();
      await edit('aTo','');
      const joined=await snap();
      assert.deepEqual(joined.dates,['2000-01-01','','2000-01-01','']);
      assert.ok(!joined.copy&&!joined.export);
      await edit('aTo',pair.dates[1]);
      await input('sameDates').uncheck();
      assert.deepEqual(await snap(),pair);
      await input('f-b').selectOption('South Africa');
      assert.deepEqual((await snap()).dates,pair.dates);
      await input('testsOnly').uncheck();await input('sameDates').check();
      await edit('aFrom','');
      await input('era-all-dates').press('Enter');
      const reset=await snap();
      assert.deepEqual(reset.dates,defaults.dates);
      assert.ok(reset.copy&&reset.export&&reset.overflow<=1);
      assert.ok(!await input('sameDates').isChecked()&&!await input('testsOnly').isChecked());
      const [file]=await Promise.all([p.waitForEvent('download'),input('export').click()]);
      const csv=fs.readFileSync(await file.path(),'utf8');
      for(const date of reset.dates) assert.ok(csv.includes(date));
      await p.reload();await p.waitForFunction(()=>!!window.__H2H);
      assert.deepEqual((await snap()).dates,defaults.dates);
      await p.close();
      console.log('PASS',width,theme,'opponent switch, four cleared dates, shared dates, full records, CSV and reload');
    }
    assert.deepEqual(errors,[]);
  }finally{
    await browser.close();
    if(server)server.kill();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
