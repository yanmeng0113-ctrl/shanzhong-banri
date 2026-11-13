// 线上派生专项：复用 run_recorded_music.js 的验收逻辑，按生产三尺寸串行。
// 录音配乐三尺寸专项；单浏览器、逐尺寸执行，失败立即停止。
// 只在测试命名空间运行。地图/小游戏为场景前置；控件使用真实鼠标/触摸。
// BFCache 使用 persisted PageTransitionEvent 合成事件，仅验证恢复处理，不代表真实缓存命中。
const path = require('path'), fs = require('fs'), assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));
const base = new URL(process.argv[2] || 'https://yunqi-shanzhong-v2.vercel.app/');
if (base.origin !== 'https://yunqi-shanzhong-v2.vercel.app' || base.username || base.password) throw Error('仅允许精确的 v2 生产域名与 HTTPS');
const out = path.join(__dirname, '../../shots'), prefix = 'live-recorded-music-' + Date.now() + '-';
fs.mkdirSync(out, { recursive: true });
const reportPath = path.join(out, prefix + 'report.json');
const manifestWaitMs = Number(process.env.MANIFEST_TIMEOUT_MS || 60000);
if (!Number.isFinite(manifestWaitMs) || manifestWaitMs < 20000 || manifestWaitMs > 120000) throw Error('MANIFEST_TIMEOUT_MS 应在 20000 至 120000 之间');
console.log('REPORT', reportPath);

