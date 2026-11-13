const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const BASE=process.env.BASE||'http://localhost:18940/';const TAG=process.argv[2]||'p';const OUT=process.env.OUT||'dev/';
(async()=>{const b=await chromium.launch();const R={};
for(const [name,vp,touch] of [['m',{width:390,height:844},true],['d',{width:1280,height:800},false]]){
 const ctx=await b.newContext({viewport:vp,deviceScaleFactor:2,hasTouch:touch,isMobile:touch});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(''+e));pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await pg.goto(BASE+'?dev&reset&date=2026-11-12&hour=10');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','山中客');
 if(touch)await pg.tap('#enter');else await pg.click('#enter');await pg.waitForFunction(()=>window.__world&&__world.hero);await sleep(1800);
 const S=n=>pg.screenshot({path:OUT+TAG+'-'+n+'-'+name+'.png'});
 await S('1-first');R[name+'_coach']=await pg.evaluate(()=>!document.getElementById('coach').classList.contains('hidden'));
 R[name+'_tasks']=await pg.evaluate(()=>Tasks.list().map(t=>t.id));R[name+'_target']=await pg.evaluate(()=>Mini.target());
 // 走两步：coach 自动收起
 if(touch)await pg.touchscreen.tap(200,500);else await pg.mouse.click(640,300);await sleep(2500);
 R[name+'_coachAfterWalk']=await pg.evaluate(()=>!document.getElementById('coach').classList.contains('hidden'));await S('2-walked');
 // 小地图不挡静音/离开/页脚
 R[name+'_rects']=await pg.evaluate(()=>{const r=id=>{const e=document.getElementById(id).getBoundingClientRect();return[Math.round(e.left),Math.round(e.top),Math.round(e.right),Math.round(e.bottom)]};return{mini:r('mini'),mute:r('btnMute'),exit:r('btnExit'),foot:r('disclaimer'),act:r('act')}});
 // 进小院（让 court 变成已去过），再打开大图
 await pg.evaluate(()=>__world.scene.restart({map:'court'}));await pg.waitForFunction(()=>__world.mapId==='court'&&__world.hero);await sleep(1200);await S('3-court');
 await pg.click('#miniCv');await sleep(700);await S('4-bigmap');
 R[name+'_places']=await pg.evaluate(()=>[...document.querySelectorAll('.mapPl')].map(e=>e.querySelector('.mpN').innerText.split(' ')[0]+':'+(e.querySelector('.mpGo')?e.querySelector('.mpGo').innerText:'here')));
 await pg.click('.mpGo[data-go="outer"]');await pg.waitForFunction(()=>__world.mapId==='outer'&&__world.hero);await sleep(900);R[name+'_travel']=await pg.evaluate(()=>__world.mapId);
 // 收起 / 展开
 await pg.click('#miniTog');await sleep(300);await S('5-collapsed');R[name+'_min']=await pg.evaluate(()=>document.getElementById('mini').classList.contains('min'));await pg.click('#miniTog');
 // 东院、道观的小地图
 for(const m of ['east','foot','dao']){await pg.evaluate(m=>__world.scene.restart({map:m}),m);await pg.waitForFunction(m=>__world.mapId===m&&__world.hero,m);await sleep(900);await S('6-'+m)}
 // 小游戏时隐藏
 await pg.evaluate(()=>Game.startMinigame('herb'));await sleep(800);R[name+'_miniInMg']=await pg.evaluate(()=>getComputedStyle(document.getElementById('mini')).display);await pg.evaluate(()=>Game.endMinigame());
 R[name+'_errs']=errs;await ctx.close()}
console.log(JSON.stringify(R,null,1));await b.close()})();
