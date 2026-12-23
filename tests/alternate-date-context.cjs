// A source date can explain an empty result. Only a stored date can add a match.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'), fs=require('node:fs');
const base=process.env.SITE_URL;
const semi='BHS-BMU-1996-11-01-001', final='TTO-BMU-1996-11-02-001';
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const [width,theme]of [[390,'terminal'],[1440,'light'],[320,'light'],[1440,'terminal']]){
   const page=await browser.newPage({viewport:{width,height:930},hasTouch:width<700,isMobile:width<700});
   const errors=[];
   page.setDefaultTimeout(12000);
   page.on('pageerror',e=>errors.push(e.message));
   await page.route(/cloudflareinsights|formspree/,r=>r.abort());
   await page.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
   async function csv(){
    const [dl]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>document.getElementById('export').click())]);
    return fs.readFileSync(await dl.path(),'utf8').split(/\r?\n/);
   }
   const filters={team:'Bermuda',dateFrom:'1996-10-29',dateTo:'1996-10-31'};
   await page.goto(base+'index.html#'+new URLSearchParams(filters));
   await page.waitForFunction(()=>!!window.__ARCHIVE);
   const box=page.locator('#selection-coverage');
   const select=patch=>page.evaluate(q=>__ARCHIVE.setFilters(q).count,patch);
   const links=async()=>box.locator('a').evaluateAll(all=>all.map(a=>a.hash.slice(7)));
   assert.deepEqual(await links(),[semi,final]);
   assert.equal(await page.evaluate(()=>__ARCHIVE.stats().played),0);
   assert(await box.evaluate(el=>{
    const notes=Array.from(el.querySelectorAll('a'),a=>document.getElementById(a.getAttribute('aria-describedby')));
    return notes.length===2&&notes.every(s=>s&&s.textContent.includes('1996'))&&notes[0]!==notes[1]&&document.documentElement.scrollWidth<=innerWidth+1;
   }));
   const lines=await csv();
   for(const id of [semi,final]){
    assert.equal(lines.filter(x=>x.includes('Archive coverage')&&x.includes('#match='+id)).length,1);
    assert(!lines.some(x=>x.endsWith(','+id)));
   }
   const link=box.locator('a').last(),url=page.url();
   if(width<700)await link.tap();else{await link.focus();await page.keyboard.press('Enter');}
   await page.waitForURL('**/index.html#match='+final);
   await page.locator('.match-review').filter({hasText:'31 October'}).first().waitFor({state:'attached'});
   await page.goBack();await page.waitForURL(url);
   await page.waitForFunction(id=>document.activeElement?.hash==='#match='+id,final);
   assert.deepEqual(await links(),[semi,final]);
   assert.equal(await select({dateTo:'1996-11-01'}),1);
   assert.deepEqual(await links(),[final]);
   assert.equal((await csv()).filter(x=>x.includes('Archive coverage')&&x.includes('#match='+final)).length,1);
   assert.equal(await select({dateTo:'1996-11-02'}),2);
   assert(!await box.isVisible());
   assert.equal(await select({...filters,full:'0'}),0);assert(!await box.isVisible());
   for(const [team,opp,day,match]of [['Portugal','Wales','1994-05-18','1994-05-17'],['Fiji','Tonga','1988-05-31','1988-06-01']]){
    assert.equal(await select({team,opp,dateFrom:day,dateTo:day,full:'any'}),0);assert(!await box.isVisible());
    assert.equal(await select({dateFrom:match,dateTo:match}),1);assert(!await box.isVisible());
   }
   const state={a:'Bermuda',b:'France',mode:'compare',aFrom:'1996-10-29',aTo:'1996-11-01',bFrom:'1994-06-08',bTo:'1994-06-08'};
   await page.goto(base+'head-to-head.html#'+new URLSearchParams(state));
   await page.waitForFunction(()=>!!window.__H2H);
   const hints=page.locator('#comparison-coverage a');
   assert.equal(await hints.count(),1);assert.equal(await hints.first().getAttribute('href'),'index.html#match='+final);
   await page.locator('#testsOnly').uncheck();
   assert.equal(await hints.count(),2);
   assert.equal((await csv()).filter(x=>x.includes('Archive coverage')).length,2);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(errors,[]);
   await page.close();console.log('PASS',width,theme,'multiple alternate dates, no duplicate rows, back focus, resolved controls, Test scope');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
