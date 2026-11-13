// 生产专用派生：仅允许指定 v2 生产地址；不得与其他浏览器验收并行。
// 五项完整玩法回归：场景入口使用测试前置，其余均为真实鼠标、触摸或按键。
// 顺序执行三个尺寸；截图与 JSON 报告写入 shots/。
const path = require('path');
const fs = require('fs');
const assert = require('assert/strict');
const {chromium} = require(require.resolve('playwright', {paths: [path.join(__dirname, '../../test')]}));
const target = new URL(process.argv[2] || 'https://yunqi-shanzhong-v2.vercel.app/');
if(target.origin!=='https://yunqi-shanzhong-v2.vercel.app'||target.pathname!=='/'||target.search||target.hash||target.username||target.password)throw Error('仅允许指定 v2 生产域名的 HTTPS 根地址');
const base = target.href;
const out = path.join(__dirname, '../../shots');
const prefix = 'live-gameplay-complete-' + Date.now() + '-';
const reportPath = path.join(out, prefix + 'report.json');
fs.mkdirSync(out, {recursive: true});
console.log('REPORT', reportPath);

(async () => {
 const browser = await chromium.launch();
 const report = {base, ok: false, namespace:'yq2t_', fixture:'各小游戏通过 Game.startMinigame 场景前置进入；丹房库存预置薄荷两份。其余操作为真实鼠标、触摸或按键，钟亭在所有尺寸使用真实鼠标按压。禅堂只自然静坐至少两秒，不声称验证完整一分钟。所有登录带 days 参数、每尺寸新上下文，正式存档键必须保持为空。', cases: {}};
 let page, context, activeName;
 try {
  for (const [name, width, height] of [['desktop',1280,800],['mobile375',375,667],['landscape1024',1024,572]]) {
   activeName = name;
   const mobile = width < 500;
   context = await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
   context.setDefaultTimeout(30000);
   page = await context.newPage();
   const result = report.cases[name] = {ok:false, errors:[], screenshots:{}};
   page.on('console', message => {if(message.type()==='error') result.errors.push(message.text())});
   page.on('pageerror', error => result.errors.push(String(error)));
   const tap = async selector => {const target=page.locator(selector).first();if(mobile)await target.tap();else await target.click()};
   const shot = async label => {const file=path.join(out,prefix+name+'-'+label+'.png');await page.screenshot({path:file});result.screenshots[label]=file};
   const start = async (id, globalName) => {
    assert.equal(await page.evaluate(()=>Store.NS),'yq2t_','仅允许隔离测试存档');
    await page.evaluate(id => Game.startMinigame(id), id);
    await page.waitForFunction(([id, globalName]) => Game.mg===id && window[globalName], [id,globalName]);
   };
   const finish = async () => {
    if(await page.locator('#result').isVisible()) await tap('#resClose');
    await tap('#mgExit');
    await page.waitForFunction(() => !Game.mg);
   };
   const btn = id => tap('#mgBtnRow button[data-id="'+id+'"]');
   const tapWorld = async (scene,x,y) => {
    const pos=await page.evaluate(([scene,x,y])=>{const c=Game.game.scene.getScene(scene).cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();return{x:r.left+(x-c.worldView.x)*c.zoom,y:r.top+(y-c.worldView.y)*c.zoom}},[scene,x,y]);
    if(mobile)await page.touchscreen.tap(pos.x,pos.y);else await page.mouse.click(pos.x,pos.y);
   };
   await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10', {waitUntil:'domcontentloaded'});
   await page.waitForFunction(() => window.__booted);
   await page.locator('#nick').fill('山中客');
   await tap('#enter');
   if(await page.locator('#lookPicker').isVisible()){
    await tap('[data-look-id="m_short"]');await tap('#lookConfirm');
   }
   await page.waitForFunction(() => window.__world&&__world.hero);
   if(await page.locator('#tripSkip').isVisible())await tap('#tripSkip');
   if(await page.locator('#coachOk').isVisible())await tap('#coachOk');
   assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');
   assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[],'不得创建正式存档键');

   // 钟亭：按住画布至金色区域后松开，连续三次。
   await start('bell','__bell');
   const canvas=await page.locator('#game canvas').boundingBox();
   for(let i=0;i<3;i++){
    await page.waitForFunction(() => __bell.state==='idle');
    await page.mouse.move(canvas.x+canvas.width/2,canvas.y+canvas.height*.55);
    await page.mouse.down();
    await page.waitForFunction(() => __bell.state==='charge'&&__bell.power>=.73, null, {timeout:5000,polling:'raf'});
    await page.mouse.up();
    await page.waitForFunction(count => __bell.strikes.length===count, i+1);
   }
   await page.locator('#result').waitFor({state:'visible'});
   result.bell=await page.evaluate(()=>({strikes:__bell.strikes,total:Store.get('bell_total',0),why:document.getElementById('resWhy').innerText}));
   assert.equal(result.bell.strikes.length,3);assert.equal(result.bell.total,3);assert.match(result.bell.why,/三声/);
   await shot('bell');await finish();

   // 禅堂：坐下并自然计时至少两秒，起身后校验累计时长。
   await start('zen','__zen');
   await page.waitForFunction(() => __zen.man && __zen.state==='ready');
   await btn('sit');await page.waitForFunction(() => __zen.state==='sitting'&&__zen.elapsed>=2);
   await btn('rise');await page.locator('#result').waitFor({state:'visible'});
   result.zen=await page.evaluate(()=>({elapsed:__zen.lastSession,total:Sit.total(),why:document.getElementById('resWhy').innerText}));
   assert(result.zen.elapsed>=2);assert(result.zen.total>=2);assert.match(result.zen.why,/坐/);
   await shot('zen');await finish();

   // 晨练：记录读取方向、可信指针到达和每拍结果；不修改场景、节拍或时钟。
   await start('taiji','__taiji');await page.waitForFunction(()=>__taiji.state==='ready');
   result.taijiTiming={method:mobile?'touchscreen.tap':'mouse.click',attempts:[],
    limitation:'按钮坐标预先测量；测试读取内部方向并直接进入场景。逐帧监听和跨进程操作会影响时序，不代表自然试玩或真实手机。'};
   await page.evaluate(()=>{
    const d=window.__gameplayTaijiDiagnostic={timeOrigin:performance.timeOrigin,transitions:[],pointers:[]};
    d.snapshot=()=>{const s=window.__taiji,c=s&&s.cur;return {perf:performance.now(),epoch:Date.now(),sceneNow:s&&s.time.now,state:s&&s.state,
     i:s&&s.i,direction:c&&c.d,done:c&&c.done,beatT0Scene:c&&c.t0,elapsedScene:c?s.time.now-c.t0:null,log:s?[...s.log]:null,ok:s&&s.ok}};
    let last='';const sample=()=>{const s=window.__taiji;if(!s||Game.mg!=='taiji')return;const c=s.cur,key=[s.state,s.i,c&&c.d,c&&c.done,s.log.length].join('|');
     if(key!==last){d.transitions.push(d.snapshot());last=key}if(s.state!=='done')requestAnimationFrame(sample)};requestAnimationFrame(sample);
    document.addEventListener('pointerdown',event=>{if(!window.Game||Game.mg!=='taiji')return;
     const b=event.target&&event.target.closest&&event.target.closest('.taiji-pad button');if(!b)return;
     const p={trusted:event.isTrusted,pointerType:event.pointerType,targetDirection:b.dataset.d,clientX:event.clientX,clientY:event.clientY,beforeHandler:d.snapshot()};
     d.pointers.push(p);setTimeout(()=>{p.afterHandler=d.snapshot()},0)},true);
   });
   await btn('go');
   const boxes=await page.evaluate(()=>Object.fromEntries(['up','right','down','left'].map(direction=>{
    const b=document.querySelector('.taiji-pad button[data-d="'+direction+'"]'),r=b&&b.getBoundingClientRect();
    return [direction,r?{x:r.x,y:r.y,width:r.width,height:r.height}:null]})));
   result.taijiTiming.boxes=boxes;
   try{
    for(const direction of ['up','right','down','left'])assert(boxes[direction]&&boxes[direction].width>0&&boxes[direction].height>0,`方向按钮 ${direction} 不可见`);
    for(let i=0;i<8;i++){
     const attempt={beat:i+1};result.taijiTiming.attempts.push(attempt);
     await page.waitForFunction(i=>__taiji.state==='play'&&__taiji.i===i&&__taiji.cur&&!__taiji.cur.done,i,{timeout:6000});
     attempt.selection=await page.evaluate(()=>window.__gameplayTaijiDiagnostic.snapshot());
     assert(attempt.selection.state==='play'&&attempt.selection.i===i&&!attempt.selection.done,`第 ${i+1} 拍读取时已切换`);
     const box=boxes[attempt.selection.direction];assert(box,`第 ${i+1} 拍方向无坐标`);
     attempt.point={x:box.x+box.width/2,y:box.y+box.height/2};attempt.nodeBeforeInput=Date.now();
     if(mobile)await page.touchscreen.tap(attempt.point.x,attempt.point.y);else await page.mouse.click(attempt.point.x,attempt.point.y);
     attempt.nodeAfterInput=Date.now();
     attempt.pointer=await page.evaluate(i=>window.__gameplayTaijiDiagnostic.pointers[i]||null,i);
     assert(attempt.pointer&&attempt.pointer.trusted&&attempt.pointer.pointerType===(mobile?'touch':'mouse'),`第 ${i+1} 拍缺少可信方向输入`);
     assert(attempt.pointer.beforeHandler.state==='play'&&attempt.pointer.beforeHandler.i===i&&!attempt.pointer.beforeHandler.done&&
      attempt.pointer.targetDirection===attempt.selection.direction,`第 ${i+1} 拍输入到达时已跨拍或目标改变`);
     await page.waitForFunction(i=>__taiji.log.length>i,i);
     attempt.after=await page.evaluate(()=>window.__gameplayTaijiDiagnostic.snapshot());
     attempt.result=await page.evaluate(i=>__taiji.log[i],i);
     assert.equal(attempt.result,1,`第 ${i+1} 拍必须跟上`);
    }
    await page.waitForFunction(()=>__taiji.state==='done',null,{timeout:6000});await page.locator('#result').waitFor({state:'visible'});
    result.taiji=await page.evaluate(()=>({ok:__taiji.ok,log:__taiji.log,total:Store.get('taiji_total',0),why:document.getElementById('resWhy').innerText}));
    assert.equal(result.taiji.ok,8);assert.deepEqual(result.taiji.log,Array(8).fill(1));assert.equal(result.taiji.total,1);
   }finally{
    result.taijiTiming.diagnostic=await page.evaluate(()=>{const d=window.__gameplayTaijiDiagnostic;return d?{timeOrigin:d.timeOrigin,transitions:d.transitions,pointers:d.pointers,final:d.snapshot(),win:__taiji.WIN,beat:__taiji.BEAT}:null}).catch(()=>null);
   }
   await shot('taiji');await finish();

   // 丹房：准备两份薄荷作为库存前置，实际选配方并点炉子六次。
   await page.evaluate(()=>{if(Store.NS!=='yq2t_')throw Error('unsafe namespace');if(!Store.set('inv',{herbs:{mint:2},goods:{}}))throw Error('库存前置写入失败')});
   await start('dan','__dan');await page.waitForFunction(()=>__dan.state==='pick');
   await tap('#mgPick .pk[data-k="tea_mint"]');await btn('make');await page.waitForFunction(()=>__dan.state==='work');
   for(let i=0;i<6;i++){await tapWorld('Dan',160,190);await page.waitForFunction(n=>__dan.n>=n,i+1)}
   await page.locator('#result').waitFor({state:'visible'});
   result.dan=await page.evaluate(()=>({goods:Dao.inv().goods,herbs:Dao.inv().herbs,total:Store.get('dan_total',0),why:document.getElementById('resWhy').innerText}));
   assert.equal(result.dan.goods.tea_mint,1);assert.equal(result.dan.herbs.mint||0,0);assert.equal(result.dan.total,1);
   await shot('dan');await finish();

   // 琴亭：按纸上顺序逐字点选，实际完成一整句。
   await start('qin','__qin');await page.waitForFunction(()=>__qin.line&&__qin.tiles);
   const characters=await page.evaluate(()=>[...__qin.line.text]);
   for(const ch of characters){
    const index=await page.evaluate(ch=>__qin.tiles.findIndex((tile,i)=>tile.c===ch&&!document.querySelector('.tile[data-n="'+i+'"]').disabled),ch);
    assert(index>=0,'应能找到下一个字');await tap('.tile[data-n="'+index+'"]');
   }
   await page.locator('#result').waitFor({state:'visible'});
   result.qin=await page.evaluate(()=>({line:__qin.lastDone,total:Store.get('qin_copied',0),why:document.getElementById('resWhy').innerText}));
   assert.equal(result.qin.line,characters.join(''));assert.equal(result.qin.total,1);assert.match(result.qin.why,/抄成/);
   await shot('qin');await finish();
   assert.deepEqual(result.errors,[],'console 和 pageerror 应为空');
   assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');
   assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[],'不得创建正式存档键');result.ok=true;
   await context.close();context=null;page=null;
  }
  report.ok=true;
 } catch(error) {
  report.error=String(error && error.stack || error);
  if(page){const file=path.join(out,prefix+activeName+'-failure.png');await page.screenshot({path:file}).catch(()=>{});report.failureScreenshot=file}
  process.exitCode=1;
 } finally {
  fs.writeFileSync(reportPath,JSON.stringify(report,null,2));
  if(context)await context.close();await browser.close();
  console.log(JSON.stringify({ok:report.ok,cases:Object.fromEntries(Object.entries(report.cases).map(([k,v])=>[k,{ok:v.ok,errors:v.errors}])),error:report.error},null,2));
 }
})();
