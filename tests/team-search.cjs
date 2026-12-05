const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge'});try{
for(const width of [320,1440])for(const theme of ['terminal','light'])for(const [name,id] of [['index.html','f-team'],['head-to-head.html','f-a'],['scoring.html','f-team']]){
 const p=await b.newPage({viewport:{width,height:900}});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(process.env.SITE_URL+name);await p.waitForFunction(id=>document.getElementById(id)?.dataset.searchReady==='true',id);
 await p.locator(`#themeswitch [data-theme="${theme}"]`).click({force:true});
 if(name==='index.html'&&width===320)await p.locator('#filtertoggle').click();
 const select=p.locator('#'+id),panel=p.locator('#'+id+' + .team-search');const before=await select.inputValue(),count=await select.locator('option').count();
 await panel.locator('summary').click();await panel.locator('input').fill('zealand');assert.equal(await select.inputValue(),before,'Typing must not change selection');
 assert.equal(await panel.locator('button',{hasText:/^New Zealand$/}).count(),1,'Deduplicate Most played');
 await panel.locator('button',{hasText:/^New Zealand$/}).focus();await p.keyboard.press('Enter');assert.equal(await select.inputValue(),'New Zealand');assert.equal(await select.locator('option').count(),count);assert.equal(await panel.getAttribute('open'),null);assert(await select.evaluate(e=>e===document.activeElement));
 await panel.locator('summary').click();await panel.locator('input').fill('zzzz-not-a-team');assert.match(await panel.locator('[role=status]').innerText(),/No matching/);assert.equal(await select.inputValue(),'New Zealand');
 await panel.locator('input').press('Escape');assert.equal(await panel.getAttribute('open'),null);assert(await panel.locator('summary').evaluate(e=>e===document.activeElement));
 await panel.locator('summary').click();await panel.locator('input').fill('a');assert((await panel.locator('button').count())<=20);assert(await panel.locator('button').first().evaluate(e=>e.offsetHeight>=44));assert(await panel.locator('input').evaluate(e=>e.offsetHeight>=44));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(errors,[]);await p.close();
}
console.log('PASS team search: native lists preserved; search does not apply until chosen; deduplicated results; no-result feedback; Escape and focus return; bounded results; three tools320/1440 both themes');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
