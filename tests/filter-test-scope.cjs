const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}), checks=[];
 const url=process.env.SITE_URL;assert(url);
 try{
  for(const [width,theme]of [[320,'terminal'],[390,'light'],[1440,'terminal'],[1440,'light']]){
   const mobile=width<700,opt={viewport:{width,height:844},isMobile:mobile,hasTouch:mobile};
   const p=await b.newPage(opt),errors=[]; p.setDefaultTimeout(32000);
   const block=q=>q.route(/cloudflareinsights|formspree/,r=>r.abort());
   await block(p);p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(t=>{
    localStorage.setItem('rugby-theme',t);
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async str=>{window.copied=str;}}});
   },theme);
   const day='2026-06-27',id='BAA-WAL-2026-06-27-001';
   const go=async(team,first,last,full,rest='')=>{
    const hash='team='+team+'&dateFrom='+first+'&dateTo='+last+'&full='+full+rest;
    await p.goto(url+'index.html?scope='+theme+'#'+hash,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(([team,first,last,full])=>window.__ARCHIVE&&__ARCHIVE.state().dateFrom===first&&__ARCHIVE.state().dateTo===last&&__ARCHIVE.state().full===full&&__ARCHIVE.state().team===team,[team,first,last,full]);
   };
   const live=p.locator('#livecount'),btn=p.locator('#include-other-status'),n=p.locator('#rowcount');
   const measure=()=>p.evaluate(()=>{const b=document.querySelector('#include-other-status'),r=b.getBoundingClientRect();return {width:innerWidth,height:r.height,clipped:r.left<0||r.right>innerWidth+1||b.scrollWidth>b.clientWidth+1,overflow:document.documentElement.scrollWidth-innerWidth,live:document.querySelector('#livecount').textContent,focus:document.activeElement.id}});
   await go('Barbarians',day,day,'1');
   assert.equal(await n.innerText(),'0');assert.equal(await btn.innerText(),'Include non-Tests');
   assert.equal(await btn.isVisible(),true);assert((await live.textContent()).includes('1 non-Test fits the other filters.'));
   if(mobile){
    await p.locator('#filtertoggle').click();
    assert.equal(await p.locator('dialog[open] #livecount').count(),1);
    await p.locator('.mobile-filter-footer .mobile-primary').click();
    assert.equal(await btn.evaluate(e=>document.activeElement===e),true);
   }else await btn.focus();
   const first=await measure();assert(!first.clipped&&first.overflow<=1&&first.height>=44);
   await p.keyboard.press('Enter');
   assert.equal(await n.innerText(),'1');assert.equal(await live.textContent(),'1 match shown.');
   const key=await p.evaluate(()=>({full:__ARCHIVE.state().full,focus:document.activeElement.id,rows:__ARCHIVE.rowsOut(),hash:location.hash}));
   assert.equal(key.focus,'tablewrap');assert.equal(key.full,'any');assert.deepEqual(key.rows,['2026-06-27 Barbarians 31-33 Wales']);
   assert(!key.hash.includes('full=')&&key.hash.includes('team=Barbarians')&&key.hash.includes('dateFrom='+day)&&key.hash.includes('dateTo='+day));
   assert.equal(await p.locator('#f-full button[data-v=any]').getAttribute('aria-pressed'),'true');
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__ARCHIVE&&__ARCHIVE.rowsOut().length===1);
   await p.locator('#exp-'+id).click();await p.locator('.copylink:visible').first().click();
   const link=await p.evaluate(()=>window.copied);assert(link.endsWith('#match='+id));
   if(mobile)await p.getByRole('button',{name:'Back to matches'}).click();else await p.locator('#exp-'+id).click();
   assert.equal(await p.evaluate(()=>document.activeElement.id),'exp-'+id);
   const q=await b.newPage(opt);await block(q);await q.goto(link,{waitUntil:'domcontentloaded'});
   await q.waitForSelector('.copylink:visible');assert.equal(await q.evaluate(()=>__ARCHIVE.linkedRow()!==null),true);await q.close();
   await go('Barbarians','2026-06-26','2026-06-26','1');
   const none=await live.textContent();assert.equal(none,'No matches fit the current filters.');assert(!await btn.isVisible());
   await go('Barbarians',day,day,'1','&country=France');assert(!await btn.isVisible());
   await go('Barbarians','2026-06-20','2026-07-04','1');assert((await live.textContent()).includes('2 non-Tests fit'));await btn.click();assert.equal(await n.innerText(),'2');
   await go('Georgia','2026-03-15','2026-03-15','0');assert.equal(await btn.innerText(),'Include Tests');assert((await live.textContent()).includes('1 Test fits'));
   await btn.click(); assert.equal(await n.innerText(),'1');assert(!await btn.isVisible());
   await go('Wales',day,'2026-07-04','1');assert(!await btn.isVisible());assert.equal(await n.innerText(),'1');
   assert.deepEqual(errors,[]);checks.push({width,theme,first,key,none,link});
   console.log('PASS',width,theme,'zero, one, two, reverse, reload, link, focus');await p.close();
  }
 }finally{await b.close();if(process.env.SCOPE_RECOVERY)fs.writeFileSync(process.env.SCOPE_RECOVERY,JSON.stringify({version:b.version(),checks},null,2));}
})().catch(e=>{console.error(e);process.exitCode=1});
