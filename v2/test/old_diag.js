const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));const O='/workspace/healing-temple/shots/diag/old-';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true});const pg=await ctx.newPage();
await pg.goto('https://yunqi-shanzhong.vercel.app/');await sleep(2500);await pg.screenshot({path:O+'1-open.png'});
const txt=async()=>(await pg.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ').slice(0,600);
console.log('OPEN:',await txt());
const inputs=await pg.$$('input');console.log('inputs',inputs.length);
if(inputs.length){await inputs[0].fill('测');const bs=await pg.$$('button');for(const x of bs){const t=(await x.innerText()).trim();if(/进|入|开始|登/.test(t)&&await x.isVisible()){console.log('click',t);await x.tap();break}}}
await sleep(2500);await pg.screenshot({path:O+'2-after-login.png'});console.log('AFTER:',await txt());
const places=await pg.$$eval('.place',e=>e.map(x=>x.getAttribute('aria-label')+'|'+x.dataset.go));console.log('places',places);
await b.close()})();
