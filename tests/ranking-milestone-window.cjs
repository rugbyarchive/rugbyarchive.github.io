const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=process.env.SITE_URL,proof=[];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [390,1440]){
   const p=await browser.newPage({viewport:{width,height:930},isMobile:width<700,hasTouch:width<700});
   p.setDefaultTimeout(24000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route(/cloudflareinsights|formspree/,r=>r.abort());
   for(const [match,stamp,first,clock,range,count] of [
    ['2023-10-28','2023-10-30','2023-10-24','28 Oct 2023','24 Oct 2023 – 30 Oct 2023',5],
    ['2019-09-25','2019-09-30','2019-09-24','25 Sep 2019','24 Sep 2019 – 30 Sep 2019',10],
    ['2003-11-22','2003-11-24','2003-11-18','22 Nov 2003','18 Nov 2003 – 24 Nov 2003',3]
   ]){
    await p.goto('about:blank');
    const link='rankings.html#source=world&date='+stamp+'&unit=snapshot&milestone='+match;
    await p.goto(root+link);
    await p.waitForFunction(day=>window.__TM?.state().source==='world'&&document.querySelector('#datebox').value===day,stamp);
    const summary=p.locator('#tmcontext:not([open]) > summary');
    if(await summary.count())await summary.click();
    const details=await p.evaluate(()=>({
     label:document.querySelector('#recent-label').textContent.trim(),
     note:document.querySelector('#rulenote').textContent.trim(),
     count:document.querySelectorAll('#k-recent li:not(.dnote)').length,
     overflow:document.documentElement.scrollWidth>innerWidth+1
    }));
    const [file]=await Promise.all([p.waitForEvent('download'),p.locator('#export').evaluate(e=>e.click())]);
    const rows=fs.readFileSync(await file.path(),'utf8').replaceAll('"','').split(/\r?\n/).filter(x=>/^(Milestone match|Comparison snapshot|Archive fixture window),/.test(x));
    assert.equal(details.overflow,false);assert.equal(details.count,count);assert(details.label.endsWith(range));assert(rows.includes('Comparison snapshot,'+match));
    {
      assert(details.note.includes('Update Δ compares '+clock+' with '+range.split(' – ')[1]+'.'));
      assert(details.note.includes('The match list covers the full update window.'));
      assert(rows.includes('Archive fixture window,'+first+' to '+stamp));
    }
    proof.push({width,link,details,rows});
   }
   await p.evaluate(()=>new Promise(done=>{addEventListener('hashchange',()=>requestAnimationFrame(()=>done()),{once:true});location.hash='source=world&date=2023-10-30&unit=snapshot'}));
   assert(!(await p.locator('#rulenote').textContent()).includes('full update window'));
   assert.deepEqual(errors,[]);await p.close();
  }
 }finally{await browser.close()}
 if(process.env.BASIS_PROOF)fs.writeFileSync(process.env.BASIS_PROOF,JSON.stringify(proof,null,2));
 console.log('PASS',proof.length,'milestone date comparisons, windows, exports, exit');
})().catch(e=>{console.error(e);process.exitCode=1});
