// A result can count for ratings even where neither side took the field.
const {chromium}=require('playwright'), assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true}),baseline=process.argv.includes('--baseline'),evidence=[];
 try{
 for (const [width,theme] of (baseline?[[390,'terminal'],[1440,'light']]:[[390,'terminal'],[1440,'light'],[320,'light'],[800,'terminal'],[390,'light'],[1440,'terminal']])) {
   const p=await browser.newPage({viewport:{width,height:870},isMobile:width<701,hasTouch:width<701});
   const errors=[]; p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
   const url=new URL('rankings.html#source=archive&date=2023-04-22',process.env.SITE_URL).href;
   await p.goto(url);
   await p.waitForFunction(()=>window.__TM&&document.getElementById('k-recent').textContent.includes('Czechia'));
   await p.locator('#k-matches-sub').evaluate(el=>{for(let e=el.parentElement;e;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true;});
   await p.locator('#k-matches-sub').waitFor({state:'visible'});
   const csv=async()=>{
    const [d]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>document.getElementById('export').click())]);
    return fs.readFileSync(await d.path(),'utf8');
   };
   const clip=await p.evaluate(()=>{
    __TM.set({find:'Czechia',dormant:'show'});
    const row=__TM.view().find(r=>r.name==='Czechia');
    return {count:row.played,date:new Date(Date.parse(RUGBY_RANKINGS.epoch+'T00:00:00Z')+row.last*86400000).toISOString().slice(0,10),
     headings:document.getElementById('tablehead').innerText, rendered:document.getElementById('tablebody').innerText,
     latest:document.getElementById('k-recent').textContent};
   });
   const txt=await csv(),read=txt.split(/\r?\n/),head=read.find(x=>x.includes('Team')&&x.includes('Rating')&&/\d+m rank/.test(x)),row=read.find(x=>x.split(',')[2]==='Czechia'&&x.includes('2023-04-22'));
   evidence.push({width,theme,url,...clip,head,row,errors});
   assert.equal(clip.date,'2023-04-22');
   assert(clip.latest.includes('Awarded without play'),JSON.stringify(evidence));
   if(baseline){
    console.log(JSON.stringify(evidence.at(-1)));
    assert(clip.headings.toLowerCase().includes('last played')&&head.includes('Last played')&&row);
    assert.deepEqual(errors,[]);await p.close();continue;
   }
   assert(clip.headings.toLowerCase().includes('last result')&&head.includes('Last result date uncertain')&&head.includes('Results')&&!head.includes('Played'),JSON.stringify({clip,head}));
   assert(head.includes('Awarded without play')&&head.includes('Last result awarded without play'));
   assert(row.replaceAll('"','').endsWith(',1,TRUE'),row);
   const tests=await p.evaluate(()=>{
    const d=window.RUGBY_RANKINGS,aw=new Set(d.awarded_results),set=d.sets.official_no_lions;
    const iso=n=>new Date(Date.parse(d.epoch+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
    const out=[];
    // The eight current date disputes are additional to ambiguous source dates.
    // Build the expected indices from fixture identities, not the UI markers.
    const disputed = new Set([
      '1970-01-10|Thailand|Ceylon|18|18',
      '1993-05-15|Trinidad and Tobago|Bermuda|5|78',
      '1994-05-15|Bermuda|Guyana|28|3', '1994-05-16|Bermuda|Martinique|28|3',
      '1994-05-17|Bermuda|Trinidad and Tobago|78|5',
      '1996-11-01|Bahamas|Bermuda|14|22',
      '1996-11-02|Trinidad and Tobago|Bermuda|8|29',
      '2023-12-17|Sierra Leone|Guinea|0|49',
    ]);
    const uncertain = new Set(d.uncertain_dates);
    const additions = set.rows.filter(j=>{
      const [day,h,a,hs,as] = d.matches[j];
      return disputed.has([iso(day),d.teams[h],d.teams[a],hs,as].join('|'));
    });
    if(additions.length!==disputed.size)throw Error('Recheck disputed dates against the current review list');
    additions.forEach(j=>uncertain.add(j));
    const cases=[...aw].map(i=>({i,day:d.matches[i][0]}));
    const boDay=d.matches[additions.find(j=>iso(d.matches[j][0])==='2023-12-17')][0];
    cases.push({day:boDay-1}, ...additions.map(j=>({day:d.matches[j][0]})));
    for(const test of [...cases,{day:d.matches[0][0]},{day:d.matches.at(-1)[0]}]){
      const {day,i}=test;
      const date=iso(day);
      __TM.set({date,find:'',dormant:'show'});
      const results=set.rows.filter(x=>d.matches[x][0]<=day);
      const counts=new Map();
      let total=0;
      for(const j of results){
       if(aw.has(j))total++;
       for(const id of d.matches[j].slice(1,3)){
        const old=counts.get(id)||{n:0,a:0};
        counts.set(id,{n:old.n+1,a:old.a+Number(aw.has(j)),last:aw.has(j),day:d.matches[j][0],uncertain:uncertain.has(j)});
       }
      }
      const rows=__TM.view();
      const mismatch=rows.filter(r=>{const v=counts.get(r.id);return !v||r.played!==v.n||r.awards!==v.a||r.lastAward!==v.last||r.last!==v.day||r.lastUncertain!==v.uncertain});
      out.push({date,n:rows.length,teams:counts.size,bad:mismatch.length,total,
       sub:document.getElementById('k-matches-sub').innerText,
       overflow:document.documentElement.scrollWidth-innerWidth});
    }
    return out;
   });
   assert.equal(tests.length,29); // 18 awards, 8 disputed dates, 1 eve and 2 endpoints
   for(const v of tests){ assert.equal(v.bad,0,JSON.stringify(v));assert.equal(v.n,v.teams);assert(v.overflow<=1);assert.equal(v.sub.includes(v.total+' awarded without play'),v.total>0,JSON.stringify(v)); }
   assert.equal(tests.at(-1).total,18);
   await p.goto(new URL('rankings.html#source=world&date=2023-04-24',process.env.SITE_URL).href);
   await p.waitForFunction(()=>document.getElementById('recent-label').textContent.includes('update window'));
   const official=await csv();
   assert(!official.includes('Last result')&&!official.includes('Awarded without play'));
   assert.deepEqual(errors,[]);
   console.log('PASS ranking labels, exports and counted results',width,theme,tests.length);
   await p.close();
 }
 if(baseline)fs.writeFileSync('live-ranking-labels-before71.json',JSON.stringify(evidence,null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
