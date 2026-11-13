const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const TAG=process.argv[2]||'b';const ONLY=(process.argv[3]||'star,muyu,east,outer,herb,dao').split(',');
(async()=>{const b=await chromium.launch();const errs=[];
 for(const [name,vp] of [['m',{width:390,height:844}],['se',{width:375,height:667}],['d',{width:1280,height:800}]]){
 const pg=await (await b.newContext({viewport:vp,deviceScaleFactor:name==='d'?1:2})).newPage();pg.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(name+': '+m.text())});pg.on('pageerror',e=>errs.push(name+' PE: '+e));
 await pg.goto((process.env.BASE||'http://localhost:18940/')+'?dev&reset&hour=21&date=2026-11-12');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','测');await pg.click('#enter');await pg.waitForFunction(()=>window.__world&&__world.hero);
 const S=n=>pg.screenshot({path:'dev/'+TAG+'-'+n+'-'+name+'.png'});
 for(const m of ['east','outer','dao'].filter(x=>ONLY.includes(x))){await pg.evaluate(m=>__world.scene.restart({map:m}),m);await pg.waitForFunction(m=>__world.mapId===m&&__world.hero,m);await sleep(900);await S(m)}
 if(ONLY.includes('star')){await pg.evaluate(()=>Game.startMinigame('star'));await pg.waitForFunction(()=>window.__star&&__star.S);await pg.evaluate(()=>{Dao.light('角');__star.draw()});await sleep(500);
  // 点下一宿的前两颗星
  for(let i=0;i<2;i++){const p=await pg.evaluate(()=>{const s=__star,c=s.cameras.main,pt=s.S[s.nextXiu()].pts[s.k||0];return{x:(pt[0]-c.worldView.x)*c.zoom,y:(pt[1]-c.worldView.y)*c.zoom}});await pg.mouse.click(p.x,p.y);await sleep(250)}
  const k=await pg.evaluate(()=>__star.k);if(k!==2)errs.push(name+' star k='+k);
  await S('star');await pg.evaluate(()=>Game.endMinigame());await sleep(400)}
 if(ONLY.includes('muyu')){await pg.evaluate(()=>Game.startMinigame('muyu'));await sleep(1500);await S('muyu')
  const r=await pg.evaluate(()=>{const s=__muyu,c=s.cameras.main,m=s.muyu;return{x:(m.x-m.displayWidth/2-c.worldView.x)*c.zoom,y:(m.y-m.displayHeight-c.worldView.y)*c.zoom,w:m.displayWidth*c.zoom,h:m.displayHeight*c.zoom}});
  await pg.screenshot({path:'dev/'+TAG+'-muyuclose-'+name+'.png',clip:{x:Math.max(0,r.x-20),y:Math.max(0,r.y-20),width:r.w+40,height:r.h+40}});await pg.evaluate(()=>Game.endMinigame());await sleep(400)}
 if(ONLY.includes('herb')){await pg.evaluate(()=>Game.startMinigame('herb'));await sleep(1500);await S('herb');await pg.evaluate(()=>Game.endMinigame());await sleep(400)}
 }
 console.log(errs.join('\n')||'no errors');await b.close()})();
