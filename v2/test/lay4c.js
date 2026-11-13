const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch();const out={};
for(const base of [process.argv[2],process.argv[3]])for(const [n,vp] of [['375x667',{width:375,height:667}],['390x844',{width:390,height:844}],['1280x800',{width:1280,height:800}]]){
 const pg=await (await b.newContext({viewport:vp})).newPage();await pg.goto(base+'?dev&reset&hour=21&date=2026-11-12');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','测');await pg.click('#enter');await pg.waitForFunction(()=>window.__world&&__world.hero);
 await pg.evaluate(()=>Game.startMinigame('star'));await pg.waitForFunction(()=>window.__star&&__star.S);await sleep(800);
 out[base.slice(7,30)+' '+n]=await pg.evaluate(()=>{const s=__star,c=s.cameras.main,pk=document.getElementById('mgPick').getBoundingClientRect(),z=c.zoom;
  return JSON.stringify({z:+z.toFixed(4),view:[Math.round(c.worldView.x),Math.round(c.worldView.y)],sk:s.sk,S:Object.entries(s.S).slice(0,7).map(([k,v])=>k+v.pts.map(p=>p.join(':')).join('|')).join(' '),
   terraceBottomPx:Math.round((320-c.worldView.y)*z),pickTop:Math.round(pk.top)})});await pg.close()}
console.log(JSON.stringify(out,null,1));await b.close()})();
