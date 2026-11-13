const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const TAG=process.argv[2]||'h';
(async()=>{const b=await chromium.launch();const errs=[];
 for(const [name,vp] of [['m',{width:390,height:844}],['d',{width:1280,height:800}],['w',{width:1920,height:1080}]]){
 const pg=await (await b.newContext({viewport:vp})).newPage();pg.on('pageerror',e=>errs.push(name+' PE: '+e));pg.on('console',m=>{if(m.type()==='error')errs.push(name+': '+m.text())});
 await pg.goto((process.env.BASE||'http://localhost:18940/')+'?dev&reset&hour=10&date=2026-11-12');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','测');await pg.click('#enter');await pg.waitForFunction(()=>window.__world&&__world.hero);
 await pg.evaluate(()=>{Store.set('herb_starter',1);Dao.setPlots([{herb:'mint',date:'2026-11-10',water:true},{herb:'jyh',date:'2026-11-12',water:false},{herb:'ju',date:'2026-11-12',water:true}])});
 await pg.evaluate(()=>Game.startMinigame('herb'));await sleep(1500);await pg.screenshot({path:'dev/'+TAG+'-herb-'+name+'.png'});await pg.evaluate(()=>Game.endMinigame());await sleep(300);
 await pg.evaluate(()=>__world.scene.restart({map:'dao',spawn:null}));await sleep(800);
 await pg.evaluate(()=>{const h=__world.hero;h.setPosition(140,470)});await sleep(900);await pg.screenshot({path:'dev/'+TAG+'-daoplots-'+name+'.png'});
 }
 console.log(errs.join('\n')||'no errors');await b.close()})();
