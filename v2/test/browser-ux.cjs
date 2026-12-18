const fs=require('node:fs'), path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=path.resolve(process.env.QA_SITE||path.join(__dirname,'..')), evidence=process.env.QA_ARTIFACTS||path.join(require('node:os').tmpdir(),'shanzhong-ux-smoke');
fs.mkdirSync(evidence,{recursive:true});const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav','.webp':'image/webp'};
const host=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');const target=path.resolve(dir,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));if(!target.startsWith(dir+path.sep)){res.writeHead(403);res.end();return}const data=fs.readFileSync(target);const type=mime[path.extname(target)]||'application/octet-stream';res.writeHead(200,{'content-type':type,'content-length':data.length});res.end(data)}catch{res.writeHead(404);res.end()}});
const log=(...s)=>console.log(...s), visible=(p,s)=>p.locator(s).isVisible();
const until=(p,s,t)=>p.waitForFunction(([s,t])=>document.querySelector(s)?.innerText.includes(t),[s,t],{timeout:9000});
const shot=(p,n)=>p.screenshot({path:path.join(evidence,n+'.png'),animations:'disabled'});
async function boot(p,u){await p.goto(u,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__booted && !window.__assetErrors.length,null,{timeout:45000});await p.locator('#nick').fill('试游山客');await p.locator('#enter').click();if(await visible(p,'#lookPicker')){await p.locator('#lookChoices button').first().click();await p.locator('#lookConfirm').click()}await p.waitForFunction(()=>window.Game?.started&&window.__world?.hero,null,{timeout:30000});for(let j=0;j<4;j++){for(const s of ['#coachOk','#tripSkip','#daoSkip'])if(await visible(p,s))await p.locator(s).click();await p.waitForTimeout(120);}log('BOOT',await p.evaluate(()=>window.__world.mapId))}
async function go(p,id,map){
 if(await visible(p,'#mgExit'))await p.locator('#mgExit').click();
 await p.locator('#btnMap').click(); await p.locator('#map').waitFor({timeout:35000});
 assert.equal(await p.locator('#worldActions').evaluate(e=>e.inert),true);
 if(!await visible(p,'#mapLockHut'))await p.locator('#mapFuture summary').click();
 await p.locator('#mapLockHut').click();await until(p,'#mapSelection','明天再来');
 await p.locator('#mapFuture summary').click();
 if(await p.locator('#mapDirectoryToggle').getAttribute('aria-expanded')==='false')await p.locator('#mapDirectoryToggle').click();
 await p.locator('.mpAct[data-map="'+map+'"][data-hot="'+id+'"]').click();
 await p.locator('.prayer-panel').waitFor({state:'visible',timeout:75000});assert.equal(await p.evaluate(()=>window.__world.mapId),map);
}async function choose(p,name,rel){await p.locator('.prayer-form input').fill(name);await p.getByLabel('与祈福对象的关系').selectOption(rel);await p.getByRole('button',{name:'确认对象'}).click()}
async function target(p,touch){
 const point=await p.waitForFunction(()=>{
  const scene=window.__muyu;
  if(!scene?.muyu || scene.tweens.isTweening(scene.muyu))return null;
  const camera=scene.cameras.main, bounds=scene.muyu.getBounds(), canvas=scene.game.canvas;
  const rect=canvas.getBoundingClientRect();
  // Invert the active camera transform. worldView can still describe the
  // preceding frame while the prayer panel changes the camera's layout.
  const topLeft=camera.getWorldPoint(0,0);
  const bottomRight=camera.getWorldPoint(scene.scale.width,scene.scale.height);
  const x=rect.left+(bounds.centerX-topLeft.x)*rect.width/(bottomRight.x-topLeft.x);
  const y=rect.top+(bounds.centerY-topLeft.y)*rect.height/(bottomRight.y-topLeft.y);
  const world=Game.pointerWorld(scene,{event:{clientX:x,clientY:y}});
  if(document.elementFromPoint(x,y)!==canvas || !bounds.contains(world.x,world.y))return null;
  return {x,y};
 },null,{timeout:3000});
 try{
  const {x,y}=await point.jsonValue();
  if(touch)await p.touchscreen.tap(x,y);
  else await p.mouse.click(x,y);
 }finally{await point.dispose()}
}
async function run(b,u,touch){const tag=touch?'mobile':'desktop';const ctx=await b.newContext(touch?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1440,height:900}});const p=await ctx.newPage();const err=[];p.on('pageerror',e=>{err.push(e.message);log('PAGE ERROR',e.message)});p.on('response',r=>{if(r.status()>=400)log('HTTP',r.status(),r.url())});try{
 await boot(p,u); assert.equal(await p.locator('#daoGuide').isVisible(),false); await go(p,'hall','court');await shot(p,tag+'-01-recipient');log('ENTER HALL BY MAP',tag,await p.evaluate(()=>window.__world.mapId));
 assert.equal(await p.locator('.prayer-form input').getAttribute('required'),null);
 await target(p,touch);await until(p,'.prayer-error','先写下你想为谁敲');await until(p,'#mgInfo','今日敲击 0 次');
 assert.equal(await p.getByRole('button',{name:'确认对象'}).isEnabled(),false);
 await p.locator('.prayer-form input').press('Enter');await until(p,'.prayer-error','请先写下名字或称呼');
 const room=await p.evaluate(()=>{const m=window.__muyu,c=m.cameras.main;return [c.worldView.x,c.worldView.y,c.worldView.right,c.worldView.bottom,c.zoom]});
 assert(room[0]<=.1&&room[1]<=.1&&room[2]>=319.9&&room[3]>=319.9,'room fit '+room);log('ROOM',tag,room);await choose(p,'小满','family');await p.getByRole('button',{name:'点一盏烛'}).click();await target(p,touch);await until(p,'.prayer-current','木鱼 1 下');await p.getByRole('button',{name:'换一位'}).click();await choose(p,'小满','friend');
 await until(p,'.prayer-current','木鱼 0 下');
 await target(p,touch);await until(p,'.prayer-current','木鱼 1 下');
 await target(p,touch);await until(p,'.prayer-current','木鱼 2 下');
 await shot(p,tag+'-02-muyu');
 await go(p,'qin','dao');log('ENTER DAO BY MAP',tag,await p.evaluate(()=>window.__world.mapId));await p.getByLabel('选择已有祈福对象').selectOption('1');const burn=p.getByRole('button',{name:'向上滑入炉 · 或点此送纸'});assert.equal(await burn.isEnabled(),false);await p.getByRole('button',{name:'点一盏烛'}).click();for(const k of ['plain','pine','cloud'])assert.equal(await p.locator('.prayer-paper[data-kind='+k+']').isVisible(),true);const card=p.locator('.prayer-paper[data-kind=pine]');await card.click();assert.equal(await card.getAttribute('aria-pressed'),'true');const ba=await p.locator('.prayer-stage-hearth .prayer-brazier').boundingBox(),pa=await p.locator('.paper-prayer').boundingBox();assert(touch?ba.y+ba.height<pa.y:ba.x+ba.width<pa.x,'furnace must not intersect controls');assert.equal(await p.locator('.paper-prayer .prayer-brazier').count(),0);const sheet=await p.locator('.prayer-sheet-control .prayer-paper-icon').boundingBox();assert(sheet.height>=70);assert.deepEqual(await p.locator('.prayer-paper strong').allTextContents(),['素纸','纸钱','元宝']);await shot(p,tag+'-03-paper-money');const ingot=p.locator('.prayer-paper[data-kind=cloud]');await ingot.click();await shot(p,tag+'-08-ingot');await p.locator('.prayer-paper[data-kind=plain]').click();await shot(p,tag+'-09-plain');await ingot.click();
 if(touch){const r=await burn.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;const cdp=await ctx.newCDPSession(p);const evt=(type,dy)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:dy==null?[]:[{x,y:y-dy}]});await evt('touchStart',0);await evt('touchCancel');assert.equal(await p.evaluate(()=>Store.get('prayer_v1').people.find(q=>q.id===1).papers),0);await evt('touchStart',0);for(const d of [12,30,50,65])await evt('touchMove',d);await evt('touchEnd')}else await burn.click();
 await until(p,'.prayer-status','正在为小满焚化元宝');
 assert.deepEqual(await p.evaluate(()=>{const q=Store.get('prayer_v1').people.find(q=>q.id===1);return [q.hits,q.papers]}),[1,1]);const anim=p.locator('.prayer-token');assert.equal(await anim.evaluate(n=>getComputedStyle(n).animationDuration),'2.8s');assert.equal(await burn.isEnabled(),false);await p.waitForTimeout(710);await p.screenshot({path:path.join(evidence,tag+'-07-burning.png')});await p.waitForFunction(()=>!document.querySelector('.prayer-fire').classList.contains('offered'));assert.equal(await burn.isEnabled(),true);assert.equal(await p.locator('.prayer-sheet-control').getAttribute('data-kind'),'plain');assert.match(await ingot.textContent(),/今日用尽/);await shot(p,tag+'-04-offered');
 await p.route('**/texts/qin_lines.json',r=>r.abort());await p.getByRole('button',{name:'抄一句《道德经》'}).click();await until(p,'#mgTitle','抄一句《道德经》');await p.waitForFunction(()=>window.__qin?._dataLoadState==='error');await shot(p,tag+'-08-copy');await p.getByRole('button',{name:'回到祈愿亭'}).click();await p.locator('.prayer-panel').waitFor();
 await boot(p,u);await go(p,'qin','dao');await p.locator('.prayer-ledger summary').click();await until(p,'.prayer-ledger','小满（家人）：木鱼 1 下 · 送纸 1 张 · 点烛 2 盏');await until(p,'.prayer-ledger','小满（朋友）：木鱼 2 下 · 送纸 0 张 · 点烛 0 盏');await shot(p,tag+'-05-reload');assert.deepEqual(err,[]);log('PASS',tag);
 }catch(e){log('FAILED',tag,e.stack);await shot(p,tag+'-FAIL');process.exitCode=1}finally{await ctx.close()}}
host.listen(0,'127.0.0.1',async()=>{let b;try{b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:process.env.BROWSER_CHANNEL||'msedge'}),headless:true});const u='http://127.0.0.1:'+host.address().port+'/?qa=prayer';await run(b,u,true);await run(b,u,false)}catch(e){log('HOST FAILURE',e.stack);process.exitCode=1}finally{if(b)await b.close();host.close()}});
