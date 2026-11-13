// 串行浏览器专项：地图锁与导航、世界入口和场景守卫。角色出生点仅为隔离导航测试。
const path = require('path'), fs = require('fs'), assert = require('assert/strict');
const {chromium} = require(require.resolve('playwright', {paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/', out=path.join(__dirname,'../../shots');
const prefix='home-integration-'+Date.now()+'-';fs.mkdirSync(out,{recursive:true});
const reportPath=path.join(out,prefix+'report.json');console.log('REPORT',reportPath);
(async()=>{const browser=await chromium.launch(),report={ok:false,cases:{}};let context,page,name;
 try{for(const [size,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
  for(const days of [2,3,7]){name=size+'-days'+days;const mobile=width<500,errors=[];
   context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});page=await context.newPage();
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
   const click=async s=>mobile?page.locator(s).first().tap():page.locator(s).first().click();
   await page.goto(base+'?dev&reset&days='+days+'&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);
   await page.fill('#nick','山中客');await click('#enter');
   if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
   await page.waitForFunction(()=>window.__world&&__world.hero);
   if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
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
   await click('#map .x');
   for(const [id,required] of [['hut',3],['field',7]]){
    if(days>=required)continue;
    const result=await page.evaluate(id=>{const sc=Game.game.scene,w=__world,h=w.hots.find(h=>h.id===id);w.trigger(h);Game.startMinigame(id);Game.goHot('court',id);
     return {mg:Game.mg,world:sc.isActive('World'),target:w.target}},id);
    assert.equal(result.mg,null);assert.equal(result.world,true);assert.equal(result.target,null);
    await page.evaluate(id=>Game.game.scene.run(id==='hut'?'Hut':'Field'),id);await page.waitForTimeout(200);
    assert.equal(await page.evaluate(id=>!!window[id==='hut'?'__hut':'__field'],id),false);
    await page.evaluate(id=>Game.game.scene.stop(id==='hut'?'Hut':'Field'),id);
   }
   for(const [id,required] of [['hut',3],['field',7]]){
    if(days<required)continue;
    await click('#btnMap');await click(id==='hut'?'#mapLockHut':'#mapLockField');await click('#mapSelection [data-place-go]');
    await page.waitForFunction(id=>Game.mg===id&&!!window[id==='hut'?'__hut':'__field'],id,{timeout:20000});
    assert.match(await page.locator('#mgTitle').innerText(),id==='hut'?/我的小屋/:/我的田/);
    await page.screenshot({path:path.join(out,prefix+name+'-'+id+'.png')});
    await click('#mgBtnRow [data-id="skip"]');await click('#mgExit');
    await page.waitForFunction(()=>!Game.mg&&Game.game.scene.isActive('World'));
   }
   if(days>=3){const id=days>=7?'field':'hut';
    await page.evaluate(()=>Game.game.scene.getScene('World').scene.restart({map:'court',spawn:{x:240,y:510,face:'up'}}));
    await page.waitForFunction(()=>__world.mapId==='court'&&__world.hero);await page.waitForTimeout(600);
    const point=await page.evaluate(id=>{const h=__world.hots.find(h=>h.id===id),s=HomeAccess.signRect(h),cam=__world.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();
     return{x:r.left+(s.x+s.w/2-cam.worldView.x)*cam.zoom*r.width/__world.scale.width,y:r.top+(s.y+s.h/2-cam.worldView.y)*cam.zoom*r.height/__world.scale.height}},id);
    if(mobile)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
    await page.waitForFunction(id=>__world._selectedHot&&__world._selectedHot.id===id&&!__world.target,id,{timeout:20000});
    const act=await page.evaluate(()=>{const e=document.getElementById('act'),r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return{x,y,hit:document.elementFromPoint(x,y)===e}});
    assert.ok(act.hit,'入口互动按钮应可点击');if(mobile)await page.touchscreen.tap(act.x,act.y);else await page.mouse.click(act.x,act.y);
    await page.waitForFunction(id=>Game.mg===id&&!!window[id==='hut'?'__hut':'__field'],id,{timeout:10000});
   }
   assert.deepEqual(errors,[]);report.cases[name]={ok:true,errors};await context.close();context=null;
  }
 }report.ok=true;
 }catch(e){report.error=String(e&&e.stack||e);process.exitCode=1;if(page)await page.screenshot({path:path.join(out,prefix+name+'-failure.png')}).catch(()=>{});
 }finally{fs.writeFileSync(reportPath,JSON.stringify(report,null,2));if(context)await context.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
