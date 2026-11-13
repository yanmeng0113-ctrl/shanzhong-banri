const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch();for(const vp of [{width:390,height:844},{width:1280,height:800}]){const pg=await b.newPage({viewport:vp});pg.on('pageerror',e=>console.log('E',e));
await pg.goto('http://localhost:18940/?dev&days=1&reset');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','t');await pg.click('#enter');await sleep(800);
await pg.evaluate(()=>Game.startMinigame('bell'));await sleep(1200);await pg.screenshot({path:'dev/b_'+vp.width+'.png'});await pg.evaluate(()=>Game.endMinigame());await sleep(300);
await pg.evaluate(()=>Game.startMinigame('copy'));await sleep(1200);await pg.screenshot({path:'dev/c_'+vp.width+'.png'});await pg.evaluate(()=>Game.endMinigame());await sleep(300);
await pg.click('#btnBag');await pg.click('.tabs button[data-tab=fish]');await sleep(300);await pg.screenshot({path:'dev/f_'+vp.width+'.png'})}
await b.close()})();
