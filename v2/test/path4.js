const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch();const pg=await (await b.newContext({viewport:{width:390,height:844}})).newPage();
 pg.on('pageerror',e=>console.log('PE',e));
 await pg.goto('http://localhost:18940/?dev&reset');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','测');await pg.click('#enter');await pg.waitForFunction(()=>window.__world&&__world.hero);
 const walk=async(m,pts)=>{await pg.evaluate(m=>__world.scene.restart({map:m}),m);await pg.waitForFunction(m=>__world.mapId===m&&__world.hero,m);await sleep(500);
  await pg.evaluate(p=>__world.hero.body.reset(p[0],p[1]),pts[0]);const res=[];
  for(const p of pts.slice(1)){await pg.evaluate(p=>{__world.target={x:p[0],y:p[1]}},p);let t=0;while(t<80){await sleep(100);t++;const d=await pg.evaluate(()=>__world.target);if(!d)break}
   const h=await pg.evaluate(()=>[Math.round(__world.hero.x),Math.round(__world.hero.y),__world.hot&&__world.hot.id]);res.push(p.join(',')+'→'+h.join(','))}
  console.log(m,res.join(' | '))};
 // 山脚：左路顶 → 下到岔口 → 右路顶
 await walk('foot',[[96,150],[110,250],[150,380],[230,420],[290,370],[330,300],[360,230],[400,180],[418,150]]);
 await walk('foot',[[230,500],[75,665],[230,600],[235,845]]);
 // 道观：门口 → 广场 → 各热点
 await walk('dao',[[238,800],[238,700],[238,560],[212,450],[200,300],[236,262],[140,420],[128,470],[160,350],[78,345],[300,380],[377,400],[300,560],[376,600],[302,320]]);
 await b.close()})();
