const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
// Match ID, active warning, evidence excerpt, second check, optional review link.
const cases = [
 ['SLE-GIN-2023-12-17-001','Winner and date','Guinea win','one day later'],
 ['BMU-GUY-1994-05-15-001','Date and opponent','28–3','30–7','BMU-MTQ-1994-05-16-001'],
 ['BMU-MTQ-1994-05-16-001','Date and opponent','28–3','30–7','BMU-GUY-1994-05-15-001'],
 ['TTO-BMU-1993-05-15-001','Date and team','78–5','Trinidad B','BMU-TTO-1994-05-17-001'],
 ['BMU-TTO-1994-05-17-001','Date and team','78–5','Trinidad B','TTO-BMU-1993-05-15-001'],
 ['BHS-BMU-1996-11-01-001','Date','29 October','1 November'],
 ['TTO-BMU-1996-11-02-001','Date','31 October','2 November','https://www.rugbyinternational.net/countries/bermuda.htm'],
 ['THA-CEY-1970-01-10-001','Score and date','13 January','19–19','https://www.rugbyinternational.net/countries/thailand.htm'],
 ['HKG-MYS-1980-11-11-001','Score','91–6','36–3'],
 ['SOUTH-RSA-1980-10-26-001','Date','25 October','26 October'],
 ['NORTHL-FRA-1994-06-09-001','Date','8 June','9 June'],
 ['NHRB-FRA-1994-06-12-001','Date','11 June','12 June']
];
(async () => {
  const base = process.env.SITE_URL;
  const browser = await chromium.launch({channel:'msedge',headless:true});
  const errors=[];
  try {
    for (const width of [1440,390,320]) {
      const page = await browser.newPage({viewport:{width,height:890},isMobile:width<700,hasTouch:width<700});
      page.on('pageerror',e=>errors.push(e.message));
      await page.route(/cloudflareinsights|formspree/,r=>r.abort());
      page.setDefaultTimeout(13000);
      for (const [id,kind,excerpt,other,ref] of cases) {
        await page.goto(base+'index.html#match='+id);
        const root=page.locator(width<700?'dialog.mobile-match[open]':'.drawer:visible').filter({hasText:id});
        const review=root.locator('.match-review');
        await review.waitFor({state:'visible'});
        await page.evaluate(()=>document.fonts.ready);
        assert.equal(await review.locator('h4').textContent(),kind+' under review');
        const note=await review.innerText();
        assert(note.includes(excerpt)&&note.includes(other),id+' '+note);
        assert(await review.evaluate(n=>n.parentElement.firstElementChild===n));
        if(ref){
          const links=await review.locator('a').evaluateAll(links=>links.map(x=>x.href));
          assert(links.includes(ref.startsWith('https:')?ref:base+'index.html#match='+ref),JSON.stringify(links));
          if(ref.startsWith('https:'))assert.equal(links.length,1);
          else {
            assert.equal(links.filter(h=>h.startsWith('https://www.royalgazette.com/')).length,3);
            assert(links.some(h=>h.startsWith('https://www.rugbyinternational.net/')));
          }
        }
        assert(await review.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1));
        if(ref){
        // Resolve and measure the live link together. A late evidence
        // render can detach an element between lookup and style reads.
        const appearance=await review.evaluateAll((panels,{id,width})=>{
          const a=panels.length===1 && panels[0].querySelector('a');
          if(!a?.isConnected)throw Error('Missing review link for '+id+' at '+width);
          const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((total,n,i)=>{
            const c=Number(n)/255;
            return total+[0.2126,0.7152,0.0722][i]*(c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);
          },0);
          let p=a;
          while(p&&getComputedStyle(p).backgroundColor.endsWith(', 0)'))p=p.parentElement;
          const fg=getComputedStyle(a).color;
          const bg=p ? getComputedStyle(p).backgroundColor : '';
          if(!fg.startsWith('rgb')||!bg.startsWith('rgb'))throw Error(JSON.stringify({id,width,fg,bg}));
          const [lo,hi]=[luminance(fg),luminance(bg)].sort((x,y)=>x-y);
          return {id,width,fg,bg,contrast:(hi+0.05)/(lo+0.05),height:a.getBoundingClientRect().height};
        },{id,width});
        assert(appearance.contrast>=4.5 && appearance.height>=(width<700?44:24),JSON.stringify(appearance));
        }
        if(width>700){
          const trigger=page.locator('#exp-'+id);
          assert.equal(await trigger.getAttribute('aria-controls'),await review.evaluate(el=>el.closest('.drawer').id));
          assert((await trigger.getAttribute('aria-label')).includes(kind+' under review'));
          const date=trigger.locator('xpath=ancestor::*[@role="row"][1]').locator('.c-date');
          assert.equal(await date.locator('.review-flag').innerText(),'!');
          assert(await date.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        }
      }
      await page.goto(base+'index.html#match=CRI-PER-2024-07-28-001');
      await page.locator('.match-review').first().waitFor({state:'hidden'});
      await page.locator((width<700?'dialog.mobile-match[open]':'.drawer')+' .match-evidence .dnotes').first().waitFor();
      assert.equal(await page.locator('.match-review').count(),0);
      console.log('PASS',width,'reviewed matches and unaffected control');
      await page.close();
    }
    const p=await browser.newPage({viewport:{width:1440,height:900}});
    await p.route(/cloudflareinsights|formspree/,r=>r.abort());
    await p.goto(base+'index.html');
    await p.waitForFunction(()=>!!window.__ARCHIVE);
    const resolved=['AUS-NZL-1929-07-06-001','PRT-WAL-1994-05-17-001','FRA-ENG-1991-10-19-001','SCO-ENG-1991-10-26-001','TON-FJI-1988-06-01-001'];
    for (const [team,yearFrom,yearTo,expected] of [
      ['',null,null,12],['Portugal',1994,1994,0],['British & Irish Lions',1993,1993,0],['France',1994,1994,2],
      ['South Africa',1981,1981,0],['England',1991,1991,0],['Bermuda',1993,1996,6],['Fiji',1988,1988,0],
      ['Ceylon',1970,1970,1],['South Africa',1980,1980,1],['Costa Rica',2024,2024,0]]){
      await p.evaluate(s=>window.__ARCHIVE.setFilters(s),{team,yearFrom,yearTo});
      const ready=p.waitForEvent('download');await p.locator('#export').click();
      const lines=fs.readFileSync(await(await ready).path(),'utf8').split(/\r?\n/);
      const row=lines.find(x=>x.startsWith('Records under review,'))||'';
      const table=lines.filter(x=>/^\d{4}-\d\d-\d\d,/.test(x));
      if(team==='British & Irish Lions')assert.equal(table.length,13);
      const names=cases.filter(([mid])=>table.some(x=>x.endsWith(','+mid))).map(([mid])=>mid);
      assert.equal(names.length,expected,team);
      assert.deepEqual(cases.filter(([id])=>row.includes(id)).map(([id])=>id),names);
      assert.deepEqual((row.match(/[A-Z0-9]+-[A-Z0-9]+-\d{4}-\d\d-\d\d-\d{3}/g)||[]).sort(),names.sort());
      if(!team){
        assert.equal(table.length,11368);
        assert.ok(!JSON.stringify(table).includes('ENGA-PRT-2024-02-25-001'));
        for(const mid of resolved)assert(table.some(l=>l.endsWith(','+mid)&&!l.includes('under review')),mid);
        for(const mid of ['PRT-WAL-1994-05-18-001','ENG-FRA-1991-10-19-001','ENG-SCO-1991-10-26-001','FJI-TON-1988-05-31-001','WSM-FJI-1988-06-01-001']){
          assert(!table.some(l=>l.endsWith(','+mid)));
        }
      }
    }
    const controls=["NZL-BISL-1993-07-03-001", "WKTO-BISL-1993-06-29-001", "NZL-BISL-1993-06-26-001", "HSBA-BISL-1993-06-22-001", "AUCK-BISL-1993-06-19-001", "TARA-BISL-1993-06-16-001", "NZL-BISL-1993-06-12-001", "SOUT-BISL-1993-06-08-001", "OTAG-BISL-1993-06-05-001", "CANT-BISL-1993-06-02-001", "NZMA-BISL-1993-05-29-001", "NHRB-BISL-1993-05-26-001", "NAUC-BISL-1993-05-22-001", "NZL-FRA-1994-07-03-001", "HSBA-FRA-1994-06-29-001", "NZL-FRA-1994-06-26-001", "NELS-FRA-1994-06-22-001", "NZLX-FRA-1994-06-18-001", "WRBU-FRA-1994-06-15-001", "NHRB-FRA-1994-06-12-001", "NORTHL-FRA-1994-06-09-001", "CAN-FRA-1994-06-04-001", "CANA-FRA-1994-06-01-001"];
    const detail=await p.evaluate(ids=>{
      const d=window.RUGBY_DATA;
      return ids.map(id=>{
        const i=d.rows.findIndex(x=>x[d.fields.indexOf('match_id')]===id);
        const html=window.__ARCHIVE.matchDetail(i).html;
        return [id,html.includes('wide match-review'),html.includes('wide tour-context')];
      });
    },controls);
    assert.deepEqual(detail.filter(x=>x[1]).map(x=>x[0]).sort(),['NHRB-FRA-1994-06-12-001','NORTHL-FRA-1994-06-09-001']);
    assert(!detail.some(x=>x[2]));
    console.log('PASS 13 Lions and 10 France controls');
    const related=p.locator('#related-teams');
    for (const [team,other] of [['Ceylon','Sri Lanka'],['Chinese Taipei','Taiwan']]) {
      const count=await p.evaluate(team=>{window.__ARCHIVE.reset();return window.__ARCHIVE.setFilters({team}).count;},team);
      assert(count>0);
      assert.equal(await related.getByRole('link',{name:'All '+other+' matches'}).getAttribute('href'),'index.html#team='+encodeURIComponent(other));
      const downloading=p.waitForEvent('download');
      await p.locator('#export').click();
      const raw=fs.readFileSync(await (await downloading).path(),'utf8');
      assert.equal(raw.split('about.html#historical-team-names').length,2);
      assert(raw.includes('separate match totals and rating histories'));
      assert.equal(raw.split(/\r?\n/).filter(row=>/^"?\d{4}-\d\d-\d\d/.test(row)).length,count);
    }
    await p.evaluate(()=>window.__ARCHIVE.reset());
    assert.equal(await related.isVisible(),false);
    assert.equal(await related.locator('a').count(),0);
    console.log('PASS related team links, filtered downloads and reset');

    const sid='SLE-GIN-2023-12-17-001';
    await p.goto(base+'head-to-head.html#a=Sierra%20Leone&b=Guinea&meetFrom=2023-12-17&meetTo=2023-12-17');
    await p.waitForFunction(()=>!!window.__H2H);
    const box = p.locator('#comparison-reviews');
    await box.locator('summary').click();
    assert.equal(await box.locator('a').getAttribute('href'),'index.html#match='+sid);
    assert((await box.innerText()).includes('Guinea is credited'));
    assert.equal(await p.locator('#m-total').innerText(),'1');
    const first = p.waitForEvent('download');
    await p.locator('#export').click();
    const saved = fs.readFileSync(await (await first).path(),'utf8');
    assert(saved.split(/\r?\n/).some(x=>x.startsWith('Records under review,')&&x.includes(sid)&&x.includes('Winner and date under review')));
    await p.evaluate(()=>window.__H2H.set({meetFrom:'2021-01-01',meetTo:'2022-12-31'}));
    assert.equal(await box.isVisible(),false);
    const other = p.waitForEvent('download');
    await p.locator('#export').click();
    const recent = fs.readFileSync(await (await other).path(),'utf8');
    assert(!recent.includes(sid));
    await p.evaluate(()=>window.__H2H.set({mode:'compare',testsOnly:true,aFrom:'2023-01-01',aTo:'2023-12-31',bFrom:'2023-01-01',bTo:'2023-12-31'}));
    assert.equal(await box.locator('a').count(),1);
    assert.equal(await box.locator('a').getAttribute('href'),'index.html#match='+sid);
    await p.evaluate(()=>__H2H.set({mode:'meetings',a:'Australia',b:'New Zealand',meetFrom:'1929-07-06',meetTo:'1929-07-06'}));
    assert(!await box.isVisible());assert.equal(await p.locator('#m-total').innerText(),'1');
    console.log('PASS Head to Head review scope, changed period, deduplication and CSV');



    await p.goto(base+'scoring.html#team=South%20Africa');
    await p.waitForFunction(()=>!!window.__SC);
    const scoringPanel=p.locator('#comparison-reviews');
    const santiago=['SOUTH-RSA-1980-10-26-001'];
    assert.deepEqual(await scoringPanel.locator('a').evaluateAll(a=>a.map(v=>v.hash.slice(7)).sort()),santiago);
    await scoringPanel.locator('summary').press('Enter');
    const panelText=await scoringPanel.innerText();
    assert.match(panelText,/1 match under review/);
    for(const s of ['Date under review','25 October','26 October'])assert(panelText.includes(s));
    assert.doesNotMatch(panelText,/home advantage|home designation/i);
    const resultFile=p.waitForEvent('download');
    await p.locator('#export').click();
    const fileText=fs.readFileSync(await (await resultFile).path(),'utf8');
    const reviewLine=fileText.split(/\r?\n/).find(l=>l.startsWith('Records under review,'));
    assert.match(reviewLine,/26 October.*25 October/);assert.doesNotMatch(reviewLine,/home designation/i);
    assert(reviewLine && santiago.every(k=>reviewLine.includes(k)) && !reviewLine.includes('ENG-FRA-'));
    await p.evaluate(()=>__SC.set({team:'Italy'}));
    assert(await scoringPanel.isHidden());
    const otherFile=p.waitForEvent('download');
    await p.locator('#export').click();
    assert(!fs.readFileSync(await (await otherFile).path(),'utf8').includes('Records under review,'));
    console.log('PASS Score Normalisation review scope, related names and CSV');
    // Static discovery pages keep the review context without loading archive data.
    const reader = await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
    for (const [path, ids] of [
      ['team/france.html',['NHRB-FRA-1994-06-12-001','NORTHL-FRA-1994-06-09-001']],
      ['team/south-africa.html',['SOUTH-RSA-1980-10-26-001']],
      ['team/samoa.html',[]], ['rivalry/france-new-zealand.html',[]],
      ['team/italy.html',[]], ['rivalry/japan-fiji.html',[]]
    ]) {
      await reader.goto(base+path);
      const reviews=reader.locator('main details.discovery-reviews');
      assert.equal(await reviews.count(),ids.length ? 1 : 0,path);
      if (!ids.length) continue;
      await reviews.locator('summary').focus();
      await reader.keyboard.press('Enter');
      const hrefs=await reviews.locator('a:visible').evaluateAll(links=>links.map(a=>a.href));
      assert.deepEqual(hrefs,ids.map(id=>base+'index.html#match='+id),path);
    }
    await reader.close();
    console.log('PASS team and rivalry disclosures with JavaScript off');
    const replay=await browser.newPage({viewport:{width:390,height:850},acceptDownloads:true});
    replay.on('pageerror',e=>errors.push(e.message));
    await replay.route(/cloudflareinsights|formspree/,r=>r.abort());
    await replay.goto(base+'rankings.html#source=archive&date=1999-10-31');
    await replay.waitForFunction(()=>!!window.__TM);
    const region=replay.locator('#ranking-reviews');
    const reviewKeys=()=>region.locator('li:not([hidden]) a').evaluateAll(links=>links.map(a=>a.hash.slice(7)));
    assert(await region.isVisible());
    await region.locator('summary').focus();
    await replay.keyboard.press('Enter');
    assert((await reviewKeys()).includes('TTO-BMU-1996-11-02-001'));
    const rankingLink=await region.locator('a:visible').first().evaluate(a=>{
          const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((total,n,i)=>{
            const c=Number(n)/255;
            return total+[0.2126,0.7152,0.0722][i]*(c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);
          },0);
          let p=a;
          while(p&&getComputedStyle(p).backgroundColor.endsWith(', 0)'))p=p.parentElement;
          const [lo,hi]=[luminance(getComputedStyle(a).color),luminance(getComputedStyle(p).backgroundColor)].sort((x,y)=>x-y);
          return {contrast:(hi+0.05)/(lo+0.05),height:a.getBoundingClientRect().height};
    });
    assert(rankingLink.contrast>=4.5 && rankingLink.height>=44, JSON.stringify(rankingLink));
    for (const [date,find,expected] of [
      ['1929-07-05','',[]],['1929-07-06','',[]],
      ['1999-10-31','France',[]],['1999-10-31','No side by this name',[]],
      ['1994-05-18','Portugal',[]],['1996-11-01','Bahamas',['BHS-BMU-1996-11-01-001']],
      ['1996-11-02','Trinidad',['TTO-BMU-1996-11-02-001','BMU-TTO-1994-05-17-001','TTO-BMU-1993-05-15-001']],
      ['2023-12-17','Sierra Leone',['SLE-GIN-2023-12-17-001']]
    ]) {
      await replay.evaluate(({date,find})=>__TM.set({date,find}),{date,find});
      assert.equal(await region.isVisible(),!!expected.length);
      assert.deepEqual(await reviewKeys(),expected);
      const dl=replay.waitForEvent('download');
      await replay.locator('#export').evaluate(el=>el.click());
      const csv=require('node:fs').readFileSync(await(await dl).path(),'utf8');
      const note=csv.split(/\r?\n/).find(s=>s.startsWith('Records under review,'));
      assert.equal(!!note,!!expected.length);
      assert.deepEqual((note||'').match(/[A-Z0-9]+-[A-Z0-9]+-\d{4}-\d\d-\d\d-\d{3}/g)||[],expected);
    }
    await replay.close();
    console.log('PASS ranking disclosure and export scope');
    assert.deepEqual(errors,[]);
    console.log('PASS export notices match the selected records');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

