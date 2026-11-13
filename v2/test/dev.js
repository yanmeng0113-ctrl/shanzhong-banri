const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch();const vp=process.argv[2]==='d'?{width:1280,height:800}:{width:390,height:844};const pg=await b.newPage({viewport:vp});
pg.on('console',m=>{if(m.type()==='error')console.log('C',m.text())});pg.on('pageerror',e=>console.log('E',e.stack||e));
await pg.goto('http://localhost:18940/?dev&days=1&reset&debug');await pg.waitForFunction(()=>window.__booted);
await pg.fill('#nick','测试');await pg.click('#enter');await sleep(800);await pg.screenshot({path:'/workspace/healing-temple/v2/test/dev/dv_outer.png'});
for(const m of ['court','east']){await pg.evaluate(m=>__world.scene.restart({map:m}),m);await sleep(700);await pg.screenshot({path:'/workspace/healing-temple/v2/test/dev/dv_'+m+'.png'})}
for(const g of ['muyu','bell','sweep','copy']){await pg.evaluate(g=>Game.startMinigame(g),g);await sleep(1200);await pg.screenshot({path:'/workspace/healing-temple/v2/test/dev/dv_'+g+'.png'});await pg.evaluate(()=>Game.endMinigame());await sleep(300)}
await b.close()})();
