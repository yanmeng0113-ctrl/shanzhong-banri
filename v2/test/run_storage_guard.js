// 存档参数安全检查：每个案例使用全新、非持久化浏览器上下文和虚构标记。
// 不访问用户现有浏览器资料或存档。禁止与其他 Playwright 浏览器并行运行。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require(require.resolve('playwright', {paths: [path.join(__dirname, '../../test')]}));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
const local = base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname);
const production = process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app';
assert((local || production) && base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password,
  '仅允许本机或显式允许的 v2 生产站根地址');
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, {recursive: true});
const prefix = 'storage-guard-' + Date.now() + '-';
const reportFile = path.join(out, prefix + 'report.json');
const tests = [
  {id:'ordinary', search:'', ns:'yq2_', mode:'ordinary'},
  {id:'unrelated', search:'?utm_source=guard-test', ns:'yq2_', mode:'ordinary'},
  {id:'legacy-reset', search:'?reset', ns:'yq2t_', mode:'legacy'},
  {id:'legacy-date', search:'?date=1901-01-01', ns:'yq2t_', mode:'legacy'},
  {id:'legacy-hour', search:'?hour=23', ns:'yq2t_', mode:'legacy'},
  {id:'legacy-days', search:'?days=99', ns:'yq2t_', mode:'legacy'},
  {id:'legacy-fastsit', search:'?fastsit', ns:'yq2t_', mode:'legacy'},
  {id:'legacy-debug', search:'?debug', ns:'yq2t_', mode:'legacy'},
  {id:'legacy-combined', search:'?reset&date=1901-01-01&hour=23&days=99&fastsit&debug', ns:'yq2t_', mode:'legacy'},
  {id:'dev-combined', search:'?dev&reset&date=1901-01-01&hour=23&days=9&fastsit&debug', ns:'yq2t_', mode:'dev-reset'},
  {id:'dev-only', search:'?dev', ns:'yq2t_', mode:'dev'}
];
const report = {base:base.href, ok:false, cases:[],
  fixture:'每项使用新的非持久化 Chromium 浏览器上下文；在游戏脚本加载前仅写入该上下文中的虚构 yq2_ 和 yq2t_ 标记。结束即关闭上下文，不读取用户浏览器资料或存档。',
  limitation:'这是隔离浏览器中的安全验证，不代表真实用户设备、所有第三方浏览器或所有历史链接。',
  errors:[]};
console.log('REPORT', reportFile);

