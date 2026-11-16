// 15活动代表闭环；单桌面浏览器串行，实际输入，不注入完成状态。
// 场景入口、首始薄荷库存、7日与夜间是测试前置，跨日仅修改既有dev参数。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18944/',out=path.resolve(__dirname,'../../shots/authorized-closeout-20261116');fs.mkdirSync(out,{recursive:true});
const stamp=Date.now(),file=path.join(out,'activities-'+stamp+'.json'),R={base,ok:false,fixture:'1280×800隔离dev档；入口用Game.startMinigame，坐标与方向只读辅助，主操作为真实鼠标/键盘。7日/夜间/初始2份薄荷为前置；种植收获使用dev date模拟，不改系统时钟或完成结果。短时静坐不声称完成60秒任务。每项操作→保存→返回→重入；最终刷新逐项检查数据。非真机/全自然路线/听感。',cases:{},errors:[],console:[],failedRequests:[]};
let browser,page;
(async()=>{try{
 browser=await chromium.launch();const context=await browser.newContext({viewport:{width:1280,height:800}});page=await context.newPage();page.setDefaultTimeout(20000);
 page.on('pageerror',e=>R.errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')R.console.push({text:m.text(),url:m.location().url})});page.on('requestfailed',r=>R.failedRequests.push({url:r.url(),error:r.failure()?.errorText}));
 const click=sel=>page.locator(sel).first().click(),btn=id=>click('#mgBtnRow [data-id="'+id+'"]');
 const point=async(id,x,y)=>page.evaluate(([id,x,y])=>{const s=Game.game.scene.getScene(Game.MG[id]),c=s.cameras.main,r=Game.game.canvas.getBoundingClientRect();return{x:r.left+(x-c.worldView.x)*c.zoom*r.width/c.width,y:r.top+(y-c.worldView.y)*c.zoom*r.height/c.height}},[id,x,y]);
 const tapWorld=async(id,x,y)=>{const p=await point(id,x,y);assert(p.x>=0&&p.x<=1280&&p.y>=0&&p.y<=800,'操作坐标应在画布内');await page.mouse.click(p.x,p.y)};
 const start=async id=>{await page.evaluate(id=>Game.startMinigame(id),id);await page.waitForFunction(id=>Game.mg===id&&Game.game.scene.isActive(Game.MG[id])&&window['__'+id],id);await page.waitForTimeout(120)};
 const exit=async()=>{if(await page.locator('#result').isVisible())await click('#resClose');await click('#mgExit');await page.waitForFunction(()=>!Game.mg&&Game.game.scene.isActive('World'))};
 const shot=async id=>{const f=path.join(out,stamp+'-activity-'+id+'.png');await page.screenshot({path:f});R.cases[id].screenshot=f};
 const login=async reset=>{await page.goto(base+'?dev&days=7&date=2026-11-16&hour=20'+(reset?'&reset':''),{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted&&Dao.daily);assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');await page.locator('#nick').fill('山中客');await click('#enter');if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}await page.waitForFunction(()=>Game.started&&window.__world?.hero);for(const [a,b] of [['#trip','#tripSkip'],['#coach','#coachOk']])if(await page.locator(a).isVisible())await click(b)};
 await login(true);await page.evaluate(()=>Store.set('inv',{herbs:{mint:2},goods:{}}));
 const snapshot=()=>page.evaluate(()=>Object.fromEntries(['qin_copied','copied','sit_total','dan_total','inv','plots','field_plots','hut_layout','muyu_counts','bell_total','taiji_total','stars','sweep_clean','fishbook'].map(k=>[k,Store.get(k,null)])));
 const all=['qin','copy','zen','rain','jingshi','dan','herb','field','hut','muyu','bell','taiji','star','sweep','fishing'],entries=process.env.ACTIVITIES?process.env.ACTIVITIES.split(','):all;
 assert(entries.length&&entries.every(id=>all.includes(id))&&new Set(entries).size===entries.length,'ACTIVITIES只能是已知活动且不可重复');R.selected=entries;
 for(const id of entries){const row=R.cases[id]={ok:false};await start(id);row.before=await snapshot();
  if(['qin','copy'].includes(id)){
   await page.waitForFunction(id=>window['__'+id].line&&window['__'+id].tiles,id);const chars=await page.evaluate(id=>[...window['__'+id].line.text],id);
   for(const ch of chars){const n=await page.evaluate(([id,ch])=>window['__'+id].tiles.findIndex((t,i)=>t.c===ch&&!document.querySelector('.tile[data-n="'+i+'"]').disabled),[id,ch]);assert(n>=0);await click('.tile[data-n="'+n+'"]')}
   await page.locator('#result').waitFor({state:'visible'});row.line=chars.join('');row.count=await page.evaluate(id=>Store.get(id==='qin'?'qin_copied':'copied',0),id);assert.equal(row.count,1);
  }else if(['zen','rain','jingshi'].includes(id)){
   if(id==='zen')await page.waitForFunction(()=>__zen.man&&__zen.state==='ready');const before=await page.evaluate(()=>Sit.total());await btn(id==='rain'?'start':'sit');await page.waitForFunction(id=>window['__'+id].state==='sitting'&&window['__'+id].elapsed>=2,id);
   await btn('rise');await page.locator('#result').waitFor({state:'visible'});row.seconds=await page.evaluate(()=>Sit.total());assert(row.seconds>=before+2);
  }else if(id==='dan'){
   await page.waitForFunction(()=>__dan.state==='pick');await click('#mgPick [data-k="tea_mint"]');await btn('make');await page.waitForFunction(()=>__dan.state==='work');
   for(let i=0;i<6;i++){await tapWorld(id,160,190);await page.waitForFunction(n=>__dan.n>=n,i+1)}await page.locator('#result').waitFor({state:'visible'});row.goods=await page.evaluate(()=>Dao.inv().goods.tea_mint);assert.equal(row.goods,1);
  }else if(id==='herb'||id==='field'){
   if(id==='field'&&await page.locator('#mgBtnRow [data-id="skip"]').isVisible())await btn('skip');
   if(id==='herb')await click('#mgPick [data-k="mint"]');else await btn('seed:mint');
   const bed=await page.evaluate(id=>id==='herb'?__herb.beds[0]:Field.beds[0],id);await tapWorld(id,(bed[0]+bed[2])/2,(bed[1]+bed[3])/2);await page.locator('#result').waitFor({state:'visible'});await click('#resClose');await btn('water');
   const key=id==='herb'?'plots':'field_plots';assert.equal(await page.evaluate(k=>Store.get(k,[])[0].water,key),true);
   // 模拟次日成熟；实际点收获，不直接写成熟地块或库存结果。
   await page.evaluate(id=>{Store.P.set('date','2026-11-17');if(id==='herb')__herb.draw();else __field.refresh()},id);const before=await page.evaluate(()=>Dao.count('herbs','mint'));
   await tapWorld(id,(bed[0]+bed[2])/2,(bed[1]+bed[3])/2);await page.locator('#result').waitFor({state:'visible'});row.harvest=await page.evaluate(()=>Dao.count('herbs','mint'));assert.equal(row.harvest,before+2);assert.equal(await page.evaluate(k=>Store.get(k,[])[0],key),null);
   await click('#resClose');await tapWorld(id,(bed[0]+bed[2])/2,(bed[1]+bed[3])/2);assert.equal(await page.evaluate(()=>Dao.count('herbs','mint')),row.harvest);await page.evaluate(()=>Store.P.set('date','2026-11-16'));
  }else if(id==='hut'){
   if(await page.locator('#mgBtnRow [data-id="skip"]').isVisible())await btn('skip');for(let n=0;n<8&&!await page.locator('#mgBtnRow [data-id="item:tea_mint"]').count();n++)await btn('next');
   await btn('item:tea_mint');await tapWorld(id,25+7*18,113+4*18);row.place=await page.evaluate(()=>Store.get('hut_layout',null)?.placements?.tea_mint);assert.deepEqual(row.place,{x:7,y:4});
  }else if(id==='muyu'){
   row.countBefore=await page.evaluate(()=>MuyuCounts.snapshot());for(let n=0;n<10;n++)await tapWorld(id,160,180);row.after=await page.evaluate(()=>MuyuCounts.snapshot());assert(row.after.saved);assert.equal(row.after.total,row.countBefore.total+10);
  }else if(id==='bell'){
   for(let n=0;n<3;n++){await page.waitForFunction(()=>__bell.state==='idle');const p=await point(id,160,200);await page.mouse.move(p.x,p.y);await page.mouse.down();await page.waitForFunction(()=>__bell.state==='charge'&&__bell.power>=.73,null,{polling:'raf'});await page.mouse.up();await page.waitForFunction(n=>__bell.strikes.length===n,n+1)}await page.locator('#result').waitFor({state:'visible'});row.total=await page.evaluate(()=>Store.get('bell_total',0));assert.equal(row.total,3);
  }else if(id==='taiji'){
   row.steps=[];await btn('go');for(let n=0;n<8;n++){await page.waitForFunction(n=>__taiji.state==='play'&&__taiji.i===n&&__taiji.cur&&!__taiji.cur.done,n,{polling:'raf',timeout:7000});const d=await page.evaluate(()=>__taiji.cur.d);row.steps.push({n,d,at:Date.now()});const box=await page.locator('.taiji-pad [data-d="'+d+'"]').boundingBox();assert(box);await page.mouse.click(box.x+box.width/2,box.y+box.height/2);await page.waitForFunction(n=>__taiji.log.length>n,n,{polling:'raf'})}await page.locator('#result').waitFor({state:'visible'});row.beats=await page.evaluate(()=>__taiji.log);assert.deepEqual(row.beats,Array(8).fill(1));assert.equal(await page.evaluate(()=>Store.get('taiji_total',0)),(row.before.taiji_total||0)+1);
  }else if(id==='star'){
   await page.waitForFunction(()=>__star.X&&__star.night);const name=await page.evaluate(()=>__star.nextXiu()),pts=await page.evaluate(n=>__star.S[n].pts,name);for(const [x,y] of pts)await tapWorld(id,x,y);await page.locator('#result').waitFor({state:'visible'});row.name=name;assert(await page.evaluate(n=>Dao.lit().includes(n),name));
  }else if(id==='sweep'){
   await page.waitForFunction(()=>__sweep.leaves.every(l=>!l.falling));for(let n=0;n<80;n++){
    const s=await page.evaluate(()=>{const l=__sweep.leaves.find(l=>!l.got&&!l.falling);return {done:__sweep.done,pile:__sweep.pile,leaf:l?{x:l.x,y:l.y}:null}});if(s.done||!s.leaf)break;
    const dx=s.pile.x-s.leaf.x,dy=s.pile.y-s.leaf.y,d=Math.hypot(dx,dy)||1,a=await point(id,Math.max(105,Math.min(325,s.leaf.x-dx/d*16)),Math.max(375,Math.min(525,s.leaf.y-dy/d*16))),b=await point(id,s.pile.x,s.pile.y);
    await page.mouse.move(a.x,a.y);await page.mouse.down();for(let j=1;j<=10;j++){await page.mouse.move(a.x+(b.x-a.x)*j/10,a.y+(b.y-a.y)*j/10);await page.waitForTimeout(30)}await page.waitForTimeout(120);await page.mouse.up();await page.waitForTimeout(220);
   }await page.locator('#result').waitFor({state:'visible'});row.collected=await page.evaluate(()=>__sweep.got);assert.equal(row.collected,16);assert.equal(await page.evaluate(()=>Store.get('sweep_clean',0)),(row.before.sweep_clean||0)+1);row.quote=await page.locator('#resGot').innerText();assert.match(row.quote,/寄语：「/);
  }else if(id==='fishing'){
   row.attempts=[];for(let attempt=0;attempt<2;attempt++){
    if(await page.locator('#result').isVisible())await click('#resClose');await btn('cast');await page.waitForFunction(()=>__fishing.state==='bite');await btn('hook');let holding=false;const began=Date.now();
    while(Date.now()-began<35000){const s=await page.evaluate(()=>({state:__fishing.state,z:__fishing.zone,f:__fishing.fishPos,progress:__fishing.progress}));if(s.state!=='reel'){row.attempts.push({state:s.state,durationMs:Date.now()-began,progress:s.progress});break}
     const want=s.z.y+s.z.h/2+s.z.v*.2<s.f.y+s.f.v*.2;if(want!==holding){if(want)await page.keyboard.down('Space');else await page.keyboard.up('Space');holding=want}await page.waitForTimeout(45);
    }await page.keyboard.up('Space');if(await page.evaluate(()=>__fishing.state==='done'))break;
   }await page.locator('#result').waitFor({state:'visible'});row.catch=await page.evaluate(()=>__fishing.lastCatch);assert(row.catch,'本代表样本需实际钓到一条鱼');assert.equal(await page.evaluate(k=>Store.get('fishbook',{})[k]?.n,row.catch.id),1);
  }
  await shot(id);row.saved=await snapshot();await exit();row.returned=true;await start(id);row.reentered=true;assert.deepEqual(await snapshot(),row.saved,'重入不得丢失已保存结果');await exit();row.ok=true;console.log(id,'PASS');
 }
 const saved=await snapshot();await login(false);assert.deepEqual(await snapshot(),saved,'刷新续玩保留本次全部活动记录');R.reloadPreserved=true;assert.deepEqual(R.errors,[]);assert.deepEqual(R.console,[]);R.ok=true;
}catch(e){R.error=String(e.stack||e);if(page)try{R.failureState=await page.evaluate(()=>({mg:Game.mg,taiji:window.__taiji?{i:__taiji.i,state:__taiji.state,cur:__taiji.cur,log:__taiji.log}:null}));await page.screenshot({path:path.join(out,stamp+'-activities-failure.png')})}catch(_){}
}finally{if(browser)await browser.close();fs.writeFileSync(file,JSON.stringify(R,null,2));console.log(JSON.stringify({report:file,ok:R.ok,error:R.error}));if(!R.ok)process.exitCode=1}})();
