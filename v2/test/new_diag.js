const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const BASE=process.argv[2]||'https://yunqi-shanzhong-v2.vercel.app/';const O='/workspace/healing-temple/shots/diag/'+(process.argv[3]||'new')+'-';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});const pg=await ctx.newPage();const R={};const errs=[];pg.on('pageerror',e=>errs.push(''+e));
await pg.goto(BASE+'?dev&reset');await pg.waitForFunction(()=>window.__booted);await pg.evaluate(()=>localStorage.clear());await pg.goto(BASE+'?dev&reset');await pg.waitForFunction(()=>window.__booted);
await pg.screenshot({path:O+'1-login.png'});await pg.fill('#nick','山中客');await pg.tap('#enter');await pg.waitForFunction(()=>window.__world&&__world.hero);await sleep(1500);
await pg.screenshot({path:O+'2-enter.png'});R.hint1=await pg.evaluate(()=>{const h=document.getElementById('hint');return h.classList.contains('hidden')?null:h.innerText});
R.hud=await pg.evaluate(()=>[...document.querySelectorAll('#hud button')].map(b=>b.innerText));
R.toast=await pg.evaluate(()=>document.getElementById('toast').innerText);R.dlg=await pg.evaluate(()=>document.getElementById('dlg').classList.contains('hidden')?null:document.getElementById('dlgText').innerText);
await sleep(6000);R.hint7=await pg.evaluate(()=>{const h=document.getElementById('hint');return h.classList.contains('hidden')?null:h.innerText});await pg.screenshot({path:O+'3-after7s.png'});
// 轻点地面往左下走
const p0=await pg.evaluate(()=>[__world.hero.x,__world.hero.y]);await pg.touchscreen.tap(120,560);await sleep(2500);const p1=await pg.evaluate(()=>[Math.round(__world.hero.x),Math.round(__world.hero.y)]);R.tapWalk={from:p0.map(Math.round),to:p1};
R.tasks=await pg.evaluate(()=>Tasks.list().map(t=>t.name));
R.hotspotsOuter=await pg.evaluate(()=>MAPS.outer.hotspots.map(h=>h.label));R.hotspotsCourt=await pg.evaluate(()=>MAPS.court.hotspots.map(h=>h.label+(h.to?'→'+h.to:'')));
await pg.evaluate(()=>__world.scene.restart({map:'court'}));await pg.waitForFunction(()=>__world.mapId==='court'&&__world.hero);await sleep(1500);await pg.screenshot({path:O+'4-court.png'});
R.errs=errs;console.log(JSON.stringify(R,null,1));await b.close()})();
