const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');
const http=require('http'),fs=require('fs'),path=require('path');const root=__dirname;
const srv=http.createServer((q,r)=>{let p=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';
 fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html':p.endsWith('.js')?'text/javascript':'image/png'});r.end(d)})}).listen(18933);
(async()=>{const b=await chromium.launch();const pg=await b.newPage();await pg.goto('http://localhost:18933/?days=30&reset');
 await pg.waitForFunction(()=>window.__game&&window.__game.robe);
 const urls=await pg.evaluate(()=>Robe.TIERS.map(t=>{__game.robe.apply(t,t,1);return __game.robe.tex.canvas.toDataURL()}));
 urls.forEach((u,i)=>fs.writeFileSync(`/tmp/robe_${i}.png`,Buffer.from(u.split(',')[1],'base64')));await b.close();srv.close();})();
