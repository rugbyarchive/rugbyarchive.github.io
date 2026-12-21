const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const cases = [
  ["FRA-NZL-1999-10-31-001", "Home advantage", "Twickenham", "43–31", "5cf1171f-0bc0-481f-9daf-44af661ed7b2"],
  ["ENG-RSA-1999-10-24-001", "Home advantage", "Stade de France", "21–44", "868b301c-e86d-4440-85b4-fb382ececfff"],
  ["ARG-WSM-1995-05-30-001", "Home advantage", "Basil Kenyon Stadium", "26–32", "333c071d-29d3-41ac-9d0f-37749fa03d53"],
  ["ARG-WSM-1991-10-13-001", "Home advantage", "Sardis Road", "12–35", "02e12e5d-8770-41f9-878a-b31efe1cef6f"],
  ["AUS-WAL-1987-06-18-001", "Home advantage", "Rotorua International Stadium", "21–22", "cf0f1e0c-519e-4191-a507-acbdda6832a9"],

  ['PRT-WAL-1994-05-18-001', 'Date', 'Tuesday 17 May 1994', '11–102', '676'],
  ['AUS-NZL-1929-07-06-001', 'Result and ground', 'Sydney Cricket Ground', '9–8', 'df7d2055-0de1-42b4-85b2-1bbf329d04ba'],
  ['SCO-FRA-1984-03-17-001', 'Ground', 'Murrayfield', '21–12', '766e3aad-06b7-473e-8ba5-2343b0e9e551'],
  ['SCO-IRE-1997-03-01-001', 'Ground', 'Murrayfield', '38–10', 'fc387e5a-b3f8-434f-8fa6-cbfe67ff50cd'],
  ['ENG-FRA-1991-10-19-001', 'Home side', 'France first', '19–10', '73bea859-6d86-442e-b0fa-742505b43b5c'],
  ['ENG-SCO-1991-10-26-001', 'Home side', 'Scotland first', '9–6', '7db10f64-83d6-4934-9abc-0a24717900f7'],
  ["MAS-RSA-1981-09-19-001", "Possible duplicate", "Racine", "46–12", "dd55db3d-223a-4759-9764-0a7dab232491", "MIDWE-RSA-1981-09-19-001", "https://www.washingtonpost.com/archive/politics/1981/09/20/springboks-elude-foes-play-1st-match-in-us/ffa1b7e4-367b-45ca-8840-907c670d84d3/"],
  ["MIDWE-RSA-1981-09-19-001", "Possible duplicate", "Racine", "46–12", "dd55db3d-223a-4759-9764-0a7dab232491", "MAS-RSA-1981-09-19-001", "https://www.washingtonpost.com/archive/politics/1981/09/20/springboks-elude-foes-play-1st-match-in-us/ffa1b7e4-367b-45ca-8840-907c670d84d3/"],
  ["EAS-RSA-1981-09-22-001", "Possible duplicate", "Albany", "41–0", "9d84d943-35e9-436f-814d-0c6f73b57405", "EASTER-RSA-1981-09-22-001", "https://www.washingtonpost.com/archive/politics/1981/09/23/springboks-beat-us-all-star-team-as-anti-apartheid-protesters-march/a306ad3e-2de2-4d86-8c36-d65d366f888d/"],
  ["EASTER-RSA-1981-09-22-001", "Possible duplicate", "Albany", "41–0", "9d84d943-35e9-436f-814d-0c6f73b57405", "EAS-RSA-1981-09-22-001", "https://www.washingtonpost.com/archive/politics/1981/09/23/springboks-beat-us-all-star-team-as-anti-apartheid-protesters-march/a306ad3e-2de2-4d86-8c36-d65d366f888d/"],
  ["NORTHL-BISL-1993-06-08-001", "Tour attribution", "Whangarei", "23–28", null, "NORTHL-FRA-1994-06-09-001", "https://ferugby.es/wp-content/uploads/2020/03/Bolet%C3%ADn-0-02-10-1994.pdf#page=15", "https://www.lionsrugby.com/en/history/historic-results/historic-results-1993"],
  ["NHRB-BISL-1993-06-11-001", "Tour attribution", "Auckland", "27–23", null, "NHRB-FRA-1994-06-12-001", "https://ferugby.es/wp-content/uploads/2020/03/Bolet%C3%ADn-0-02-10-1994.pdf#page=15", "https://www.lionsrugby.com/en/history/historic-results/historic-results-1993"],
  ["WRBU-BISL-1993-06-15-001", "Tour attribution", "Masterton", "9–53", null, "WRBU-FRA-1994-06-15-001", "https://ferugby.es/wp-content/uploads/2020/03/Bolet%C3%ADn-0-02-10-1994.pdf#page=15", "https://www.lionsrugby.com/en/history/historic-results/historic-results-1993"],
  ["NZLX-BISL-1993-06-18-001", "Tour attribution", "Wanganui", "25–33", null, "NZLX-FRA-1994-06-18-001", "https://ferugby.es/wp-content/uploads/2020/03/Bolet%C3%ADn-0-02-10-1994.pdf#page=15", "https://www.lionsrugby.com/en/history/historic-results/historic-results-1993"],
  ["NELS-BISL-1993-06-22-001", "Tour attribution", "Nelson", "18–46", null, "NELS-FRA-1994-06-22-001", "https://ferugby.es/wp-content/uploads/2020/03/Bolet%C3%ADn-0-02-10-1994.pdf#page=15", "https://www.lionsrugby.com/en/history/historic-results/historic-results-1993"],
  ["HSBA-BISL-1993-06-29-001", "Tour attribution", "Napier", "30–25", null, "HSBA-FRA-1994-06-29-001", "https://ferugby.es/wp-content/uploads/2020/03/Bolet%C3%ADn-0-02-10-1994.pdf#page=15", "https://www.lionsrugby.com/en/history/historic-results/historic-results-1993"],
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
      for (const [id,kind,venue,score,key,peer,report,lions] of cases) {
        await page.goto(base+'index.html#match='+id);
        const root = page.locator(width<700?'dialog.mobile-match[open]':'.drawer');
        // Hash changes can leave the previous drawer visible until routing
        // completes. The evidence response can then replace its contents.
        const href=peer?'index.html#match='+peer:'https://www.world.rugby/beta/en/match/'+key;
        const review=root.locator('.match-review').filter({has:page.locator('a[href="'+href+'"]')});
        await review.waitFor({state:'visible',timeout:14000});
        await page.waitForFunction(()=>!!window.RUGBY_MATCH_EVIDENCE && !document.querySelector('.match-evidence [role="status"]'));
        await page.evaluate(()=>document.fonts.ready);
        await review.waitFor({state:'visible'});
        assert.equal(await review.locator('h4').textContent(),kind+' under review');
        const note=await review.innerText();
        assert(note.includes(venue)&&note.includes(score),id+' '+note);
        assert(await review.evaluate(n=>n.parentElement.firstElementChild===n));
        assert.deepEqual(await review.locator('a').evaluateAll(links=>links.map(x=>x.href)),lions?[base+"index.html#match="+peer,lions,report]:[
          ...(peer ? [base+'index.html#match='+peer] : []),
          'https://www.world.rugby/beta/en/match/'+key,
          'https://api.wr-rims-prod.pulselive.com/rugby/v3/match/'+key,
          ...(kind==='Date'?["https://www.independent.co.uk/sport/sporting-digest-rugby-union-1437101.html", "https://resources.worldrugby-rims.pulselive.com/worldrugby/document/2023/09/14/fdb6dca5-0212-4e54-8020-ebbdc68a6c8c/RWC2023_Rd2_Pool_C_WALvPOR_Match12_V1.pdf#page=2"]:report ? [report] : [])
        ]);
        assert(await review.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1));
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
        if(kind==='Date') {
          assert(note.includes('18 May') && note.includes('2023 press guide'));
          assert.equal(await review.locator('a').count(),4);
        }
        if(peer){
          assert(note.includes('Neither affects the rankings.'));
          assert(note.includes('Compare with '));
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
    for (const filter of [{},{team:'Portugal',yearFrom:1994,yearTo:1994},{team:'Portugal',yearFrom:1995,yearTo:1995},{team:'British & Irish Lions',yearFrom:1993,yearTo:1993},{team:'France',yearFrom:1994,yearTo:1994},{team:'South Africa',yearFrom:1981,yearTo:1981},{team:'England',yearFrom:1991,yearTo:1991},{team:'Argentina',yearFrom:1991,yearTo:1995},{team:'Costa Rica',yearFrom:2024,yearTo:2024}]) {
      if(filter.team)await p.evaluate(f=>window.__ARCHIVE.setFilters(f),filter);
      if(filter.team==='British & Irish Lions') assert.equal(await p.locator('.review-flag').count(),6);
      const ready=p.waitForEvent('download');
      await p.locator('#export').click();
      const csv=fs.readFileSync(await (await ready).path(),'utf8');
      const lines=csv.split(/\r?\n/);
      const row=lines.find(x=>x.includes('Records under review'))||'';
      const table=lines.slice(lines.findIndex(x=>x.includes('Match ID')&&x.includes('Home Score'))+1);
      for(const [mid]of cases)assert.equal(row.includes(mid),table.some(v=>v.includes(mid)),mid);
      for (const [mid,kind] of cases) {
        if (kind==='Home advantage') assert.equal(row.includes(mid+' (Home advantage under review. Played in '),table.some(v=>v.includes(mid)),mid);
      }
      assert.equal(cases.filter(([mid])=>row.includes(mid)).length,filter.team==='South Africa'?4:filter.team==='England'?2:filter.team==='British & Irish Lions'?6:filter.team==='Portugal' && filter.yearFrom===1994?1:filter.team==='Argentina'?2:filter.team?0:21);
      assert.equal(row.includes('Evidence favours 17 May 1994. Listed on 18 May 1994'),table.some(x=>x.includes('PRT-WAL-1994-05-18-001')));
      if (filter.team==='Portugal' && filter.yearFrom===1994) assert.equal(table.filter(x=>x.includes('PRT-WAL-1994-05-18-001')).length,1);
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
    assert(detail.every(x=>x[1]===false));
    assert.deepEqual(detail.filter(x=>x[2]).map(x=>x[0]).sort(),cases.filter(x=>x[7]).map(x=>x[5]).sort());
    console.log('PASS 13 Lions and 10 France controls');
    const fiji=['FJI-TON-1988-05-31-001','WSM-FJI-1988-06-01-001'];
    for(const filter of [{team:'Fiji'},{team:'Tonga'},{team:'Samoa'},{team:'England'}]){
      await p.evaluate(f=>{__ARCHIVE.reset(); __ARCHIVE.setFilters({...f,yearFrom:1988,yearTo:1988})},filter);
      const ids=filter.team==='Fiji'?fiji:filter.team==='Tonga'?[fiji[0]]:filter.team==='Samoa'?[fiji[1]]:[];
      assert.equal(await p.locator('.review-flag').count(), ids.length);
      const pending=p.waitForEvent('download');
      await p.locator('#export').click();
      const lines=fs.readFileSync(await (await pending).path(),'utf8').split(/\r?\n/);
      const reviews=lines.find(s=>s.startsWith('Records under review,'))||'';
      assert.deepEqual(fiji.filter(mid=>reviews.includes(mid)),ids);
      assert(!reviews.includes('WSM-FJI-1988-06-04-001'));
    }
    console.log('PASS Fiji and both opponents, filtered export and unrelated control');
    // A coverage note describes a gap in the archive. It must never add
    // a fixture, flag a recorded match or survive a change of team or date.
    const notice=p.locator('#selection-coverage');
    for (const [query,target] of [
      [{team:'South America',opp:'South Africa'},'south-america-series'],
      [{team:'USA',opp:'France'},'antwerp-final'],
      [{team:'New Zealand',yearFrom:1992,yearTo:1992},'test-count-reconciliation']
    ]) {
      const count = await p.evaluate(filter=>{
        window.__ARCHIVE.reset();
        return window.__ARCHIVE.setFilters(filter).count;
      },query);
      assert.equal(await notice.isVisible(),true,target);
      assert.equal(await notice.locator('a').getAttribute('href'),'about.html#'+target);
      const unit=count===1?'match':'matches';
      assert.equal(await p.locator('#result-unit').textContent(),unit);
      assert.equal(await p.locator('#export').textContent(),'Export '+count+' filtered '+unit);
      if (count===1) assert.match(await p.locator('#pctall').textContent(), /<0\.1%/);
      const pending=p.waitForEvent('download');
      await p.locator('#export').click();
      const lines=fs.readFileSync(await (await pending).path(),'utf8').split(/\r?\n/);
      assert.equal(lines.filter(x=>x.includes('Archive coverage')&&x.includes('about.html#'+target)).length,1);
      assert.equal(lines.filter(x=>/^"?\d{4}-\d\d-\d\d/.test(x)).length,count);
    }
    for (const query of [{},{team:'New Zealand'},{team:'France',opp:'Ireland'},
      {team:'South Africa',yearFrom:1981,yearTo:1981},{team:'USA',opp:'France',dateFrom:'1920-10-01'}]) {
      await p.evaluate(filter=>{window.__ARCHIVE.reset();window.__ARCHIVE.setFilters(filter);},query);
      assert.equal(await notice.isVisible(),false,JSON.stringify(query));
    }
    console.log('PASS coverage notes for three selections and filtered downloads, five controls');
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

    // The review must follow the actual comparison. Revisit this fixture when
    // the result is adjudicated and the archive's temporary warning retires.
    const sydney = 'AUS-NZL-1929-07-06-001';
    await p.goto(base+'head-to-head.html#a=Australia&b=New%20Zealand&meetFrom=1929-07-06&meetTo=1929-07-06');
    const box = p.locator('#comparison-reviews');
    await box.locator('summary').click();
    assert.equal(await box.locator('a').getAttribute('href'),'index.html#match='+sydney);
    assert((await box.innerText()).includes('World Rugby gives Australia a 9–8 win'));
    assert.equal(await p.locator('#m-total').innerText(),'1');
    const first = p.waitForEvent('download');
    await p.locator('#export').click();
    const saved = fs.readFileSync(await (await first).path(),'utf8');
    assert(saved.split(/\r?\n/).some(x=>x.startsWith('Records under review,')&&x.includes(sydney)&&x.includes('8–9 loss')));
    await p.evaluate(()=>window.__H2H.set({meetFrom:'2021-01-01',meetTo:'2024-12-31'}));
    assert.equal(await box.isVisible(),false);
    const other = p.waitForEvent('download');
    await p.locator('#export').click();
    const recent = fs.readFileSync(await (await other).path(),'utf8');
    assert(!recent.includes(sydney));
    await p.evaluate(()=>window.__H2H.set({mode:'compare',testsOnly:true,aFrom:'1929-01-01',aTo:'1929-12-31',bFrom:'1929-01-01',bTo:'1929-12-31'}));
    assert.equal(await box.locator('a').count(),1);
    assert.equal(await box.locator('a').getAttribute('href'),'index.html#match='+sydney);
    console.log('PASS Head to Head review scope, changed period, deduplication and CSV');



    await p.goto(base+'scoring.html#team=Argentina');
    await p.waitForFunction(()=>!!window.__SC);
    const scoringPanel=p.locator('#comparison-reviews');
    const argentina=['ARG-WSM-1991-10-13-001','ARG-WSM-1995-05-30-001'];
    assert.deepEqual(await scoringPanel.locator('a').evaluateAll(a=>a.map(v=>v.hash.slice(7)).sort()),argentina);
    const resultFile=p.waitForEvent('download');
    await p.locator('#export').click();
    const fileText=fs.readFileSync(await (await resultFile).path(),'utf8');
    const reviewLine=fileText.split(/\r?\n/).find(l=>l.startsWith('Records under review,'));
    assert(reviewLine && argentina.every(k=>reviewLine.includes(k)) && !reviewLine.includes('ENG-FRA-'));
    await p.evaluate(()=>__SC.set({team:'Italy'}));
    assert(await scoringPanel.isHidden());
    const otherFile=p.waitForEvent('download');
    await p.locator('#export').click();
    assert(!fs.readFileSync(await (await otherFile).path(),'utf8').includes('Records under review,'));
    console.log('PASS Score Normalisation review scope, related names and CSV');
    // Static discovery pages keep the review context without loading archive data.
    const reader = await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
    for (const [path, ids] of [
      ['team/samoa.html',['ARG-WSM-1995-05-30-001','ARG-WSM-1991-10-13-001','WSM-FJI-1988-06-01-001']],
      ['rivalry/france-new-zealand.html',['FRA-NZL-1999-10-31-001']],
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
    assert((await reviewKeys()).includes('FRA-NZL-1999-10-31-001'));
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
      ['1929-07-05','',[]], ['1929-07-06','',['AUS-NZL-1929-07-06-001']],
      ['1999-10-31','France',['FRA-NZL-1999-10-31-001','ENG-FRA-1991-10-19-001','SCO-FRA-1984-03-17-001']],
      ['1999-10-31','No side by this name',[]],
      ['1994-05-18','Portugal',['PRT-WAL-1994-05-18-001']]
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

