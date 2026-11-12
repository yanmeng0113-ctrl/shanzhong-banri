// 用法：node run.js [baseURL]  —— 默认起本地静态服务 site/
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const SITE = path.resolve(__dirname, '../site'), SHOTS = path.resolve(__dirname, '../shots');
const SCENES = ['gate', 'zen', 'pond', 'bamboo', 'bell', 'tea', 'copy', 'lantern', 'sweep', 'bag'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.md': 'text/markdown; charset=utf-8' };
function serve() {
  return new Promise(r => { const s = http.createServer((q, res) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, p);
    fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(d); }); }).listen(0, () => r(s)); });
}
(async () => {
  let base = process.argv[2], server;
  if (!base) { server = await serve(); base = `http://127.0.0.1:${server.address().port}/`; }
  const prefix = process.env.PREFIX || '';
  const query = process.env.Q || '';
  const browser = await chromium.launch();
  const errors = [];
  for (const [tag, vp, mobile] of [['mobile', { width: 390, height: 844 }, true], ['desktop', { width: 1280, height: 800 }, false]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, locale: 'zh-CN' });
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error') errors.push(`[${tag}] console: ${m.text()}`); });
    page.on('pageerror', e => errors.push(`[${tag}] pageerror: ${e.message}`));
    page.on('requestfailed', r => errors.push(`[${tag}] requestfailed: ${r.url()}`));
    await page.goto(base + query, { waitUntil: 'load' });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/${prefix}${tag}-login.png` });
    await page.fill('.scene-login input', '山客');
    await page.click('.scene-login button[type=submit]');
    await page.waitForTimeout(1200);
    for (const s of SCENES) {
      await page.evaluate(id => (location.hash = '#/' + id), s);
      await page.waitForTimeout(1600);
      const ok = await page.evaluate(id => !!document.querySelector('.scene-' + id), s);
      if (!ok) errors.push(`[${tag}] scene ${s} not mounted`);
      // 轻量互动，触发运行时代码
      const box = vp;
      if (s === 'zen') { await page.click('.scene-zen [data-a=play]'); await page.waitForTimeout(2500); }
      if (s === 'pond' || s === 'sweep' || s === 'copy') {
        const c = await page.$(`.scene-${s} canvas:not(.fx)`); const b = c && await c.boundingBox();
        if (b) { await page.mouse.move(b.x + b.width * .3, b.y + b.height * .5); await page.mouse.down(); for (let i = 0; i < 12; i++) await page.mouse.move(b.x + b.width * (.3 + i * .04), b.y + b.height * (.5 + Math.sin(i) * .1)); await page.waitForTimeout(400); await page.mouse.up(); await page.waitForTimeout(900); }
      }
      if (s === 'tea') {
        await page.click('.scene-tea .picker button'); await page.waitForTimeout(500);
        await page.click('.scene-tea [data-tool=gaiwan]'); await page.waitForTimeout(400);
        await page.click('.scene-tea [data-tool=scoop]'); await page.waitForTimeout(1200);
        const k = await (await page.$('.scene-tea [data-tool=kettle] path')).boundingBox();
        await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2); await page.mouse.down(); await page.waitForTimeout(2600); await page.mouse.up(); await page.waitForTimeout(400);
        await page.click('.scene-tea [data-tool=pitcher]'); await page.waitForTimeout(1600);
      }
      if (s === 'lantern') { await page.fill('.scene-lantern textarea', '今天有点累'); await page.click('.scene-lantern .lantern-btn'); await page.waitForTimeout(2500); }
      if (s === 'bell') { const t = await page.$('.scene-bell svg'); if (t) { await page.keyboard.press('Space'); await page.waitForTimeout(700); } }
      await page.screenshot({ path: `${SHOTS}/${prefix}${tag}-${s}.png` });
      // 底栏遮挡检查：初始位置与滚到底部各查一次，可点控件不得与「仅供放松」底栏相交
      for (const pos of ['top', 'bottom']) {
        const bad = await page.evaluate((pos) => {
          if (pos === 'bottom') window.scrollTo(0, document.body.scrollHeight);
          const f = document.getElementById('disclaimer').getBoundingClientRect();
          // 可点控件 + 带文字的元素（提示、出处等，含直接文本节点的 HTML 元素）
          const hasText = el => !el.closest('svg') && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
          return [...document.querySelectorAll('#stage *')].filter(el => el.matches('button, input, select, textarea') || hasText(el)).filter(el => {
            const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
            if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0 || el.closest('[hidden]')) return false;
            const d = el.closest('details'); if (d && !d.open && !el.closest('summary')) return false;
            // 行囊是长列表页，初始位置下方本来就会有内容接着往下排，只对其控件做初始位置检查
            if (pos === 'top' && location.hash.includes('bag') && !el.matches('button, input, select, textarea, summary')) return false;
            return r.bottom > f.top + 1 && r.top < f.bottom;
          }).map(el => (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 12));
        }, pos);
        if (bad.length) errors.push(`[${tag}] ${s} 底栏遮挡(${pos}): ${bad.join(' / ')}`);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    // 退出登录流程
    await page.evaluate(() => (location.hash = '#/gate')); await page.waitForTimeout(600);
    await page.click('#btn-menu'); await page.waitForTimeout(400);
    await page.click('[data-act=logout]'); await page.waitForTimeout(700);
    await page.click('[data-out=keep]'); await page.waitForTimeout(700);
    if (!(await page.$('.scene-login'))) errors.push(`[${tag}] logout failed`);
    await ctx.close();
  }
  await browser.close(); server && server.close();
  console.log(errors.length ? errors.join('\n') : 'NO ERRORS');
  process.exit(errors.length ? 1 : 0);
})();
