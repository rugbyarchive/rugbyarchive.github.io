// An alternate source date can lead to the recorded match without adding it to the results.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base=process.env.SITE_URL, before=!!process.env.CHECK_OLD_DATE_SEARCH;
const cases=[
 ['Sierra Leone','Guinea','2023-12-18','2023-12-17','SLE-GIN-2023-12-17-001'],
 ['Portugal','Wales','1994-05-17','1994-05-18','PRT-WAL-1994-05-18-001'],
 ['Fiji','Tonga','1988-06-01','1988-05-31','FJI-TON-1988-05-31-001']
];
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const [width,theme] of [[390,'terminal'],[1440,'light'],[320,'light'],[1440,'terminal']]){
   const p=await b.newPage({viewport:{width,height:900},isMobile:width<701,hasTouch:width<701});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
   const csv=async()=>{
    const [d]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>document.getElementById('export').click())]);
    return fs.readFileSync(await d.path(),'utf8').split(/\r?\n/);
   };
   const coverage=async (selector,id)=>{
    const box=p.locator(selector);
    assert.equal(await box.isVisible(),!!id&&!before,selector+' '+id+' '+p.url());
    if(!id||before)return;
    const link=box.locator('a');
    assert.equal(await link.count(),1);
    assert.equal(await link.getAttribute('href'),'index.html#match='+id);
    assert((await box.innerText()).includes(id==='SLE-GIN-2023-12-17-001'?'Rugby International':'World Rugby'));
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   };
   for(const [a,b,day,stored,id]of cases){
    for(const [team,opp]of [[a,b],[b,a]]){
     const q=new URLSearchParams({team,opp,dateFrom:day,dateTo:day});
     await p.goto(base+'index.html#'+q);
     await p.waitForFunction(()=>!!window.__ARCHIVE);
     const select=patch=>p.evaluate(s=>__ARCHIVE.setFilters(s).count,patch);
     assert.equal(await select({team,opp,dateFrom:day,dateTo:day}),0);
     await coverage('#selection-coverage',id);
     const lines=await csv();
     assert.equal(lines.filter(l=>l.includes('Archive coverage')&&l.includes('#match='+id)).length,Number(!before));
     assert(!lines.some(l=>l.startsWith(stored+',')||l.startsWith(day+',')));
     if(!before && team===a){
      const link=p.locator('#selection-coverage a');
      const search=p.url();
      if(width<701)await link.tap();
      else {await link.focus();await p.keyboard.press('Enter');}
      await p.waitForURL('**/index.html#match='+id);
      await p.getByText('the date is uncertain, so no weekday is shown',{exact:true}).first().waitFor();
      await p.goBack();
      await p.waitForURL(search);
      await coverage('#selection-coverage',id);
      await p.waitForFunction(href=>document.activeElement?.getAttribute('href')===href,'index.html#match='+id,{timeout:4500});
      assert.equal(await p.locator('dialog[open]').count(),0);
     }
     for(const mismatch of [{comp:'1924 Summer Olympics'},{wc:'1'},{dows:[3]},{marginMin:121},{opp:'France'}]){
      await select({team,opp,comp:'',wc:'any',dows:[],marginMin:null,...mismatch});
      await coverage('#selection-coverage',null);
     }
     assert.equal(await select({team,opp,marginMin:null,dateFrom:stored,dateTo:stored}),1);
     await coverage('#selection-coverage',null);
     assert.equal(await select({dateFrom:[day,stored].sort()[0],dateTo:[day,stored].sort()[1]}),1);
     await coverage('#selection-coverage',null);
    }
    await p.goto(base+'head-to-head.html#'+new URLSearchParams({a,b,meetFrom:day,meetTo:day}));
    await p.waitForFunction(()=>!!window.__H2H);
    const set=patch=>p.evaluate(s=>__H2H.set(s),patch);
    for(const [x,y]of [[a,b],[b,a]]){
     assert.equal(await set({a:x,b:y,mode:'meetings',meetFrom:day,meetTo:day}),0);
     await coverage('#comparison-coverage',id);
     assert.equal(await set({meetFrom:stored,meetTo:stored}),1);
     await coverage('#comparison-coverage',null);
     assert(await p.locator('#comparison-reviews').isVisible());
    }
    await set({a,b,mode:'compare',aFrom:day,aTo:day,bFrom:day,bTo:day,sameDates:false,testsOnly:false});
    await coverage('#comparison-coverage',id);
    const out=await csv();
    assert.equal(out.filter(l=>l.includes('Archive coverage')&&l.includes('#match='+id)).length,Number(!before));
    await set({a:'France',b:'Italy'});
    await coverage('#comparison-coverage',null);
    await set({a,b:'Italy',aFrom:stored,aTo:stored});
    await coverage('#comparison-coverage',null);
    await set({aFrom:day,aTo:day});
    await coverage('#comparison-coverage',id);
    if(!before){
     await p.locator('#comparison-coverage a').click();
     await p.waitForURL('**/index.html#match='+id);
     await p.waitForFunction(()=>!!window.__ARCHIVE);
     await p.getByText('the date is uncertain, so no weekday is shown',{exact:true}).first().waitFor();
    }
   }
   assert.deepEqual(errors,[]);
   console.log(before?'BEFORE':'PASS',width,theme,'three disputed dates, date range, both team orders, filters, downloads and comparisons');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
