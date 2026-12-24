// Super Filter opponent records and streaks must reflect the selected result types.
const {chromium}=require('playwright'), assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const baseline=process.argv.includes('--baseline'), observations=[];
 try{
 for(const [width,theme] of (baseline?[[390,'terminal'],[1440,'light']]:[[390,'terminal'],[1440,'light'],[320,'light'],[800,'terminal'],[390,'light'],[1440,'terminal']])){
  const page=await browser.newPage({viewport:{width,height:870},isMobile:width<701,hasTouch:width<701});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route(/cloudflareinsights|formspree/,r=>r.abort());
  await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
  await page.goto(new URL('index.html#team=Czechia&opp=Luxembourg&yearFrom=2023&yearTo=2023',process.env.SITE_URL).href);
  await page.waitForFunction(()=>window.__ARCHIVE&&__ARCHIVE.stats().awards===1);
  const region=page.locator('#rank-insights');
  await region.evaluate(el=>{for(let e=el.parentElement;e;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true;});
  await region.locator(':scope > summary').click();
  await page.locator('.rank-extreme summary').first().click();
  const text=await region.innerText(), run=await page.locator('#streak-explanation').textContent();
  assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
  if(baseline){
   observations.push({width,theme,url:page.url(),text,run,errors});
   assert(text.includes('Played')&&text.includes('Czechia')&&!text.toLowerCase().includes('awarded'));
   assert.deepEqual(errors,[]);await page.close();continue;
  }
  assert(text.includes('Results')&&text.includes('Awarded without play')&&!/\bplayed\b/i.test(text),text);
  assert(run.includes('Awarded without play'),run);
  const tests=await page.evaluate(()=>{
   const d=RUGBY_DATA,f=k=>d.fields.indexOf(k),q=id=>document.getElementById(id),a=__ARCHIVE;
   const cases=d.rows.map(r=>({id:r[f('match_id')],date:r[f('date')],home:d.lookups.teams[r[f('home')]],away:d.lookups.teams[r[f('away')]],award:/Awarded\/(Forfeit|Walkover)/.test(d.lookups.match_type[r[f('match_type')]]||'')})).filter(o=>o.award||['URY-BRA-1963-08-15-001','CZE-ISR-1993-11-06-001','HKG-JPN-2015-05-23-001'].includes(o.id));
   const rows=[];
   for(const item of cases)for(const reverse of [false,true]){
    const team=reverse?item.away:item.home;
    a.setFilters({team,opp:reverse?item.home:item.away,dateFrom:item.date,dateTo:item.date,yearFrom:Number(item.date.slice(0,4)),yearTo:Number(item.date.slice(0,4))});
    for(const source of ['archive','world'])for(const group of ['bands','positions']){
     document.querySelector('[data-insight-source="'+source+'"]').click();
     document.querySelector('[data-insight-group="'+group+'"]')?.click();
     const box=q('rank-insights'),links=[...box.querySelectorAll('a[href*="#match="]')];
     rows.push({id:item.id,team,reverse,source,group,award:item.award,marked:links.filter(x=>x.textContent.includes('Awarded without play')).length,
       count:links.length,head:box.querySelector('.opponent-record th')?.textContent,summary:box.querySelector('.rank-summary thead th:nth-child(2)')?.textContent,
       overflow:document.documentElement.scrollWidth-innerWidth,missing:q('insight-content').textContent.includes('No ranked opponents'),
       streak:[...q('streak-list').querySelectorAll('a')].map(x=>x.textContent),win:a.stats().won,played:a.stats().played});
    }
   }
   return rows;
  });
  const awardCount=await page.evaluate(()=>RUGBY_DATA.rows.filter(r=>/Awarded\/(Forfeit|Walkover)/.test(RUGBY_DATA.lookups.match_type[r[RUGBY_DATA.fields.indexOf('match_type')]]||'')).length);
  assert(awardCount>=18);
  assert.equal(tests.length,(awardCount+3)*8);
  assert.equal(new Set(tests.map(t=>t.id)).size,awardCount+3);
  assert.equal(tests.filter(t=>!t.award).length,24);
  for(const r of tests){
   const msg=JSON.stringify(r);
   assert.equal(r.played,1,msg);assert(r.overflow<=1,msg);
   if(r.missing){assert.equal(r.source,'world',msg);assert.equal(r.count,0,msg);}
   else {assert.equal(r.count,1,msg);assert.equal(r.marked,Number(r.award),msg);assert.equal(r.head,r.award?'Results':'Played',msg);assert.equal(r.summary,r.head,msg);}
   assert.equal(r.streak.length,r.win,msg);assert(r.streak.every(t=>t.includes('Awarded without play')===r.award),msg);
  }
  await page.evaluate(()=>{__ARCHIVE.reset();__ARCHIVE.setFilters({team:'Belgium',opp:'Ukraine'});document.querySelector('[data-insight-source="archive"]').click();});
  assert.equal(await page.locator('.rank-summary thead th:nth-child(2)').textContent(),'Results');
  assert((await region.innerText()).includes('1 awarded without play'));
  await page.evaluate(()=>{document.documentElement.style.fontSize='200%';window.dispatchEvent(new Event('resize'));});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  console.log('PASS opponent records and streaks',width,theme,tests.length);
  await page.close();
 }
 if(baseline)console.log(JSON.stringify(observations,null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
