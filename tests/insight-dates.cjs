// Check the result dates carried into opponent-rank and winning-run lists.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'), fs=require('node:fs');
const baseline=process.argv.includes('--baseline'), proof=[];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for (const width of (baseline?[390,1440]:[320,390,1440]))for(const theme of (baseline?['terminal']:['light','terminal'])){
   const page=await browser.newPage({viewport:{width,height:910},isMobile:width<700,hasTouch:width<700});
   await page.route(/cloudflareinsights|formspree/,r=>r.abort());
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
   await page.goto(new URL('index.html#team=England&opp=Scotland&dateFrom=1872-02-05&dateTo=1872-02-05',process.env.SITE_URL).href);
   await page.waitForFunction(()=>window.__ARCHIVE&&__ARCHIVE.stats().played===1);
   if (!await page.locator('#analysis').isVisible()) await page.locator('#statstoggle').evaluate(el=>el.click());
   const cases=await page.evaluate(()=>{
    const all=[];
    for (const [team,opp,date,id,uncertain] of [
     ['England','Scotland','1872-02-05','ENG-SCO-1872-02-05-001',true],
     ['Guinea','Sierra Leone','2023-12-17','SLE-GIN-2023-12-17-001',true],
     ['Wales','Portugal','1994-05-17','PRT-WAL-1994-05-17-001',false],
     ['Luxembourg','Latvia','2026-04-18','LUX-LVA-2026-04-18-001',false]
    ]){
     const n=__ARCHIVE.setFilters({team,opp,dateFrom:date,dateTo:date}).count;
     function sample(scope){
      const links=[...document.querySelectorAll(scope+' table a')];
      return links.map(l=>{
       const td=l.closest('tr').cells[0];
       const mark=td.querySelector('.date-uncertain');
       return {id:l.hash.slice(7),date:td.childNodes[0].textContent,marker:mark?.getAttribute('aria-label')||'',award:l.textContent.includes('Awarded without play')};
      });
     }
     const records=['k-bigwin','k-highest','k-span'].map(id=>document.getElementById(id).textContent);
     const initial=sample('#streak-explanation');
     const variants=[];
     for (const v of ['tests','all']){
      document.querySelector('[data-streak-scope="'+v+'"]').click();
      variants.push(...sample('#streak-list'));
     }
     const ranks=[];
     for(const v of ['world','archive']){
      document.querySelector('[data-insight-source="'+v+'"]').click();
      ranks.push(...sample('#insight-content'));
     }
     all.push({team,id,date,n,uncertain,records,ranks,initial,variants});
    }
    return all;
   });
   for(const x of cases){
    const msg=JSON.stringify(x);
    assert.equal(x.n,1,msg);
    for(const t of x.records)assert.equal(t.includes('date uncertain'),!baseline&&x.uncertain,msg);
    assert(x.initial.length>0&&x.variants.length>0,msg);
    for(const o of [...x.initial,...x.variants,...x.ranks]){
     assert.equal(o.id,x.id,msg);
     assert.equal(o.date,x.date,msg);
     assert.equal(o.marker,!baseline&&x.uncertain?'Date uncertain':'',msg);
     assert.equal(o.award,x.team==='Luxembourg',msg);
    }
   }
   assert(cases.some(x=>x.uncertain&&x.ranks.length));
   await page.evaluate(()=>{
    __ARCHIVE.setFilters({team:'England',opp:'Scotland',dateFrom:'1872-02-05',dateTo:'1872-02-05'});
    for(const a of document.querySelectorAll('#streak-list, #rank-insights .rank-extreme')){
     for(let e=a;e;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true;
    }
   });
   const file=process.env.INSIGHT_DATES_PROOF;
   if (!await page.locator('#analysis').isVisible()) await page.locator('#statstoggle').evaluate(el=>el.click());
   const first=page.locator('#streak-list a').first();
   await first.waitFor({timeout:6000,state:'visible'});
   await first.focus();
   const panel=await page.locator('#analysis').evaluate(el=>({width:el.clientWidth,content:el.scrollWidth}));
   if(!baseline && width<700)assert(panel.content<=panel.width+1,JSON.stringify(panel));
   if(file&&theme==='terminal')await page.screenshot({path:file.replace(/\.json$/,'-'+width+'.png')});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(errors,[]);
   proof.push({width,theme,cases,errors,panel});
   await page.close();
  }
  if(process.env.INSIGHT_DATES_PROOF)fs.writeFileSync(process.env.INSIGHT_DATES_PROOF,JSON.stringify(proof,null,2));
  console.log('PASS',proof.length,'checks of date markers, with',baseline?'previous':'current','behaviour');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
