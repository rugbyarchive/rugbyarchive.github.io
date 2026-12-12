const {chromium}=require('playwright'),assert=require('node:assert/strict');
// Tries include penalty tries under the pre-2017 convention.
const fixtures=[
 ["AUS-NZL-2012-08-18-001",19,27,76877,1,"Sydney","20:05",12428,81,[1,1,4,0,0,2,1,5,0,0],"Australia","ANZ Stadium","Official International",0,"Bledisloe Cup"],
 ["RSA-ARG-2012-08-18-001",27,6,38843,2,"Cape Town","17:00",12429,81,[3,3,2,0,0,0,0,2,0,0],"South Africa","Newlands Stadium","Official International",0,null],
 ["NZL-AUS-2012-08-25-001",22,0,50000,3,"Auckland","19:35",12430,82,[1,1,5,0,0,0,0,0,0,0],"New Zealand","Eden Park","Official International",0,"Bledisloe Cup"],
 ["ARG-RSA-2012-08-25-001",16,16,36000,4,"Mendoza","16:10",12431,82,[1,1,3,0,0,1,1,3,0,0],"Argentina","Estadio Malvinas Argentinas","Official International",0,null],
 ["NZL-ARG-2012-09-08-001",21,5,32000,5,"Wellington","19:35",12433,83,[2,1,3,0,0,1,0,0,0,0],"New Zealand","Westpac Stadium","Official International",0,null],
 ["AUS-RSA-2012-09-08-001",26,19,34377,6,"Perth","18:35",12432,83,[2,2,4,0,0,1,1,4,0,0],"Australia","Patersons Stadium","Official International",0,"Mandela Challenge Plate"],
 ["NZL-RSA-2012-09-15-001",21,11,29014,7,"Dunedin","19:35",12435,84,[2,1,3,0,0,1,0,2,0,0],"New Zealand","Forsyth Barr Stadium","Official International",0,"Freedom Cup"],
 ["AUS-ARG-2012-09-15-001",23,19,22278,8,"Robina","20:05",12434,84,[2,2,3,0,0,2,0,3,0,0],"Australia","Skilled Park","Official International",0,"Puma Trophy"],
 ["RSA-AUS-2012-09-29-001",31,8,44463,9,"Pretoria","17:00",12436,85,[5,3,0,0,0,1,0,1,0,0],"South Africa","Loftus Versfeld","Official International",0,"Mandela Challenge Plate"],
 ["ARG-NZL-2012-09-29-001",15,54,41000,10,"La Plata","20:10",12437,85,[2,1,1,0,0,7,5,3,0,0],"Argentina","Estadio Ciudad de La Plata","Official International",0,null],
 ["RSA-NZL-2012-10-06-001",16,32,88739,11,"Soweto","17:00",12439,86,[1,1,3,0,0,4,3,1,1,0],"South Africa","FNB Stadium","Official International",0,"Freedom Cup"],
 ["ARG-AUS-2012-10-06-001",19,25,38000,12,"Rosario","20:10",12438,86,[1,1,4,0,0,1,1,6,0,0],"Argentina","Estadio Gigante de Arroyito","Official International",0,"Puma Trophy"]
];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [390,1440]){
   const p=await browser.newPage({viewport:{width,height:950}}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   const base=process.env.SITE_URL.replace(/\/?$/,'/');
   for(const [mid,home,away,gate,no,city,ko,wr,page,events,country,stadium,type,neutral,trophy] of fixtures){
    await p.goto(new URL('index.html#match='+mid,base).href);
    const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+mid+'.'});
    await drawer.getByText('Match ID: '+mid+'.',{exact:true}).waitFor();
    const panel=drawer.locator('.match-evidence').first();
    await panel.getByText(/IRB World Rugby Yearbook/).first().waitFor();
    const text=await panel.innerText(),year=Number(mid.slice(8,12));
    assert.ok(text.includes('IRB World Rugby Yearbook '+(year+1)+' (PDF page '+page+')'),mid);
    assert.ok(text.includes(ko),mid);
    assert.ok(text.includes(gate.toLocaleString('en-US')),mid);
    const hrefs=await panel.locator('a').evaluateAll(nodes=>nodes.map(a=>a.href));
    assert.equal(hrefs.length,new Set(hrefs).size,mid);
    assert.ok(hrefs.some(x=>x.endsWith('/rugby/v3/match/'+wr)),mid);
    assert.ok(hrefs.some(x=>x.includes('aplenorugby.com.ar/')),mid);
    if(trophy){assert.ok(text.includes(trophy));assert.ok(hrefs.some(x=>x.includes('trophyroom.co.uk')));}
    if(gate%100===0)assert.match(text,/estimate/);
    if(no===3)assert.match(text,/Australia finished scoreless/);
    if(no===12)assert.match(text,/agree on 19/);
    if([2,4,6,8,9,12].includes(no)){
     assert.match(text,/claim has been withdrawn/);assert.match(text,/Subsequent source review/);
     assert.doesNotMatch(text,/A valid source for the scoring breakdown still needs/);
    }
    const f=await p.evaluate(id=>{
     const d=RUGBY_DATA,index=d.rows.findIndex(r=>r[d.fields.indexOf('match_id')]===id),row=d.rows[index];
     const f=Object.fromEntries(d.fields.map((k,i)=>[k,row[i]]));
     for(const k of ['stadium','city','country','match_type','competition','trophy'])f[k]=f[k]==null?null:d.lookups[k][f[k]];
     f.breakdown=d.breakdowns[String(index)];return f;
    },mid);
    assert.deepEqual([f.home_score,f.away_score,f.neutral,f.attendance,f.city,f.country,f.match_type],[home,away,neutral,gate,city,country,type],mid);
    assert.equal(f.stadium,stadium);
    assert.equal(f.competition,year+' The Rugby Championship');assert.equal(f.trophy,trophy);
    assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(i=>f.breakdown[i]),events);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   }
   assert.deepEqual(errors,[]);await p.close();
  }
  console.log('PASS 12 Rugby Championship 2012 matches at 390 and 1440px. Local schedules, book pages, trophies, replacement sources, published attendances and ledgers checked.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

