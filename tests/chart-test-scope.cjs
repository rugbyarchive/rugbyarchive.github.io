const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true}),checks=[],errors=[];
 const base=process.env.SITE_URL;assert(base);
 try {
  for(const [width,theme]of [[320,'terminal'],[390,'light'],[1440,'terminal'],[1440,'light']]){
   const mobile=width<700,p=await b.newPage({viewport:{width,height:844},hasTouch:mobile,isMobile:mobile});
   p.setDefaultTimeout(37000);p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
   const activate=async el=>{
    await el.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
    if (mobile) await el.tap();
    else {await el.focus();await p.keyboard.press('Enter');}
   };
   const chart=p.locator('[data-result-view=charts]'),matches=p.locator('[data-result-view=matches]'),
         action=p.locator('#include-other-status'),note=p.locator('#chart-empty'),count=p.locator('#rowcount'),
         metric=p.locator('#chart-metric'),group=p.locator('#chart-group');
   const cases=[
    ['Barbarians','2026-06-27','2026-06-27','1','27 Jun 2026','1 non-Test fits','Include non-Tests',1],
    ['Georgia','2026-03-15','2026-03-15','0','15 Mar 2026','1 Test fits','Include Tests',1],
    ['Barbarians','2026-06-20','2026-07-04','1','20 Jun 2026 to 04 Jul 2026','2 non-Tests fit','Include non-Tests',2],
    ['Barbarians','2026-06-26','2026-06-26','1','26 Jun 2026','No matches fit these filters.','',0]
   ];
   for(const [team,start,end,full,dates,reason,label,rows]of cases){
    const hash='#team='+team+'&dateFrom='+start+'&dateTo='+end+'&full='+full;
    await p.goto(base+'index.html?chartCheck='+start+hash,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(([team,start,end,full])=>window.__ARCHIVE&&__ARCHIVE.state().team===team&&__ARCHIVE.state().full===full&&__ARCHIVE.state().dateFrom===start&&__ARCHIVE.state().dateTo===end,[team,start,end,full]);
    const chip=p.locator('.fchip').filter({hasText:dates}).first();
    assert((await chip.innerText()).includes(dates));
    if(start===end)assert(!(await chip.innerText()).includes(' to '));
    assert.equal(await count.innerText(),'0');
    await activate(chart);await note.waitFor({state:'visible'});
    assert.equal(await chart.getAttribute('aria-pressed'),'true');
    assert.equal(await action.count(),1);
    assert((await note.innerText()).startsWith(reason));
    assert.equal(await action.isVisible(),!!rows);
    if(!rows){
     assert.equal(await p.locator('#livecount').textContent(),'No matches fit the current filters.');
     await activate(chip);await p.waitForFunction(()=>!__ARCHIVE.state().dateFrom&&!__ARCHIVE.state().dateTo);
     assert(!p.url().includes('dateFrom=')&&!p.url().includes('dateTo='));
     checks.push({width,theme,team,start,rows,cleared:true});continue;
    }
    await metric.selectOption('points');await group.selectOption('1');
    assert.equal(await action.innerText(),label);
    assert.equal(await action.getAttribute('aria-describedby'),'chart-empty');
    assert((await p.locator('#livecount').textContent()).includes(reason));
    await activate(matches);await p.locator('#empty #include-other-status').waitFor({state:'visible'});
    assert.equal(await action.getAttribute('aria-describedby'),null);
    await activate(chart);await note.waitFor({state:'visible'});
    if(mobile){
     await p.locator('#filtertoggle').click();
     await p.locator('.mobile-filter-footer .mobile-primary').click();
     assert(await action.evaluate(e=>document.activeElement===e));
    }
    await p.addStyleTag({content:'#chart-empty,#include-other-status{font-size:24px!important;line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}'});
    await action.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
    const box=await action.evaluate(e=>{const r=e.getBoundingClientRect();return {height:r.height,overflow:document.documentElement.scrollWidth-innerWidth,clipped:e.scrollWidth>e.clientWidth+1||r.left<0||r.right>innerWidth+1}});
    assert(!box.clipped&&box.height>=44&&box.overflow<=1,JSON.stringify(box));
    if(process.env.CHART_IMAGES&&start==='2026-06-27')await p.screenshot({path:process.env.CHART_IMAGES+'-'+width+'-'+theme+'.png'});
    await activate(action);
    assert.equal(await count.innerText(),String(rows));
    assert.equal(await p.evaluate(()=>document.activeElement.id),'chart-summary');
    assert.equal(await chart.getAttribute('aria-pressed'),'true');
    assert.equal(await group.inputValue(),'1');assert.equal(await metric.inputValue(),'points');
    assert(await p.locator('#chart-canvas svg').isVisible());assert(!await action.isVisible()&&!await note.isVisible());
    const selected=await p.evaluate(()=>[__ARCHIVE.state().team,__ARCHIVE.state().dateFrom,__ARCHIVE.state().dateTo,__ARCHIVE.state().full]);
    assert.deepEqual(selected,[team,start,end,'any']);
    assert(p.url().includes('dateFrom='+start)&&p.url().includes('dateTo='+end)&&!p.url().includes('full='));
    if(start==='2026-06-27'){
     const url=p.url();await p.goto(base+'about.html',{waitUntil:'domcontentloaded'});await p.goBack({waitUntil:'domcontentloaded'});
     await p.waitForFunction(()=>window.__ARCHIVE&&__ARCHIVE.rowsOut().length===1);
     assert.equal(p.url(),url);
     await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__ARCHIVE&&__ARCHIVE.rowsOut().length===1);
     assert((await chip.innerText()).includes(dates)&&!(await chip.innerText()).includes(' to '));
    }
    checks.push({width,theme,team,start,rows,selected,box});
   }
   console.log(width,theme,'PASS chart recovery, controls, filter chips, history');await p.close();
  }
  assert.equal(checks.length,16);assert.deepEqual(errors,[]);
 }finally{
  if(process.env.CHART_SCOPE)fs.writeFileSync(process.env.CHART_SCOPE,JSON.stringify({version:b.version(),checks,errors},null,2));
  await b.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
