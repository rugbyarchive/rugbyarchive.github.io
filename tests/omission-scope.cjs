// Known omissions are separate from the recorded matches flagged for review.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const site=process.env.SITE_URL;
async function inspect(page,selector,targets,csv=false){
 const region=page.locator(selector);
 assert.equal(await region.isVisible(),targets.length!==0);
 if(targets.length){
  if(!await region.evaluate(el=>el.open)){
   const summary=region.locator('summary');
   await summary.focus();
   await page.keyboard.press('Enter');
  }
  assert.deepEqual((await region.locator('a:visible').evaluateAll(links=>links.map(a=>a.hash.slice(1)))).sort(),[...targets].sort());
  const link=region.locator('a:visible').first();
  await link.focus();
  assert(await link.evaluate(el=>el===document.activeElement));
 }
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 if(csv){
  const button=page.locator('#export');
  const closed=page.locator('details:not([open])').filter({has:button});
  if(await closed.count())await closed.first().locator(':scope > summary').click();
  await button.waitFor({state:'visible'});
  const [got]=await Promise.all([page.waitForEvent('download'),button.click()]);
  const text=fs.readFileSync(await got.path(),'utf8');
  const rows=text.split(/\r?\n/).filter(x=>x.includes('Archive coverage'));
  assert.equal(rows.length,targets.length,JSON.stringify(rows));
  for(const t of targets)assert.equal(rows.filter(x=>x.includes('about.html#'+t)).length,1);
 }
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [1440,390,320]){
   const p=await browser.newPage({viewport:{width,height:860},isMobile:width<700,hasTouch:width<700});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   p.setDefaultTimeout(15000);
   await p.addInitScript(()=>localStorage.setItem('rugby-theme',location.search.endsWith('light')?'light':'terminal'));
   for(const theme of ['terminal','light']){
    const csv=theme==='terminal';
    await p.goto(site+'rankings.html?omissions='+theme+'#source=archive&date=1920-09-04');
    await p.waitForFunction(()=>window.__TM);
    assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
    const rank=(targets,dl=false)=>inspect(p,'#ranking-omissions',targets,dl);
    const set=o=>p.evaluate(o=>__TM.set(o),o);
    await set({date:'1920-09-04',find:''});await rank([],csv);
    await set({date:'1920-09-05'});await rank([],csv);
    await set({date:'2026-11-30',find:'New Zealand'});await rank([],csv);
    await set({find:'France'});await rank([],csv);
    await set({find:'USA'});await rank([]);
    await set({find:'No such team'});await rank([]);
    await p.goto(site+'rankings.html?official-omissions='+theme+'#source=world&date=2026-11-30');
    await p.waitForFunction(()=>window.__TM && document.getElementById('rulenote').textContent.includes('actual positions'),null,{timeout:50000});
    await rank([],csv);
    await p.goto(site+'scoring.html?omissions='+theme+'#team=France');
    await p.waitForFunction(()=>window.__SC);
    const score=(targets,dl=false)=>inspect(p,'#comparison-omissions',targets,dl);
    const choose=o=>p.evaluate(o=>__SC.set(o),o);
    await score([],csv);
    await choose({team:'South Africa'});await score([],csv);
    assert(await p.locator('#comparison-reviews').isVisible());
    assert.match(await p.locator('#comparison-reviews').textContent(),/26 October.*25 October/);
    assert.equal(await p.locator('#comparison-reviews a[href$="SOUTH-RSA-1980-10-26-001"]').count(),1);
    await choose({team:'New Zealand'});await score([],csv);
    await choose({show:'flip'});await score([]);
    await choose({show:'bad'});await score([]);
    await choose({team:'Ireland',show:'all'});await score([],csv);
    await choose({team:''});await score([],csv);
    await p.goto(site+'index.html?omissions='+theme+'#match=MLI-GIN-2026-06-28-001');
    const details=p.locator(width<701?'.mobile-match':'.drawer');
    await details.locator('.match-evidence .dnotes').first().waitFor({state:'visible'});
    assert((await details.first().innerText()).includes('Sunday 28 June'));
    assert.equal(await details.count(),1);
    console.log('PASS',width,theme,'cutoff, searches, official isolation, scoring scope, links and corrected-date alias');
   }
   assert.deepEqual(errors,[]);await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