(async () => {
  let browser, context, page;
  try {
    browser = await chromium.launch();
    for (const spec of tests) {
      const item = {id:spec.id, search:spec.search, ok:false, errors:[]};
      report.cases.push(item);
      context = await browser.newContext({viewport:{width:1280,height:800}});
      await context.addInitScript(({id}) => {
        localStorage.setItem('yq2_guard_sentinel', JSON.stringify({fake:'disposable-formal', id}));
        localStorage.setItem('yq2t_guard_sentinel', JSON.stringify({fake:'disposable-test', id}));
      }, {id:spec.id});
      page = await context.newPage();
      page.on('console', m => { if(m.type()==='error') item.errors.push(m.text()); });
      page.on('pageerror', e => item.errors.push(String(e)));
      const url = new URL(base); url.search = spec.search;
      await page.goto(url.href, {waitUntil:'domcontentloaded'});
      await page.waitForFunction(() => window.__booted && window.Store && window.Dao && window.Tasks, null, {timeout:30000});
      item.beforeWrite = await page.evaluate(() => {
        const params = ['reset','date','hour','days','fastsit','debug'];
        const flags = Object.fromEntries(params.map(k => [k, {has:Store.P.has(k), value:Store.P.get(k)}]));
        return {ns:Store.NS, test:Store.TEST, formal:localStorage.getItem('yq2_guard_sentinel'),
          testMarker:localStorage.getItem('yq2t_guard_sentinel'), formalKeys:Object.keys(localStorage).filter(k => k.startsWith('yq2_')).sort(),
          flags, today:Dao.today(), taskToday:Tasks.today(), slipToday:Slips.today(),
          localDate:Store.localDate(), hour:Dao.hour(), localHour:Store.shanghaiHour(),
          lesson:typeof lessonNow==='function' ? lessonNow() : null};
      });
      assert.equal(item.beforeWrite.ns, spec.ns, '命名空间不符合该案例的预期');
      assert.deepEqual(JSON.parse(item.beforeWrite.formal), {fake:'disposable-formal', id:spec.id}, '虚构正式标记不得被清除或改写');
      if(spec.mode==='legacy' || spec.mode==='dev') {
        assert.deepEqual(JSON.parse(item.beforeWrite.testMarker), {fake:'disposable-test', id:spec.id}, '不含 dev reset 时虚构测试标记应保留');
      }
      if(spec.mode==='legacy') {
        for(const k of ['reset','date','hour','days','fastsit','debug']) assert.equal(item.beforeWrite.flags[k].has, false, '旧链接参数不能生效: '+k);
        assert.deepEqual(item.beforeWrite.formalKeys, ['yq2_guard_sentinel'], '旧测试链接不得写入虚构正式命名空间');
        assert.equal(item.beforeWrite.today, item.beforeWrite.localDate, '旧 date 不得覆盖日期');
        assert.equal(item.beforeWrite.taskToday, item.beforeWrite.localDate, '旧 date 不得覆盖每日任务日期');
        assert.equal(item.beforeWrite.slipToday, item.beforeWrite.localDate, '旧 date 不得覆盖签文日期');
        assert.equal(item.beforeWrite.hour, item.beforeWrite.localHour, '旧 hour 不得覆盖时段');
        assert.equal(item.beforeWrite.lesson, item.beforeWrite.localHour>=4 && item.beforeWrite.localHour<12 ? 'morning' : 'evening', '旧 hour 不得覆盖禅堂课程');
      }
      if(spec.mode==='dev-reset') {
        assert.equal(item.beforeWrite.testMarker, null, 'dev reset 只应清除测试标记');
        for(const k of ['reset','date','hour','days','fastsit','debug']) assert.equal(item.beforeWrite.flags[k].has, true, 'dev 参数应生效: '+k);
        assert.equal(item.beforeWrite.today, '1901-01-01');
        assert.equal(item.beforeWrite.taskToday, '1901-01-01');
        assert.equal(item.beforeWrite.slipToday, '1901-01-01');
        assert.equal(item.beforeWrite.hour, 23);
        assert.equal(item.beforeWrite.lesson, 'evening');
      }
      if(spec.ns==='yq2t_') {
        item.afterWrite = await page.evaluate(() => {
          const saved = Store.set('guard_write', {fake:'disposable-write'});
          return {saved, formal:localStorage.getItem('yq2_guard_sentinel'),
            formalWrite:localStorage.getItem('yq2_guard_write'), testWrite:localStorage.getItem('yq2t_guard_write')};
        });
        assert.equal(item.afterWrite.saved, true);
        assert.equal(item.afterWrite.formalWrite, null, '测试链接的后续写入不得进入正式命名空间');
        assert.deepEqual(JSON.parse(item.afterWrite.testWrite), {fake:'disposable-write'});
        assert.equal(item.afterWrite.formal, item.beforeWrite.formal);
      }
      assert.deepEqual(item.errors, [], 'console/pageerror 必须为零');
      const screenshot = path.join(out, prefix+spec.id+'.png');
      await page.screenshot({path:screenshot}); item.screenshot=screenshot; item.ok=true;
      await context.close(); context=null; page=null;
    }
    report.ok=true;
  } catch(e) {
    report.error=String(e.stack||e); process.exitCode=1;
    if(page) { const f=path.join(out,prefix+'failure.png'); await page.screenshot({path:f}).catch(()=>{}); report.failureScreenshot=f; }
  } finally {
    if(context) await context.close();
    if(browser) await browser.close();
    fs.writeFileSync(reportFile, JSON.stringify(report,null,2));
    console.log(JSON.stringify({ok:report.ok,cases:report.cases.map(c=>({id:c.id,ok:c.ok})),error:report.error,report:reportFile},null,2));
  }
})().catch(e=>{console.error(e);process.exitCode=1});
