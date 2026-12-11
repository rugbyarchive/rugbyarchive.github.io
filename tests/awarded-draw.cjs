const {chromium}=require('playwright'),assert=require('node:assert/strict');
const id='HKG-JPN-2015-05-23-001';
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 for(const width of [390,1440])for(const theme of ['terminal','light']){
  const p=await browser.newPage({viewport:{width,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
  await p.goto(new URL('index.html#match='+id,process.env.SITE_URL).href);const drawer=p.locator('.drawer:visible').filter({hasText:'Match ID: '+id+'.'});await drawer.getByText('Match ID: '+id+'.',{exact:true}).waitFor();
  const panel=drawer.locator('.match-evidence');await panel.getByText(/Result correction, 11 December 2026/).waitFor();const text=await panel.innerText();
  assert.match(text,/awarded 0-0 draw/);assert.match(text,/abandoned after 13 minutes/);assert.match(text,/3-0 lead/);assert.match(text,/Ranking eligibility is retained/);assert.match(text,/ten event-count fields remain unfilled/);assert.match(text,/16:00/);
  const row=await p.evaluate(id=>{const d=RUGBY_DATA,f=Object.fromEntries(d.fields.map((x,i)=>[x,i])),i=d.rows.findIndex(r=>r[f.match_id]===id),r=d.rows[i];return {h:r[f.home_score],a:r[f.away_score],result:r[f.result],margin:r[f.margin],test:r[f.full_intl],eligible:r[f.eligible],ledger:d.breakdowns[i]??null};},id);
  assert.deepEqual(row,{h:0,a:0,result:'D',margin:0,test:1,eligible:1,ledger:null});
  assert.equal(await panel.locator('a').count(),3);for(const link of await panel.locator('a').all())await link.focus();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.goto(new URL('about.html#awarded-draw-correction',process.env.SITE_URL).href);await p.locator('#awarded-draw-correction').waitFor();assert.match(await p.locator('#awarded-draw-correction').innerText(),/awarded 0–0 draw/);assert.deepEqual(errors,[]);await p.close();
 }
 console.log('PASS awarded Hong Kong-Japan draw:0-0,D,margin0,Test/rating flags retained, event ledger unfilled, interrupted score explained,scheduled16:00,390/1440 both themes,no errors/overflow.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
