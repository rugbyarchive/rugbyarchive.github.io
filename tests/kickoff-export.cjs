// A filtered CSV must carry the same local clock without needing to open match details.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const match = 'FRA-IRE-2026-02-05-001';
const qualifier = 'GHA-NGA-2025-11-29-001';
const suffix = ',Scheduled kick-off (local),Kick-off note,Date uncertain,Match ID';
async function check(browser,width) {
  const phone = width < 701;
  const p = await browser.newPage({viewport:{width,height:860},isMobile:phone,hasTouch:phone,acceptDownloads:true});
  const errors=[], requests=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/\/match-(evidence\.js|notes\.csv)/.test(r.url()))requests.push(r.url());});
  await p.route(/cloudflareinsights|formspree/,route=>route.abort());
  await p.addInitScript(theme=>localStorage.setItem('rugby-theme',theme),phone?'light':'terminal');
  async function download(name) {
    const button=p.locator('#export');
    const menu=p.locator('details:not([open])').filter({has:button}).locator('> summary').first();
    if(await menu.count())await menu.click();
    const [file]=await Promise.all([p.waitForEvent('download'),button.click()]);
    if(process.env.CLOCK_EXPORT_DIR)await file.saveAs(path.join(process.env.CLOCK_EXPORT_DIR,width+'-'+name+'.csv'));
    const body=fs.readFileSync(await file.path(),'utf8').split(/\r?\n\r?\n/)[1];
    assert(body.startsWith('Date,Day,Home,'));
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    return body.trimEnd().split(/\r?\n/);
  }
  try {
    await p.goto(new URL('index.html',process.env.SITE_URL).href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>!!window.__ARCHIVE);
    const all=await download('all');
    assert.equal(all.length,1+await p.evaluate(()=>window.RUGBY_DATA.rows.length));
    assert(all[0].endsWith(',Venue note,Attendance context,Record review'+suffix));
    // Check row data directly. No preamble or additional fetch is available.
    const sydney=all.find(x=>x.endsWith(',AUS-NZL-1929-07-06-001'));
    assert(sydney.includes(',Australia,9,8,New Zealand,'));
    assert(!sydney.includes('under review'));
    const disputed=all.find(x=>x.endsWith(',SLE-GIN-2023-12-17-001'));
    assert(disputed.endsWith(',Winner and date under review,,,TRUE,SLE-GIN-2023-12-17-001'));
    const genoa=all.find(x=>x.endsWith(',ITA-CHL-2025-11-22-001'));
    assert(genoa.includes(',21:10,') && genoa.includes('20:10 UTC'));
    // Check row-level venue caveats without fetching match evidence.
    const qualifications=await p.evaluate(()=>window.RUGBY_DATA.venue_notes);
    assert(qualifications);
    for(const [id,[,title,note]] of Object.entries(qualifications)){
      const line=all.find(row=>row.endsWith(','+id));
      assert(line && line.includes(note.replace(/"/g,'""')),id);
      if(title)assert(line.includes(title));
    }
    const shared=all.find(x=>x.endsWith(',FJI-JPN-2024-09-21-001'));
    if(shared&&shared.includes(',14437,'))assert(shared.includes('"14,437 (shared crowd for both matches)"'));
    const start=all.find(x=>x.endsWith(','+match));
    assert(start.endsWith(',21:10,,FALSE,'+match),start);
    const provisional=all.find(x=>x.endsWith(','+qualifier));
    assert(provisional.endsWith(',14:00,Provisional. The match poster says 14:00 and the accompanying article says 15:30.,FALSE,'+qualifier),provisional);
    assert.deepEqual(requests,[]);
    const date='2026-02-05';
    const count=await p.evaluate(d=>window.__ARCHIVE.setFilters({dateFrom:d,dateTo:d,team:'France'}).count,date);
    assert.equal(count,1);
    const selected=await download('selection');
    assert.deepEqual(selected,[all[0].replace('Result (home)','Result (France)'),start]);
    assert.deepEqual(requests,[]);
    await p.evaluate(()=>{delete window.RUGBY_DATA.scheduled_kickoffs;});
    const legacy=await download('previous');
    assert.equal(legacy[0],selected[0].replace(',Scheduled kick-off (local),Kick-off note',''));
    assert.equal(legacy[1],start.replace(',21:10,,FALSE,',',FALSE,'));
    assert.deepEqual(errors,[]);
    console.log('PASS clocks',width,all.length-1,'all, filtered, provisional, previous data');
  } finally {await p.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try {for(const width of [1280,390])await check(browser,width);}
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});