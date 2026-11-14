// 私人田三尺寸验收，串行运行：node v2/test/run_field_acceptance.js [baseURL]
// 所有页面均带 dev 与 days，仅使用 yq2t_ 测试命名空间；浏览器上下文相互隔离。
// 种子、六格、结果卡和浇水通过真实鼠标或触摸操作；世界重启仅用于设置接近入口的测试出生点。
const path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots');
const prefix=(process.env.PREFIX||'field-acceptance-')+Date.now()+'-';fs.mkdirSync(out,{recursive:true});
const reportPath=path.join(out,prefix+'report.json');console.log('REPORT',reportPath);
const allViews=[['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]],views=process.env.VIEW?allViews.filter(v=>v[0]===process.env.VIEW):allViews;
assert(views.length,'未知 VIEW');
const url=(days,date,reset=false)=>{const u=new URL(base);u.search='';if(reset)u.searchParams.set('reset','');u.searchParams.set('dev','');u.searchParams.set('days',String(days));u.searchParams.set('date',date);u.searchParams.set('hour','10');return u.href};
(async()=>{const browser=await chromium.launch(),report={ok:false,base,namespace:'yq2t_',cases:{}};let context,page,name;
 try{
  for(const [size,width,height] of views){
   name=size;const mobile=width<500,errors=[],shots={};report.cases[name]={ok:false,errors,shots};
   context=await browser.newContext({viewport:{width,height},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile});page=await context.newPage();page.setDefaultTimeout(20000);
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
   const click=async sel=>{const el=page.locator(sel).first();await el.waitFor({state:'visible'});if(mobile)await el.tap();else await el.click();if(sel==='#btnMap'){await page.locator('#mapCv').waitFor({state:'visible',timeout:30000});await page.waitForFunction(()=>!!document.getElementById('mapLockField').textContent.trim())}};
   const shot=async label=>{const p=path.join(out,prefix+size+'-'+label+'.png');await page.screenshot({path:p});shots[label]=p};
   const state=()=>page.evaluate(()=>({ns:Store.NS,plots:Store.get('plots',null),field:Store.get('field_plots',null),inv:Store.get('inv',null),seen:Store.get('field_seen',false),production:Object.keys(localStorage).filter(k=>k.startsWith('yq2_')).sort()}));
   const login=async(days,date,reset=false)=>{
    await page.goto(url(days,date,reset),{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted,{timeout:25000});
    await page.locator('#nick').fill('山中客');await click('#enter');
    if(await page.locator('#lookPicker').isVisible()){
     if(await page.locator('#lookSkip').isVisible())await click('#lookSkip');else{await click('[data-look-id="m_short"]');await click('#lookConfirm')}
    }
    await page.waitForFunction(()=>window.__world&&window.__world.hero,{timeout:25000});
    if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
    assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');
   };
   const fieldViaMap=async()=>{
    await page.evaluate(()=>{Store.set('visited',['outer','court']);Game.game.scene.getScene('World').scene.restart({map:'court',spawn:{x:240,y:510,face:'up'}})});
    await page.waitForFunction(()=>window.__world&&__world.mapId==='court'&&__world.hero);await page.waitForTimeout(600);
    await click('#btnMap');await click('#mapLockField');await click('#mapSelection [data-place-go]');
    await page.waitForFunction(()=>Game.mg==='field'&&!!window.__field,null,{timeout:90000});
   };
   const tapBed=async index=>{
    const p=await page.evaluate(i=>{const sc=Game.game.scene.getScene('Field'),b=Field.beds[i],cam=sc.cameras.main,r=Game.game.canvas.getBoundingClientRect();
     return{x:r.left+(((b[0]+b[2])/2-cam.worldView.x)*cam.zoom)*r.width/sc.scale.width,y:r.top+(((b[1]+b[3])/2-cam.worldView.y)*cam.zoom)*r.height/sc.scale.height}},index);
    assert.ok(p.x>0&&p.x<width&&p.y>0&&p.y<height,`第 ${index+1} 格不在屏幕内: ${JSON.stringify(p)}`);
    if(mobile)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);
   };
   const closeResult=async()=>{await page.locator('#result').waitFor({state:'visible'});await click('#resClose');await page.locator('#result').waitFor({state:'hidden'})};
   await login(6,'2026-11-12',true);let snap=await state();assert.deepEqual(snap.production,[]);
   await click('#btnMap');assert.match(await page.locator('#mapLockField').innerText(),/再登录\s*1\s*天/);
   await click('#mapLockField');assert.match(await page.locator('#mapSelection').innerText(),/再登录\s*1\s*天/);assert.equal(await page.locator('#mapSelection [data-place-go]').count(),0);await shot('locked');await click('#map .x');
   await page.evaluate(()=>Game.startMinigame('field'));assert.equal(await page.evaluate(()=>Game.mg),null);
   // 模拟内部调用绕过上层入口校验；使用真实 Phaser 场景生命周期验证关闭和世界恢复。
   report.cases[name].gateStart=await page.evaluate(()=>{const scenes=Game.game.scene;Game.mg='field';scenes.sleep('World');scenes.run('Field');return {status:scenes.getScene('Field').sys.settings.status,active:scenes.isActive('Field'),mg:Game.mg}});
   assert.equal(report.cases[name].gateStart.active,true);assert.equal(report.cases[name].gateStart.mg,'field');
   await page.waitForFunction(()=>Game.mg===null&&!Game.game.scene.isActive('Field')&&Game.game.scene.isActive('World'));
   report.cases[name].gateEnd=await page.evaluate(()=>{const scenes=Game.game.scene;return {status:scenes.getScene('Field').sys.settings.status,active:scenes.isActive('Field'),mg:Game.mg,worldActive:scenes.isActive('World'),worldSleeping:scenes.isSleeping('World'),fieldUI:!!window.__field}});
   assert.equal(report.cases[name].gateEnd.active,false);assert.equal(report.cases[name].gateEnd.mg,null);assert.equal(report.cases[name].gateEnd.worldActive,true);assert.equal(report.cases[name].gateEnd.worldSleeping,false);assert.equal(report.cases[name].gateEnd.fieldUI,false);
   await login(7,'2026-11-12');
   await page.evaluate(()=>{if(Store.NS!=='yq2t_')throw Error('unsafe namespace');if(!Store.set('plots',[{herb:'ju',date:'2026-11-11',water:false},null,null])||!Store.set('inv',{herbs:{mint:3},goods:{tea_mint:1}}))throw Error('test fixture write failed')});
   const before=await state();await fieldViaMap();
   assert.equal(await page.locator('#mgBtnRow [data-id="skip"]').isVisible(),true);await shot('ceremony');await click('#mgBtnRow [data-id="skip"]');
   assert.equal((await state()).seen,true);await click('#mgBtnRow [data-id="seed:mint"]');
   for(let i=0;i<6;i++){
    await tapBed(i);await page.locator('#result').waitFor({state:'visible'});assert.match(await page.locator('#resWhy').innerText(),/种下了薄荷/);
    if(i===0)await shot('plant-result');await closeResult();
    snap=await state();assert.equal(snap.field[i].herb,'mint');assert.equal(snap.field[i].date,'2026-11-12');assert.equal(snap.field[i].water,false);
   }
   snap=await state();assert.deepEqual(snap.plots,before.plots);assert.deepEqual(snap.inv,before.inv);assert.equal(snap.field.filter(Boolean).length,6);
   await click('#mgBtnRow [data-id="water"]');snap=await state();assert.equal(snap.field.every(p=>p.water),true);assert.deepEqual(snap.plots,before.plots);assert.deepEqual(snap.inv,before.inv);await shot('watered');
   await click('#mgExit');await page.waitForFunction(()=>!Game.mg);
   await login(7,'2026-11-13');snap=await state();assert.equal(snap.field.length,6);assert.equal(snap.field.every(p=>p.water),true);assert.deepEqual(snap.plots,before.plots);assert.deepEqual(snap.inv,before.inv);
   await fieldViaMap();assert.equal(await page.locator('#mgBtnRow [data-id="skip"]').count(),0);assert.equal(await page.evaluate(()=>__field.showIntro),false);await shot('next-day');
   await tapBed(0);await page.locator('#result').waitFor({state:'visible'});assert.match(await page.locator('#resWhy').innerText(),/收获了薄荷/);assert.match(await page.locator('#resGot').innerText(),/药材\s*\+2/);await shot('harvest-result');await closeResult();
   snap=await state();assert.equal(snap.field[0],null);assert.equal(snap.field.slice(1).filter(Boolean).length,5);assert.equal(snap.inv.herbs.mint,5);assert.deepEqual(snap.inv.goods,before.inv.goods);assert.deepEqual(snap.plots,before.plots);
   await tapBed(0);assert.equal(await page.locator('#result').isVisible(),false);snap=await state();assert.equal(snap.field[0],null);assert.equal(snap.inv.herbs.mint,5);
   await click('#mgExit');await page.waitForFunction(()=>!Game.mg);await login(7,'2026-11-13');
   snap=await state();assert.equal(snap.seen,true);assert.equal(snap.field[0],null);assert.equal(snap.inv.herbs.mint,5);assert.deepEqual(snap.plots,before.plots);assert.deepEqual(snap.production,[]);
   assert.deepEqual(errors,[]);report.cases[name].ok=true;await context.close();context=null;
  }
  report.ok=true;
 }catch(e){report.error=String(e&&e.stack||e);process.exitCode=1;if(page){if(report.cases[name]?.gateStart&&!report.cases[name].gateEnd)report.cases[name].gateFailure=await page.evaluate(()=>{const scenes=Game.game.scene;return {status:scenes.getScene('Field').sys.settings.status,active:scenes.isActive('Field'),mg:Game.mg,worldActive:scenes.isActive('World'),worldSleeping:scenes.isSleeping('World')}}).catch(()=>null);const p=path.join(out,prefix+name+'-failure.png');await page.screenshot({path:p}).catch(()=>{});if(report.cases[name])report.cases[name].shots.failure=p}}
 finally{fs.writeFileSync(reportPath,JSON.stringify(report,null,2));if(context)await context.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
