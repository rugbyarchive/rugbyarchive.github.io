const {chromium} = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try {
    for (const width of [1440,390]) {
      const p = await browser.newPage({viewport:{width,height:880}});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.route(/cloudflareinsights|formspree/,r=>r.abort());
      await p.goto(process.env.SITE_URL+'index.html');
      await p.waitForFunction(()=>!!window.__ARCHIVE);
      const result=await p.evaluate(()=>{
        const d=window.RUGBY_DATA, mid=d.fields.indexOf('match_id');
        const i=d.rows.findIndex(r=>r[mid]==='ENG-FJI-2015-09-18-001');
        const t=document.createElement('div');
        t.innerHTML=window.__ARCHIVE.matchDetail(i).html;
        // Flag any new historical penalty try with potentially linked kicks for evidence review.
        const linked=Object.keys(d.breakdowns).filter(j=>{
          const r=d.rows[j], v=d.breakdowns[j];
          return (d.scoring.original_era_years[r[mid]]||+r[0].slice(0,4))<2017 &&
            ((v[5]&&v[1])||(v[11]&&v[7]));
        }).map(j=>d.rows[j][mid]);
        const rule=d.scoring.rows.at(-1).slice(1);
        return [d.breakdowns[i],t.querySelector('.restate .tot').textContent,t.querySelectorAll('.bad').length,linked,
          window.RUGBY_POINTS([2,2,0,0,0,1],rule,'unrelated',0),
          window.RUGBY_POINTS([2,2,0,0,0,1],rule,d.rows[i][mid],1)];
      });
      assert.deepEqual(result,[[3,3,3,0,0,1,1,0,2,0,0,0],'35 – 11',0,['NZL-AUS-2001-08-11-001','NZL-RSA-2001-08-25-001','RSA-NZL-2002-08-10-001','TPE-IRN-2011-05-04-001','NAM-SAM-2011-09-14-001','SOUTH-ENG-2013-06-02-001','ENG-FJI-2015-09-18-001','JPN-SAM-2015-10-03-001','FJI-URY-2015-10-06-001','RSA-USA-2015-10-07-001','ENG-URY-2015-10-10-001'],21,21]);
      const montevideo=await p.evaluate(()=>{
        const d=window.RUGBY_DATA, mid=d.fields.indexOf('match_id');
        const i=d.rows.findIndex(r=>r[mid]==='SOUTH-ENG-2013-06-02-001');
        const t=document.createElement('div');
        t.innerHTML=window.__ARCHIVE.matchDetail(i).html;
        const v=d.scoring.rows.at(-1).slice(1);
        const ledger=[2,3,0,0,0,1];
        return [d.breakdowns[i],t.querySelector('.restate .tot').textContent,t.querySelectorAll('.bad').length,
          window.RUGBY_POINTS(ledger,v,d.rows[i][mid],0),window.RUGBY_POINTS(ledger,v,'unrelated',0)];
      });
      assert.deepEqual(montevideo,[[2,3,0,0,0,1,7,3,0,0,0,0],'21 – 41',0,21,23]);
      const dunedin=await p.evaluate(()=>{
        const d=window.RUGBY_DATA, mid=d.fields.indexOf('match_id');
        const i=d.rows.findIndex(r=>r[mid]==='NZL-AUS-2001-08-11-001');
        const t=document.createElement('div');
        t.innerHTML=window.__ARCHIVE.matchDetail(i).html;
        const v=d.scoring.rows.at(-1).slice(1);
        return [d.breakdowns[i],t.querySelector('.restate .tot').textContent,t.querySelectorAll('.bad').length,
          window.RUGBY_POINTS([1,2,3,0,0,1],v,d.rows[i][mid],0)];
      });
      assert.deepEqual(dunedin,[[2,1,1,0,0,0,1,2,3,0,0,1],'15 – 23',0,25]);
      const auckland=await p.evaluate(()=>{
        const d=window.RUGBY_DATA, mid=d.fields.indexOf('match_id');
        const i=d.rows.findIndex(r=>r[mid]==='NZL-RSA-2001-08-25-001');
        const t=document.createElement('div');
        t.innerHTML=window.__ARCHIVE.matchDetail(i).html;
        const v=d.scoring.rows.at(-1).slice(1);
        return [d.breakdowns[i],t.querySelector('.restate .tot').textContent,t.querySelectorAll('.bad').length,
          window.RUGBY_POINTS([1,2,4,0,0,1],v,d.rows[i][mid],1)];
      });
      assert.deepEqual(auckland,[[1,2,4,0,0,1,0,0,5,0,0,0],'26 – 15',0,28]);
      const durban=await p.evaluate(()=>{
        const d=window.RUGBY_DATA, mid=d.fields.indexOf('match_id');
        const i=d.rows.findIndex(r=>r[mid]==='RSA-NZL-2002-08-10-001');
        const t=document.createElement('div');
        t.innerHTML=window.__ARCHIVE.matchDetail(i).html;
        const v=d.scoring.rows.at(-1).slice(1);
        return [d.breakdowns[i],t.querySelector('.restate .tot').textContent,t.querySelectorAll('.bad').length,
          window.RUGBY_POINTS([3,2,2,0,0,1],v,d.rows[i][mid],0)];
      });
      assert.deepEqual(durban,[[2,2,2,1,0,0,3,2,2,0,0,1],'23 – 30',0,32]);
      const japan=await p.evaluate(()=>{
        const d=window.RUGBY_DATA, mid=d.fields.indexOf('match_id');
        const i=d.rows.findIndex(r=>r[mid]==='JPN-SAM-2015-10-03-001');
        const t=document.createElement('div');
        t.innerHTML=window.__ARCHIVE.matchDetail(i).html;
        return [d.breakdowns[i],t.querySelector('.restate .tot').textContent,t.querySelectorAll('.bad').length,
          window.RUGBY_POINTS([1,2,4,0,0,1],d.scoring.rows.at(-1).slice(1),d.rows[i][mid],1)];
      });
      assert.deepEqual(japan,[[1,2,4,0,0,1,1,0,0,0,0,0],'26 – 5',0,28]);
      const springboks=await p.evaluate(()=>{
        const d=window.RUGBY_DATA, mid=d.fields.indexOf('match_id');
        const i=d.rows.findIndex(r=>r[mid]==='RSA-USA-2015-10-07-001');
        const t=document.createElement('div');
        t.innerHTML=window.__ARCHIVE.matchDetail(i).html;
        const values=d.scoring.rows.at(-1).slice(1);
        return [d.breakdowns[i],t.querySelector('.restate .tot').textContent,t.querySelectorAll('.bad').length,
          window.RUGBY_POINTS([9,7,0,0,0,1],values,d.rows[i][mid],1)];
      });
      assert.deepEqual(springboks,[[9,7,0,0,0,1,0,0,0,0,0,0],'64 – 0',0,66]);
      const poolA=await p.evaluate(()=>{
        const d=window.RUGBY_DATA, mid=d.fields.indexOf('match_id');
        return ['FJI-URY-2015-10-06-001','ENG-URY-2015-10-10-001'].map(id=>{
          const i=d.rows.findIndex(r=>r[mid]===id);
          const t=document.createElement('div');
          t.innerHTML=window.__ARCHIVE.matchDetail(i).html;
          return [d.breakdowns[i],t.querySelector('.restate .tot').textContent,t.querySelectorAll('.bad').length];
        });
      });
      assert.deepEqual(poolA,[
        [[5,6,0,0,0,2,2,1,1,0,0,0],'47 – 15',0],
        [[9,5,0,0,0,1,0,0,1,0,0,0],'60 – 3',0]
      ]);
      const samoa=await p.evaluate(()=>{
        const d=window.RUGBY_DATA, mid=d.fields.indexOf('match_id');
        const i=d.rows.findIndex(r=>r[mid]==='NAM-SAM-2011-09-14-001');
        const t=document.createElement('div');
        t.innerHTML=window.__ARCHIVE.matchDetail(i).html;
        return [d.breakdowns[i],t.querySelector('.restate .tot').textContent,t.querySelectorAll('.bad').length,
          window.RUGBY_POINTS([5,5,3,0,0,1],d.scoring.rows.at(-1).slice(1),d.rows[i][mid],0)];
      });
      assert.deepEqual(samoa,[[2,1,0,0,0,0,5,5,3,0,0,1],'12 – 49',0,51]);
      const taipei=await p.evaluate(()=>{
        const d=window.RUGBY_DATA, mid=d.fields.indexOf('match_id');
        const i=d.rows.findIndex(r=>r[mid]==='TPE-IRN-2011-05-04-001');
        const t=document.createElement('div');
        t.innerHTML=window.__ARCHIVE.matchDetail(i).html;
        return [d.breakdowns[i],t.querySelector('.restate .tot').textContent,t.querySelectorAll('.bad').length];
      });
      assert.deepEqual(taipei,[[4,3,1,0,0,1,5,3,0,0,0,0],'34 – 31',0]);
      await p.goto(process.env.SITE_URL+'scoring.html');
      await p.waitForFunction(()=>!!window.__SC);
      for (const [target,home,away] of [[2017,35,11],[1992,35,11],[1971,31,10]]) {
        const actual=await p.evaluate(target=>{
          window.__SC.set({target,show:'all'});
          return window.__SC.rows(20000).filter(r=>r[0]==='2015-09-18'&&r[1]==='England');
        },target);
        assert.deepEqual(actual,[['2015-09-18','England',35,11,'Fiji',home,away,false]]);
        const southAmerica=await p.evaluate(()=>window.__SC.rows(20000).filter(r=>r[0]==='2013-06-02'&&r[1]==='South America'));
        assert.deepEqual(southAmerica,[['2013-06-02','South America',21,41,'England',target===1971?18:21,target===1971?34:41,false]]);
        const carisbrook=await p.evaluate(()=>window.__SC.rows(20000).filter(r=>r[0]==='2001-08-11'&&r[1]==='New Zealand'));
        assert.deepEqual(carisbrook,[['2001-08-11','New Zealand',15,23,'Australia',target===1971?13:15,target===1971?21:23,false]]);
        const eden=await p.evaluate(()=>window.__SC.rows(20000).filter(r=>r[0]==='2001-08-25'&&r[1]==='New Zealand'));
        assert.deepEqual(eden,[['2001-08-25','New Zealand',26,15,'South Africa',target===1971?24:26,15,false]]);
        const kingsPark=await p.evaluate(()=>window.__SC.rows(20000).filter(r=>r[0]==='2002-08-10'&&r[1]==='South Africa'));
        assert.deepEqual(kingsPark,[['2002-08-10','South Africa',23,30,'New Zealand',target===1971?21:23,target===1971?26:30,false]]);
        const rotorua=await p.evaluate(()=>window.__SC.rows(20000).filter(r=>r[0]==='2011-09-14'&&r[1]==='Namibia'));
        assert.deepEqual(rotorua,[['2011-09-14','Namibia',12,49,'Samoa',target===1971?10:12,target===1971?43:49,false]]);
        const poolB=await p.evaluate(()=>window.__SC.rows(20000).filter(r=>r[0]==='2015-10-03'&&r[1]==='Japan'));
        const [japanScore,samoaScore]=target===1971?[24,4]:[26,5];
        assert.deepEqual(poolB,[['2015-10-03','Japan',26,5,'Samoa',japanScore,samoaScore,false]]);
        const rsa=await p.evaluate(()=>window.__SC.rows(20000).filter(r=>r[0]==='2015-10-07'&&r[1]==='South Africa'));
        assert.deepEqual(rsa,[['2015-10-07','South Africa',64,0,'USA',target===1971?54:64,0,false]]);
        const restored=await p.evaluate(()=>window.__SC.rows(20000).filter(r=>r[0]==='2011-05-04'&&r[4]==='Iran'));
        const [a,b]=target===1971?[29,26]:[34,31];
        assert.deepEqual(restored,[['2011-05-04','Chinese Taipei',34,31,'Iran',a,b,false]]);
      }
      assert.deepEqual(errors,[]);
      console.log(width,'match detail and 3 scoring eras agree');
      await p.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
