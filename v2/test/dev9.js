// 第三批自测：静室打坐（计时、跟读字幕、累计、任务）+ 随手抚琴（点弦、滑音、连拨、松风开关、任务）+ 小地图标注
const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const BASE=process.env.BASE||'http://localhost:18940/';const TAG=process.argv[2]||'q';const OUT=process.env.OUT||'dev/';
(async()=>{const b=await chromium.launch();const R={};
for(const [name,vp,touch] of [['m',{width:390,height:844},true],['d',{width:1280,height:800},false]]){
 const ctx=await b.newContext({viewport:vp,deviceScaleFactor:2,hasTouch:touch,isMobile:touch});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(''+e));pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await pg.goto(BASE+'?dev&reset&date=2026-11-12&hour=10&fastsit');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','山中客');
 if(touch)await pg.tap('#enter');else await pg.click('#enter');await pg.waitForFunction(()=>window.__world&&__world.hero);await sleep(800);
 const S=n=>pg.screenshot({path:OUT+TAG+'-'+n+'-'+name+'.png'});
 await pg.evaluate(()=>{Game.coachDone&&Game.coachDone();const s=Tasks.state();s.ids=['jingshi','qin_free','talk_daozhang'];s.done={};Store.set('daily',s);Game.renderTasks&&Game.renderTasks()});
 await pg.evaluate(()=>__world.scene.restart({map:'dao'}));await pg.waitForFunction(()=>__world.mapId==='dao'&&__world.hero);await sleep(1000);
 R[name+'_target']=await pg.evaluate(()=>Mini.target());await S('1-dao-target');
 // 走到静室门口：出现「静室 · 打坐」
 await pg.evaluate(()=>{__world.hero.x=302;__world.hero.y=262});await sleep(700);R[name+'_act']=await pg.evaluate(()=>document.getElementById('act').innerText);
 await pg.evaluate(()=>Game.startMinigame('jingshi'));await sleep(1200);R[name+'_music']=await pg.evaluate(()=>Sfx.musicId);
 const clk=async sel=>{if(touch)await pg.tap(sel);else await pg.click(sel)};
 await clk('#mgBtnRow button[data-id="m5"]');await clk('#mgBtnRow button[data-id="read"]');await S('2-js-ready');
 const sit0=await pg.evaluate(()=>Sit.total());await clk('#mgBtnRow button[data-id="sit"]');await sleep(2600);
 R[name+'_sub']=await pg.evaluate(()=>document.getElementById('subtitle').innerText.replace(/\n/g,' | '));await S('3-js-sitting');
 await sleep(3500);R[name+'_jsEnd']=await pg.evaluate(()=>__jingshi.lastSession);R[name+'_sitAdd']=await pg.evaluate(s=>[Sit.total()-s,Sit.by().jingshi],sit0);
 // 不限时 + 60 秒任务：直接推 elapsed
 await clk('#mgBtnRow button[data-id="again"]');await clk('#mgBtnRow button[data-id="m0"]');await clk('#mgBtnRow button[data-id="sit"]');await sleep(600);
 await pg.evaluate(()=>{__jingshi.elapsed=61});await sleep(400);R[name+'_jsTask']=await pg.evaluate(()=>Tasks.state().done.jingshi||false);await S('4-js-unlimited');
 await pg.evaluate(()=>Game.endMinigame());await sleep(600);
 // 琴亭随手抚琴
 await pg.evaluate(()=>Game.startMinigame('qin'));await sleep(1500);await clk('#mgBtnRow button[data-id="free"]');await sleep(400);
 const box=await pg.evaluate(()=>{const r=[...document.querySelectorAll('#qinFree .qf-s')].map(e=>{const b=e.getBoundingClientRect();return[b.left+b.width/2,b.top+b.height/2]});return r});
 if(touch){for(const i of [0,2,4,6])await pg.touchscreen.tap(box[i][0],box[i][1]);}
 else{for(const i of [0,2,4,6]){await pg.mouse.click(box[i][0],box[i][1])}
  await pg.mouse.move(box[3][0]-100,box[3][1]);await pg.mouse.down();await pg.mouse.move(box[3][0]+20,box[3][1],{steps:6});await pg.mouse.move(box[3][0]+20,box[6][1],{steps:8});await pg.mouse.up()}
 await sleep(300);await S('5-qin-free');R[name+'_plucks']=await pg.evaluate(()=>__qin.plucks);R[name+'_qinTask']=await pg.evaluate(()=>Tasks.state().done.qin_free||false);
 R[name+'_qinRect']=await pg.evaluate(()=>{const e=document.getElementById('qinFree').getBoundingClientRect(),f=document.getElementById('mgBtnRow').getBoundingClientRect();return[Math.round(e.top),Math.round(e.bottom),Math.round(f.top)]});
 await clk('#mgBtnRow button[data-id="pine"]');await sleep(300);R[name+'_pineOff']=await pg.evaluate(()=>Sfx.musicId);await clk('#mgBtnRow button[data-id="pine"]');await sleep(200);R[name+'_pineOn']=await pg.evaluate(()=>Sfx.musicId);
 await clk('#mgBtnRow button[data-id="back"]');await sleep(300);R[name+'_back']=await pg.evaluate(()=>[!!document.getElementById('qinFree'),document.getElementById('copyPaper').style.display]);
 await pg.evaluate(()=>Game.endMinigame());await sleep(500);
 await pg.click('#miniCv');await sleep(600);await S('6-bigmap-dao');R[name+'_daoActs']=await pg.evaluate(()=>[...document.querySelectorAll('.mapPl')].map(e=>e.innerText.replace(/\n/g,' ')).find(t=>t.includes('青崖')));
 R[name+'_errs']=errs;await ctx.close()}
console.log(JSON.stringify(R,null,1));await b.close()})();
