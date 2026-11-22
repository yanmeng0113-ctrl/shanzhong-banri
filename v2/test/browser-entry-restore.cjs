const fs=require('node:fs'), path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=path.resolve(process.env.QA_SITE||path.join(__dirname,'..')), evidence=process.env.QA_ARTIFACTS||path.join(require('node:os').tmpdir(),'shanzhong-entry-restore');
fs.mkdirSync(evidence,{recursive:true});const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav','.webp':'image/webp'};
const host=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');const target=path.resolve(dir,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));if(!target.startsWith(dir+path.sep)){res.writeHead(403);res.end();return}const data=fs.readFileSync(target);const type=mime[path.extname(target)]||'application/octet-stream';res.writeHead(200,{'content-type':type,'content-length':data.length});res.end(data)}catch{res.writeHead(404);res.end()}});
const log=(...s)=>console.log(...s), visible=(p,s)=>p.locator(s).isVisible();
const until=(p,s,t)=>p.waitForFunction(([s,t])=>document.querySelector(s)?.innerText.includes(t),[s,t],{timeout:9000});
const shot=(p,n)=>p.screenshot({path:path.join(evidence,n+'.png'),animations:'disabled'});

async function newEntry(b,u,opts){
 const ctx=await b.newContext(opts);try{
 const p=await ctx.newPage(), errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(u);await p.waitForFunction(()=>window.__booted&&!window.__assetErrors.length);
 assert.equal(await p.locator('#nick').inputValue(),'');
 const summary=p.locator('#loginSaveTools summary'),area=p.locator('#loginSaveCode'),preview=p.locator('#loginSavePreview'),confirm=p.locator('#loginSaveConfirm');
 await summary.click();await area.fill('不完整');await preview.click();await until(p,'#loginSaveStatus','格式不对');assert.equal(await confirm.isVisible(),false);
 const sample=await p.evaluate(()=>GameSave.encode({nick:'换机测试',visit:2,login_dates:['2026-11-20','2026-11-21'],visited:['foot','court'],last_pos:{map:'foot',x:230,y:790,face:'down'},prayer_v1:{v:1,seq:1,people:[{id:1,name:'测试称呼',relation:'family',hits:5,papers:0,candles:1}],daily:{date:Store.localDate(),pine:0,cloud:0}}}));
 await area.fill(sample);await preview.click();await until(p,'#loginSaveStatus','换机测试');
 await area.fill(sample+'a');assert.equal(await confirm.isVisible(),false);assert.equal(await p.locator('#loginSaveStatus').textContent(),'');
 await area.fill(sample);await preview.click();await summary.click();await summary.click();assert.equal(await area.inputValue(),'');assert.equal(await confirm.isVisible(),false);
 await area.fill(sample);await preview.click();assert.equal(await p.locator('#nick').inputValue(),'');await shot(p,'login-restore-'+opts.viewport.width);
 await Promise.all([p.waitForNavigation(),confirm.click()]);await p.waitForFunction(()=>window.__booted&&document.querySelector('#nick').value==='换机测试');
 assert.deepEqual(await p.evaluate(()=>Store.get('login_dates',[])),['2026-11-20','2026-11-21']);
 assert.equal(await p.evaluate(()=>Store.get('prayer_v1').people[0].hits),5);assert.equal(await p.evaluate(()=>Game.started),false);
 await p.reload();await p.waitForFunction(()=>window.__booted&&document.querySelector('#nick').value==='换机测试');
 await p.locator('#enter').click();if(await visible(p,'#lookPicker')){await p.locator('#lookChoices button').first().click();await p.locator('#lookConfirm').click()}
 await p.waitForFunction(()=>Game.started&&window.__world?.hero);if(await visible(p,'#tripSkip'))await p.locator('#tripSkip').click();
 await p.evaluate(()=>{const w=window.__world,s=w.hots.find(x=>x.game==='trail');w.hero.x=s.x+s.w/2;w.hero.y=s.y-18;}); 
 await p.locator('#act.optional-route').waitFor({timeout:12000});
 assert.equal(await p.locator('#act').evaluate(e=>getComputedStyle(e).animationName),'none');
 await p.locator('#act').click();await until(p,'#mgTitle','林下小径');
 await p.locator('#mgExit').click();await p.waitForFunction(()=>Game.mg===null);
 assert.deepEqual(errors,[]);console.log('PASS login restore through reload, disabled stale confirmation, optional trail still opens',opts.viewport);
 }finally{await ctx.close()}
}
async function main(){let b;try{b=await chromium.launch({...(process.env.QA_CHANNEL?{channel:process.env.QA_CHANNEL}:{}),headless:true});const u=process.env.QA_URL||('http://127.0.0.1:'+host.address().port+'/');await Promise.all([newEntry(b,u,{...devices['iPhone SE'],viewport:{width:320,height:568},deviceScaleFactor:1}),newEntry(b,u,{viewport:{width:1440,height:900}})]);}catch(e){console.error(e);process.exitCode=1}finally{if(b)await b.close();host.close()}}
host.listen(0,'127.0.0.1',main);
