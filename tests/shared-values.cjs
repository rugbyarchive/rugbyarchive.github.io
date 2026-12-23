// A rejected link must leave filters, results and the copied match URL together.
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
    for(const [width,theme] of [[320,'light'],[390,'terminal'],[1440,'light'],[1440,'terminal']]){
      const mobile=width<700;
      const p=await browser.newPage({viewport:{width,height:870},hasTouch:mobile,isMobile:mobile});
      p.setDefaultTimeout(18000);p.on('pageerror',e=>errors.push(e.message));
      await p.route(/formspree|cloudflareinsights/,r=>r.abort());
      await p.addInitScript(t=>{if(location.protocol.startsWith('http'))localStorage.setItem('rugby-theme',t)},theme);
      const id='DNK-LTU-2025-11-15-001',other='POL-DNK-2025-11-08-001';
      const notice=p.locator('#link-notice');
      const load=async (url,hook)=>{
        await p.goto('about:blank');await p.goto(base+url);
        await p.waitForFunction(prop=>!!window[prop],hook);
      };
      const jump=async hash=>p.evaluate(fragment=>new Promise(resolve=>{
        addEventListener('hashchange',()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())),{once:true});
        location.hash=fragment;
      }),hash);
      const state=()=>p.evaluate(()=>({hash:location.hash,results:window.__ARCHIVE.rowsOut(5),
        team:document.querySelector('#f-team').value,linked:window.__ARCHIVE.linkedRow()}));
      const good='team=France&yearFrom=2020&yearTo=2025';
      await load('index.html#'+good,'__ARCHIVE');
      const initial=await state();assert.equal(initial.team,'France');
      for(const bad of ['team=Japan&%74eam=France&yearFrom=2010','yearFrom=2000&yearFrom=2001',
          'team=Denmark&match='+id+'&match='+other,'yearFrom=2020&yearTo=1990&match='+id,
          'match='+other+'&team=Denmark&opp=Denmark','dows=1,2&dows=4']){
        await jump(bad);
        await notice.waitFor({state:'visible'});
        assert.equal(await notice.getAttribute('role'),'alert');
        assert.deepEqual(await state(),initial);
        await p.goBack();await notice.waitFor({state:'hidden'});assert.deepEqual(await state(),initial);
      }
      await jump('team=France&team=France&yearFrom=02020&yearFrom=2020&yearTo=2025&x=1&x=2');
      assert.deepEqual(await state(),initial);assert.ok(!await notice.isVisible());
      await load('index.html#yearFrom=2000&yearTo=1990&match='+id,'__ARCHIVE');
      await notice.waitFor({state:'visible'});assert.equal((await state()).hash,'');assert.equal((await state()).linked,-1);
      assert.equal(await p.locator('dialog[open].mobile-match').count(),0);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await load('index.html#team=Denmark&%6Datch='+id+'&match='+id,'__ARCHIVE');
      assert.ok((await state()).linked>=0);assert.equal((await state()).hash,'#team=Denmark&match='+id);
      await jump('team=Denmark&team=Italy&match='+other);
      assert.equal((await state()).hash,'#team=Denmark&match='+id);
      await p.reload();await p.waitForFunction(()=>!!window.__ARCHIVE);
      assert.equal((await state()).hash,'#team=Denmark&match='+id);
      assert.ok((await state()).linked>=0);
      for(const [url,hook] of [['head-to-head.html#a=France&b=Japan&b=Italy','__H2H'],['scoring.html#team=France&team=Italy','__SC']]){
        await load(url,hook);await notice.waitFor({state:'visible'});
        assert.match(await notice.innerText(),/conflicting values/);
      }
      await p.close();console.log('PASS',width,theme,'bad URLs, preserved matches, duplicate filters, Back, reload and shared parser');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();if(server)server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
