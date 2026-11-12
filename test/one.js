const { chromium } = require('playwright');
(async () => {
  const [url, out, w, h] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CERR', m.text()));
  await p.addInitScript(() => localStorage.setItem('yunqi.v1', JSON.stringify({ nick: '山客' })));
  await p.goto(url); await p.waitForTimeout(1500);
  if (process.env.ACT) await eval('(async()=>{' + process.env.ACT + '})()');
  await p.screenshot({ path: out }); await b.close();
})();
