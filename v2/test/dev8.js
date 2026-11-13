// 配乐冒烟：各场景进出，记录 musicId、出声音符数，静音后总增益
const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const pg=await (await b.newContext({viewport:{width:390,height:844}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(''+e));pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await pg.goto('http://localhost:18940/?dev&reset&date=2026-11-12&hour=21');await pg.waitForFunction(()=>window.__booted);
const before=await pg.evaluate(()=>({ctx:!!Sfx.ctx(),music:Sfx.musicId||null}));
await pg.fill('#nick','测');await pg.click('#enter');await pg.waitForFunction(()=>window.__world&&__world.hero);await sleep(500);const R={before,seq:[]};
for(const m of ['outer','court','east','foot','dao']){await pg.evaluate(m=>__world.scene.restart({map:m}),m);await pg.waitForFunction(m=>__world.mapId===m&&__world.hero,m);await sleep(1200);R.seq.push(m+':'+await pg.evaluate(()=>Sfx.musicId))}
for(const g of ['muyu','bell','zen','copy','rain','star','qin','dan','fishing','herb']){await pg.evaluate(()=>__world.scene.restart({map:'dao'}));await sleep(700);await pg.evaluate(g=>Game.startMinigame(g),g);await sleep(1200);R.seq.push(g+':'+await pg.evaluate(()=>Sfx.musicId));await pg.evaluate(()=>Game.endMinigame());await sleep(500)}
await pg.evaluate(()=>__world.scene.restart({map:'dao'}));await sleep(9000);R.notes=await pg.evaluate(()=>Sfx.musicNotes);R.after=await pg.evaluate(()=>Sfx.musicId);
await pg.click('#btnMute');await sleep(400);R.muted=await pg.evaluate(()=>[Sfx.muted,Sfx.out().gain.value]);await pg.click('#btnMute');
R.errs=errs;console.log(JSON.stringify(R));await b.close()})();
