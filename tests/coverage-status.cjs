const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const mode='coverage status';
 const b=await chromium.launch({channel:'msedge',headless:true});
 const base=process.env.SITE_URL;assert(base);
 try{
 for(const width of [390,1440,320]){
  const mobile=width<700;
  const p=await b.newPage({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile});
  p.setDefaultTimeout(16000);
  await p.route(/cloudflareinsights|formspree/,r=>r.abort());
  const err=[];p.on('pageerror',e=>err.push(e.message));
  const ax=await p.context().newCDPSession(p);await ax.send('Accessibility.enable');
  for(const theme of ['terminal','light']){
   const item={width,theme,browser:b.version()};
   await p.addInitScript(()=>localStorage.setItem('rugby-theme',location.search.endsWith('light')?'light':'terminal'));
   await p.goto(base+'index.html?status60='+theme+'#team=Thailand&opp=Ceylon&dateFrom=1970-01-13&dateTo=1970-01-13&country=France');
   await p.waitForFunction(()=>!!window.__ARCHIVE);
   const live=p.locator('#livecount'),link=p.locator('#selection-coverage a'),field=p.locator('#f-country');
   assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
   const empty='No matches fit the current filters.';
   assert.equal(await live.textContent(),empty);assert(!await link.isVisible());
   if(mobile)await p.locator('#filtertoggle').press('Enter');
   await field.waitFor({state:'visible'});await field.focus();
   await p.evaluate(()=>{window.events60=[];const l=document.querySelector('#livecount');new MutationObserver(e=>events60.push([e.length,l.textContent])).observe(l,{subtree:true,childList:true,characterData:true})});
   await p.keyboard.press('Home');await link.waitFor({state:'visible'});
   const note=await p.locator('#selection-coverage span').textContent();
   assert.match(note,/13 January 1970/);
   const status=await live.textContent();
   const node=(await ax.send('DOM.querySelector',{nodeId:(await ax.send('DOM.getDocument')).root.nodeId,selector:'#livecount'})).nodeId;
   const active=(await ax.send('Accessibility.getPartialAXTree',{nodeId:node})).nodes;
   const st=active.find(n=>!n.ignored&&n.role?.value==='status');
   assert(st);assert(st.properties.some(q=>q.name==='live'&&q.value.value==='polite'));
   item.text=active.filter(q=>q.role?.value==='StaticText'&&q.parentId===st.nodeId).map(q=>q.name.value).join('');
   assert.match(await p.locator('#empty .sub').textContent(),/Some matches or details may be missing from the archive/);
   assert.equal(item.text,status);assert.equal(await p.locator('#livecount').count(),1);
   assert.equal(await p.locator('dialog[open] #livecount').count(),Number(mobile));
   assert.equal(status,empty+' '+note);
   assert(await field.evaluate(n=>n===document.activeElement));
   await p.keyboard.press('f');await p.waitForFunction(()=>document.querySelector('#selection-coverage').hidden);
   assert.equal(await live.textContent(),empty);
   await p.keyboard.press('Home');await link.waitFor({state:'visible'});
   item.mutations=await p.evaluate(()=>events60);
   assert.deepEqual(item.mutations,[[1,status],[1,empty],[1,status]]);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(mobile){
    const view=p.getByRole('button',{name:'View 0 matches',exact:true});
    for(let step=0;step<90&&!await view.evaluate(el=>document.activeElement===el);step++)await p.keyboard.press('Tab');
    assert(await view.evaluate(el=>document.activeElement===el));await p.keyboard.press('Enter');
    item.focus=await p.evaluate(()=>document.activeElement.id||document.activeElement.getAttribute('href'));
    {assert.equal(item.focus,'index.html#match=THA-CEY-1970-01-10-001');assert(await link.evaluate(el=>el.getBoundingClientRect().top>=0&&el.getBoundingClientRect().bottom<innerHeight))}
   }
   if(!mobile)await link.focus();
   await p.keyboard.press('Enter');await p.waitForURL('**/index.html#match=THA-CEY-1970-01-10-001');
   await p.locator('.drawer:visible').filter({hasText:'THA-CEY-1970-01-10-001'}).first().waitFor({state:'visible'});
   await p.goBack();await p.waitForFunction(()=>!!window.__ARCHIVE);await link.waitFor({state:'visible'});
   item.restored=await live.textContent();assert.equal(item.restored,status);
   assert.equal(await link.getAttribute('href'),'index.html#match=THA-CEY-1970-01-10-001');
   assert.equal(await p.locator('dialog[open]').count(),0);
   if(mobile){
    await p.locator('#filtertoggle').press('Enter');
    if(!await field.isVisible())await p.locator('[data-filter-group=where] > summary').press('Enter');
    await field.waitFor({state:'visible'});
    await field.press('Home');await p.keyboard.press('ArrowDown');await p.waitForFunction(()=>document.querySelector('#selection-coverage').hidden);
    await p.getByRole('button',{name:'View 0 matches',exact:true}).press('Enter');
    assert.equal(await live.textContent(),empty);assert.equal(await p.evaluate(()=>document.activeElement.id),'match-controls');
   }
   console.log(mode,width,theme,item.focus,item.text.includes('Ceylon'),item.mutations.length,err);
   assert.deepEqual(err,[]);
  }
  await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
