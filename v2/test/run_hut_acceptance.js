// 小屋验收：顺序执行三个尺寸；不启动服务器。仅供测试存档，严禁指向生产地址。
// node v2/test/run_hut_acceptance.js [http://localhost:18940/]
// 记录测试前置：鱼图鉴一条、薄荷茶一份；赠礼路径直接调用领域接口以验证库存保护。
const fs=require('fs');
const path=require('path');
const assert=require('assert').strict;
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test'),__dirname]}));
const base=new URL(process.argv[2]||'http://localhost:18940/');
if(!['localhost','127.0.0.1','[::1]'].includes(base.hostname))throw Error('本脚本重置测试存档，仅允许本机地址');
const out=path.resolve(__dirname,'../../shots');fs.mkdirSync(out,{recursive:true});
const prefix=(process.env.PREFIX||'hut-acceptance-')+Date.now()+'-';
const reportPath=path.join(out,prefix+'report.json');
const allVps=[['desktop',1280,800,false],['mobile',390,844,true],['short',375,667,true]],vps=process.env.VIEW?allVps.filter(v=>v[0]===process.env.VIEW):allVps;
assert(vps.length,'未知 VIEW');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const report={started:new Date().toISOString(),base:base.href,fixture:'测试前置：fishbook.jil.n=1，inv.goods.tea_mint=1；未声称真实完成钓鱼/制茶',views:{}};
let browser;
async function main(){
 browser=await chromium.launch();
 for(const [name,width,height,mobile] of vps){
  const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});
  const page=await context.newPage(), errors=[], R=report.views[name]={screenshots:{},errors};
  page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
  page.on('pageerror',e=>errors.push('pageerror: '+e.message));
  context.setDefaultTimeout(15000);
  const cdp=mobile?await context.newCDPSession(page):null;
  const shot=async key=>{const file=path.join(out,prefix+name+'-'+key+'.png');await page.screenshot({path:file});R.screenshots[key]=file};
  const click=async selector=>{const el=page.locator(selector).first();await el.waitFor({state:'visible'});
   // #act 持续缩放，Playwright 等待稳定位置会一直超时；验证中心未被遮挡后真实点击。
   if(selector==='#act'){const b=await el.boundingBox(),p={x:b.x+b.width/2,y:b.y+b.height/2};
    assert(await page.evaluate(({x,y})=>{const a=document.querySelector('#act'),hit=document.elementFromPoint(x,y);return !!a&&!!hit&&(hit===a||a.contains(hit))},p),'互动按钮被遮挡');
    if(mobile)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);return}
   if(mobile)await el.tap();else await el.click();if(selector==='#btnMap'){await page.locator('#mapCv').waitFor({state:'visible',timeout:30000});await page.waitForFunction(()=>!!document.getElementById('mapLockHut').textContent.trim())}};
  const button=id=>click('#mgBtnRow button[data-id="'+id+'"]');
  const stored=()=>page.evaluate(()=>Store.get('hut_layout',null));
  const point=async(x,y)=>page.evaluate(([x,y])=>{const sc=Game.game.scene.getScene('Hut'),cam=sc.cameras.main,r=Game.game.canvas.getBoundingClientRect();return {x:r.left+(x-cam.worldView.x)*cam.zoom*r.width/cam.width,y:r.top+(y-cam.worldView.y)*cam.zoom*r.height/cam.height}},[25+x*18,113+y*18]);
  const ensureCanvas=async p=>assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)===Game.game.canvas,p),true,'格子被其他界面遮挡');
  const tapCell=async(x,y)=>{const p=await point(x,y);await ensureCanvas(p);if(mobile)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);await delay(120)};
  const dragCell=async(x1,y1,x2,y2)=>{const a=await point(x1,y1),b=await point(x2,y2);await ensureCanvas(a);await ensureCanvas(b);
   if(mobile){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a.x,y:a.y,id:1}]});for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+(b.x-a.x)*i/8,y:a.y+(b.y-a.y)*i/8,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
   else{await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:8});await page.mouse.up()}await delay(150)};
  const login=async(days,reset)=>{const u=new URL(base);u.search='?dev&'+(reset?'reset&':'')+'days='+days+'&date=2026-11-12&hour=10';await page.goto(u.href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted===true);
   await page.fill('#nick','小屋验收');await click('#enter');
   if(await page.locator('#lookPicker').isVisible()){if(await page.locator('#lookSkip').isVisible())await click('#lookSkip');else{await click('[data-look-id="m_short"]');await click('#lookConfirm')}}
   await page.waitForFunction(()=>window.__world&&window.__world.hero&&Game.started);if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');await delay(300)};
  const enterHut=async()=>{await page.evaluate(()=>Game.startMinigame('hut'));await page.waitForFunction(()=>window.__hut&&Game.mg==='hut');await delay(200)};
  const findItem=async id=>{for(let i=0;i<10;i++){const l=page.locator('#mgBtnRow button[data-id="item:'+id+'"]');if(await l.isVisible())return;const next=page.locator('#mgBtnRow button[data-id="next"]');if(!await next.isVisible())break;await button('next')}throw Error('摆件按钮不可见：'+id)};
  try{
   await login(2,true);
   await click('#btnMap');assert.match(await page.locator('#mapLockHut').innerText(),/再登录\s*1\s*天/);await click('#mapLockHut');assert.match(await page.locator('#mapSelection').innerText(),/再登录\s*1\s*天/);assert.equal(await page.locator('#mapSelection [data-place-go]').count(),0);await shot('day2-map');await click('#map .x');
   // 搬到入口附近仅为测试前置；进入动作仍真实点击。
   await page.evaluate(()=>__world.scene.restart({map:'home',spawn:{x:240,y:665,face:'up'}}));await page.waitForFunction(()=>__world&&__world.mapId==='home'&&__world.hero);await page.waitForFunction(()=>__world.hot&&__world.hot.id==='hut');
   // 保存真实交互及提示顺序，区分未命中与旧区域提示覆盖。
   await page.evaluate(()=>{window.__hutTrace=[];const originalToast=Game.ui.toast,originalAct=Game.ui.act;Game.ui.toast=function(...args){window.__hutTrace.push({event:'toast',text:args[0],at:performance.now()});return originalToast.apply(this,args)};Game.ui.act=function(...args){window.__hutTrace.push({event:'act',hot:window.__world?.hot?.id,at:performance.now()});return originalAct.apply(this,args)}});
   await click('#act');await delay(150);assert.match(await page.locator('#toast').innerText(),/再登录\s*1\s*天/);assert.equal(await page.evaluate(()=>Game.mg),null);await shot('day2-world');
   // 独立场景防绕过：模拟错误调用者跳过上层校验。
   await page.evaluate(()=>{Game.mg='hut';Game.game.scene.sleep('World');Game.game.scene.run('Hut')});await delay(250);R.gateState=await page.evaluate(()=>({active:Game.game.scene.isActive('Hut'),status:Game.game.scene.getScene('Hut').sys.settings.status,mg:Game.mg,worldActive:Game.game.scene.isActive('World'),worldSleeping:Game.game.scene.isSleeping('World')}));assert.equal(R.gateState.active,false);assert.equal(R.gateState.mg,null);
   await login(3,true);
   await page.evaluate(()=>{Store.set('fishbook',{jil:{n:1,max:24}});Store.set('inv',{herbs:{},goods:{tea_mint:1}})});
   await enterHut();assert.equal(await page.locator('#mgBtnRow button[data-id="skip"]').isVisible(),true);await shot('day3-intro');await button('skip');assert.equal(await page.evaluate(()=>Store.get('hut_seen',false)),true);
   await findItem('fish');await button('item:fish');await tapCell(2,3);assert.deepEqual((await stored()).placements.fish,{x:2,y:3});await shot('placed');
   await dragCell(2,3,5,4);assert.deepEqual((await stored()).placements.fish,{x:5,y:4});await shot('moved');
   await tapCell(5,4);await button('remove');assert.equal((await stored()).placements.fish,undefined);
   await findItem('fish');await button('item:fish');await tapCell(3,4);await click('#mgExit');
   await enterHut();assert.equal(await page.locator('#mgBtnRow button[data-id="skip"]').count(),0,'仪式不应重复');assert.deepEqual((await stored()).placements.fish,{x:3,y:4});await click('#mgExit');
   await login(3,false);assert.deepEqual((await stored()).placements.fish,{x:3,y:4});
   await click('#btnBag');await click('#lookOpen');await click('[data-look-id="f_long"]');await click('#lookConfirm');assert.equal(await page.evaluate(()=>Look.current().id),'f_long');assert.deepEqual((await stored()).placements.fish,{x:3,y:4});await click('#bag .x');
   await enterHut();assert.deepEqual((await stored()).placements.fish,{x:3,y:4});await findItem('tea_mint');await button('item:tea_mint');await tapCell(7,4);await shot('tea-reserved');
   assert.equal(await page.evaluate(()=>Hut.reservedGoods('tea_mint')),1);
   const blocked=await page.evaluate(()=>{const before=Dao.count('goods','tea_mint'),candidate=Dao.giftFor('zhiliao');let result;try{result=Dao.give('zhiliao','tea_mint')}catch(e){result={error:e.message}}return {before,after:Dao.count('goods','tea_mint'),candidate,result,book:Dao.gifts()}});
   assert.equal(blocked.candidate,null);assert.equal(!!(blocked.result&&blocked.result.error),false,'赠送保护不得通过异常来阻止');assert.ok(!blocked.result||blocked.result.ok===false,'赠送被拒绝时应明确返回失败');assert.equal(blocked.after,blocked.before);assert.equal(blocked.book['zhiliao:tea_mint'],undefined);R.giftBlocked=blocked;
   await tapCell(7,4);await button('remove');assert.equal(await page.evaluate(()=>Hut.reservedGoods('tea_mint')),0);
   const given=await page.evaluate(()=>{const candidate=Dao.giftFor('zhiliao'),before=Dao.count('goods','tea_mint');const result=candidate&&Dao.give('zhiliao',candidate);return{candidate,before,after:Dao.count('goods','tea_mint'),result}});
   assert.equal(given.candidate,'tea_mint');assert.equal(given.after,given.before-1);R.giftAfterReturn=given;
   // 模拟浏览器拒绝写布局，必须保留之前布局、显示失败，不能产生预留。
   await page.evaluate(()=>{Store.set('inv',{herbs:{},goods:{tea_mint:1}});window.__hutTestSet=Store.set;Store.set=function(k,v){return k==='hut_layout'?false:window.__hutTestSet.call(this,k,v)};__hut.refresh()});
   const beforeFail=await stored();await findItem('tea_mint');await button('item:tea_mint');await tapCell(7,4);assert.deepEqual(await stored(),beforeFail);assert.equal(await page.evaluate(()=>Hut.reservedGoods('tea_mint')),0);assert.match(await page.locator('#toast').innerText(),/保存.*(失败|没有成功)|未能保存/);await shot('storage-failure');await page.evaluate(()=>{Store.set=window.__hutTestSet;delete window.__hutTestSet});
   assert.deepEqual(errors,[],'console/pageerror 必须为 0');R.ok=true;
  }catch(e){R.ok=false;R.error=e.stack||String(e);try{R.trace=await page.evaluate(()=>window.__hutTrace||[]);await shot('failure')}catch(_){};console.error(name,R.error)}
  finally{await context.close()}
  if(!R.ok)break;
 }
 report.ok=vps.every(([name])=>report.views[name]?.ok);fs.writeFileSync(reportPath,JSON.stringify(report,null,2));console.log(JSON.stringify({ok:report.ok,report:reportPath},null,2));if(!report.ok)process.exitCode=1;
}
main().catch(e=>{report.ok=false;report.error=e.stack||String(e);fs.writeFileSync(reportPath,JSON.stringify(report,null,2));console.error(e);process.exitCode=1}).finally(async()=>{if(browser)await browser.close()});
