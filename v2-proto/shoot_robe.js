const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=__dirname;
const srv=http.createServer((q,r)=>{let p=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';
 fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':p.endsWith('.js')?'text/javascript':'image/png'});r.end(d)})}).listen(18932);
const U='http://localhost:18932/';
(async()=>{
 const b=await chromium.launch();const out='/workspace/healing-temple/shots/';
 for(const [name,vp,mob] of [['mobile',{width:390,height:844},true],['desktop',{width:1280,height:800},false]]){
  const ctx=await b.newContext({viewport:vp,deviceScaleFactor:mob?3:1,isMobile:mob,hasTouch:mob});const pg=await ctx.newPage();
  const errs=[];pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});pg.on('pageerror',e=>errs.push(String(e)));
  const tapStart=async()=>{const s=pg.locator('#start');if(mob)await s.tap();else await s.click();};
  // 1) 解锁动画：?days=3 首次进入，解锁灰蓝
  await pg.goto(U+'?days=3&reset');await pg.waitForFunction(()=>window.__game&&window.__game.robe);
  await pg.evaluate(()=>{__game.hero.setPosition(240,215);__game.face='down'});
  await tapStart();await pg.waitForTimeout(400+650);
  const mid=await pg.evaluate(()=>{const d=__game.robe.tex.context.getImageData(0,0,288,192).data;const i=__game.robe.idx[200];return [d[i],d[i+1],d[i+2]]});
  await pg.screenshot({path:out+`v2m1-robe-unlock-${name}.png`});
  await pg.waitForTimeout(2500);
  const r1=await pg.evaluate(()=>({days:__game.days,cur:__game.curTier.id,seen:Robe.ls.get('robe_seen'),robe:Robe.ls.get('robe')}));
  // 重新进入：不应重复弹
  await pg.goto(U+'?days=3');await pg.waitForFunction(()=>window.__game&&window.__game.robe);await tapStart();await pg.waitForTimeout(800);
  const r2=await pg.evaluate(()=>({cur:__game.curTier.id,toast:document.getElementById('toast').classList.contains('on')}));
  // outline/非袍像素不变
  const integ=await pg.evaluate(()=>{const R=__game.robe,d=R.tex.context.getImageData(0,0,288,192).data,o=R.orig.data,set=new Set(R.idx);let diff=0,robeChanged=0;
    for(let i=0;i<d.length;i+=4){const same=d[i]===o[i]&&d[i+1]===o[i+1]&&d[i+2]===o[i+2]&&d[i+3]===o[i+3];if(set.has(i)){if(!same)robeChanged++}else if(!same)diff++}return{nonRobeDiff:diff,robeChanged,robePx:R.idx.length}});
  // 2) 换色面板：?days=8（米白/灰蓝/茶褐已解锁，竹青/赭红锁定）
  await pg.goto(U+'?days=8&reset');await pg.waitForFunction(()=>window.__game&&window.__game.robe);
  await pg.evaluate(()=>{__game.hero.setPosition(240,200);__game.face='down'});
  await tapStart();await pg.waitForTimeout(400+1900*2+1500);
  if(mob)await pg.locator('#bagbtn').tap();else await pg.locator('#bagbtn').click();
  const lockedClick=await (async()=>{const el=pg.locator('.sw[data-id=bamboo]');if(mob)await el.tap();else await el.click();return pg.evaluate(()=>__game.curTier.id)})();
  const g=pg.locator('.sw[data-id=greyblue]');if(mob)await g.tap();else await g.click();await pg.waitForTimeout(1600);
  const sel=await pg.evaluate(()=>({cur:__game.curTier.id,stored:Robe.ls.get('robe'),rows:[...document.querySelectorAll('.sw')].map(e=>e.innerText.replace(/\n/g,' '))}));
  await pg.screenshot({path:out+`v2m1-robe-panel-${name}.png`});
  // 3) 真实计数：同一天多次进入只算 1 天
  await pg.goto(U);await pg.waitForFunction(()=>window.__game&&window.__game.robe);await pg.goto(U);await pg.waitForFunction(()=>window.__game&&window.__game.robe);
  const real=await pg.evaluate(()=>({dates:JSON.parse(localStorage.getItem('yq_login_dates')),days:window.__game.days,testKeys:Object.keys(localStorage)}));
  console.log(name,JSON.stringify({mid,r1,r2,integ,lockedClick,sel,real,errs},null,0));
  await ctx.close();
 }
 await b.close();srv.close();
})();
