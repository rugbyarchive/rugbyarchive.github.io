const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
for(const width of [320,1440])for(const theme of ['terminal','light']){
 const p=await b.newPage({viewport:{width,height:900},javaScriptEnabled:false});const response=await p.request.get(process.env.SITE_URL+'data/archive-data.js');const raw=await response.text();const d=JSON.parse(raw.slice(raw.indexOf('=')+1).trim().replace(/;$/,''));await p.goto(process.env.SITE_URL+'about.html#data-checks');await p.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);
 for(const key of ['to_check','rows_left_out','must_fix','match_review_flags','matches_with_flags','other_review_flags'])assert.equal((await p.locator('#data-checks [data-stat="'+key+'"]').innerText()).replaceAll(',',''),String(d.meta[key]));
 const note=await p.locator('#data-checks').innerText();assert(note.includes('not confirmed errors'));assert(note.includes('several flags'));assert(note.includes('not a live count'));assert(note.includes('does not establish historical accuracy'));
 for(const id of ['scope','audit-record-corrections']){await p.locator('#data-checks a[href="#'+id+'"]').click();assert(p.url().endsWith('#'+id));await p.goto(process.env.SITE_URL+'about.html#data-checks');}
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.close();
}console.log('PASS data check notes: static counts equal current dataset; flags distinguished from faulty matches; exclusion links and320/1440 both themes without JavaScript');}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
