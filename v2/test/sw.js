const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:390,height:844}});pg.on('pageerror',e=>console.log('E',e));
await pg.goto('http://localhost:18940/?dev&days=1&reset');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','t');await pg.click('#enter');await sleep(800);
await pg.evaluate(()=>Game.startMinigame('sweep'));await pg.waitForFunction(()=>window.__sweep&&__sweep.leaves);await sleep(800);
const box=await pg.locator('#game canvas').boundingBox();
const w2s=(x,y)=>pg.evaluate(([x,y])=>{const c=__sweep.cameras.main,v=c.worldView;return{x:(x-v.x)*c.zoom,y:(y-v.y)*c.zoom}},[x,y]);
let iter=0;const t0=Date.now();
while(iter<120&&!(await pg.evaluate(()=>__sweep.done))){iter++;
 const L=await pg.evaluate(()=>{const s=__sweep,p=s.pile;const l=s.leaves.filter(l=>!l.got).sort((a,b)=>Phaser.Math.Distance.Between(a.x,a.y,p.x,p.y)-Phaser.Math.Distance.Between(b.x,b.y,p.x,p.y))[0];return l?{x:l.x,y:l.y,px:p.x,py:p.y}:null});
 if(!L)break;const dx=L.px-L.x,dy=L.py-L.y,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d;
 const s0=await w2s(L.x-ux*24,L.y-uy*24),s1=await w2s(L.x+ux*Math.min(d,40),L.y+uy*Math.min(d,40));
 await pg.mouse.move(box.x+s0.x,box.y+s0.y);await pg.mouse.down();await sleep(220);
 for(let q=1;q<=8;q++){await pg.mouse.move(box.x+s0.x+(s1.x-s0.x)*q/8,box.y+s0.y+(s1.y-s0.y)*q/8);await sleep(30)}await sleep(250);await pg.mouse.up();await sleep(80)}
console.log(iter,(Date.now()-t0)/1000,await pg.evaluate(()=>[__sweep.got,__sweep.done,document.getElementById('mgInfo').innerText]));
await pg.screenshot({path:'dev/sw.png'});await b.close()})();
