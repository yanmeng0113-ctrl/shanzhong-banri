const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const Q=process.argv[2]||'';const TAG=process.argv[3]||'a';
(async()=>{const b=await chromium.launch();const errs=[];
 for(const [name,vp] of [['m',{width:390,height:844}],['d',{width:1280,height:800}]]){
 const pg=await (await b.newContext({viewport:vp})).newPage();pg.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(name+': '+m.text())});pg.on('pageerror',e=>errs.push(name+' PE: '+e));
 await pg.goto((process.env.BASE||'http://localhost:18940/')+'?dev&reset&hour=21&'+Q);await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','测');await pg.click('#enter');await pg.waitForFunction(()=>window.__world&&__world.hero);
 const S=n=>pg.screenshot({path:'dev/'+TAG+'-'+n+'-'+name+'.png'});
 for(const m of ['foot','dao','east']){await pg.evaluate(m=>__world.scene.restart({map:m}),m);await pg.waitForFunction(m=>__world.mapId===m&&__world.hero,m);await sleep(700);await S(m)}
 for(const g of ['taiji','herb','dan','star','qin','muyu']){await pg.evaluate(()=>__world.scene.restart({map:'dao'}));await sleep(600);await pg.evaluate(g=>Game.startMinigame(g),g);await sleep(1500);await S(g);await pg.evaluate(()=>Game.endMinigame());await sleep(400)}
 await pg.evaluate(()=>Dao.showQian());await sleep(600);await S('qian');await pg.click('#qianClose');
 await pg.click('#btnBag');await pg.click('.tabs button[data-tab="dao"]');await sleep(300);await S('bag');
 }
 console.log(errs.join('\n')||'no errors');await b.close()})();
