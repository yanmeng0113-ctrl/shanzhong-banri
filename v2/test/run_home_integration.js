// 串行浏览器专项：地图锁与导航、世界入口和场景守卫。角色出生点仅为隔离导航测试。
const path = require('path'), fs = require('fs'), assert = require('assert/strict');
const {chromium} = require(require.resolve('playwright', {paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/', out=path.join(__dirname,'../../shots');
const baseUrl=new URL(base);if(baseUrl.protocol!=='http:'||!['localhost','127.0.0.1','[::1]'].includes(baseUrl.hostname)||baseUrl.pathname!=='/'||baseUrl.search||baseUrl.hash)throw Error('仅允许本机根路径测试服务');
const prefix='home-integration-'+Date.now()+'-';fs.mkdirSync(out,{recursive:true});
const allViews=[['desktop',1280,800],['mobile390',390,844],['mobile375',375,667],['wide1024',1024,572]],views=process.env.VIEW?allViews.filter(v=>v[0]===process.env.VIEW):allViews,allDays=[1,2,3,6,7],dayList=process.env.DAYS?process.env.DAYS.split(',').map(Number):allDays;
assert(views.length&&dayList.length&&dayList.every(n=>allDays.includes(n)),'VIEW 或 DAYS 不在测试矩阵中');
const reportPath=path.join(out,prefix+'report.json');console.log('REPORT',reportPath);
(async()=>{const browser=await chromium.launch(),report={ok:false,fixture:'隔离存档：预置旧小屋/田/库存与正式存档哨兵；从小院测试起点实际寻路进入家园。移动视口为模拟触摸。',cases:{}};let context,page,name;
 try{for(const [size,width,height] of views){
  for(const days of dayList){name=size+'-days'+days;const mobile=width<500,errors=[],walk=[];report.cases[name]={ok:false,errors,walk};
   context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});page=await context.newPage();
   await page.addInitScript(()=>{const seed={hut_layout:{v:1,placements:{fish:{x:2,y:3}}},hut_seen:true,field_plots:[{herb:'mint',date:'2026-11-12',water:true},null,null,null,null,null],field_seen:true,inv:{herbs:{mint:3},goods:{tea_mint:1}},plots:[{herb:'ju',date:'2026-11-11',water:true},null,null],fishbook:{jil:{n:1,max:24}}};for(const [k,v] of Object.entries(seed))localStorage.setItem('yq2t_'+k,JSON.stringify(v));window.__homeSeedBeforeLogin=Object.fromEntries(Object.keys(seed).map(k=>[k,localStorage.getItem('yq2t_'+k)]));localStorage.setItem('yq2_hut_layout',JSON.stringify({sentinel:'formal-hut'}));localStorage.setItem('yq2_field_plots',JSON.stringify({sentinel:'formal-field'}));});
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
   const click=async s=>{if(mobile)await page.locator(s).first().tap();else await page.locator(s).first().click();if(s==='#btnMap')await page.locator('#mapCv').waitFor({state:'visible',timeout:30000})};
   await page.goto(base+'?dev&days='+days+'&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);
   await page.fill('#nick','山中客');await click('#enter');
   if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
   await page.waitForFunction(()=>window.__world&&__world.hero);
   if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
   const oldState=await page.evaluate(()=>Object.fromEntries(['hut_layout','hut_seen','field_plots','field_seen','inv','plots','fishbook'].map(k=>[k,Store.get(k,null)])));
   const seedBeforeLogin=await page.evaluate(()=>window.__homeSeedBeforeLogin),rawSeed=()=>page.evaluate(()=>Object.fromEntries(['hut_layout','hut_seen','field_plots','field_seen','inv','plots','fishbook'].map(k=>[k,localStorage.getItem('yq2t_'+k)])));
   assert.deepEqual(await rawSeed(),seedBeforeLogin,'登录不得修改旧小屋、田地、库存、药圃和鱼图鉴字段');
   const formal=await page.evaluate(()=>Object.fromEntries(['yq2_hut_layout','yq2_field_plots'].map(k=>[k,localStorage.getItem(k)])));
   await page.evaluate(()=>{Store.set('visited',['outer','court']);Game.game.scene.getScene('World').scene.restart({map:'court',spawn:{x:240,y:510,face:'up'}})});
   await page.waitForFunction(()=>__world.mapId==='court'&&__world.hero);await page.waitForTimeout(600);
   await click('#btnMap');
   for(const [id,required] of [['hut',3],['field',7]]){
    const button=id==='hut'?'#mapLockHut':'#mapLockField',text=await page.locator(button).innerText();
    if(days<required)assert.match(text,new RegExp('再登录 '+(required-days)+' 天'));else {assert.match(text,/已解锁/);assert.doesNotMatch(text,/🔒/)}
    await click(button);const selection=page.locator('#mapSelection');
    if(days<required){assert.match(await selection.innerText(),new RegExp('再登录 '+(required-days)+' 天'));assert.equal(await selection.locator('button').count(),0)}
    else assert.equal(await selection.getByRole('button',{name:'带我去'}).count(),1);
   }
   await page.screenshot({path:path.join(out,prefix+name+'-map.png')});
   // 通过地图上家园节点带路，从预置小院起点实际经过家园入口；不是直接重启到 home。
   const homePoint=await page.evaluate(()=>{const r=document.getElementById('mapCv').getBoundingClientRect(),o=Panorama.origin();return{x:r.left+o.x+440*o.s,y:r.top+o.y+775*o.s}});
   if(mobile)await page.touchscreen.tap(homePoint.x,homePoint.y);else await page.mouse.click(homePoint.x,homePoint.y);
   await page.waitForFunction(()=>Panorama.selected?.id==='home');await click('#mapSelection [data-place-go]');
   await page.waitForFunction(()=>__world.mapId==='home'&&__world.hero,null,{timeout:60000});await page.waitForTimeout(800);
   assert.deepEqual(await page.evaluate(()=>Object.fromEntries(['hut_layout','hut_seen','field_plots','field_seen','inv','plots','fishbook'].map(k=>[k,Store.get(k,null)]))),oldState,'进入新地图不得改变已有家园存档或库存');
   assert.deepEqual(await page.evaluate(()=>Object.fromEntries(['yq2_hut_layout','yq2_field_plots'].map(k=>[k,localStorage.getItem(k)]))),formal,'正式存档哨兵不得改变');
   for(const [id,required] of [['hut',3],['field',7]]){
    if(days>=required)continue;
    const result=await page.evaluate(id=>{const sc=Game.game.scene,w=__world,h=w.hots.find(h=>h.id===id);w.trigger(h);Game.startMinigame(id);Game.goHot('home',id);
     return {mg:Game.mg,world:sc.isActive('World'),target:w.target}},id);
    assert.equal(result.mg,null);assert.equal(result.world,true);assert.equal(result.target,null);
    await page.evaluate(id=>Game.game.scene.run(id==='hut'?'Hut':'Field'),id);await page.waitForTimeout(200);
    assert.equal(await page.evaluate(id=>!!window[id==='hut'?'__hut':'__field'],id),false);
    await page.evaluate(id=>Game.game.scene.stop(id==='hut'?'Hut':'Field'),id);
   }
   for(const [id,required] of [['hut',3],['field',7]]){
    if(days<required)continue;
    await click('#btnMap');await click(id==='hut'?'#mapLockHut':'#mapLockField');await click('#mapSelection [data-place-go]');
    await page.waitForFunction(id=>Game.mg===id&&!!window[id==='hut'?'__hut':'__field'],id,{timeout:60000});
    assert.match(await page.locator('#mgTitle').innerText(),id==='hut'?/我的小屋/:/我的田/);
    await page.screenshot({path:path.join(out,prefix+name+'-'+id+'.png')});
    if(await page.locator('#mgBtnRow [data-id="skip"]').isVisible())await click('#mgBtnRow [data-id="skip"]');await click('#mgExit');
    await page.waitForFunction(()=>!Game.mg&&Game.game.scene.isActive('World'));
   }
   if(days>=3){const id=days>=7?'field':'hut';
    await page.evaluate(()=>Game.game.scene.getScene('World').scene.restart({map:'home',spawn:{x:240,y:750,face:'up'}}));
    await page.waitForFunction(()=>__world.mapId==='home'&&__world.hero);await page.waitForTimeout(600);
    // 田在屋后，先用真实点地/触摸沿右侧道路绕屋；不能点击屏幕外的世界坐标。
    if(id==='field')for(const [x,y] of [[300,710],[395,650],[395,560],[395,470],[395,380],[300,340]]){
     await page.waitForTimeout(300);
     const p=await page.evaluate(({x,y})=>{const w=__world,c=w.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();
      const sx=r.left+(x-c.worldView.x)*c.zoom*r.width/w.scale.width,sy=r.top+(y-c.worldView.y)*c.zoom*r.height/w.scale.height;
      return{x:sx,y:sy,visible:sx>=r.left&&sx<r.right&&sy>=r.top&&sy<r.bottom&&sx>=0&&sx<innerWidth&&sy>=0&&sy<innerHeight,canvas:document.elementFromPoint(sx,sy)===document.querySelector('#game canvas')};},{x,y});
     assert(p.visible&&p.canvas,`绕屋点 (${x},${y}) 必须在可点击画布内，实际 ${JSON.stringify(p)}`);
     if(mobile)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);
     await page.waitForFunction(()=>!__world.target,null,{timeout:20000});
     const pos=await page.evaluate(()=>({x:__world.hero.x,y:__world.hero.y,map:__world.mapId}));walk.push({requested:{x,y},screen:p,actual:pos});
     assert.equal(pos.map,'home');assert(Math.hypot(pos.x-x,pos.y-y)<25,`实际绕行位置距目标过远: ${JSON.stringify(pos)}`);
    }
    if(id==='field')await page.screenshot({path:path.join(out,prefix+name+'-world-field.png')});
    const point=await page.evaluate(id=>{const h=__world.hots.find(h=>h.id===id),s=HomeAccess.signRect(h),cam=__world.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();
     const x=r.left+(s.x+s.w/2-cam.worldView.x)*cam.zoom*r.width/__world.scale.width,y=r.top+(s.y+s.h/2-cam.worldView.y)*cam.zoom*r.height/__world.scale.height;
     return{x,y,visible:x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom&&x>=0&&x<innerWidth&&y>=0&&y<innerHeight,canvas:document.elementFromPoint(x,y)===document.querySelector('#game canvas')}},id);
    assert(point.visible&&point.canvas,`入口牌必须在可点击画布内：${JSON.stringify(point)}`);
    if(mobile)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
    await page.waitForFunction(id=>__world._selectedHot&&__world._selectedHot.id===id&&!__world.target,id,{timeout:20000});
    const act=await page.evaluate(()=>{const e=document.getElementById('act'),r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return{x,y,hit:document.elementFromPoint(x,y)===e}});
    assert.ok(act.hit,'入口互动按钮应可点击');if(mobile)await page.touchscreen.tap(act.x,act.y);else await page.mouse.click(act.x,act.y);
    await page.waitForFunction(id=>Game.mg===id&&!!window[id==='hut'?'__hut':'__field'],id,{timeout:10000});
    await click('#mgExit');await page.waitForFunction(()=>!Game.mg&&__world.mapId==='home');
   }
   if(size==='desktop'&&days===7){
    // 此段从家园实走回小院、再从小院实走回家园；采样不将场景切换当作瞬移。
    await page.evaluate(()=>{window.__homeWalk=[];window.__homeWalkTimer=setInterval(()=>{if(window.__world?.hero)window.__homeWalk.push({map:__world.mapId,x:__world.hero.x,y:__world.hero.y})},120)});
    await click('#btnMap');
    const point=await page.evaluate(()=>{const r=document.getElementById('mapCv').getBoundingClientRect(),o=Panorama.origin();return{x:r.left+o.x+210*o.s,y:r.top+o.y+170*o.s}});
    await page.mouse.click(point.x,point.y);await page.waitForFunction(()=>Panorama.selected?.id==='court');await click('#mapSelection [data-place-go]');
    await page.waitForFunction(()=>__world.mapId==='court'&&__world.hero,null,{timeout:90000});await page.waitForTimeout(1600);
    let route=await page.evaluate(()=>window.__homeWalk);assert(route.some(x=>x.map==='home')&&route.some(x=>x.map==='court'),'返回必须经两张地图');
    const last=route.filter(x=>x.map==='home').at(-1),gate=await page.evaluate(()=>MAPS.home.hotspots.find(h=>h.to==='court'));
    const dx=Math.max(gate.x-last.x,0,last.x-gate.x-gate.w),dy=Math.max(gate.y-last.y,0,last.y-gate.y-gate.h);
    assert(Math.hypot(dx,dy)<22,'返回必须走近家园出口');
    assert.equal(await page.evaluate(()=>__world.mapId),'court','返回后不应立即弹回家园');
    await click('#btnMap');const p=await page.evaluate(()=>{const r=document.getElementById('mapCv').getBoundingClientRect(),o=Panorama.origin();return{x:r.left+o.x+440*o.s,y:r.top+o.y+775*o.s}});
    await page.mouse.click(p.x,p.y);await page.waitForFunction(()=>Panorama.selected?.id==='home');await click('#mapSelection [data-place-go]');
    await page.waitForFunction(()=>__world.mapId==='home'&&__world.hero,null,{timeout:90000});await page.evaluate(()=>clearInterval(window.__homeWalkTimer));
    await click('#btnExit');await click('#exitAccept');await page.locator('#login').waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>Store.get('last_pos',null)?.map),'home','从家园离开应保存续玩位置');
    await click('#enter');await page.waitForFunction(()=>Game.started&&__world?.mapId==='home'&&__world.hero,null,{timeout:30000});
    await page.waitForTimeout(1200);assert.equal(await page.evaluate(()=>__world.mapId),'home','从家园续玩不应回弹到小院');
    assert.deepEqual(await page.evaluate(()=>Object.fromEntries(['yq2_hut_layout','yq2_field_plots'].map(k=>[k,localStorage.getItem(k)]))),formal);
    await page.screenshot({path:path.join(out,prefix+name+'-continue.png')});
   }
   assert.deepEqual(await rawSeed(),seedBeforeLogin,'进入/退出小屋与田以及家园续玩不得修改未操作的旧存档');
   assert.deepEqual(await page.evaluate(()=>Object.fromEntries(['yq2_hut_layout','yq2_field_plots'].map(k=>[k,localStorage.getItem(k)]))),formal,'全部流程后正式存档哨兵不得改变');
   assert.deepEqual(errors,[]);report.cases[name]={ok:true,errors,walk};await context.close();context=null;
  }
 }report.ok=true;
 }catch(e){report.error=String(e&&e.stack||e);process.exitCode=1;if(page)await page.screenshot({path:path.join(out,prefix+name+'-failure.png')}).catch(()=>{});
 }finally{fs.writeFileSync(reportPath,JSON.stringify(report,null,2));if(context)await context.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
