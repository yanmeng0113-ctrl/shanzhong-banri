const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch();const W=process.argv[2]==='d'?{width:1280,height:800}:{width:390,height:844};const pg=await b.newPage({viewport:W});
pg.on('console',m=>{if(m.type()==='error')console.log('C',m.text())});pg.on('pageerror',e=>console.log('E',e.stack||e));
await pg.goto('http://localhost:18940/?dev&days=1&reset&debug&fastsit');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','t');await pg.click('#enter');await sleep(800);
const o='dev/d3_'+(W.width)+'_';
await pg.evaluate(()=>__world.scene.restart({map:'east'}));await sleep(900);
for(const [x,y] of [[240,300],[400,400],[250,620]]){await pg.evaluate(([x,y])=>{__world.hero.body.reset(x,y)},[x,y]);await sleep(700);await pg.screenshot({path:o+'east_'+y+'.png'})}
for(const g of ['zen','rain','muyu','bell','sweep','copy']){await pg.evaluate(g=>Game.startMinigame(g),g);await sleep(1500);
 if(g==='zen'){await pg.click('#mgBtnRow button[data-id=sit]');await sleep(3500)}
 if(g==='rain'){await pg.click('#mgBtnRow button[data-id=start]');await sleep(2000)}
 if(g==='muyu'){await pg.evaluate(()=>__muyu.bonk());await sleep(40)}
 if(g==='sweep'){await sleep(1200)}
 await pg.screenshot({path:o+g+'.png'});await pg.evaluate(()=>Game.endMinigame());await sleep(300)}
await b.close()})();
