const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
for(const width of [320,1440]) for(const theme of ['terminal','light']) {
 const p=await b.newPage({viewport:{width,height:900}});
 await p.route(/cloudflareinsights|formspree/,r=>r.abort());
 await p.goto(process.env.SITE_URL+'about.html');
 await p.evaluate(theme=>document.documentElement.setAttribute('data-theme',theme),theme);
 const d=p.locator('#ranking-comparison');await d.locator('summary').focus();await p.keyboard.press('Enter');
 assert(await d.locator('p').first().isVisible());
 const text=await d.innerText();assert(text.includes('not an accuracy score'));
 const link=d.locator('a[download]');const response=await p.request.get(new URL(await link.getAttribute('href'),p.url()).href);
 assert(response.ok());const csv=await response.text();assert.equal(csv.trim().split(/\r?\n/).length,115);assert(csv.includes('2026-11-30,France,1,'));assert(csv.includes('2026-11-30,Russia,'));
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await d.locator('a[href*="source=world"]').click();await p.waitForFunction(()=>window.__TM&&__TM.state().source==='world'&&__TM.view().length===114);
 const world=await p.evaluate(()=>__TM.view().map(x=>[x.id,x.rank]));
 await p.evaluate(()=>__TM.set({source:'archive',date:'2026-11-30',mode:'official',lions:'0',dormant:'hide',find:''}));
 const archive=await p.evaluate(()=>__TM.view().map(x=>[x.id,x.rank]));const a=new Map(archive);
 const paired=world.filter(x=>a.has(x[0]));assert(paired.length>0);
 const close = world.filter(x=>x[1]<=20&&a.has(x[0])&&Math.abs(a.get(x[0])-x[1])<=1).length;
 const summary = text.replace(/\s+/g,' ');
 assert(summary.includes(close+' of the 20 highest-ranked'));
 assert(summary.includes(archive.length+' active teams overlap with '+paired.length+' of the '+world.length));
 assert(summary.includes('excludes the other '+(world.length-paired.length)+' official teams'));
 const dated = csv.trim().split(/\r?\n/).slice(1);
 const teamNames = await p.evaluate(() => window.RUGBY_RANKINGS.teams);
 const total = paired.reduce((n,x)=>n+Math.abs(a.get(x[0])-x[1]),0);
 const tenths = Math.round(total*10/paired.length);
 assert(summary.includes((tenths/10).toFixed(1)+' places'));
 assert.equal(dated.length,world.length);
 for (const [i,[id,rank]] of world.entries()) {
   const active=a.get(id);
   const name=teamNames[id];
   const field=/[",\r\n]/.test(name)?'"'+name.replace(/"/g,'""')+'"':name;
   const gap=active==null?'':Math.abs(active-rank);
   assert.equal(dated[i],['2026-11-30',field,rank,active??'',gap].join(','));
 }
 await p.close();
}
console.log('PASS ranking comparison: stated cohort and arithmetic match dated tables; CSV114teams; native disclosure, links and320/1440 layout in both themes');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
