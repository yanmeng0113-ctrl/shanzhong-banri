// 录音配乐三尺寸专项；单浏览器、逐尺寸执行，失败立即停止。
// 只在测试命名空间运行。地图/小游戏为场景前置；控件使用真实鼠标/触摸。
// BFCache 使用 persisted PageTransitionEvent 合成事件，仅验证恢复处理，不代表真实缓存命中。
const path = require('path'), fs = require('fs'), assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));
const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
if (!['localhost', '127.0.0.1', '[::1]', 'yunqi-shanzhong-v2.vercel.app'].includes(base.hostname)) throw Error('仅允许本机或指定 v2 生产地址');
const out = path.join(__dirname, '../../shots'), prefix = 'recorded-music-' + Date.now() + '-';
fs.mkdirSync(out, { recursive: true });
const reportPath = path.join(out, prefix + 'report.json');
console.log('REPORT', reportPath);

(async () => {
  let browser, context, page, name;
  const report = { ok: false, base: base.href, fixture: '场景前置进入 outer/court/east/dao/muyu；开始、静音、结束与离开控件真实点击。练习完成通过 chant.stop()+finish() 前置，不声称听完整段。BFCache 为合成 persisted pagehide/pageshow 事件，非真实缓存命中。媒体探针只观察真实 Audio 实例与 play 调用，不替换解码或播放。', cases: {} };
  try {
    browser = await chromium.launch();
    for (const [label, width, height] of [['desktop', 1280, 800], ['mobile390', 390, 844], ['mobile375', 375, 667]]) {
      name = label;
      const mobile = width < 500, errors = [], responses = [], failedRequests = [], shots = {};
      const result = report.cases[name] = { ok: false, errors, responses, failedRequests, shots, states: {} };
      context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
      await context.addInitScript(() => {
        const NativeAudio = window.Audio, nativePlay = HTMLMediaElement.prototype.play;
        window.__musicProbe = { audios: [], plays: [] };
        function ObservedAudio(...args) { const audio = new NativeAudio(...args); window.__musicProbe.audios.push(audio); return audio; }
        ObservedAudio.prototype = NativeAudio.prototype; Object.setPrototypeOf(ObservedAudio, NativeAudio); window.Audio = ObservedAudio;
        HTMLMediaElement.prototype.play = function (...args) {
          window.__musicProbe.plays.push({ src: this.currentSrc || this.src, at: performance.now() });
          return nativePlay.apply(this, args);
        };
      });
      page = await context.newPage(); page.setDefaultTimeout(20000);
      page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
      page.on('pageerror', e => errors.push('pageerror: ' + e.message));
      page.on('response', r => {
        if (r.url().includes('/audio/bgm/')) responses.push({ url: r.url(), status: r.status(), contentType: r.headers()['content-type'] || '' });
        if (r.status() >= 400) errors.push('HTTP ' + r.status() + ': ' + r.url());
      });
      page.on('requestfailed', r => failedRequests.push({ url: r.url(), error: r.failure()?.errorText || 'requestfailed', type: r.resourceType() }));
      const click = async selector => { const el = page.locator(selector).first(); await el.waitFor({ state: 'visible' }); if (mobile) await el.tap(); else await el.click(); };
      const shot = async label => { const p = path.join(out, prefix + name + '-' + label + '.png'); await page.screenshot({ path: p }); shots[label] = p; };
      const state = () => page.evaluate(() => ({
        started: window.Game?.started, mg: window.Game?.mg, map: window.__world?.mapId,
        musicId: window.Sfx?.musicId ?? null, recorded: window.Sfx?.recordedMusic || null,
        error: window.Sfx?.musicError || null, muted: window.Sfx?.muted,
        context: window.Sfx?.ctx()?.state || null, gain: window.Sfx?.out()?.gain.value ?? null,
        audios: window.__musicProbe.audios.map(a => ({ src: a.currentSrc || a.src, assignedSrc: a.getAttribute('src'), paused: a.paused, time: a.currentTime, ready: a.readyState, ended: a.ended, error: a.error?.code || null })),
        plays: window.__musicProbe.plays.slice(), practiceRunning: !!window.__muyu?.running
      }));
      const recordingPlaying = async id => {
        await page.waitForFunction(id => Sfx.musicId === id && Sfx.recordedMusic?.status === 'playing' && __musicProbe.audios.some(a => /\/audio\/bgm\//.test(a.currentSrc || a.src) && !a.paused && a.readyState >= 2), id, { timeout: 30000 });
        const before = await state();
        await page.waitForFunction(times => __musicProbe.audios.some((a, i) => /\/audio\/bgm\//.test(a.currentSrc || a.src) && !a.paused && a.currentTime > (times[i] || 0) + .2), before.audios.map(a => a.time), { timeout: 10000 });
        const s = await state(); assert.equal(s.error, null, '录音不能悄悄回退后被算作通过'); return s;
      };
      const noRecordingPlaying = async () => {
        await page.waitForFunction(() => __musicProbe.audios.every(a => !/\/audio\/bgm\//.test(a.currentSrc || a.src) || a.paused), null, { timeout: 8000 });
      };
      const fixture = async map => {
        await page.evaluate(map => {
          if (Store.NS !== 'yq2t_') throw Error('unsafe namespace');
          Store.set('dao_guide', 1);
          window.__previousHero = __world.hero;
          Game.game.scene.getScene('World').scene.restart({ map, spawn: { x: 240, y: 600, face: 'up' } });
        }, map);
        await page.waitForFunction(map => window.__world?.mapId === map && __world.hero && __world.hero !== window.__previousHero, map, { timeout: 20000 });
      };

      const u = new URL(base); u.search = '?dev&reset&days=1&date=2026-11-12&hour=10';
      await page.goto(u.href, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__booted, null, { timeout: 30000 });
      const initial = result.states.beforeClick = await state();
      assert.equal(initial.context, null); assert.equal(initial.audios.length, 0); assert.equal(initial.plays.length, 0); assert.equal(responses.length, 0);
      await shot('before-click');
      await page.fill('#nick', '听山客'); await click('#enter');
      if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
      await page.waitForFunction(() => Game.started && window.__world?.hero, null, { timeout: 30000 });
      if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
      if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
      assert.equal(await page.evaluate(() => Store.NS), 'yq2t_');

      for (const map of ['outer', 'court', 'east']) {
        await fixture(map); result.states[map] = await recordingPlaying(map); await shot(map + '-playing');
      }
      assert(responses.some(r => [200, 206].includes(r.status) && /audio\//.test(r.contentType)), '必须观测到录音资源成功响应');
      await click('#btnMute'); await page.waitForFunction(() => Sfx.muted && Sfx.out().gain.value < .01);
      result.states.muted = await state(); await shot('muted');
      await click('#btnMute'); await page.waitForFunction(() => !Sfx.muted && Sfx.out().gain.value > .9);
      result.states.unmuted = await recordingPlaying('east');

      // 合成 BFCache 事件只验证监听器恢复条件，保留真实媒体播放和上下文。
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
      await noRecordingPlaying(); result.states.pageHidden = await state();
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
      result.states.pageRestored = await recordingPlaying('east'); await shot('restored-event');

      await fixture('dao'); await noRecordingPlaying();
      result.states.dao = await state(); assert.equal(result.states.dao.musicId, 'dao'); assert.equal(result.states.dao.recorded, null); await shot('dao-synth');
      await fixture('court'); await recordingPlaying('court');
      await page.evaluate(() => Game.startMinigame('muyu'));
      await page.waitForFunction(() => Game.mg === 'muyu' && window.__muyu?.man, null, { timeout: 20000 });
      result.states.hall = await recordingPlaying('muyu'); await shot('hall-before-practice');
      await click('#mgBtnRow [data-id="start"]');
      result.states.practiceStarted = await state();
      assert.equal(result.states.practiceStarted.practiceRunning, true);
      assert.equal(result.states.practiceStarted.recorded?.status, 'paused-for-practice');
      assert(result.states.practiceStarted.audios.filter(a => /\/audio\/bgm\//.test(a.src)).every(a => a.paused), '开始练习必须同步暂停整轨');
      await shot('practice-recording-paused');
      await click('#mgMute'); await page.waitForFunction(() => Sfx.muted && Sfx.out().gain.value < .01 && __muyu.chant.audios.every(a => a.muted));
      result.states.practiceMuted = await state();
      await page.evaluate(() => { window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
      await page.waitForFunction(() => Sfx.recordedMusic?.status === 'paused-for-practice'); await noRecordingPlaying();
      result.states.practiceRestored = await state(); assert.equal(result.states.practiceRestored.muted, true); assert.equal(result.states.practiceRestored.practiceRunning, true);
      await click('#mgMute'); await page.waitForFunction(() => !Sfx.muted && __muyu.chant.audios.every(a => !a.muted));
      await page.evaluate(() => { __muyu.chant.stop(); __muyu.finish(); });
      await page.locator('#result').waitFor({ state: 'visible' }); await click('#resClose');
      result.states.practiceFinished = await recordingPlaying('muyu'); await shot('practice-finished');
      await click('#mgExit'); await page.waitForFunction(() => !Game.mg); result.states.hallExited = await recordingPlaying('court');
      await click('#btnExit'); await page.locator('#exitConfirm').waitFor({ state: 'visible' }); await click('#exitAccept');
      await page.locator('#login').waitFor({ state: 'visible' }); await noRecordingPlaying();
      result.states.exited = await state(); assert.equal(result.states.exited.started, false); assert.equal(result.states.exited.musicId, null);
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
      await noRecordingPlaying(); result.states.exitNoRestore = await state(); assert.equal(result.states.exitNoRestore.musicId, null); await shot('exit-stopped');
      const unexpectedFailures = failedRequests.filter(r => r.error !== 'net::ERR_ABORTED');
      assert.deepEqual(errors, []); assert.deepEqual(unexpectedFailures, [], '停止媒体造成的 ERR_ABORTED 仅记录，其余网络失败必须处理');
      result.ok = true; await context.close(); context = null; page = null;
    }
    report.ok = true;
  } catch (e) {
    report.error = String(e?.stack || e); process.exitCode = 1;
    if (page) { const p = path.join(out, prefix + name + '-failure.png'); await page.screenshot({ path: p }).catch(() => {}); report.failureScreenshot = p; }
  } finally {
    if (context) await context.close(); if (browser) await browser.close();
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ ok: report.ok, report: reportPath, error: report.error }, null, 2));
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
