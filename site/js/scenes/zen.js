/* 禅堂·听经：经文库（选经/随机/顺序）· 逐句字幕 · 浏览器 TTS · 无 TTS 时按节奏推进 · 静坐计时与呼吸光圈 */
(function () {
  'use strict';
  const Y = window.Y, S = Y.state, U = Y.ui;
  const LIB = window.SUTRAS || [];
  const SLOT = { morning: '早课', evening: '晚课', day: '日间' };
  const css = `
  .scene-zen{background:radial-gradient(ellipse at 50% 35%,rgba(233,179,106,.22),transparent 60%),linear-gradient(180deg,#2a221c,#1a1512);color:#efe6d4}
  body[data-period=day] .scene-zen,body[data-period=dawn] .scene-zen{background:radial-gradient(ellipse at 50% 35%,rgba(233,179,106,.25),transparent 60%),linear-gradient(180deg,#3b3029,#241d18)}
  .scene-zen .hall{position:absolute;inset:0;z-index:0;pointer-events:none}
  .scene-zen .win{position:absolute;left:50%;top:70px;transform:translateX(-50%);width:min(150px,36vw,17vh);aspect-ratio:1;border-radius:50%;overflow:hidden;border:6px solid #3d2f25;box-shadow:inset 0 0 30px rgba(0,0,0,.5),0 0 60px rgba(233,179,106,.12);background:linear-gradient(180deg,var(--sky1),var(--sky2))}
  .scene-zen .win .landscape{position:absolute;inset:0;width:100%;height:100%}
  .scene-zen .win::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 23%,#3d2f25 23% 24.5%),repeating-linear-gradient(0deg,transparent 0 31%,#3d2f25 31% 32.5%);opacity:.75}
  .scene-zen .layer{display:flex;flex-direction:column;align-items:center;gap:10px;max-width:760px;margin:0 auto}
  .scene-zen .breath{position:relative;margin-top:calc(min(150px,36vw,17vh) + 18px);width:84px;height:84px;display:grid;place-items:center}
  .scene-zen .breath .ring{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,rgba(233,179,106,.55),rgba(233,179,106,.08) 60%,transparent 70%);transform:scale(.6);transition:transform 4s cubic-bezier(.45,0,.55,1),opacity 4s}
  .scene-zen .breath .ring2{position:absolute;inset:-12px;border-radius:50%;border:1px solid rgba(233,179,106,.35);transform:scale(.6);transition:transform 4s cubic-bezier(.45,0,.55,1)}
  .scene-zen .breath b{position:relative;font-family:var(--serif);font-weight:400;letter-spacing:.3em;padding-left:.3em;font-size:15px;opacity:.85}
  .scene-zen .sub{width:100%;min-height:118px;text-align:center;display:flex;flex-direction:column;justify-content:center;gap:8px}
  .scene-zen .sub .prev,.scene-zen .sub .next{font-family:var(--serif);font-size:14px;letter-spacing:.12em;opacity:.32;min-height:1.6em;transition:opacity .6s}
  .scene-zen .sub .cur{font-family:var(--serif);font-size:clamp(19px,5vw,30px);letter-spacing:.16em;line-height:1.7;color:#f6e7c8;text-shadow:0 0 18px rgba(233,179,106,.35);transition:opacity .5s;min-height:1.7em}
  .scene-zen .tts-note{font-size:11px;line-height:1.5;opacity:.6;text-align:center;letter-spacing:.04em;margin:-2px 0 2px}
  .scene-zen .src{font-size:11px;opacity:.6;letter-spacing:.06em;text-align:center;line-height:1.7}
  .scene-zen .ctrl{width:100%;display:grid;gap:10px;padding:14px;background:rgba(30,24,20,.55);border:1px solid rgba(239,230,212,.12);border-radius:14px;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
  .scene-zen .ctrl .row1,.scene-zen .ctrl .row2{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;align-items:center}
  .scene-zen select{width:100%;font:inherit;font-size:14px;color:#efe6d4;background:rgba(0,0,0,.25);border:1px solid rgba(239,230,212,.2);border-radius:999px;padding:8px 12px;max-width:100%}
  .scene-zen .chip{background:rgba(0,0,0,.2);color:#efe6d4;border-color:rgba(239,230,212,.2)}
  .scene-zen .chip.on{background:#e9b36a;color:#2b2a28;border-color:#e9b36a}
  .scene-zen .chip.primary{background:#e9b36a;color:#2b2a28;border-color:#e9b36a;min-width:88px}
  .scene-zen .timer-left{color:#f6e7c8}
  .scene-zen .tag{font-size:11px;border:1px solid rgba(233,179,106,.5);color:#e9b36a;border-radius:4px;padding:1px 6px;margin-left:6px;letter-spacing:.1em}
  .scene-zen .prog{height:2px;background:rgba(239,230,212,.12);border-radius:2px;overflow:hidden;width:100%}
  .scene-zen .prog i{display:block;height:100%;width:0;background:#e9b36a;transition:width .5s}
  .scene-zen .lamp{position:absolute;bottom:40px;width:46px;height:120px}
  @media (min-width:900px){.scene-zen .layer{max-width:none;padding-right:360px;padding-left:40px}.scene-zen .breath{margin-top:240px;width:120px;height:120px}.scene-zen .win{top:76px;width:180px;left:calc(50% - 160px)}.scene-zen .sub{min-height:150px}.scene-zen .ctrl{position:absolute;right:28px;top:20px;width:320px}}`;

  // 字幕序列：把一部经展开为 [{s, t, n}]
  const seq = (su) => su.lines.flatMap(l => l.s.map((s, i) => ({ s, t: l.t[i] || '', n: l.n })));
  const defaultId = () => (['dusk', 'night'].includes(Y.period()) ? 'bada' : 'xinjing');

  let st = null; // 场景运行态
  function voices() { try { return (speechSynthesis.getVoices() || []).filter(v => /^zh/i.test(v.lang)); } catch (e) { return []; } }
  function ttsOK() { return 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined' && voices().length > 0; }

  function render() {
    const { list, idx, su, el } = st;
    const cur = list[idx] || { s: '', t: '' }, pick = (x) => (S.script === 'trad' ? x.t || x.s : x.s);
    el.cur.style.opacity = 0;
    setTimeout(() => { if (!st) return; el.cur.textContent = pick(cur); el.cur.style.opacity = 1; }, 180);
    el.prev.textContent = idx > 0 ? pick(list[idx - 1]) : '';
    el.next.textContent = idx < list.length - 1 ? pick(list[idx + 1]) : '';
    el.src.innerHTML = `《${U.esc(su.title)}》 · ${U.esc(su.translator)} · CBETA ${su.no}<br><span>${U.esc(su.scope)}</span>`;
    el.prog.style.width = ((idx + 1) / list.length * 100).toFixed(1) + '%';
  }
  function load(id, keepIdx) {
    const su = LIB.find(x => x.id === id) || LIB[0];
    st.su = su; st.list = seq(su); if (!keepIdx) st.idx = 0;
    st.el.sel.value = su.id; render();
  }
  function clearT() { clearTimeout(st.t1); clearTimeout(st.t2); if ('speechSynthesis' in window) speechSynthesis.cancel(); }
  function speakCur() {
    if (!st || !st.playing) return;
    const cur = st.list[st.idx]; if (!cur) return;
    const token = ++st.token; const est = cur.s.length * 320 + 800;
    if (st.muyu) Y.audio.muyu(0.25);
    const advance = () => { if (!st || token !== st.token || !st.playing) return; next(true); };
    if (st.tts && !S.muted && ttsOK()) {
      const u = new SpeechSynthesisUtterance(cur.s.replace(/[「」『』　]/g, ''));
      u.lang = 'zh-CN'; u.rate = 0.8; u.pitch = 0.95; u.volume = Math.min(1, S.volume + 0.1);
      const v = voices().find(v => /zh[-_]CN/i.test(v.lang)) || voices()[0]; if (v) u.voice = v;
      u.onend = () => { st && (st.t1 = setTimeout(advance, 450)); };
      u.onerror = () => { st && (st.t1 = setTimeout(advance, 600)); };
      speechSynthesis.speak(u);
      st.t2 = setTimeout(advance, est * 2.2 + 4000); // 看门狗：某些浏览器不触发 onend
    } else {
      st.t1 = setTimeout(advance, est); // 无 TTS：按节奏推进字幕
    }
  }
  function next(auto) {
    clearT();
    if (st.idx < st.list.length - 1) { st.idx++; render(); speakCur(); return; }
    // 一部经结束
    Y.audio.qing(0.4);
    if (st.mode === 'single' && auto) { st.idx = 0; render(); st.t1 = setTimeout(speakCur, 2500); return; }
    let j = LIB.indexOf(st.su);
    if (st.mode === 'random') { let k; do { k = Math.floor(Math.random() * LIB.length); } while (LIB.length > 1 && k === j); j = k; } else j = (j + 1) % LIB.length;
    load(LIB[j].id); U.toast('接下来：' + LIB[j].title); st.t1 = setTimeout(speakCur, 3000);
  }
  function prev() { clearT(); st.idx = Math.max(0, st.idx - 1); render(); speakCur(); }
  function setPlaying(p) {
    st.playing = p; st.el.play.textContent = p ? '暂停' : '诵读';
    clearT(); if (p) { Y.audio.qing(0.3); st.t1 = setTimeout(speakCur, 900); }
  }
  function breathLoop() {
    // 吸 4s — 停 2s — 呼 6s
    const ring = st.el.ring, ring2 = st.el.ring2, word = st.el.word;
    const phase = (txt, scale, dur, nextFn, ms) => { if (!st) return; word.textContent = txt; ring.style.transitionDuration = ring2.style.transitionDuration = dur + 's'; ring.style.transform = ring2.style.transform = `scale(${scale})`; st.tb = setTimeout(nextFn, ms); };
    const inhale = () => phase('吸', 1.15, 4, hold, 4000), hold = () => phase('停', 1.15, 0.2, exhale, 2000), exhale = () => phase('呼', 0.6, 6, inhale, 6000);
    inhale();
  }

  Y.scene({
    id: 'zen', name: '禅堂·听经',
    mount(root) {
      if (!document.querySelector('style[data-scene=zen]')) { const s = document.createElement('style'); s.dataset.scene = 'zen'; s.textContent = css; document.head.appendChild(s); }
      const lamp = (x) => `<svg class="lamp" style="${x}" viewBox="0 0 46 120"><defs><radialGradient id="lg${x.length}"><stop offset="0" stop-color="#ffd59a" stop-opacity=".9"/><stop offset="1" stop-color="#e9b36a" stop-opacity="0"/></radialGradient></defs><circle cx="23" cy="30" r="22" fill="url(#lg${x.length})"/><path d="M23 18 q5 8 0 14 q-5 -6 0 -14" fill="#ffd59a"><animate attributeName="opacity" values="1;.7;1" dur="2.6s" repeatCount="indefinite"/></path><rect x="15" y="36" width="16" height="6" rx="2" fill="#6b4f3a"/><rect x="21" y="42" width="4" height="70" fill="#4a372a"/><rect x="11" y="110" width="24" height="6" rx="2" fill="#4a372a"/></svg>`;
      root.insertAdjacentHTML('afterbegin', `<div class="hall"><div class="win">${U.landscape({ seed: 'zenwin', layers: 3, horizon: 0.72 })}</div>${lamp('left:6%')}${lamp('right:6%')}</div>`);
      const opts = LIB.map(x => `<option value="${x.id}">${x.title}（${SLOT[x.slot]}）</option>`).join('');
      const layer = U.h(`<div class="layer">
        <div class="breath"><div class="ring2"></div><div class="ring"></div><b>静</b></div>
        <div class="sub" aria-live="polite"><div class="prev"></div><div class="cur"></div><div class="next"></div></div>
        <div class="prog"><i></i></div>
        <div class="src"></div>
        <div class="ctrl">
          <div class="tts-note"></div>
          <div class="row2">
            <button class="chip" data-a="prev" aria-label="上一句">‹ 上一句</button>
            <button class="chip primary" data-a="play">诵读</button>
            <button class="chip" data-a="next" aria-label="下一句">下一句 ›</button>
          </div>
          <div class="row1"><select aria-label="选经">${opts}</select><span class="tag slot"></span></div>
          <div class="row2">
            <button class="chip" data-mode="seq">顺序</button><button class="chip" data-mode="random">随机</button><button class="chip" data-mode="single">单部循环</button>
          </div>
          <div class="row2">
            <button class="chip" data-a="tts">朗读声</button><button class="chip" data-a="muyu">木鱼</button><button class="chip" data-a="script">简/繁</button>
          </div>
          <div class="row2 tbox"></div>
        </div></div>`);
      root.appendChild(layer);
      const q = (s) => layer.querySelector(s);
      st = { idx: 0, playing: false, mode: 'seq', tts: true, muyu: true, token: 0, el: {
        cur: q('.cur'), prev: q('.prev'), next: q('.next'), src: q('.src'), prog: q('.prog i'), sel: q('select'), play: q('[data-a=play]'),
        ring: q('.ring'), ring2: q('.ring2'), word: q('.breath b') } };
      const syncBtns = () => {
        layer.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === st.mode));
        q('[data-a=tts]').classList.toggle('on', st.tts); q('[data-a=muyu]').classList.toggle('on', st.muyu);
        q('.slot').textContent = (['dusk', 'night'].includes(Y.period()) ? '此刻晚课' : '此刻早课') + ' · 默认' + (LIB.find(x => x.id === defaultId()) || {}).title;
        q('.tts-note').textContent = ttsOK() ? '朗读用本机自带语音；静音时只走字幕' : '本机无中文语音，字幕自动推进';
      };
      layer.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.mode) { st.mode = b.dataset.mode; syncBtns(); return; }
        const a = b.dataset.a;
        if (a === 'play') setPlaying(!st.playing);
        if (a === 'next') { next(false); }
        if (a === 'prev') prev();
        if (a === 'tts') { st.tts = !st.tts; if (!st.tts) speechSynthesis && speechSynthesis.cancel(); syncBtns(); }
        if (a === 'muyu') { st.muyu = !st.muyu; syncBtns(); }
        if (a === 'script') { S.script = S.script === 'trad' ? 'simp' : 'trad'; Y.save(); render(); U.toast(S.script === 'trad' ? '繁体（CBETA 原文）' : '简体（OpenCC 转写）'); }
      });
      st.el.sel.addEventListener('change', () => { clearT(); load(st.el.sel.value); if (st.playing) st.t1 = setTimeout(speakCur, 800); });
      st.timer = U.timer(q('.tbox'), {
        options: [3, 5, 10], label: '静坐',
        onStart: () => Y.audio.qing(0.45),
        onDone: (min, full) => {
          [0, 2500, 5000].forEach(t => setTimeout(() => Y.audio.qing(0.4), t));
          if (min > 0) { S.zenMin += min; S.interactions++; Y.save(); }
          U.toast(min > 0 ? `静坐 ${min} 分钟，累计 ${S.zenMin} 分钟` : '坐了一会儿，也很好');
        }
      });
      if ('speechSynthesis' in window) { st.onVoices = () => syncBtns(); speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', st.onVoices); }
      load(defaultId()); syncBtns(); breathLoop();
      st.amb = [Y.audio.ambient('drone', 0.22)];
    },
    unmount() {
      if (!st) return; clearT(); clearTimeout(st.tb); st.timer && st.timer.stop(); st.amb.forEach(a => a.stop());
      if (st.onVoices && speechSynthesis.removeEventListener) speechSynthesis.removeEventListener('voiceschanged', st.onVoices);
      st = null;
    }
  });
})();
