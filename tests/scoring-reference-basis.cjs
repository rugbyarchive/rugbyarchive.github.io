const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
for(const width of [320,1440])for(const theme of ['terminal','light']){
 const p=await b.newPage({viewport:{width,height:900}});await p.addInitScript(t=>localStorage.setItem('rugby-theme',t),theme);
 await p.goto(process.env.SITE_URL+'scoring.html');await p.waitForFunction(()=>window.__SC);
 const note=p.locator('#scoring-review-note');const group=note.locator('xpath=ancestor::details');if(await group.count())await group.locator('summary').first().click();await note.scrollIntoViewIfNeeded();
 assert.match(await note.innerText(),/two scoring references disagree/);
 assert.match(await note.innerText(),/Recorded results are unchanged/);
 assert(!/workbook|SECTION 4|built-in/.test(await note.innerText()));
 assert.equal(await p.evaluate(()=>RUGBY_DATA.scoring.rows.length),10);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.close();
}console.log('PASS scoring reference basis: explicit unresolved-reference note, retained ten-era model, phone/desktop both themes');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
