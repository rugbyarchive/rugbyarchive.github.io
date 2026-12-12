const {chromium}=require('playwright'),assert=require('node:assert/strict');
// Tries include penalty tries under the pre-2017 convention.
const fixtures=[
 ["FRA-ITA-2012-02-04-001",30,12,79563,1,"Saint-Denis","15:30",12356,63,[4,2,2,0,0,0,0,3,1,0],"France","Stade de France","Official International",0,"Giuseppe Garibaldi Trophy"],
 ["SCO-ENG-2012-02-04-001",6,13,67144,2,"Edinburgh","17:00",12357,63,[0,0,2,0,0,1,1,2,0,0],"Scotland","Murrayfield","Official International",0,"Calcutta Cup"],
 ["IRE-WAL-2012-02-05-001",21,23,51000,3,"Dublin","15:00",12358,64,[2,1,3,0,0,3,1,2,0,0],"Ireland","Aviva Stadium","Official International",0,null],
 ["ITA-ENG-2012-02-11-001",15,19,53700,4,"Rome","17:00",12359,64,[2,1,1,0,0,1,1,4,0,0],"Italy","Stadio Olimpico","Official International",0,null],
 ["WAL-SCO-2012-02-12-001",27,13,73189,5,"Cardiff","15:00",12361,65,[3,3,2,0,0,1,1,2,0,0],"Wales","Millennium Stadium","Official International",0,null],
 ["IRE-ITA-2012-02-25-001",42,10,51000,6,"Dublin","13:30",12362,65,[5,4,3,0,0,1,1,1,0,0],"Ireland","Aviva Stadium","Official International",0,null],
 ["ENG-WAL-2012-02-25-001",12,19,80764,7,"London","16:00",12363,66,[0,0,4,0,0,1,1,4,0,0],"England","Twickenham","Official International",0,null],
 ["SCO-FRA-2012-02-26-001",17,23,67200,8,"Edinburgh","15:00",12364,66,[2,2,1,0,0,2,2,2,1,0],"Scotland","Murrayfield","Official International",0,null],
 ["FRA-IRE-2012-03-04-001",17,17,79600,9,"Saint-Denis","16:00",12491,67,[1,0,4,0,0,2,2,1,0,0],"France","Stade de France","Official International",0,null],
 ["WAL-ITA-2012-03-10-001",24,3,68007,10,"Cardiff","14:30",12365,67,[2,1,4,0,0,0,0,1,0,0],"Wales","Millennium Stadium","Official International",0,null],
 ["IRE-SCO-2012-03-10-001",32,14,51000,11,"Dublin","17:00",12366,68,[4,3,2,0,0,1,0,3,0,0],"Ireland","Aviva Stadium","Official International",0,"Centenary Quaich"],
 ["FRA-ENG-2012-03-11-001",22,24,79596,12,"Paris","16:00",12367,68,[1,1,5,0,0,3,3,1,0,0],"France","Stade de France","Official International",0,null],
 ["ITA-SCO-2012-03-17-001",13,6,72357,13,"Rome","13:30",12368,69,[1,1,1,1,0,0,0,2,0,0],"Italy","Stadio Olimpico","Official International",0,null],
 ["WAL-FRA-2012-03-17-001",16,9,74178,14,"Cardiff","14:45",12369,69,[1,1,3,0,0,0,0,3,0,0],"Wales","Millennium Stadium","Official International",0,null],
 ["ENG-IRE-2012-03-17-001",30,9,80567,15,"London","17:00",12370,70,[2,1,6,0,0,0,0,3,0,0],"England","Twickenham","Official International",0,"Millennium Trophy"],
 ["WAL-IRE-2013-02-02-001",22,30,73230,16,"Cardiff","13:30",12440,71,[3,2,1,0,0,3,3,3,0,0],"Wales","Millennium Stadium","Official International",0,null],
 ["ENG-SCO-2013-02-02-001",38,18,81347,17,"London","16:00",12441,71,[4,3,4,0,0,2,1,2,0,0],"England","Twickenham","Official International",0,"Calcutta Cup"],
 ["ITA-FRA-2013-02-03-001",23,18,57547,18,"Roma","16:00",12442,72,[2,2,1,2,0,2,1,2,0,0],"Italy","Stadio Olimpico","Official International",0,"Giuseppe Garibaldi Trophy"],
 ["SCO-ITA-2013-02-09-001",34,10,50247,19,"Edinburgh","14:30",12443,72,[4,4,2,0,0,1,1,1,0,0],"Scotland","Murrayfield","Official International",0,null],
 ["FRA-WAL-2013-02-09-001",6,16,77000,20,"Paris","18:00",12444,73,[0,0,2,0,0,1,1,3,0,0],"France","Stade de France","Official International",0,null],
 ["IRE-ENG-2013-02-10-001",6,12,51000,21,"Dublin","15:00",12445,73,[0,0,2,0,0,0,0,4,0,0],"Ireland","Aviva Stadium","Official International",0,"Millennium Trophy"],
 ["ITA-WAL-2013-02-23-001",9,26,73526,22,"Rome","15:30",12446,74,[0,0,3,0,0,2,2,4,0,0],"Italy","Stadio Olimpico","Official International",0,null],
 ["ENG-FRA-2013-02-23-001",23,13,81713,23,"London","17:00",12448,74,[1,0,6,0,0,1,1,2,0,0],"England","Twickenham","Official International",0,null],
 ["SCO-IRE-2013-02-24-001",12,8,67006,24,"Edinburgh","14:00",12449,75,[0,0,4,0,0,1,0,1,0,0],"Scotland","Murrayfield","Official International",0,"Centenary Quaich"],
 ["SCO-WAL-2013-03-09-001",18,28,67144,25,"Edinburgh","14:30",12450,75,[0,0,6,0,0,1,1,7,0,0],"Scotland","Murrayfield","Official International",0,null],
 ["IRE-FRA-2013-03-09-001",13,13,51000,26,"Dublin","17:00",12451,76,[1,1,2,0,0,1,1,2,0,0],"Ireland","Aviva Stadium","Official International",0,null],
 ["ENG-ITA-2013-03-10-001",18,11,81458,27,"London","15:00",12452,76,[0,0,6,0,0,1,0,2,0,0],"England","Twickenham","Official International",0,null],
 ["ITA-IRE-2013-03-16-001",22,15,74174,28,"Rome","15:30",12453,77,[1,1,5,0,0,0,0,5,0,0],"Italy","Stadio Olimpico","Official International",0,null],
 ["WAL-ENG-2013-03-16-001",30,3,74104,29,"Cardiff","17:00",12454,77,[2,1,5,1,0,0,0,1,0,0],"Wales","Millennium Stadium","Official International",0,null],
 ["FRA-SCO-2013-03-16-001",23,16,81158,30,"Paris","21:00",12455,78,[2,2,3,0,0,1,1,3,0,0],"France","Stade de France","Official International",0,null]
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
    if(no===9){assert.match(text,/17:00 GMT/);assert.ok(hrefs.some(x=>x.includes('lefigaro.fr/')));}
    else assert.ok(hrefs.some(x=>x.includes('rugbyworld.com/')),mid);
    if(trophy){assert.ok(text.includes(trophy));assert.ok(hrefs.some(x=>x.includes('championship-silverware')));}
    if(gate%100===0)assert.match(text,/estimate/);
    if(no===15)assert.match(text,/penalty try counts/);
    if(![2,3,9,12,13,15,16].includes(no)){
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
    assert.equal(f.competition,year+' Six Nations Championship');assert.equal(f.trophy,trophy);
    assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(i=>f.breakdown[i]),events);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   }
   assert.deepEqual(errors,[]);await p.close();
  }
  console.log('PASS 30 Six Nations 2012–13 matches at 390 and 1440px. Local schedules, book pages, trophies, replacement sources, published attendances and ledgers checked.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

