// 375×667 短屏：小地图位置、收起、大地图、静室与抚琴布局
const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const BASE=process.env.BASE;const OUT=process.env.OUT;
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:375,height:667},deviceScaleFactor:2,hasTouch:true,isMobile:true});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(''+e));
 await pg.goto(BASE+'?dev&reset&date=2026-11-12&hour=10');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','山中客');await pg.tap('#enter');await pg.waitForFunction(()=>window.__world&&__world.hero);await sleep(1500);
 const S=n=>pg.screenshot({path:OUT+'short-'+n+'.png'});const R={};
 await S('1-first');R.coach=await pg.evaluate(()=>!document.getElementById('coach').classList.contains('hidden'));
 await pg.touchscreen.tap(200,400);await sleep(2000);
 R.rects=await pg.evaluate(()=>{const r=id=>{const e=document.getElementById(id).getBoundingClientRect();return[Math.round(e.left),Math.round(e.top),Math.round(e.right),Math.round(e.bottom)]};return{mini:r('mini'),mute:r('btnMute'),exit:r('btnExit'),foot:r('disclaimer')}});
 await pg.evaluate(()=>__world.scene.restart({map:'court'}));await pg.waitForFunction(()=>__world.mapId==='court'&&__world.hero);await sleep(1000);await S('2-court');
 await pg.tap('#miniCv');await sleep(600);await S('3-bigmap');await pg.tap('.mpGo[data-go="outer"]');await pg.waitForFunction(()=>__world.mapId==='outer');R.travel=true;await sleep(600);
 await pg.tap('#miniTog');await sleep(300);await S('4-collapsed');R.min=await pg.evaluate(()=>document.getElementById('mini').classList.contains('min'));
 await pg.evaluate(()=>Game.startMinigame('jingshi'));await sleep(1200);await pg.tap('#mgBtnRow button[data-id="sit"]');await sleep(2000);await S('5-jingshi');
 await pg.evaluate(()=>Game.endMinigame());await sleep(400);await pg.evaluate(()=>Game.startMinigame('qin'));await sleep(1400);await pg.tap('#mgBtnRow button[data-id="free"]');await sleep(400);await S('6-qinfree');
 R.qin=await pg.evaluate(()=>{const e=document.getElementById('qinFree').getBoundingClientRect(),f=document.getElementById('mgBtnRow').getBoundingClientRect(),i=document.getElementById('mgInfo').getBoundingClientRect();return{board:[Math.round(e.top),Math.round(e.bottom)],btnTop:Math.round(f.top),infoBottom:Math.round(i.bottom)}});
 R.errs=errs;console.log(JSON.stringify(R));await b.close()})();
