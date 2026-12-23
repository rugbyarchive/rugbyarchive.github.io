// Check ranking comparisons, not just dates. Exercise the retained view and its export.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
  const b=await chromium.launch({channel:'msedge',headless:true});
  let server,base=process.env.SITE_URL;
  const errors=[];
  try{
    if(!base){
      server=require('node:child_process').fork(path.join(__dirname,'server.cjs'));
      base=await new Promise(ok=>server.once('message',ok));
    }
    for(const [width,theme] of [[320,'light'],[390,'terminal'],[1440,'light'],[1440,'terminal']]){
      const mobile=width<700,p=await b.newPage({viewport:{width,height:880},hasTouch:mobile,isMobile:mobile});
      p.setDefaultTimeout(22000);p.on('pageerror',e=>errors.push(e.message));
      await p.route(/cloudflareinsights|formspree/,r=>r.abort());
      await p.addInitScript(t=>{
        if(!location.protocol.startsWith('http'))return;
        localStorage.setItem('rugby-theme',t);
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>{window.copied=s}}});
      },theme);
      const jump=async hash=>p.evaluate(v=>new Promise(done=>{
        addEventListener('hashchange',()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())),{once:true});location.hash=v;
      }),hash);
      const state=()=>p.evaluate(()=>({
        hash:location.hash,find:document.querySelector('#f-find').value,source:__TM.state().source,
        day:document.querySelector('#datebox').value,rows:__TM.view().map(x=>[x.name,x.rank,x.rating,x.rankImpact,x.impact]),
        milestone:document.getElementById('milestone-note').textContent
      }));
      const notice=p.locator('#ranking-link-notice');
      const original='source=world&date=2023-10-28&find=South+Africa';
      await p.goto(base+'rankings.html#'+original);
      await p.waitForFunction(()=>window.__TM&&__TM.state().source==='world');
      assert.match((await state()).milestone,/next changed table is dated 30 Oct 2023/);
      const button=p.locator('#jumps [data-d="2023-10-28"]');
      if(await p.locator('#time-travel-toggle').isVisible()&&!await button.isVisible())await p.locator('#time-travel-toggle').click();
      if(!await button.isVisible())await p.locator('#timeline-milestones summary').click();
      if(mobile)await button.tap();else await button.click();
      const saved=await state();
      assert.equal(await p.locator('#milestone-note br').count(),1);
      assert.match(saved.milestone,/first changed table after the match/);
      assert.equal(saved.day,'2023-10-30');assert.match(saved.hash,/milestone=2023-10-28/);
      assert.equal(saved.rows.length,1);assert.equal(saved.rows[0][0],'South Africa');
      assert.equal(saved.rows[0][3],0);assert.equal(saved.rows[0][4].toFixed(2),'1.75');
      const date='source=world&date=2023-10-30&find=South+Africa';
      for(const hash of [date+'&milestone=2019-11-02',date+'&milestone=2017-08-18',date+'&milestone=2003-10-06',
        date+'&date=2019-10-03',date+'&team=Japan','source=archive&date=2023-10-28&milestone=2023-10-28','team=Japan&find=France']){
        await jump(hash);await notice.waitFor({state:'visible'});
        assert.equal(await notice.getAttribute('role'),'alert');assert.deepEqual(await state(),saved);
        await p.goBack();await notice.waitFor({state:'hidden'});assert.deepEqual(await state(),saved);
      }
      await p.locator('#copy-view-link').evaluate(b=>b.click());
      const copied=await p.evaluate(()=>window.copied);assert.equal(new URL(copied).hash,saved.hash);
      await p.reload();await p.waitForFunction(()=>window.__TM&&__TM.state().source==='world');
      assert.deepEqual(await state(),saved);
      const [download]=await Promise.all([p.waitForEvent('download'),p.locator('#export').evaluate(b=>b.click())]);
      const csv=fs.readFileSync(await download.path(),'utf8').replaceAll('"','');
      assert.match(csv,/Milestone match,2023-10-28/);assert.match(csv,/Comparison snapshot,2023-10-28/);
      assert.match(csv,/South Africa[^\r\n]*1\.75/);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await jump('source=archive&team=Japan&find=japan&date=2022-10-01');
      assert.equal((await state()).find,'Japan');assert.ok(!await notice.isVisible());
      await p.goto(base+'scoring.html#target=1992&team=France');await p.waitForFunction(()=>!!window.__SC);
      const first=await p.evaluate(()=>window.__SC.summary());const scoreNotice=p.locator('#link-notice');
      await jump('team=Japan&team=Italy');await scoreNotice.waitFor({state:'visible'});
      assert.deepEqual(await p.evaluate(()=>window.__SC.summary()),first);
      await p.goBack();await scoreNotice.waitFor({state:'hidden'});
      await jump('team=Japan&target=bad');await scoreNotice.waitFor({state:'visible'});
      await p.locator('#f-show [data-v="flip"]').evaluate(b=>b.click());await scoreNotice.waitFor({state:'hidden'});
      assert.equal(await p.locator('#f-team').inputValue(),'France');
      console.log('PASS',width,theme,'milestone comparison and CSV, rejected links, Back, copy and scoring recovery');
      await p.close();
    }
    assert.deepEqual(errors,[]);
  }finally{await b.close();if(server)server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
