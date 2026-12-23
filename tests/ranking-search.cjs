// Team search must describe the same table after sharing, switching source or exporting.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  let server,base=process.env.SITE_URL;
  try{
    if(!base){
      server=require('node:child_process').fork(require.resolve('./server.cjs'));
      base=await new Promise(resolve=>server.once('message',resolve));
    }
    for(const [width,theme] of [[320,'light'],[390,'terminal'],[1440,'light'],[1440,'terminal']]){
      const p=await browser.newPage({viewport:{width,height:880},hasTouch:width<700,isMobile:width<700});
      const errors=[];p.on('pageerror',err=>errors.push(err.message));p.setDefaultTimeout(18000);
      await p.route(/cloudflareinsights|formspree/,r=>r.abort());
      await p.addInitScript(t=>{
        if(!location.protocol.startsWith('http'))return;
        localStorage.setItem('rugby-theme',t);
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>{window.copied=s}}});
      },theme);
      const wait=source=>p.waitForFunction(s=>window.__TM&&__TM.state().source===s,source);
      const input=p.locator('#f-find'),notice=p.locator('#ranking-link-notice');
      const change=async v=>input.evaluate((el,s)=>{el.value=s;el.dispatchEvent(new Event('input',{bubbles:true}))},v);
      const go=async hash=>p.evaluate(h=>new Promise(ok=>{
        addEventListener('hashchange',()=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())),{once:true});
        location.hash=h;
      }),hash);
      const view=()=>p.evaluate(()=>({names:__TM.view().map(r=>r.name),query:__TM.state().find,hash:location.hash}));
      const testTeam=async()=>{
        const v=await view();
        assert.deepEqual(v.names,['South Africa']);assert.equal(v.query,'South Africa');
        assert.equal(new URLSearchParams(v.hash.slice(1)).get('find'),v.query);
        assert.equal(await notice.isVisible(),false);
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      };
      await p.goto(base+'rankings.html#source=archive&date=2023-10-30&find=++South++Africa+');
      await wait('archive');await testTeam();
      assert.equal(await input.getAttribute('maxlength'),'120');
      assert.equal(await input.inputValue(),'South Africa');
      await change('   South \t Africa  ');await testTeam();
      await p.locator('#f-source [data-v=world]').evaluate(el=>el.click());await wait('world');await testTeam();
      await p.locator('#copy-view-link').evaluate(el=>el.click());const saved=await view();
      assert.equal(new URL(await p.evaluate(()=>window.copied)).hash,saved.hash);
      await p.reload();await wait('world');await testTeam();
      assert.deepEqual(await view(),saved);
      const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#export').evaluate(el=>el.click())]);
      const csv=fs.readFileSync(await dl.path(),'utf8').replaceAll('"','');
      assert.match(csv,/Team search,South Africa/);assert.match(csv,/South Africa[^\n]*94\.54/);
      await p.goBack();await wait('archive');await testTeam();
      await p.goForward();await wait('world');await testTeam();
      for(const bad of ['A'.repeat(121),'Japan%00X','Japan%0D%0A','%E0%A4%A']){
        await go('source=world&date=2023-10-30&find='+bad);
        await notice.waitFor({state:'visible'});assert.deepEqual(await view(),saved);
        await change('South Africa');await testTeam();
      }
      await change('   ');assert.equal((await view()).query,'');assert.equal((await view()).names.length,112);
      await change('A'.repeat(122));const longest=await view();
      assert.equal(longest.query.length,120);assert.equal((await input.inputValue()).length,120);assert.deepEqual(longest.names,[]);
      await p.reload();await wait('world');assert.deepEqual(await view(),longest);assert.equal(await notice.isVisible(),false);
      await change('New \u00a0Zealand');assert.deepEqual((await view()).names,['New Zealand']);
      assert.equal((await view()).query,'New Zealand');
      await p.close();assert.deepEqual(errors,[]);console.log('PASS',width,theme,'search, copy, navigation, export, limits, errors');
    }
  }finally{await browser.close();if(server)server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
