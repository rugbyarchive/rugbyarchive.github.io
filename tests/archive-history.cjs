const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 const base=process.env.SITE_URL;assert(base);
 try{
  for(const width of [390,1440,320]){
   const mobile=width<700;
   const ctx=await b.newContext({viewport:{width,height:826},isMobile:mobile,hasTouch:mobile});
   const p=await ctx.newPage();
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(16000);
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.addInitScript(theme=>localStorage.setItem('rugby-theme',theme),width===390?'light':'terminal');
   const ready=()=>p.waitForFunction(()=>!!window.__ARCHIVE);
   const state=()=>p.evaluate(()=>({
     url: location.href, mode: document.querySelector('[data-result-view][aria-pressed=true]').dataset.resultView,
     count: document.querySelector('#rowcount').textContent, metric:document.querySelector('#chart-metric').value,
     period:document.querySelector('#chart-group').value, bin:document.querySelector('#chart-period').selectedOptions[0]?.textContent,
     title:document.querySelector('#chart-title').textContent, detail:document.querySelector('#chart-detail').textContent
   }));
   const checkFocus=async href=>{
    await p.waitForFunction(h=>document.activeElement.getAttribute('href')===h,href);
    await p.waitForTimeout(400);
    const ok=await p.evaluate(h=>{
     const a=document.activeElement,rect=a.getBoundingClientRect();
     return a.getAttribute('href')===h&&rect.width>0&&rect.top>=-1&&rect.bottom<=innerHeight+1&&
      document.documentElement.scrollWidth<=innerWidth+1&&!history.state?.archiveReturn;
    },href);
    assert(ok,'focus or viewport at '+width+' on '+href);
   };
   const openNav=async target=>{
    if(mobile)await p.locator('.mobile-menu summary:visible').first().press('Enter');
    await p.locator((mobile?'.mobile-nav':'.mainnav')+' a[href="'+target+'"]').press('Enter');
    await p.waitForURL('**/'+target);
   };
   await p.goto(base+'index.html#team=France&opp=New%20Zealand&yearFrom=2010&yearTo=2019');
   await ready();
   await p.locator('[data-result-view="charts"]').press('Enter');
   await p.locator('#chart-group').selectOption('1');
   await p.locator('#chart-metric').selectOption('points');
   const options=await p.locator('#chart-period option').allTextContents();
   const option=options.findIndex(v=>v.includes('2011'));
   assert(option>=0);
   await p.locator('#chart-period').selectOption({index:option});
   const before=await state();assert(before.bin.includes('2011'));assert.equal(before.mode,'charts');
   const other=await p.context().newPage();
   await other.route(/cloudflareinsights|formspree/,r=>r.abort());
   await other.goto(before.url);
   await other.waitForFunction(()=>!!window.__ARCHIVE);
   assert.equal(await other.locator('[data-result-view][aria-pressed=true]').getAttribute('data-result-view'),'matches');
   await other.close();
   assert.deepEqual(await state(),before);
   await openNav('about.html');await openNav('discover.html');
   await p.goBack();await p.waitForURL('**/about.html');await p.goBack();await ready();
   await checkFocus('about.html');assert.deepEqual(await state(),before);
   console.log(width,'two steps back restored',before.bin,before.metric);
   if(mobile)await p.locator('.mobile-menu summary:visible').first().press('Enter');
   await p.locator('#chart-matches').press('Enter');
   await p.waitForFunction(()=>document.querySelector('#rowcount').textContent.trim()==='2');
   const filtered=p.url();
   await p.locator('.fx [data-exp],.fx[data-exp]').first().click();
   const link=p.locator('.report-link:visible').first();
   const href=await link.getAttribute('href');assert(href.includes('NZL-FRA-2011-10-23-001'));
   await link.evaluate(a=>{
     a.addEventListener('click',e=>e.preventDefault(),{once:true});
     a.dispatchEvent(new MouseEvent('click',{ctrlKey:true,bubbles:true,cancelable:true}));
   });
   assert(await p.evaluate(()=>!history.state?.archiveReturn));
   await link.press('Enter');await p.waitForURL('**/report.html?match=*');
   await p.goBack();await ready();await checkFocus(href);
   assert.equal(await p.locator('.report-link:visible').count(),1);
   assert.equal(p.url(),filtered);assert.equal((await state()).count,'2');
   console.log(width,'report returned to',href,'after drilldown');
   assert.equal((await state()).metric,'points');assert.equal((await state()).period,'1');
   await p.reload();await ready();
   assert.equal(await p.locator('.report-link:visible').count(),0);
   assert.equal((await state()).mode,'matches');assert.deepEqual(errors,[]);
   await ctx.close();
  }

  // An ordinary visit should return to the original filtered history entry.
  // Keep the canonical match alone in the report form and in copied links.
  for(const [width,team,via,id,canonical] of [
   [390,'Wales','tap','FRA-WAL-2025-01-31-001','FRA-WAL-2025-01-31-001'],
   [1280,'Australia','key','AUS-RSA-2021-09-12-001','AUS-RSA-2021-09-11-001'],
   [320,'Ireland','legacy','IRE-ENG-2025-02-01-001','IRE-ENG-2025-02-01-001']
  ]) {
   const p=await b.newPage({viewport:{width,height:810},isMobile:width<700,hasTouch:width<700});
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   if(via==='legacy')await p.addInitScript(()=>Object.defineProperty(window,'navigation',{value:undefined}));
   const filters='team='+team+(via==='key'?'&opp=South%20Africa&yearFrom=2019&yearTo=2023':'');
   const original=base+'index.html#'+filters+'&match='+id;
   await p.goto(original);
   const report=p.locator('.report-link:visible').first();
   await report.waitFor();
   const count=await p.locator('#rowcount').textContent();
   if(width<700)await report.tap();else await report.press('Enter');
   const link=p.locator('#report-back');
   await p.waitForFunction(()=>document.getElementById('report-back')?.href.includes('match='));
   assert.equal(await p.locator('#report-url').inputValue(),base+'index.html#match='+canonical);
   assert.equal(await link.getAttribute('href'),base+'index.html#'+filters+'&match='+canonical);
   if(width<700)await link.tap();else await link.press('Enter');
   await p.waitForURL(original);
   await report.waitFor();
   assert.equal(await p.locator('#rowcount').textContent(),count);
   if(via!=='legacy')await p.waitForFunction(()=>{
     const el=document.activeElement,r=el.getBoundingClientRect();
     return el.matches('.report-link') && r.bottom<=innerHeight-4 && r.top>0 &&
       el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   });
   if(via!=='legacy'){
    // Reusing this history entry must not consume its filter or focus state.
    for(const viaBrowser of [true,false]){
     await p.goForward();
     if(viaBrowser)await p.reload();
     await p.waitForFunction(()=>document.getElementById('report-back')?.href.includes('match='));
     assert.equal(await link.getAttribute('href'),base+'index.html#'+filters+'&match='+canonical);
     assert.equal(await p.locator('#report-url').inputValue(),base+'index.html#match='+canonical);
     if(viaBrowser)await p.goBack();else await link.press('Enter');
     await p.waitForURL(original);
     await p.waitForFunction(()=>document.activeElement.matches('.report-link'));
     assert.equal(await p.locator('#rowcount').textContent(),count);
    }
    // Another destination should not restore focus to a stale report link.
    await p.goto(base+'about.html');
    await p.goBack();
    await report.waitFor();
    assert.equal(await p.evaluate(()=>!!history.state?.archiveReturn),false);
    assert.equal(await p.locator('#rowcount').textContent(),count);
   }
   console.log(width,'filtered report return',team,count);
   await p.close();
  }
  // Forward after editing a filter must reuse this search, even when
  // the reported match is now outside the search.
  for(const excludes of [true,false]){
   const p=await b.newPage({viewport:{width:1280,height:844}});
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   const id='WAL-IRE-2025-02-22-001', original=base+'index.html#team=Wales&opp=Ireland&yearFrom=2022&yearTo=2025';
   await p.goto(original);
   await p.locator('#exp-'+id).click();
   await p.locator('.report-link:visible').first().click();
   const back=p.locator('#report-back');
   await p.waitForFunction(()=>document.getElementById('report-back')?.href.includes('yearFrom='));
   await back.press('Enter');
   await p.waitForURL(original);
   await p.waitForFunction(()=>document.activeElement.matches('.report-link'));
   const year=p.locator(excludes?'#f-year-to':'#f-year-from');
   if(!await year.isVisible())await p.locator('[data-filter-group="when"] summary').click();
   await year.fill(excludes?'2024':'2025');
   await year.blur();
   const updated=excludes?original.replace('yearTo=2025','yearTo=2024'):original.replace('yearFrom=2022','yearFrom=2025');
   await p.waitForURL(updated);
   await p.goForward();
   await p.waitForFunction(()=>document.getElementById('report-back')?.href.includes('match='));
   const target=updated+'&match='+id;
   assert.equal(await back.getAttribute('href'),target);
   assert.equal(await p.locator('#report-url').inputValue(),base+'index.html#match='+id);
   await back.press('Enter');
   await p.waitForURL(target);
   await p.locator(excludes?'[data-pending-match]':'.report-link:visible').first().waitFor();
   assert.equal(await p.locator('#rowcount').textContent(),excludes?'3':'1');
   await p.close();
  }
  // Keep the existing two skip links. Only offer a third one when
  // a linked match is waiting for a user action.
  for(const width of [390,1280]){
   const p=await b.newPage({viewport:{width,height:844},isMobile:width<700,hasTouch:width<700});
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   const id='WAL-IRE-2025-02-22-001';
   const initial=base+'index.html#team=Wales&opp=Ireland&yearFrom=2022&yearTo=2024&match='+id;
   await p.goto(initial);
   await p.locator('[data-pending-match] a').waitFor();
   for(const label of ['Skip to results','Skip to controls','Skip to linked match options']){
    await p.keyboard.press('Tab');
    assert.equal(await p.evaluate(()=>document.activeElement.textContent.trim()),label);
   }
   await p.keyboard.press('Enter');
   assert.equal(await p.evaluate(()=>document.activeElement.id),'linked-match-action');
   assert.equal(p.url(),initial);
   assert.equal(await p.locator('#rowcount').textContent(),'3');
   await p.keyboard.press('Enter');
   await p.locator('.report-link:visible').first().waitFor();
   assert.equal(await p.locator('#skip-linked-match').count(),0);
   await p.goBack();
   await p.locator('[data-pending-match] a').waitFor();
   assert.equal(await p.locator('#skip-linked-match').count(),1);
   assert.equal(p.url(),initial);
   await p.close();
  }
  // Traversing to an unavailable match should not leave the previous
  // fixture focused offscreen. Direct loads keep the usual tab order.
  for(const [width,bad] of [[1280,'ABC-DEF-1991-11-11-001'],[390,'BRA-CHL-2020-10-25-001']]){
   const p=await b.newPage({viewport:{width,height:844},isMobile:width<700,hasTouch:width<700});
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   const prefix=base+'index.html#',url=prefix+'match='+bad;
   const valid=prefix+'team=Wales&opp=Ireland&yearFrom=2022&yearTo=2025&match=WAL-IRE-2025-02-22-001';
   const status=p.locator('#chipset .fchip.warn');
   await p.goto(url);
   await status.waitFor();
   assert.equal(await status.evaluate(el=>el===document.activeElement),false);
   await p.goto(valid);
   await p.locator('.report-link:visible').first().waitFor();
   await p.goto(url);
   for(let i=0;i<2;i++){
    if(i)await p.goForward();
    await p.waitForFunction(()=>document.activeElement.matches('#chipset .fchip.warn'));
    assert.equal(await status.getAttribute('role'),'status');
    assert.equal(p.url(),url);
    await p.goBack();
    await p.waitForURL(valid);
    await p.locator('.report-link:visible').first().waitFor();
    assert.equal(await p.locator('#rowcount').textContent(),'4');
   }
   await p.close();
  }
  // A fresh tab has no earlier fixture to return focus from. Give the
  // keyboard user a route to the message even on a short landscape screen.
  for (const [width,id] of [[844,'ABC-DEF-1991-11-11-001'],[640,'BRA-CHL-2020-10-25-001']]) {
    const p=await b.newPage({viewport:{width,height:390}});
    await p.route(/cloudflareinsights|formspree/,r=>r.abort());
    const url=base+'index.html#match='+id;
    await p.goto(url);
    const notice=p.locator('#chipset .fchip.warn');
    await notice.waitFor();
    assert.equal(await p.evaluate(()=>document.activeElement.tagName),'BODY');
    for (const label of ['Skip to results','Skip to controls','Skip to match link message']) {
      await p.keyboard.press('Tab');
      assert.equal(await p.evaluate(()=>document.activeElement.textContent.trim()),label);
    }
    await p.keyboard.press('Enter');
    await p.waitForFunction(()=>{
      const n=document.querySelector('#chipset .fchip.warn');
      if(!n||n!==document.activeElement)return false;
      const r=n.getBoundingClientRect();
      return r.top>=0 && r.bottom<=innerHeight && n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
    assert.equal(p.url(),url);
    await p.keyboard.press('Tab');
    assert.equal(await p.evaluate(()=>document.activeElement.id||document.activeElement.tagName),id.startsWith('BRA')?'A':'chipclear');
    await p.goto(base+'index.html#team=Wales');
    await notice.waitFor({state:'detached'});
    assert.equal(await p.locator('#skip-linked-match').count(),0);
    await p.close();
  }
  {
   const p=await b.newPage({viewport:{width:844,height:390}});
   let n=0;
   await p.route(/legacy-match-links\.js/,r=>++n===1?r.abort():r.continue());
   await p.goto(base+'index.html#match=395');
   const retry=p.getByRole('button',{name:'Try again',exact:true});
   await retry.waitFor();
   const skip=p.locator('#skip-linked-match');
   for(let i=0;i<3;i++)await p.keyboard.press('Tab');
   assert.equal(await skip.evaluate(el=>el===document.activeElement),true);
   assert.equal(await skip.textContent(),'Skip to retry match lookup');
   await p.keyboard.press('Enter');
   await p.waitForFunction(()=>{
    const a=document.activeElement,n=document.getElementById(a.getAttribute('aria-describedby'));
    if(!n||n.id!=='match-lookup-error'||a.textContent.trim()!=='Try again')return false;
    const r=n.parentElement.getBoundingClientRect();
    return r.top>=0&&r.bottom<=innerHeight&&r.width>0;
   });
   await p.keyboard.press('Enter');
   await p.locator('.report-link:visible').first().waitFor();
   assert.equal(n,2);
   assert.equal(await p.locator('#match-lookup-error').count(),0);
   assert.equal(await skip.count(),0);
   await p.close();
  }
  for(const [width,height]of [[320,710],[844,390],[1280,844]]){
   const p=await b.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500});
   for(const [key,label] of [
    ['395','Wales v Ireland (22 Feb 2025)'],
    ['AUS-RSA-2021-09-12-001','Australia v South Africa (12 Sep 2021)'],
    ['SLE-GIN-2023-12-17-001','Sierra Leone v Guinea (17 Dec 2023, date uncertain)']
   ]){
    const url=base+'index.html#team=France&match='+key;
    await p.goto(url);
    const action=p.getByRole('link',{name:'Show match without filters',exact:true});
    await action.waitFor();
    assert.equal(await action.getAttribute('aria-describedby'),'linked-match-summary');
    assert.equal(await p.locator('#linked-match-summary').textContent(),label+' is hidden by your current filters. ');
    assert.equal(p.url(),url);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await p.locator('#chipset [data-chip]').first().click();
    const show=p.getByRole('button',{name:'Show linked match',exact:true});
    await show.waitFor();
    assert.equal(await show.getAttribute('aria-describedby'),'linked-match-summary');
    assert.equal(await p.locator('#linked-match-summary').textContent(),label+' is now in your results. ');
    await show.press('Enter');
    await p.locator('.report-link:visible').first().waitFor();
    assert.equal(await p.locator('#linked-match-summary').count(),0);
   }
   await p.close();
  }
  // Restoring the hero after leaving Charts must keep the focused view switch in sight.
  for (const [width,height] of [[320,710],[844,390],[1280,844]]) {
   const p=await b.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500});
   const id='SCMN-BISL-1971-06-09-001';
   await p.goto(base+'index.html#team=France&match='+id);
   await p.locator('#linked-match-action').waitFor();
   const matches=p.locator('[data-result-view=matches]');
   await p.locator('[data-result-view=charts]').press('Enter');
   await p.locator('#chipset [data-chip]').first().press('Enter');
   await p.getByRole('button',{name:'Show linked match',exact:true}).waitFor();
   for(let i=0;i<22 && !await matches.evaluate(el=>el===document.activeElement);i++)await p.keyboard.press('Tab');
   assert(await matches.evaluate(el=>el===document.activeElement));
   await p.keyboard.press('Enter');
   await matches.evaluate(el=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   assert.equal(await matches.getAttribute('aria-pressed'),'true');
   assert(await matches.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const focus=getComputedStyle(el);
    const inside=parseFloat(focus.outlineOffset)<=-parseFloat(focus.outlineWidth);
    return el.matches(':focus-visible') && inside && parseFloat(focus.outlineWidth)>=2 &&
     document.activeElement===el && r.top>=0 && r.bottom<=innerHeight &&
     el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   }));
   await p.locator('#skip-linked-match').press('Enter');
   assert(await p.locator('#linked-match-action').evaluate(el=>el===document.activeElement));
   await p.keyboard.press('Enter');
   await p.locator('.report-link:visible').first().waitFor();
   assert.equal(await p.locator('.report-link:visible').first().getAttribute('href'),'report.html?match='+id);
   await p.close();
  }
 } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