(async () => {
  let browser, context, page, name;
  const report = { ok: false, base: base.href, manifestWaitMs, originalManifestBudgetMs: 20000, fixture: '场景前置进入 outer/court/east/dao/muyu；开始、静音、结束与离开控件真实点击。练习完成通过 chant.stop()+finish() 前置，不声称听完整段。BFCache 为合成 persisted pagehide/pageshow 事件，非真实缓存命中。媒体和 fetch/json 探针只观察原生操作，不替换解码、响应或重试。清单等待延长至所记预算，另记是否超出原20秒。', cases: {} };
  try {
    browser = await chromium.launch();
    for (const [label, width, height] of [['desktop', 1280, 800], ['mobile375', 375, 667], ['landscape1024', 1024, 572]]) {
      name = label;
      const mobile = width < 500, errors = [], responses = [], failedRequests = [], networkRequests = [], shots = {}, requestRecords = new Map();
      const result = report.cases[name] = { ok: false, errors, responses, failedRequests, networkRequests, shots, states: {}, phases: [] };
      const phase = label => { result.phase = label; result.phases.push({ label, at: new Date().toISOString() }); };
      phase('opening');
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
        const nativeFetch = window.fetch, nativeJson = Response.prototype.json;
        window.__chantFetchProbe = [];
        const tracked = url => /\/audio\/chant\/.+\/manifest\.json(?:[?#]|$)/.test(url);
        const note = (event, url, extra = {}) => __chantFetchProbe.push({ event, url, at: performance.now(), ...extra });
        window.fetch = function (...args) {
          const url = new URL(typeof args[0] === 'string' || args[0] instanceof URL ? args[0] : args[0].url, document.baseURI).href;
          if (!tracked(url)) return nativeFetch.apply(this, args);
          note('fetch-start', url);
          return nativeFetch.apply(this, args).then(response => {
            note('fetch-response', url, { status: response.status, contentType: response.headers.get('content-type') }); return response;
          }, error => { note('fetch-error', url, { error: String(error) }); throw error; });
        };
        Response.prototype.json = function (...args) {
          if (!tracked(this.url)) return nativeJson.apply(this, args);
          const url = this.url; note('json-start', url);
          return nativeJson.apply(this, args).then(value => {
            note('json-done', url, { id: value?.id || null, segments: Array.isArray(value?.segments) ? value.segments.length : null }); return value;
          }, error => { note('json-error', url, { error: String(error) }); throw error; });
        };
      });
      page = await context.newPage(); page.setDefaultTimeout(20000);
      page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
      page.on('pageerror', e => errors.push('pageerror: ' + e.message));
      page.on('request', request => {
        const entry = { url: request.url(), method: request.method(), type: request.resourceType(), phase: result.phase, startedAt: new Date().toISOString(), startedMs: Date.now(), state: 'pending' };
        requestRecords.set(request, entry); networkRequests.push(entry);
      });
      page.on('response', r => {
        const entry = requestRecords.get(r.request());
        const headers = r.headers();
        if (entry) Object.assign(entry, { status: r.status(), responseMs: Date.now() - entry.startedMs, contentType: headers['content-type'] || '', contentLength: headers['content-length'] || null, vercelCache: headers['x-vercel-cache'] || null, age: headers.age || null, vercelId: headers['x-vercel-id'] || null, state: 'response' });
        if (r.url().includes('/audio/')) responses.push({ url: r.url(), status: r.status(), contentType: headers['content-type'] || '', responseMs: entry?.responseMs ?? null });
        if (r.status() >= 400) errors.push('HTTP ' + r.status() + ': ' + r.url());
      });
      page.on('requestfinished', request => {
        const entry = requestRecords.get(request);
        if (entry) Object.assign(entry, { state: 'finished', elapsedMs: Date.now() - entry.startedMs, timing: request.timing() });
      });
      page.on('requestfailed', request => {
        const error = request.failure()?.errorText || 'requestfailed', entry = requestRecords.get(request);
        if (entry) Object.assign(entry, { state: 'failed', elapsedMs: Date.now() - entry.startedMs, timing: request.timing(), error });
        failedRequests.push({ url: request.url(), error, type: request.resourceType(), elapsedMs: entry?.elapsedMs ?? null });
      });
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
      assert(responses.some(r => r.url.includes('/audio/bgm/') && [200, 206].includes(r.status) && /audio\//.test(r.contentType)), '必须观测到录音资源成功响应');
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
      phase('starting-muyu-and-manifest');
      const hallStartMs = Date.now();
      await page.evaluate(() => Game.startMinigame('muyu'));
      result.states.hallRequested = await state();
      await page.waitForFunction(() => Game.mg === 'muyu' && window.__muyu?.man, null, { timeout: manifestWaitMs });
      result.manifestReadyMs = Date.now() - hallStartMs;
      result.manifestExceededOriginalBudget = result.manifestReadyMs > report.originalManifestBudgetMs;
      result.chantFetch = await page.evaluate(() => window.__chantFetchProbe);
      phase('muyu-manifest-ready');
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
    report.failureNetworkSnapshot = (report.cases[name]?.networkRequests || []).filter(r => r.url.includes('/audio/') || ['pending', 'response'].includes(r.state)).map(r => ({ ...r, observedElapsedMs: Date.now() - r.startedMs }));
    if (page) {
      report.failureState = await page.evaluate(() => {
        const scene = window.Game?.game?.scene?.getScene('Muyu'), muyu = window.__muyu;
        const visible = id => { const el = document.getElementById(id); return !!el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden'; };
        return {
          capturedAt: new Date().toISOString(), location: location.href, baseURI: document.baseURI,
          game: { started: window.Game?.started, mg: window.Game?.mg, blocked: window.Game?.ui?.blocked() },
          world: { map: window.__world?.mapId, active: window.Game?.game?.scene?.isActive('World') },
          muyu: { exists: !!muyu, isRegisteredScene: !!muyu && muyu === scene, status: scene?.sys?.settings?.status, active: window.Game?.game?.scene?.isActive('Muyu'), visible: window.Game?.game?.scene?.isVisible('Muyu'), running: muyu?.running, hasManifest: !!muyu?.man, manifestId: muyu?.man?.id || null, chantExists: !!muyu?.chant, chantBase: muyu?.chant?.base || null, chantHasManifest: !!muyu?.chant?.man, chantManifestId: muyu?.chant?.man?.id || null, chantAudioCount: muyu?.chant?.audios?.length ?? null },
          manifestURL: new URL((muyu?.chant?.base || 'audio/chant/xinjing/') + 'manifest.json', document.baseURI).href,
          ui: { title: document.getElementById('mgTitle')?.textContent, buttons: document.getElementById('mgBtnRow')?.innerText, subtitle: document.getElementById('subtitle')?.textContent, openPanels: ['login', 'daoGuide', 'coach', 'trip', 'exitConfirm', 'map', 'result'].filter(visible) },
          chantFetch: window.__chantFetchProbe || [],
          audioResources: performance.getEntriesByType('resource').filter(r => r.name.includes('/audio/')).map(r => ({ name: r.name, type: r.initiatorType, startTime: r.startTime, duration: r.duration, fetchStart: r.fetchStart, requestStart: r.requestStart, responseStart: r.responseStart, responseEnd: r.responseEnd, transferSize: r.transferSize, encodedBodySize: r.encodedBodySize, protocol: r.nextHopProtocol }))
        };
      }).catch(error => ({ captureError: String(error) }));
      const p = path.join(out, prefix + name + '-failure.png'); await page.screenshot({ path: p }).catch(() => {}); report.failureScreenshot = p;
    }
  } finally {
    report.cleanupStartedAt = new Date().toISOString();
    if (context) await context.close(); if (browser) await browser.close();
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ ok: report.ok, report: reportPath, error: report.error }, null, 2));
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
