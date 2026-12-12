const {chromium}=require('playwright'),assert=require('node:assert/strict');
// Tries include penalty tries under the pre-2017 convention.
const fixtures=[
 ["AUS-SCO-2012-06-05-001",6,9,20088,0,"Newcastle","19:30",12409,"2012 June Internationals",[0,0,2,0,0,0,0,3,0,0],"Australia","Hunter Stadium","Official International",0,"Hopetoun Cup"],
 ["AUS-WAL-2012-06-09-001",27,19,42788,1,"Brisbane","20:00",12411,"2012 June Internationals",[3,3,1,1,0,1,1,4,0,0],"Australia","Suncorp Stadium","Official International",0,"James Bevan Trophy"],
 ["RSA-ENG-2012-06-16-001",36,27,60101,2,"Johannesburg","17:00",12419,"2012 June Internationals",[4,2,3,1,0,3,3,2,0,0],"South Africa","Ellis Park","Official International",0,null],
 ["ARG-FRA-2012-06-16-001",23,20,25000,3,"Cordoba","18:10",12420,"2012 June Internationals",[2,2,3,0,0,1,0,5,0,0],"Argentina","Estadio Mario Alberto Kempes","Official International",0,null],
 ["RSA-ENG-2012-06-23-001",14,14,45000,4,"Port Elizabeth","17:00",12424,"2012 June Internationals",[1,0,3,0,0,1,0,3,0,0],"South Africa","Nelson Mandela Bay Stadium","Official International",0,null],
 ["ARG-FRA-2012-06-23-001",10,49,30000,5,"San Miguel de Tucumán","18:10",12425,"2012 June Internationals",[1,1,1,0,0,6,5,3,0,0],"Argentina","Estadio José Fierro","Official International",0,null],
 ["IRE-RSA-2012-11-10-001",12,16,50000,6,"Dublin","17:30",13889,"2012 Autumn Internationals",[0,0,4,0,0,1,1,3,0,0],"Ireland","Aviva Stadium","Official International",0,null],
 ["WAL-SAM-2012-11-16-001",19,26,44329,7,"Cardiff","19:30",13894,"2012 Autumn Internationals",[1,1,4,0,0,3,1,3,0,0],"Wales","Millennium Stadium","Official International",0,null],
 ["FRA-ARG-2012-11-17-001",39,22,45000,8,"Villeneuve-d’Ascq","21:00",13896,"2012 Autumn Internationals",[3,3,5,1,0,1,1,4,1,0],"France","Grand Stade Lille Métropole","Official International",0,null],
 ["IRE-ARG-2012-11-24-001",46,24,43406,9,"Dublin","14:00",13905,"2012 Autumn Internationals",[7,4,1,0,0,2,1,4,0,0],"Ireland","Aviva Stadium","Official International",0,null],
 ["ITA-AUS-2012-11-24-001",19,22,34850,10,"Florence","15:00",13909,"2012 Autumn Internationals",[1,1,4,0,0,1,1,5,0,0],"Italy","Stadio Artemio Franchi","Official International",0,null],
 ["ENG-RSA-2012-11-24-001",15,16,81151,11,"London","14:30",13904,"2012 Autumn Internationals",[0,0,5,0,0,1,1,3,0,0],"England","Twickenham","Official International",0,null],
 ["FRA-SAM-2012-11-24-001",22,14,35271,12,"Saint-Denis","18:00",13907,"2012 Autumn Internationals",[1,1,5,0,0,2,2,0,0,0],"France","Stade de France","Official International",0,null],
 ["WAL-AUS-2012-12-01-001",12,14,58114,13,"Cardiff","14:30",13914,"2012 Autumn Internationals",[0,0,4,0,0,1,0,3,0,0],"Wales","Millennium Stadium","Official International",0,"James Bevan Trophy"],
 ["JPN-WAL-2013-06-08-001",18,22,20152,14,"Higashiosaka","14:00",14251,"2013 June Internationals",[2,1,2,0,0,1,1,5,0,0],"Japan","Hanazono Rugby Stadium","Official International",0,null],
 ["SAM-SCO-2013-06-08-001",27,17,null,15,"Durban","14:15",14235,"2013 South African Quadrangular Tournament",[3,3,2,0,0,1,0,4,0,0],"South Africa","Kings Park","Official International",1,null],
 ["RSA-ITA-2013-06-08-001",44,10,null,16,"Durban","17:15",14236,"2013 South African Quadrangular Tournament",[5,5,3,0,0,1,1,1,0,0],"South Africa","Kings Park","Official International",0,null],
 ["ARG-ENG-2013-06-08-001",3,32,20000,17,"Salta","16:10",14249,"2013 June Internationals",[0,0,1,0,0,4,3,2,0,0],"Argentina","Estadio Padre Ernesto Martearena","Official International",0,null],
 ["USA-IRE-2013-06-08-001",12,15,20181,18,"Houston","19:45",14240,"2013 June Internationals",[0,0,4,0,0,0,0,5,0,0],"United States","BBVA Compass Stadium","Official International",0,null],
 ["RSA-SAM-2013-06-22-001",56,23,null,19,"Pretoria","17:15",14243,"2013 South African Quadrangular Tournament",[8,5,2,0,0,2,2,3,0,0],"South Africa","Loftus Versfeld","Official International",0,null],
 ["ARG-RSA-2013-08-24-001",17,22,23944,20,"Mendoza","16:10",14023,"2013 The Rugby Championship",[2,2,1,0,0,1,1,5,0,0],"Argentina","Estadio Malvinas Argentinas","Official International",0,null]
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
    await panel.getByText(/Subsequent source review/).first().waitFor();
    const text=await panel.innerText();
    assert.match(text,/claim has been withdrawn/);
    assert.doesNotMatch(text,/A valid source for the scoring breakdown still needs|Earlier extraction notes attribute/);
    assert.match(text,/all ten recorded breakdown values/);
    assert.ok(text.includes(ko),mid);
    const hrefs=await panel.locator('a').evaluateAll(nodes=>nodes.map(a=>a.href));
    assert.equal(hrefs.length,new Set(hrefs).size,mid);
    assert.ok(hrefs.some(x=>x.endsWith('/rugby/v3/match/'+wr)),mid);
    assert.ok(hrefs.some(x=>x.includes('skysports.com/rugby-union/')),mid);
    if(trophy)assert.ok(text.includes(trophy));
    if(gate===null)assert.match(text,/leave match attendance open/);
    else {assert.ok(text.includes(gate.toLocaleString('en-US')),mid);if(gate%100===0)assert.match(text,/estimate/);}
    if(no===3)assert.match(text,/20,000 and World Rugby lists 40,000/);
    if(no===8)assert.match(text,/five Michalak penalties and a drop goal/);
    if(no===15)assert.match(text,/neutral venue/);
    if(no===18)assert.match(text,/19:30/);
    const f=await p.evaluate(id=>{
     const d=RUGBY_DATA,index=d.rows.findIndex(r=>r[d.fields.indexOf('match_id')]===id),row=d.rows[index];
     const f=Object.fromEntries(d.fields.map((k,i)=>[k,row[i]]));
     for(const k of ['stadium','city','country','match_type','competition','trophy'])f[k]=f[k]==null?null:d.lookups[k][f[k]];
     f.breakdown=d.breakdowns[String(index)];return f;
    },mid);
    assert.deepEqual([f.home_score,f.away_score,f.neutral,f.attendance,f.city,f.country,f.match_type],[home,away,neutral,gate,city,country,type],mid);
    assert.equal(f.stadium,stadium);
    assert.equal(f.competition,page);assert.equal(f.trophy,trophy);
    assert.deepEqual([0,1,2,3,5,6,7,8,9,11].map(i=>f.breakdown[i]),events);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   }
   assert.deepEqual(errors,[]);await p.close();
  }
  console.log('PASS 21 source corrections from 2012 and 2013 at 390 and 1440px. Local schedules, double-headers, trophies, replacement sources, published attendances and ledgers checked.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

